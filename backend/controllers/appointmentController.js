import crypto from 'crypto'
import appointmentModel from '../models/appointmentModel.js'
import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import patientPrescriptionModel from '../models/patientPrescriptionModel.js'
import { isValidId } from '../utils/validators.js'
import { isValidDate, isValidTime, getNow, timeToMinutes, minutesToTime } from '../utils/clinicTime.js'
import { checkBookingDate, isSlotOffered } from '../utils/slots.js'
import { makeSlotKey, canChangeStatus } from '../utils/appointmentRules.js'
import { changeStatus, moveAppointment } from '../utils/appointmentActions.js'
import { calculateQueue } from '../utils/queue.js'
import { ACTIVE_STATUSES } from '../utils/constants.js'
import { approvedDoctorFilter, resolveDoctorBookingStatus, isDoctorBookable } from '../utils/doctorHelpers.js'
import { notifyPatient, notifyDoctor, notifyAdmins, formatSlot } from '../utils/notify.js'
import { syncPastAppointments } from '../jobs/appointmentAttendanceJob.js'

// POST /api/appointment/book   body: { doctorId, date: "2026-11-05", time: "14:30", reason }
const bookAppointment = async (req, res) => {

    try {

        // userId comes from the login token (set by authUser), not from the request body
        const userId = req.userId
        const { doctorId, date, time, reason } = req.body || {}

        if (!doctorId || !date || !time) {
            return res.status(400).json({ success: false, message: 'Please provide all appointment details' })
        }

        if (!isValidId(doctorId)) {
            return res.status(400).json({ success: false, message: 'Invalid doctor' })
        }

        if (!isValidDate(date) || !isValidTime(time)) {
            return res.status(400).json({ success: false, message: 'Please choose a valid date and time' })
        }

        if (reason && String(reason).length > 300) {
            return res.status(400).json({ success: false, message: 'Reason is too long (maximum 300 characters)' })
        }

        // A blocked patient cannot book
        const patient = await userModel.findById(userId).select('name isBlocked')

        if (!patient || patient.isBlocked) {
            return res.status(403).json({ success: false, message: 'Your account is blocked. Please contact support' })
        }

        // The doctor must exist, have joined Prescripto, be approved, and consent to appointments
        const doctor = await doctorModel.findById(doctorId)

        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        const consultationType = (req.body?.consultationType === 'online') ? 'online' : 'offline'
        const eligibility = isDoctorBookable(doctor, consultationType)
        if (!eligibility.bookable) {
            const statusCode = (doctor.profileCategory === 'external_discovered' || doctor.hasJoinedPrescripto === false) ? 403 : 400
            return res.status(statusCode).json({ success: false, message: eligibility.reason })
        }

        const dateError = checkBookingDate(date)

        if (dateError) {
            return res.status(400).json({ success: false, message: dateError })
        }

        // The time must really be one of the doctor's slots
        if (!isSlotOffered(doctor, date, time)) {
            return res.status(400).json({ success: false, message: 'The doctor is not available at this time' })
        }

        // The patient cannot be in two places at the same time
        const patientBusy = await appointmentModel.findOne({
            userId,
            date,
            time,
            status: { $in: ACTIVE_STATUSES }
        })

        if (patientBusy) {
            return res.status(409).json({ success: false, message: 'You already have an appointment at this time' })
        }

        // One active appointment per doctor per day
        const sameDoctorToday = await appointmentModel.findOne({
            userId,
            doctorId,
            date,
            status: { $in: ACTIVE_STATUSES }
        })

        if (sameDoctorToday) {
            return res.status(409).json({ success: false, message: 'You already have an appointment with this doctor on this day' })
        }

        // Check that the slot is free. The unique slotKey index below is the real
        // protection if two patients press "book" at the same moment.
        const slotTaken = await appointmentModel.findOne({
            doctorId,
            date,
            time,
            status: { $nin: ['Cancelled', 'Rejected'] }
        })

        if (slotTaken) {
            return res.status(409).json({ success: false, message: 'This time slot is already booked. Please choose another' })
        }

        // The fee always comes from the doctor's record, never from the request
        const payAtClinicRequested = Boolean(req.body?.payAtClinic)

        const modes = doctor.consultationModes || {
            offline: { enabled: true, fee: doctor.fees || 500, allowPayAtClinic: true },
            online: { enabled: false, fee: doctor.fees || 500 }
        }

        if (consultationType === 'online') {
            const isOnlineApproved = modes.online && modes.online.enabled === true && modes.online.approvalStatus === 'approved'
            if (!isOnlineApproved) {
                return res.status(400).json({
                    success: false,
                    message: 'This doctor is not currently approved for online video consultations. Please book an in-person clinic visit or use the AI Health Assistant.'
                })
            }
        } else {
            if (modes.offline && modes.offline.enabled === false) {
                return res.status(400).json({ success: false, message: 'This doctor is not currently offering offline clinic visits' })
            }
        }

        const fee = consultationType === 'online'
            ? (Number(modes.online?.fee) || doctor.fees || 500)
            : (Number(modes.offline?.fee) || doctor.fees || 500)
        const commissionPercent = Number.isFinite(Number(doctor.platformCommissionPercent))
            ? Math.min(100, Math.max(0, Number(doctor.platformCommissionPercent)))
            : 10
        const platformCommissionAmount = Math.round(fee * (commissionPercent / 100))
        const doctorEarningsAmount = Math.max(0, fee - platformCommissionAmount)

        let isPayAtClinic = false
        if (consultationType === 'offline' && payAtClinicRequested) {
            if (modes.offline?.allowPayAtClinic === false) {
                return res.status(400).json({ success: false, message: 'Pay at clinic is not available for this doctor' })
            }
            isPayAtClinic = true
        }

        const convenienceFee = isPayAtClinic ? 0 : Math.max(25, Math.round(fee * 0.05))
        const totalAmount = fee + convenienceFee

        const videoRoomId = consultationType === 'online' ? ('room_' + crypto.randomBytes(12).toString('hex')) : undefined
        const videoRoomToken = consultationType === 'online' ? crypto.randomBytes(16).toString('hex') : undefined

        let clinicAddress = ''
        if (consultationType === 'offline') {
            if (doctor.clinicAddress) {
                clinicAddress = doctor.clinicAddress
            } else if (doctor.address) {
                const l1 = doctor.address.line1 || ''
                const l2 = doctor.address.line2 || ''
                clinicAddress = [l1, l2].filter(Boolean).join(', ')
            }
        }

        let appointment

        try {
            appointment = await appointmentModel.create({
                userId,
                doctorId,
                date,
                time,
                reason: reason ? String(reason).trim() : '',
                amount: totalAmount,
                consultationType,
                consultationFee: fee,
                convenienceFee,
                doctorEarningsAmount,
                platformCommissionAmount,
                clinicAddress: consultationType === 'offline' ? clinicAddress : undefined,
                videoRoomId,
                videoRoomToken,
                payAtClinic: isPayAtClinic,
                paymentStatus: isPayAtClinic ? 'Pay at Clinic' : 'Unpaid',
                slotKey: makeSlotKey(doctorId, date, time)
            })
        } catch (error) {
            if (error.code === 11000) {
                return res.status(409).json({ success: false, message: 'This time slot was just booked by someone else. Please choose another' })
            }
            throw error
        }

        const when = formatSlot(date, time)
        const modeLabel = consultationType === 'online' ? 'Online Video Consultation' : 'Clinic Visit'

        await notifyDoctor(doctorId, 'New appointment request', `${patient.name} requested an ${modeLabel} on ${when}.`, appointment._id)
        await notifyPatient(userId, 'Appointment requested', `Your ${modeLabel} request for ${doctor.name} on ${when} was sent. You will be notified when the doctor confirms.`, appointment._id)

        res.status(201).json({
            success: true,
            message: 'Appointment requested. The doctor will confirm it soon.',
            appointment
        })

    } catch (error) {

        console.log(error)

        res.status(500).json({ success: false, message: 'Unable to book appointment' })
    }
}


