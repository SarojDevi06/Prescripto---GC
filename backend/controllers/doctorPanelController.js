import mongoose from 'mongoose'
import appointmentModel from '../models/appointmentModel.js'
import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import patientPrescriptionModel from '../models/patientPrescriptionModel.js'
import { isValidId } from '../utils/validators.js'
import { isValidDate, isValidTime, getNow, addDays } from '../utils/clinicTime.js'
import { canChangeStatus } from '../utils/appointmentRules.js'
import { changeStatus, moveAppointment } from '../utils/appointmentActions.js'
import { calculateQueue, getWaitingList } from '../utils/queue.js'
import { getReliabilityMap } from '../utils/doctorHelpers.js'
import { notifyPatient, formatSlot } from '../utils/notify.js'
import { escapeRegex, getPagination } from '../utils/pagination.js'
import { syncPastAppointments } from '../jobs/appointmentAttendanceJob.js'

// All these routes are for approved doctors only (authDoctor + requireApproved).
// req.doctor is the logged-in doctor.

const patientFields = 'name email phone gender dob image'


// GET /api/doctor/dashboard
const getDashboard = async (req, res) => {
    try {
        await syncPastAppointments({ doctorId: req.doctorId })
        const doctorId = new mongoose.Types.ObjectId(String(req.doctorId))
        const today = getNow().date

        // Number of appointments (and money) for each status
        const byStatus = await appointmentModel.aggregate([
            { $match: { doctorId } },
            { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$amount' } } }
        ])

        const counts = {
            Pending: 0,
            Upcoming: 0,
            Confirmed: 0,
            'Awaiting Attendance Confirmation': 0,
            'Checked In': 0,
            'In Progress': 0,
            Completed: 0,
            'Patient No-Show': 0,
            'Doctor/Clinic No-Show': 0,
            Cancelled: 0,
            Rejected: 0,
            'No-Show': 0,
            Disputed: 0
        }
        let earnings = 0

        byStatus.forEach((row) => {
            if (row._id) counts[row._id] = row.count
            if (row._id === 'Completed') earnings = row.amount
        })

        // Appointments per day for the last 7 days (today included)
        const startDate = addDays(today, -6)

        const perDay = await appointmentModel.aggregate([
            {
                $match: {
                    doctorId,
                    date: { $gte: startDate, $lte: today },
                    status: { $nin: ['Cancelled', 'Rejected'] }
                }
            },
            { $group: { _id: '$date', count: { $sum: 1 } } }
        ])

        const chart = []

        for (let i = 6; i >= 0; i--) {
            const date = addDays(today, -i)
            const found = perDay.find(row => row._id === date)
            chart.push({ date, count: found ? found.count : 0 })
        }

        const todayCount = await appointmentModel.countDocuments({
            doctorId,
            date: today,
            status: { $in: ['Pending', 'Confirmed', 'Completed'] }
        })

        const pendingRequests = await appointmentModel
            .find({ doctorId, status: 'Pending' })
            .sort({ date: 1, time: 1 })
            .limit(5)
            .populate('userId', 'name phone')

        // Fetch upcoming confirmed/active online video consultations (crucial so doctor sees scheduled calls)
        const upcomingOnlineConsultations = await appointmentModel
            .find({
                doctorId,
                consultationType: 'online',
                date: { $gte: today },
                status: { $in: ['Confirmed', 'Upcoming', 'In Progress', 'Waiting for Doctor', 'Waiting for Patient', 'Checked In'] }
            })
            .sort({ date: 1, time: 1 })
            .limit(10)
            .populate('userId', 'name email phone image')

        const reliabilityMap = await getReliabilityMap([req.doctorId])
        const doctorDoc = await doctorModel.findById(req.doctorId).select('name serviceType isOnlineOnly liveAvailabilityStatus earnings consultationModes')

        const onlineCompleted = await appointmentModel.aggregate([
            { $match: { doctorId, status: 'Completed', consultationType: 'online' } },
            { $group: { _id: null, amount: { $sum: '$consultationFee' }, netEarnings: { $sum: '$doctorEarningsAmount' } } }
        ])
        const offlineCompleted = await appointmentModel.aggregate([
            { $match: { doctorId, status: 'Completed', consultationType: { $ne: 'online' } } },
            { $group: { _id: null, amount: { $sum: '$consultationFee' }, netEarnings: { $sum: '$doctorEarningsAmount' } } }
        ])

        const recordedEarnings = doctorDoc?.earnings || {}
        const totalEarningsVal = recordedEarnings.totalEarnings || earnings
        const onlineEarningsVal = recordedEarnings.onlineEarnings || (onlineCompleted[0]?.netEarnings || onlineCompleted[0]?.amount || 0)
        const offlineEarningsVal = recordedEarnings.offlineEarnings || (offlineCompleted[0]?.netEarnings || offlineCompleted[0]?.amount || (totalEarningsVal - onlineEarningsVal))

        res.json({
            success: true,
            stats: {
                total: Object.values(counts).reduce((sum, number) => sum + number, 0),
                pending: counts.Pending,
                confirmed: counts.Confirmed,
                completed: counts.Completed,
                cancelled: counts.Cancelled,
                rejected: counts.Rejected,
                noShow: counts['No-Show'],
                today: todayCount,
                earnings: totalEarningsVal,
                onlineEarnings: onlineEarningsVal,
                offlineEarnings: offlineEarningsVal
            },
            liveAvailabilityStatus: doctorDoc?.liveAvailabilityStatus || 'offline',
            serviceType: doctorDoc?.serviceType || 'both',
            isOnlineOnly: doctorDoc?.isOnlineOnly || false,
            consultationModes: doctorDoc?.consultationModes || {},
            chart,
            pendingRequests,
            upcomingOnlineConsultations,
            reliability: reliabilityMap.get(String(req.doctorId))
        })
    } catch (error) {
        console.log(error)

        res.status(500).json({ success: false, message: 'Unable to load dashboard' })
    }
}


// GET /api/doctor/appointments?status=Pending&date=2026-11-05&search=ravi&page=1
const getAppointments = async (req, res) => {
    try {
        await syncPastAppointments({ doctorId: req.doctorId })
        const { status, date, search } = req.query
        const { page, limit, skip } = getPagination(req.query)

        const filter = { doctorId: req.doctorId }

        if (status) filter.status = status
        if (date) filter.date = date

        if (search) {
            const patients = await userModel
                .find({ name: new RegExp(escapeRegex(search), 'i') })
                .select('_id')

            filter.userId = { $in: patients.map(patient => patient._id) }
        }

        const total = await appointmentModel.countDocuments(filter)

        const appointments = await appointmentModel
            .find(filter)
            .sort({ date: -1, time: -1 })
            .skip(skip)
            .limit(limit)
            .populate('userId', patientFields)

        res.json({ success: true, appointments, total, page, pages: Math.ceil(total / limit) || 1 })
    } catch (error) {
        console.log(error)

        res.status(500).json({ success: false, message: 'Unable to load appointments' })
    }
}


// Finds one appointment that belongs to the logged-in doctor
const findMyAppointment = async (req, res) => {

    if (!isValidId(req.params.id)) {
        res.status(400).json({ success: false, message: 'Invalid appointment' })
        return null
    }

    const appointment = await appointmentModel.findOne({ _id: req.params.id, doctorId: req.doctorId })

    if (!appointment) {
        res.status(404).json({ success: false, message: 'Appointment not found' })
        return null
    }

    return appointment
}


// PUT /api/doctor/appointments/:id/status   body: { status, note }
const updateAppointmentStatus = async (req, res) => {
    try {
        const { status, note } = req.body || {}

        const appointment = await findMyAppointment(req, res)

        if (!appointment) return

        if (!canChangeStatus('doctor', appointment.status, status)) {
            return res.status(400).json({
                success: false,
                message: `An appointment that is ${appointment.status} cannot be changed to ${status}`
            })
        }

        // A visit can only be marked done or missed on or after its day
        const isVisitResult = status === 'Completed' || status === 'No-Show'

        if (isVisitResult && appointment.date > getNow().date) {
            return res.status(400).json({
                success: false,
                message: 'You cannot mark a future appointment as completed or missed'
            })
        }

        if (note && String(note).length > 300) {
            return res.status(400).json({ success: false, message: 'Note is too long (maximum 300 characters)' })
        }

        await changeStatus(appointment, status, 'doctor', note ? String(note).trim() : '')

        const when = formatSlot(appointment.date, appointment.time)
        const reasonText = note ? ` Reason: ${String(note).trim()}` : ''

        const messages = {
            Confirmed: ['Appointment confirmed', `${req.doctor.name} confirmed your appointment on ${when}.`],
            Rejected: ['Appointment not accepted', `${req.doctor.name} could not accept your appointment on ${when}.${reasonText}`],
            Cancelled: ['Appointment cancelled by doctor', `${req.doctor.name} cancelled your appointment on ${when}.${reasonText} Please book another time.`],
            Completed: ['Visit completed', `Your visit with ${req.doctor.name} on ${when} is marked as completed.`],
            'No-Show': ['Marked as missed', `Your appointment with ${req.doctor.name} on ${when} was marked as missed.`]
        }

        await notifyPatient(appointment.userId, messages[status][0], messages[status][1], appointment._id)

        res.json({ success: true, message: `Appointment ${status.toLowerCase()}`, appointment })
    } catch (error) {
        console.log(error)

        res.status(500).json({ success: false, message: 'Unable to update appointment' })
    }
}


// PUT /api/doctor/appointments/:id/reschedule   body: { date, time }
const rescheduleByDoctor = async (req, res) => {
    try {
        const { date, time } = req.body || {}

        if (!isValidDate(date) || !isValidTime(time)) {
            return res.status(400).json({ success: false, message: 'Please choose a valid date and time' })
        }

        const appointment = await findMyAppointment(req, res)

        if (!appointment) return

        const oldSlot = formatSlot(appointment.date, appointment.time)

        const result = await moveAppointment(appointment, req.doctor, date, time, 'doctor')

        if (!result.ok) {
            return res.status(result.status).json({ success: false, message: result.message })
        }

        await notifyPatient(
            appointment.userId,
            'Appointment rescheduled by doctor',
            `${req.doctor.name} moved your appointment from ${oldSlot} to ${formatSlot(date, time)}.`,
            appointment._id
        )

        res.json({ success: true, message: 'Appointment rescheduled. The patient has been notified.', appointment })
    } catch (error) {
        console.log(error)

        res.status(500).json({ success: false, message: 'Unable to reschedule appointment' })
    }
}


// Today's confirmed appointments of one doctor
const getTodaysAppointments = (doctorId) => {
    return appointmentModel
        .find({ doctorId, date: getNow().date, status: { $in: ['Confirmed', 'Completed'] } })
        .populate('userId', patientFields)
}


// GET /api/doctor/queue
// Today's queue with the position and estimated wait of every patient
const getQueue = async (req, res) => {
    try {
        const todays = await getTodaysAppointments(req.doctorId)

        const waiting = getWaitingList(todays)

        const queue = waiting.map((appointment) => ({
            appointment,
            ...calculateQueue(todays, appointment._id, req.doctor.slotDuration)
        }))

        const finished = todays.filter(item => item.queueStatus === 'Done').length

        res.json({
            success: true,
            date: getNow().date,
            slotDuration: req.doctor.slotDuration,
            queue,
            finished,
            totalToday: todays.length
        })
    } catch (error) {
        console.log(error)

        res.status(500).json({ success: false, message: 'Unable to load the queue' })
    }
}


// PUT /api/doctor/appointments/:id/queue   body: { queueStatus: 'Waiting' | 'In consultation' | 'Done' }
const updateQueueStatus = async (req, res) => {
    try {
        const { queueStatus } = req.body || {}

        if (!['Waiting', 'In consultation', 'Done'].includes(queueStatus)) {
            return res.status(400).json({ success: false, message: 'Queue status must be Waiting, In consultation or Done' })
        }

        const appointment = await findMyAppointment(req, res)

        if (!appointment) return

        if (appointment.status !== 'Confirmed') {
            return res.status(400).json({ success: false, message: 'Only confirmed appointments can be in the queue' })
        }

        if (appointment.date !== getNow().date) {
            return res.status(400).json({ success: false, message: 'The queue is only for today\'s appointments' })
        }

        if (queueStatus === 'In consultation') {
            const busy = await appointmentModel.findOne({
                doctorId: req.doctorId,
                date: appointment.date,
                queueStatus: 'In consultation',
                _id: { $ne: appointment._id }
            })

            if (busy) {
                return res.status(409).json({ success: false, message: 'Finish the current consultation first' })
            }
        }

        if (queueStatus === 'Done') {
            await changeStatus(appointment, 'Completed', 'doctor')
        } else {
            appointment.queueStatus = queueStatus
            await appointment.save()
        }

        if (queueStatus === 'In consultation') {
            await notifyPatient(appointment.userId, 'It is your turn', `${req.doctor.name} is ready to see you now.`, appointment._id)
        }

        res.json({ success: true, message: `Marked as ${queueStatus}`, appointment })
    } catch (error) {
        console.log(error)

        res.status(500).json({ success: false, message: 'Unable to update the queue' })
    }
}


// PUT /api/doctor/appointments/:id/check-in
const checkInPatient = async (req, res) => {
    try {
        const appointment = await findMyAppointment(req, res)
        if (!appointment) return

        if (['Cancelled', 'Rejected'].includes(appointment.status)) {
            return res.status(400).json({ success: false, message: `Cannot check in a ${appointment.status.toLowerCase()} appointment` })
        }

        const note = req.body?.note || 'Patient checked in at clinic'
        await changeStatus(appointment, 'Checked In', 'doctor', note, {
            actorId: req.doctorId,
            actorName: req.doctor.name,
            attendanceEvent: 'PATIENT_CHECKED_IN'
        })

        await notifyPatient(
            appointment.userId,
            'Checked in at clinic',
            `You are checked in for your appointment with ${req.doctor.name}. Please wait for your turn.`,
            appointment._id
        )

        res.json({ success: true, message: 'Patient checked in successfully', appointment })
    } catch (error) {
        console.error('checkInPatient error:', error)
        res.status(500).json({ success: false, message: 'Unable to check in patient' })
    }
}

// PUT /api/doctor/appointments/:id/start-consultation
const startConsultation = async (req, res) => {
    try {
        const appointment = await findMyAppointment(req, res)
        if (!appointment) return

        if (['Cancelled', 'Rejected', 'Completed'].includes(appointment.status)) {
            return res.status(400).json({ success: false, message: `Cannot start consultation for a ${appointment.status.toLowerCase()} appointment` })
        }

        const note = req.body?.note || 'Consultation session initiated by doctor'
        await changeStatus(appointment, 'In Progress', 'doctor', note, {
            actorId: req.doctorId,
            actorName: req.doctor.name,
            attendanceEvent: 'CONSULTATION_STARTED'
        })

        await notifyPatient(
            appointment.userId,
            'Consultation In Progress',
            `${req.doctor.name} has called your token and started your consultation.`,
            appointment._id
        )

        res.json({ success: true, message: 'Consultation marked as in progress', appointment })
    } catch (error) {
        console.error('startConsultation error:', error)
        res.status(500).json({ success: false, message: 'Unable to start consultation' })
    }
}

// PUT /api/doctor/appointments/:id/complete
const completeAppointment = async (req, res) => {
    try {
        const appointment = await findMyAppointment(req, res)
        if (!appointment) return

        if (appointment.status === 'Completed') {
            return res.json({ success: true, message: 'Appointment is already completed', appointment })
        }

        if (['Cancelled', 'Rejected'].includes(appointment.status)) {
            return res.status(400).json({ success: false, message: `Cannot complete a ${appointment.status.toLowerCase()} appointment` })
        }

        const confirmed = req.body?.confirmed !== false
        if (!confirmed) {
            return res.status(400).json({ success: false, message: 'Confirmation is required before marking an appointment Completed.' })
        }

        const doctorName = req.doctor?.name || 'Doctor'
        const note = req.body?.note || 'Consultation concluded by doctor'
        await changeStatus(appointment, 'Completed', 'doctor', note, {
            actorId: req.doctorId,
            actorName: doctorName,
            attendanceEvent: 'CONSULTATION_COMPLETED'
        })

        const when = formatSlot(appointment.date, appointment.time)
        await notifyPatient(
            appointment.userId,
            'Consultation completed',
            `Your consultation with ${doctorName} on ${when} has been completed.`,
            appointment._id
        )

        // Update doctor earnings and live status
        try {
            const fee = Number(appointment.consultationFee || appointment.amount || 0)
            const earningsAmount = appointment.doctorEarningsAmount || Math.round(fee * 0.9)
            const isOnline = appointment.consultationType === 'online'

            await doctorModel.findByIdAndUpdate(req.doctorId, {
                $inc: {
                    'earnings.totalEarnings': earningsAmount,
                    'earnings.onlineEarnings': isOnline ? earningsAmount : 0,
                    'earnings.offlineEarnings': isOnline ? 0 : earningsAmount,
                    'earnings.totalConsultations': 1
                },
                $set: {
                    liveAvailabilityStatus: 'online_now',
                    lastActiveAt: new Date(),
                    currentConsultationId: null
                }
            })
        } catch (earningsErr) {
            console.error('Doctor earnings update error:', earningsErr.message)
        }

        res.json({ success: true, message: 'Consultation marked as completed', appointment })
    } catch (error) {
        console.error('completeAppointment error:', error)
        res.status(500).json({ success: false, message: 'Unable to complete consultation' })
    }
}

// PUT /api/doctor/appointments/:id/no-show
const markPatientNoShow = async (req, res) => {
    try {
        const appointment = await findMyAppointment(req, res)
        if (!appointment) return

        if (['Cancelled', 'Rejected', 'Completed'].includes(appointment.status)) {
            return res.status(400).json({ success: false, message: `Cannot mark a ${appointment.status.toLowerCase()} appointment as no-show` })
        }

        if (appointment.consultationType === 'online' && appointment.patientJoinedAt && !req.body?.note) {
            return res.status(400).json({
                success: false,
                message: 'Patient joined the video session. Please provide a note/reason to mark No-Show.'
            })
        }

        const note = req.body?.note || 'Patient did not attend scheduled consultation slot'
        await changeStatus(appointment, 'Patient No-Show', 'doctor', note, {
            actorId: req.doctorId,
            actorName: req.doctor.name,
            attendanceEvent: 'PATIENT_MARKED_NO_SHOW'
        })

        const when = formatSlot(appointment.date, appointment.time)
        await notifyPatient(
            appointment.userId,
            'Marked as missed',
            `Your appointment with ${req.doctor.name} on ${when} was marked as missed.`,
            appointment._id
        )

        res.json({ success: true, message: 'Patient marked as No-Show', appointment })
    } catch (error) {
        console.error('markPatientNoShow error:', error)
        res.status(500).json({ success: false, message: 'Unable to mark patient as no-show' })
    }
}

// PUT /api/doctor/appointments/:id/doctor-unavailable
const markDoctorUnavailable = async (req, res) => {
    try {
        const appointment = await findMyAppointment(req, res)
        if (!appointment) return

        if (['Cancelled', 'Rejected', 'Completed'].includes(appointment.status)) {
            return res.status(400).json({ success: false, message: `Cannot mark doctor unavailable for a ${appointment.status.toLowerCase()} appointment` })
        }

        const note = req.body?.note || 'Doctor / clinic was unavailable for this consultation slot'
        await changeStatus(appointment, 'Doctor/Clinic No-Show', 'doctor', note, {
            actorId: req.doctorId,
            actorName: req.doctor.name,
            attendanceEvent: 'DOCTOR_CLINIC_UNAVAILABLE'
        })

        const when = formatSlot(appointment.date, appointment.time)
        await notifyPatient(
            appointment.userId,
            'Doctor/Clinic Unavailable',
            `Dr. ${req.doctor.name} was unavailable for your appointment on ${when}. Full refund has been initiated or you may reschedule.`,
            appointment._id
        )

        res.json({ success: true, message: 'Doctor/clinic marked unavailable. Refund pending flagged for paid appointment.', appointment })
    } catch (error) {
        console.error('markDoctorUnavailable error:', error)
        res.status(500).json({ success: false, message: 'Unable to mark doctor unavailable' })
    }
}

// POST /api/doctor/appointments/:id/prescription
const createAppointmentPrescription = async (req, res) => {
    try {
        const appointment = await findMyAppointment(req, res)
        if (!appointment) return

        if (['Cancelled', 'Rejected'].includes(appointment.status)) {
            return res.status(400).json({ success: false, message: `Cannot issue a prescription for a ${appointment.status.toLowerCase()} appointment` })
        }

        const {
            diagnosis,
            medicines,
            testsRecommended,
            tests,
            advice,
            instructions,
            notes,
            safetyNotes
        } = req.body || {}

        if (!diagnosis && (!medicines || medicines.length === 0)) {
            return res.status(400).json({ success: false, message: 'Please provide at least a diagnosis or medicines for the prescription' })
        }

        const patient = await userModel.findById(appointment.userId).select('name')

        const formattedMedicines = Array.isArray(medicines)
            ? medicines.map(m => ({
                name: m.name || '',
                strength: m.strength || '',
                dosage: m.dosage || '',
                frequency: m.frequency || '',
                duration: m.duration || '',
                instructions: m.instructions || '',
                confidence: 'high',
                isUnclear: false
            }))
            : []

        const testsList = Array.isArray(testsRecommended)
            ? testsRecommended
            : (Array.isArray(tests) ? tests : [])

        const prescription = await patientPrescriptionModel.create({
            userId: appointment.userId,
            doctorId: req.doctorId,
            appointmentId: appointment._id,
            patientName: patient ? patient.name : '',
            doctorName: req.doctor.name,
            doctorSpeciality: req.doctor.speciality,
            prescriptionDate: new Date().toISOString().split('T')[0],
            diagnosis: diagnosis ? String(diagnosis).trim() : 'General Consultation',
            medicines: formattedMedicines,
            testsRecommended: testsList,
            advice: advice || instructions || '',
            safetyNotes: notes || safetyNotes || 'Verified clinical prescription issued by authorized doctor.',
            source: 'doctor_issued',
            isVerifiedByPatient: true
        })

        appointment.prescriptionId = prescription._id
        if (appointment.status !== 'Completed') {
            await changeStatus(appointment, 'Completed', 'doctor')
        }
        appointment.queueStatus = 'Done'
        if (!appointment.consultationEndedAt) {
            appointment.consultationEndedAt = new Date()
        }
        await appointment.save()

        await notifyPatient(
            appointment.userId,
            'Prescription issued',
            `Dr. ${req.doctor.name} has issued your digital prescription. You can view or download it from your dashboard.`,
            appointment._id
        )

        res.status(201).json({
            success: true,
            message: 'Prescription issued successfully',
            prescription,
            appointment
        })
    } catch (error) {
        console.error('createAppointmentPrescription error:', error)
        res.status(500).json({ success: false, message: 'Unable to issue prescription' })
    }
}

export {
    getDashboard,
    getAppointments,
    updateAppointmentStatus,
    rescheduleByDoctor,
    getQueue,
    updateQueueStatus,
    checkInPatient,
    startConsultation,
    completeAppointment,
    markPatientNoShow,
    markDoctorUnavailable,
    createAppointmentPrescription
}