// GET /api/appointment/my-appointments
const getUserAppointments = async (req, res) => {
    try {
        await syncPastAppointments({ userId: req.userId })

        const appointments = await appointmentModel
            .find({ userId: req.userId })
            .populate({
                path: 'doctorId',
                select: 'name speciality image fees degree address slotDuration hospitalId consultationModes',
                populate: { path: 'hospitalId', select: 'name type line1 city state phone' }
            })
            .populate('prescriptionId')
            .sort({ createdAt: -1 })

        res.json({ success: true, appointments })
    } catch (error) {
        console.log(error)

        res.status(500).json({ success: false, message: 'Unable to load appointments' })
    }
}


// Finds one appointment that belongs to the logged-in patient
const findMyAppointment = async (req, res, appointmentId) => {

    if (!isValidId(appointmentId)) {
        res.status(400).json({ success: false, message: 'Invalid appointment' })
        return null
    }

    const appointment = await appointmentModel.findOne({ _id: appointmentId, userId: req.userId })

    if (!appointment) {
        res.status(404).json({ success: false, message: 'Appointment not found' })
        return null
    }

    return appointment
}


// PUT /api/appointment/cancel   body: { appointmentId }
const cancelAppointment = async (req, res) => {
    try {
        const appointment = await findMyAppointment(req, res, req.body?.appointmentId)

        if (!appointment) return

        if (appointment.status === 'Cancelled') {
            return res.status(400).json({ success: false, message: 'Appointment is already cancelled' })
        }

        if (!canChangeStatus('patient', appointment.status, 'Cancelled')) {
            return res.status(400).json({
                success: false,
                message: `A ${appointment.status.toLowerCase()} appointment cannot be cancelled`
            })
        }

        await changeStatus(appointment, 'Cancelled', 'patient')

        const patient = await userModel.findById(req.userId).select('name')

        await notifyDoctor(
            appointment.doctorId,
            'Appointment cancelled by patient',
            `${patient ? patient.name : 'A patient'} cancelled the appointment on ${formatSlot(appointment.date, appointment.time)}.`,
            appointment._id
        )

        res.json({ success: true, message: 'Appointment cancelled successfully' })

    } catch (error) {
        console.log(error)

        res.status(500).json({ success: false, message: 'Unable to cancel appointment' })
    }
}


// PUT /api/appointment/reschedule   body: { appointmentId, date, time }
const rescheduleAppointment = async (req, res) => {
    try {
        const { appointmentId, date, time } = req.body || {}

        if (!isValidDate(date) || !isValidTime(time)) {
            return res.status(400).json({ success: false, message: 'Please choose a valid date and time' })
        }

        const appointment = await findMyAppointment(req, res, appointmentId)

        if (!appointment) return

        const doctor = await doctorModel.findOne({ _id: appointment.doctorId, ...approvedDoctorFilter })

        if (!doctor || !doctor.available || resolveDoctorBookingStatus(doctor) !== 'accepting') {
            return res.status(400).json({ success: false, message: 'This doctor is not accepting appointments right now' })
        }

        const oldSlot = formatSlot(appointment.date, appointment.time)

        const result = await moveAppointment(appointment, doctor, date, time, 'patient')

        if (!result.ok) {
            return res.status(result.status).json({ success: false, message: result.message })
        }

        const patient = await userModel.findById(req.userId).select('name')

        await notifyDoctor(
            doctor._id,
            'Appointment rescheduled by patient',
            `${patient ? patient.name : 'A patient'} moved the appointment from ${oldSlot} to ${formatSlot(date, time)}. Please confirm the new time.`,
            appointment._id
        )

        res.json({ success: true, message: 'Appointment rescheduled. The doctor needs to confirm the new time.', appointment })

    } catch (error) {
        console.log(error)

        res.status(500).json({ success: false, message: 'Unable to reschedule appointment' })
    }
}


// GET /api/appointment/queue/:appointmentId
// Where the patient is in today's queue and the estimated waiting time
const getAppointmentQueue = async (req, res) => {
    try {
        const appointment = await findMyAppointment(req, res, req.params.appointmentId)

        if (!appointment) return

        if (appointment.date !== getNow().date || appointment.status !== 'Confirmed') {
            return res.json({ success: true, inQueue: false })
        }

        const doctor = await doctorModel.findById(appointment.doctorId).select('slotDuration')

        const todays = await appointmentModel.find({
            doctorId: appointment.doctorId,
            date: appointment.date,
            status: { $in: ['Confirmed', 'Completed'] }
        })

        const queue = calculateQueue(todays, appointment._id, doctor ? doctor.slotDuration : 30)

        res.json({ success: true, inQueue: !!queue, queue })

    } catch (error) {
        console.log(error)

        res.status(500).json({ success: false, message: 'Unable to load the queue' })
    }
}


// Video Signaling Store (in-memory)
const videoSignalsStore = new Map()

// Helper to authenticate appointment participant (patient or doctor)
const getParticipantAppointment = async (req, res, appointmentId) => {
    if (!isValidId(appointmentId)) {
        res.status(400).json({ success: false, message: 'Invalid appointment ID' })
        return null
    }

    const appointment = await appointmentModel.findById(appointmentId)
        .populate('doctorId', 'name speciality image consultationModes address')
        .populate('userId', 'name email phone image')

    if (!appointment) {
        res.status(404).json({ success: false, message: 'Appointment not found' })
        return null
    }

    const participantId = req.participant?.id || req.userId || req.doctorId
    const isDoctor = String(appointment.doctorId?._id || appointment.doctorId) === String(participantId)
    const isPatient = String(appointment.userId?._id || appointment.userId) === String(participantId)

    if (!isDoctor && !isPatient) {
        res.status(403).json({ success: false, message: 'Unauthorized: you are not a participant in this consultation' })
        return null
    }

    return { appointment, isDoctor, isPatient, participantRole: isDoctor ? 'doctor' : 'patient' }
}

// GET /api/appointment/video/access/:appointmentId
const validateVideoRoomAccess = async (req, res) => {
    try {
        const result = await getParticipantAppointment(req, res, req.params.appointmentId)
        if (!result) return

        const { appointment, participantRole, isDoctor } = result

        if (appointment.consultationType !== 'online') {
            return res.status(400).json({
                success: false,
                message: 'This appointment is scheduled as an offline clinic visit. Video consultation is not enabled.'
            })
        }

        if (['Cancelled', 'Rejected'].includes(appointment.status)) {
            return res.status(403).json({
                success: false,
                message: `Video call cannot be joined because this appointment is ${appointment.status.toLowerCase()}.`
            })
        }

        // Strict Payment Gating: Paid consultations must be verified before unlocking room
        const fee = Number(appointment.consultationFee ?? appointment.amount ?? 0)
        const isPaid = appointment.paymentStatus === 'Paid' || appointment.isPaid === true
        if (fee > 0 && !isPaid) {
            return res.status(402).json({
                success: false,
                paymentRequired: true,
                consultationFee: fee,
                paymentStatus: appointment.paymentStatus || 'Unpaid',
                message: 'Payment required: Please complete your online consultation fee payment before joining the video room.'
            })
        }

        // Joining window check for scheduled consultations (instant consultations have isInstant: true)
        const clinicNow = getNow()
        const todayDate = clinicNow.date
        const nowMinutes = clinicNow.minutes

        if (!appointment.isInstant) {
            if (appointment.date > todayDate) {
                return res.status(403).json({
                    success: false,
                    notStarted: true,
                    appointmentDate: appointment.date,
                    appointmentTime: appointment.time,
                    message: `This consultation is scheduled for ${appointment.date} at ${appointment.time}. The video room opens 15 minutes before your scheduled appointment.`
                })
            }

            if (appointment.date === todayDate && appointment.time) {
                const slotStartMinutes = timeToMinutes(appointment.time)
                const windowStartMinutes = slotStartMinutes - 15
                if (nowMinutes < windowStartMinutes) {
                    return res.status(403).json({
                        success: false,
                        notStarted: true,
                        appointmentDate: appointment.date,
                        appointmentTime: appointment.time,
                        message: `The video consultation room will open at ${minutesToTime(windowStartMinutes)} (15 minutes prior to your scheduled ${appointment.time} slot).`
                    })
                }
            }
        }

        if (isDoctor) {
            appointment.doctorJoinedAt = appointment.doctorJoinedAt || new Date()
            if (!appointment.consultationStartedAt) {
                appointment.consultationStartedAt = new Date()
                if (appointment.queueStatus === 'Waiting' || !appointment.queueStatus) {
                    appointment.queueStatus = 'In consultation'
                }
            }
            if (appointment.status === 'Confirmed' || appointment.status === 'Waiting for Doctor') {
                appointment.status = 'In Progress'
            }
        } else if (participantRole === 'patient') {
            appointment.patientJoinedAt = appointment.patientJoinedAt || new Date()
            if (!appointment.doctorJoinedAt && (appointment.status === 'Confirmed' || appointment.status === 'Upcoming')) {
                appointment.status = 'Waiting for Doctor'
            }
        }

        if (appointment.doctorJoinedAt && appointment.patientJoinedAt) {
            appointment.videoCallConnected = true
            appointment.status = 'In Progress'
        }
        await appointment.save()

        // Doctor presence & grace period evaluation
        let doctorGracePeriodExpired = false
        let minutesPastSlot = 0
        if (appointment.date === todayDate && appointment.time) {
            const slotStart = timeToMinutes(appointment.time)
            minutesPastSlot = nowMinutes - slotStart
            if (minutesPastSlot >= 5 && !appointment.doctorJoinedAt) {
                doctorGracePeriodExpired = true
            }
        }

        res.json({
            success: true,
            appointmentId: appointment._id,
            roomId: appointment.videoRoomId,
            role: participantRole,
            consultationType: appointment.consultationType,
            status: appointment.status,
            queueStatus: appointment.queueStatus,
            doctorJoined: Boolean(appointment.doctorJoinedAt),
            doctorJoinedAt: appointment.doctorJoinedAt,
            patientJoined: Boolean(appointment.patientJoinedAt),
            patientJoinedAt: appointment.patientJoinedAt,
            videoCallConnected: Boolean(appointment.videoCallConnected),
            appointmentDate: appointment.date,
            appointmentTime: appointment.time,
            consultationFee: fee,
            paymentStatus: appointment.paymentStatus,
            isPaid,
            doctorGracePeriodExpired,
            minutesPastSlot,
            doctor: {
                id: appointment.doctorId?._id,
                name: appointment.doctorId?.name,
                speciality: appointment.doctorId?.speciality,
                image: appointment.doctorId?.image
            },
            patient: {
                id: appointment.userId?._id,
                name: appointment.userId?.name,
                image: appointment.userId?.image
            },
            consultationStartedAt: appointment.consultationStartedAt,
            consultationEndedAt: appointment.consultationEndedAt
        })
    } catch (error) {
        console.error('validateVideoRoomAccess error:', error)
        res.status(500).json({ success: false, message: 'Unable to validate video consultation access' })
    }
}

// POST /api/appointment/video/signal/:appointmentId
const sendVideoSignal = async (req, res) => {
    try {
        const result = await getParticipantAppointment(req, res, req.params.appointmentId)
        if (!result) return

        const { appointment, participantRole } = result
        if (appointment.consultationType !== 'online') {
            return res.status(400).json({ success: false, message: 'Not an online appointment' })
        }

        const { signal } = req.body || {}
        if (!signal) {
            return res.status(400).json({ success: false, message: 'Signal data is required' })
        }

        const key = String(appointment._id)
        if (!videoSignalsStore.has(key)) {
            videoSignalsStore.set(key, [])
        }

        const list = videoSignalsStore.get(key)
        const participantId = req.participant?.id || req.userId || req.doctorId

        list.push({
            id: crypto.randomUUID ? crypto.randomUUID() : ('sig_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7)),
            senderId: String(participantId),
            senderRole: participantRole,
            signal,
            timestamp: Date.now()
        })

        const fiveMinAgo = Date.now() - 5 * 60 * 1000
        const filtered = list.filter(s => s.timestamp >= fiveMinAgo)
        if (filtered.length > 50) filtered.splice(0, filtered.length - 50)
        videoSignalsStore.set(key, filtered)

        res.json({ success: true, message: 'Signal transmitted' })
    } catch (error) {
        console.error('sendVideoSignal error:', error)
        res.status(500).json({ success: false, message: 'Failed to send video signal' })
    }
}

// GET /api/appointment/video/signal/:appointmentId
const getVideoSignals = async (req, res) => {
    try {
        const result = await getParticipantAppointment(req, res, req.params.appointmentId)
        if (!result) return

        const { appointment } = result
        const participantId = String(req.participant?.id || req.userId || req.doctorId)
        const since = Number(req.query.since) || 0

        const key = String(appointment._id)
        const list = videoSignalsStore.get(key) || []

        const pending = list.filter(s => s.senderId !== participantId && s.timestamp > since)

        res.json({
            success: true,
            signals: pending,
            latestTimestamp: pending.length ? Math.max(...pending.map(s => s.timestamp)) : since
        })
    } catch (error) {
        console.error('getVideoSignals error:', error)
        res.status(500).json({ success: false, message: 'Failed to retrieve video signals' })
    }
}

// POST /api/appointment/video/end/:appointmentId
const endVideoCall = async (req, res) => {
    try {
        const result = await getParticipantAppointment(req, res, req.params.appointmentId)
        if (!result) return

        const { appointment, isDoctor } = result
        appointment.consultationEndedAt = new Date()

        if (isDoctor && appointment.queueStatus === 'In consultation') {
            appointment.queueStatus = 'Done'
        }
        await appointment.save()

        videoSignalsStore.delete(String(appointment._id))

        res.json({ success: true, message: 'Video call ended successfully', appointment })
    } catch (error) {
        console.error('endVideoCall error:', error)
        res.status(500).json({ success: false, message: 'Failed to end video call' })
    }
}

// POST /api/appointment/doctor-no-show-escalate
// Allows patient to report doctor absence when scheduled time + grace period has elapsed without doctor joining
const escalateDoctorNoShow = async (req, res) => {
    try {
        const { appointmentId, reason } = req.body || {}
        if (!appointmentId || !isValidId(appointmentId)) {
            return res.status(400).json({ success: false, message: 'Invalid appointment ID' })
        }

        const participantId = req.userId || req.participant?.id
        const appointment = await appointmentModel.findOne({
            _id: appointmentId,
            userId: participantId
        }).populate('doctorId', 'name speciality fees consultationModes')
          .populate('userId', 'name email phone')

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' })
        }

        if (appointment.consultationType !== 'online') {
            return res.status(400).json({ success: false, message: 'Only online video consultations can be escalated for doctor no-show' })
        }

        if (appointment.doctorJoinedAt) {
            return res.status(400).json({ success: false, message: 'Doctor has already joined this consultation.' })
        }

        const previousStatus = appointment.status
        appointment.status = 'Doctor/Clinic No-Show'
        appointment.attendanceStatus = 'doctor_no_show'
        appointment.unresolvedFlag = true
        appointment.unresolvedFlagAt = new Date()

        appointment.dispute = {
            isDisputed: true,
            reportedBy: 'patient',
            reportedAt: new Date(),
            issueType: 'doctor_unavailable',
            patientComment: reason || `Doctor did not join scheduled online consultation (${appointment.date} at ${appointment.time}) within grace period.`,
            resolutionStatus: 'pending'
        }

        if (!Array.isArray(appointment.statusHistory)) {
            appointment.statusHistory = []
        }

        appointment.statusHistory.push({
            previousStatus,
            newStatus: 'Doctor/Clinic No-Show',
            changedBy: {
                role: 'patient',
                id: appointment.userId?._id || participantId,
                name: appointment.userId?.name || 'Patient'
            },
            changedAt: new Date(),
            reason: reason || 'Patient escalated doctor no-show after waiting past grace period.',
            attendanceEvent: 'DOCTOR_NO_SHOW_ESCALATED'
        })

        await appointment.save()

        const doctorName = appointment.doctorId?.name || 'Doctor'
        const patientName = appointment.userId?.name || 'Patient'

        await notifyAdmins(
            `Escalation: Doctor No-Show for ${doctorName}`,
            `Patient ${patientName} waited for online video consultation (${appointment.date} at ${appointment.time}) but Dr. ${doctorName} did not join. Appointment ID: ${appointment._id}. Amount: ₹${appointment.consultationFee || appointment.amount}. Payment: ${appointment.paymentStatus}. Action required: Review / Reschedule / Refund.`
        )

        res.json({
            success: true,
            message: 'Doctor no-show recorded and escalated to Administration. You can reschedule your consultation or request a full refund.',
            appointment
        })
    } catch (error) {
        console.error('escalateDoctorNoShow error:', error)
        res.status(500).json({ success: false, message: 'Failed to record doctor no-show escalation' })
    }
}

// GET /api/appointment/prescription/:appointmentId
const getAppointmentPrescription = async (req, res) => {
    try {
        const result = await getParticipantAppointment(req, res, req.params.appointmentId)
        if (!result) return

        const { appointment } = result
        const prescription = await patientPrescriptionModel.findOne({
            $or: [
                { appointmentId: appointment._id },
                { _id: appointment.prescriptionId }
            ]
        })

        if (!prescription) {
            return res.status(404).json({ success: false, message: 'Prescription not found for this appointment' })
        }

        res.json({ success: true, prescription, appointment })
    } catch (error) {
        console.error('getAppointmentPrescription error:', error)
        res.status(500).json({ success: false, message: 'Failed to fetch prescription' })
    }
}

// POST /api/appointment/report-issue
// Allows patient to report attendance dispute or issue if scheduled time has passed
const reportAppointmentIssue = async (req, res) => {
    try {
        const { appointmentId, issueType, comment } = req.body || {}

        if (!isValidId(appointmentId)) {
            return res.status(400).json({ success: false, message: 'Invalid appointment ID' })
        }

        const validIssueTypes = [
            'attended_consultation',
            'did_not_attend',
            'doctor_unavailable',
            'clinic_closed',
            'online_not_connected',
            'other'
        ]

        if (!issueType || !validIssueTypes.includes(issueType)) {
            return res.status(400).json({
                success: false,
                message: 'Please select a valid issue type.'
            })
        }

        const appointment = await appointmentModel.findOne({
            _id: appointmentId,
            userId: req.userId
        }).populate('doctorId', 'name speciality')

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' })
        }

        const patient = await userModel.findById(req.userId).select('name email')

        const previousStatus = appointment.status
        appointment.status = 'Disputed'
        appointment.dispute = {
            isDisputed: true,
            reportedBy: 'patient',
            reportedAt: new Date(),
            issueType,
            patientComment: comment ? String(comment).trim().slice(0, 500) : '',
            resolutionStatus: 'pending'
        }

        if (!Array.isArray(appointment.statusHistory)) {
            appointment.statusHistory = []
        }

        const labelMap = {
            attended_consultation: 'I attended the consultation',
            did_not_attend: 'I did not attend',
            doctor_unavailable: 'The doctor was unavailable',
            clinic_closed: 'The clinic was closed',
            online_not_connected: 'My online consultation did not connect',
            other: 'Other issue reported'
        }

        appointment.statusHistory.push({
            previousStatus,
            newStatus: 'Disputed',
            changedBy: {
                role: 'patient',
                id: req.userId,
                name: patient?.name || 'Patient'
            },
            changedAt: new Date(),
            reason: comment ? String(comment).trim().slice(0, 500) : labelMap[issueType],
            attendanceEvent: 'PATIENT_REPORTED_ISSUE'
        })

        await appointment.save()

        res.json({
            success: true,
            message: 'Your report has been submitted for review. Prescripto administration will investigate.',
            appointment
        })
    } catch (error) {
        console.error('reportAppointmentIssue error:', error)
        res.status(500).json({ success: false, message: 'Unable to submit issue report' })
    }
}

// ---------------------------------------------------------------------------
// INSTANT ONLINE CONSULTATION (CONSULT NOW)
// ---------------------------------------------------------------------------

// POST /api/appointment/instant-request
// Patient requests immediate consultation with an "Online Now" doctor
const requestInstantConsultation = async (req, res) => {
    try {
        const userId = req.userId
        const { doctorId, reason, chiefComplaint, preferredLanguage = 'English' } = req.body || {}
        const finalReason = chiefComplaint || reason || 'Instant Online Consultation'

        if (!doctorId || !isValidId(doctorId)) {
            return res.status(400).json({ success: false, message: 'Please select a valid doctor' })
        }

        const patient = await userModel.findById(userId).select('name phone isBlocked email')
        if (!patient || patient.isBlocked) {
            return res.status(403).json({ success: false, message: 'Your account is blocked. Please contact support' })
        }

        const doctor = await doctorModel.findOne({ _id: doctorId, ...approvedDoctorFilter })
        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        if (!doctor.available || resolveDoctorBookingStatus(doctor) !== 'accepting') {
            return res.status(400).json({ success: false, message: 'This doctor is not accepting appointments right now' })
        }

        const onlineMode = doctor.consultationModes?.online
        const isOnlineApproved = onlineMode && onlineMode.enabled === true && onlineMode.approvalStatus === 'approved'
        if (!isOnlineApproved) {
            return res.status(400).json({
                success: false,
                message: 'This doctor is not approved for online video consultations.'
            })
        }

        if (doctor.liveAvailabilityStatus !== 'online_now') {
            return res.status(400).json({
                success: false,
                message: `Dr. ${doctor.name} is currently ${doctor.liveAvailabilityStatus === 'busy' ? 'busy in another consultation' : 'offline'}. Please book a scheduled slot or select another online doctor.`
            })
        }

        // Check if there is already an active pending request from this patient to this doctor
        const existingPending = await appointmentModel.findOne({
            userId,
            doctorId,
            isInstant: true,
            instantRequestStatus: 'pending',
            instantRequestExpiresAt: { $gt: new Date() }
        })

        if (existingPending) {
            return res.json({
                success: true,
                message: 'Consultation request is already pending doctor response',
                appointmentId: existingPending._id,
                expiresAt: existingPending.instantRequestExpiresAt
            })
        }

        const now = new Date()
        const dateStr = now.toISOString().slice(0, 10)
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
        const fee = Number(onlineMode.fee) || doctor.fees || 500
        const commissionPercent = Number.isFinite(Number(doctor.platformCommissionPercent))
            ? Math.min(100, Math.max(0, Number(doctor.platformCommissionPercent)))
            : 10
        const platformCommissionAmount = Math.round(fee * (commissionPercent / 100))
        const doctorEarningsAmount = Math.max(0, fee - platformCommissionAmount)
        const convenienceFee = Math.max(25, Math.round(fee * 0.05))
        const totalAmount = fee + convenienceFee

        const videoRoomId = 'instant_room_' + crypto.randomBytes(12).toString('hex')
        const videoRoomToken = crypto.randomBytes(16).toString('hex')
        const expiresAt = new Date(Date.now() + 60 * 1000) // 60 seconds timeout

        // Create the instant consultation appointment
        const appointment = await appointmentModel.create({
            userId,
            doctorId,
            date: dateStr,
            time: timeStr,
            reason: finalReason,
            chiefComplaint: finalReason,
            amount: totalAmount,
            consultationType: 'online',
            consultationFee: fee,
            convenienceFee,
            paymentStatus: 'Paid',
            isPaid: true,
            payAtClinic: false,
            videoRoomId,
            videoRoomToken,
            isInstant: true,
            instantRequestStatus: 'pending',
            instantRequestExpiresAt: expiresAt,
            preferredLanguage: String(preferredLanguage || 'English'),
            doctorEarningsAmount,
            platformCommissionAmount,
            status: 'Request Pending',
            attendanceStatus: 'unconfirmed',
            slotKey: `instant_${doctorId}_${Date.now()}`
        })

        // Temporarily mark doctor as busy
        await doctorModel.findByIdAndUpdate(doctorId, {
            liveAvailabilityStatus: 'busy',
            currentConsultationId: appointment._id
        })

        await notifyDoctor(
            doctorId,
            'Incoming Instant Consultation Request',
            `${patient.name} is requesting an immediate video consultation. Respond within 60 seconds.`,
            appointment._id
        )

        return res.status(201).json({
            success: true,
            message: 'Instant consultation requested. Waiting for doctor to accept...',
            appointmentId: appointment._id,
            expiresAt,
            doctorName: doctor.name,
            fee,
            status: 'Request Pending',
            instantRequestStatus: 'pending'
        })
    } catch (error) {
        console.error('requestInstantConsultation error:', error)
        return res.status(500).json({ success: false, message: 'Unable to request instant consultation' })
    }
}

// GET /api/appointment/instant-status/:appointmentId
// Poll status of instant consultation request (Patient & Doctor)
const getInstantConsultationStatus = async (req, res) => {
    try {
        const { appointmentId } = req.params

        if (!isValidId(appointmentId)) {
            return res.status(400).json({ success: false, message: 'Invalid appointment ID' })
        }

        const appointment = await appointmentModel.findById(appointmentId)
            .populate('doctorId', 'name speciality image consultationModes liveAvailabilityStatus')
            .populate('userId', 'name phone image')

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' })
        }

        // Auto-expire if pending and timer exceeded
        if (appointment.isInstant && appointment.instantRequestStatus === 'pending') {
            if (new Date() > new Date(appointment.instantRequestExpiresAt)) {
                appointment.instantRequestStatus = 'expired'
                appointment.status = 'Cancelled'
                await appointment.save()

                // Free the doctor back to online_now if still set to busy for this request
                await doctorModel.findOneAndUpdate(
                    { _id: appointment.doctorId?._id || appointment.doctorId, currentConsultationId: appointment._id },
                    { liveAvailabilityStatus: 'online_now', currentConsultationId: null }
                )
            }
        }

        return res.json({
            success: true,
            isInstant: Boolean(appointment.isInstant),
            instantRequestStatus: appointment.instantRequestStatus,
            status: appointment.status,
            attendanceStatus: appointment.attendanceStatus,
            expiresAt: appointment.instantRequestExpiresAt,
            rejectionReason: appointment.instantRequestRejectedReason,
            videoRoomId: appointment.videoRoomId,
            videoRoomToken: appointment.videoRoomToken,
            videoRoomUrl: appointment.instantRequestStatus === 'accepted' ? `/consultation/video/${appointment._id}` : null,
            appointment
        })
    } catch (error) {
        console.error('getInstantConsultationStatus error:', error)
        return res.status(500).json({ success: false, message: 'Unable to retrieve status' })
    }
}

// GET /api/doctor/instant-requests
// Doctor fetches active pending instant requests
const getDoctorInstantRequests = async (req, res) => {
    try {
        const doctorId = req.doctorId

        // Auto-expire past requests
        await appointmentModel.updateMany(
            {
                doctorId,
                isInstant: true,
                instantRequestStatus: 'pending',
                instantRequestExpiresAt: { $lt: new Date() }
            },
            {
                $set: { instantRequestStatus: 'expired', status: 'Cancelled' }
            }
        )

        const requests = await appointmentModel.find({
            doctorId,
            isInstant: true,
            instantRequestStatus: 'pending',
            instantRequestExpiresAt: { $gt: new Date() }
        }).populate('userId', 'name phone image')

        return res.json({
            success: true,
            requests
        })
    } catch (error) {
        console.error('getDoctorInstantRequests error:', error)
        return res.status(500).json({ success: false, message: 'Unable to load instant requests' })
    }
}

// PUT /api/doctor/instant-respond/:appointmentId
// Doctor accepts or declines the instant consultation
const respondInstantConsultation = async (req, res) => {
    try {
        const doctorId = req.doctorId
        const { appointmentId } = req.params
        const { action, rejectionReason } = req.body || {}

        if (!isValidId(appointmentId)) {
            return res.status(400).json({ success: false, message: 'Invalid appointment ID' })
        }

        if (!['accept', 'reject'].includes(action)) {
            return res.status(400).json({ success: false, message: 'Action must be accept or reject' })
        }

        const appointment = await appointmentModel.findOne({
            _id: appointmentId,
            doctorId,
            isInstant: true
        }).populate('userId', 'name email phone')

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Instant consultation request not found' })
        }

        if (appointment.instantRequestStatus !== 'pending') {
            return res.status(400).json({
                success: false,
                message: `Request is already ${appointment.instantRequestStatus}`
            })
        }

        if (new Date() > new Date(appointment.instantRequestExpiresAt)) {
            appointment.instantRequestStatus = 'expired'
            appointment.status = 'Cancelled'
            await appointment.save()

            await doctorModel.findByIdAndUpdate(doctorId, {
                liveAvailabilityStatus: 'online_now',
                currentConsultationId: null
            })

            return res.status(400).json({ success: false, message: 'This consultation request has expired' })
        }

        if (action === 'accept') {
            appointment.instantRequestStatus = 'accepted'
            appointment.status = 'In Progress'
            appointment.attendanceStatus = 'in_progress'
            if (!Array.isArray(appointment.statusHistory)) {
                appointment.statusHistory = []
            }
            appointment.statusHistory.push({
                previousStatus: 'Request Pending',
                newStatus: 'In Progress',
                changedBy: { role: 'doctor', id: doctorId, name: req.doctor?.name || 'Doctor' },
                changedAt: new Date(),
                reason: 'Doctor accepted instant video consultation',
                attendanceEvent: 'CONSULTATION_STARTED'
            })
            await appointment.save()

            await doctorModel.findByIdAndUpdate(doctorId, {
                liveAvailabilityStatus: 'busy',
                currentConsultationId: appointment._id
            })

            await notifyPatient(
                appointment.userId?._id || appointment.userId,
                'Doctor Accepted Video Consultation',
                `Dr. ${req.doctor?.name || 'Doctor'} has accepted your consultation! Joining the video room now...`,
                appointment._id
            )

            return res.json({
                success: true,
                message: 'Consultation accepted',
                instantRequestStatus: 'accepted',
                videoRoomUrl: `/consultation/video/${appointment._id}`,
                appointment
            })
        } else {
            appointment.instantRequestStatus = 'rejected'
            appointment.instantRequestRejectedReason = rejectionReason ? String(rejectionReason).trim() : 'Doctor is currently unavailable'
            appointment.status = 'Rejected'
            if (!Array.isArray(appointment.statusHistory)) {
                appointment.statusHistory = []
            }
            appointment.statusHistory.push({
                previousStatus: 'Request Pending',
                newStatus: 'Rejected',
                changedBy: { role: 'doctor', id: doctorId, name: req.doctor?.name || 'Doctor' },
                changedAt: new Date(),
                reason: appointment.instantRequestRejectedReason,
                attendanceEvent: 'DOCTOR_REJECTED'
            })
            await appointment.save()

            await doctorModel.findByIdAndUpdate(doctorId, {
                liveAvailabilityStatus: 'online_now',
                currentConsultationId: null
            })

            await notifyPatient(
                appointment.userId?._id || appointment.userId,
                'Consultation Request Declined',
                `Dr. ${req.doctor?.name || 'Doctor'} could not take the consultation at this moment. You may choose another doctor.`,
                appointment._id
            )

            return res.json({
                success: true,
                message: 'Consultation declined',
                instantRequestStatus: 'rejected',
                appointment
            })
        }
    } catch (error) {
        console.error('respondInstantConsultation error:', error)
        return res.status(500).json({ success: false, message: 'Unable to respond to instant consultation' })
    }
}

export {
    bookAppointment,
    getUserAppointments,
    cancelAppointment,
    rescheduleAppointment,
    getAppointmentQueue,
    validateVideoRoomAccess,
    sendVideoSignal,
    getVideoSignals,
    endVideoCall,
    getAppointmentPrescription,
    reportAppointmentIssue,
    escalateDoctorNoShow,
    requestInstantConsultation,
    getInstantConsultationStatus,
    getDoctorInstantRequests,
    respondInstantConsultation
}
