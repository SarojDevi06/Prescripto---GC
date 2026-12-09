import doctorModel from '../models/doctorModel.js'
import hospitalModel from '../models/hospitalModel.js'
import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'
import contactModel from '../models/contactModel.js'
import specialtyModel from '../models/specialtyModel.js'
import auditLogModel from '../models/auditLogModel.js'
import aiConsultationModel from '../models/aiConsultationModel.js'
import doctorClaimModel from '../models/doctorClaimModel.js'
import externalSyncLogModel from '../models/externalSyncLogModel.js'
import doctorSalaryPayoutModel from '../models/doctorSalaryPayoutModel.js'
import { syncExternalDoctors, getExternalRegistryIntegrationStatus } from '../services/externalDoctorSyncService.js'
import { testAbdmConnection } from '../services/abdmHprService.js'
import { verifyDoctorWithNmc } from '../services/nmcVerificationService.js'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import {
    isValidId,
    isValidEmail,
    isValidPassword,
    isValidPhone
} from '../utils/validators.js'
import { canChangeStatus } from '../utils/appointmentRules.js'
import { changeStatus } from '../utils/appointmentActions.js'
import {
    ACTIVE_STATUSES,
    HOSPITAL_TYPES,
    VERIFICATION_STATUSES,
    BOOKING_AVAILABILITY_STATES,
    ALLOWED_SLOT_DURATIONS,
    normalizeSpecialtyName
} from '../utils/constants.js'
import { escapeRegex, getPagination } from '../utils/pagination.js'
import { hospitalFields, getReliabilityMap, toDoctorResponse } from '../utils/doctorHelpers.js'
import { notifyDoctorByEmail, notifyPatient, notifyDoctor, formatSlot } from '../utils/notify.js'
import { buildCitySearchRegex, isValidCoordinates, parseExperienceYears } from '../utils/geoHelpers.js'
import { isValidTime, timeToMinutes } from '../utils/clinicTime.js'
import { defaultAvailability } from '../utils/slots.js'
import { logAudit } from '../utils/auditLogger.js'
import { parseCsvText, parseListField } from '../utils/csvParser.js'
import { syncPastAppointments } from '../jobs/appointmentAttendanceJob.js'
import {
    addHospital,
    createHospital,
    updateHospital,
    deleteHospital,
    validateHospitalFields
} from './hospitalController.js'

// All these routes are protected by authAdmin (see adminRoute.js)

const sendServerError = (res, error, message) => {
    console.log(error)
    res.status(500).json({ success: false, message })
}

const sendInvalidId = (res, what) => {
    res.status(400).json({ success: false, message: `Invalid ${what}` })
}


// =============================================================
// DOCTORS
// =============================================================

// GET /api/admin/doctors?status=pending&verificationStatus=Verified&search=sarah&page=1
const listDoctors = async (req, res) => {
    try {
        const { status, verificationStatus, search } = req.query
        const { page, limit, skip } = getPagination(req.query)

        const filter = {}

        if (status === 'approved') {
            filter.approvalStatus = { $in: ['approved', null] }
        } else if (['pending', 'rejected'].includes(status)) {
            filter.approvalStatus = status
        }

        if (verificationStatus && VERIFICATION_STATUSES.includes(verificationStatus)) {
            filter.verificationStatus = verificationStatus
        }

        if (req.query.conflictOnly === 'true' || req.query.conflictOnly === true) {
            filter.conflictFlag = true
        }
        if (req.query.missingField && req.query.missingField !== 'All') {
            filter.missingFields = req.query.missingField
        }

        if (search) {
            const regex = new RegExp(escapeRegex(search), 'i')
            filter.$or = [
                { name: regex },
                { speciality: regex },
                { email: regex },
                { city: regex },
                { state: regex },
                { registrationNumber: regex },
                { medicalCouncil: regex }
            ]
        }

        const total = await doctorModel.countDocuments(filter)

        const doctors = await doctorModel
            .find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('hospitalId', hospitalFields)

        const reliabilityMap = await getReliabilityMap(doctors.map(doctor => doctor._id))
        const pendingCount = await doctorModel.countDocuments({ approvalStatus: 'pending' })

        res.json({
            success: true,
            doctors: doctors.map(doctor => toDoctorResponse(doctor, reliabilityMap, { isOwner: true })),
            total,
            page,
            pages: Math.ceil(total / limit) || 1,
            pendingCount
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to load doctors')
    }
}


// PUT /api/admin/doctors/:id/approval   body: { status: 'approved' | 'rejected', note, verificationStatus, sourceReference }
const setDoctorApproval = async (req, res) => {
    try {
        const { status, note, verificationStatus, sourceReference } = req.body || {}

        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'doctor')
        }

        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Status must be approved or rejected' })
        }

        const doctor = await doctorModel.findById(req.params.id)

        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        doctor.approvalStatus = status
        doctor.approvalNote = status === 'rejected' && note ? String(note).trim().slice(0, 300) : ''

        if (verificationStatus && VERIFICATION_STATUSES.includes(verificationStatus)) {
            doctor.verificationStatus = verificationStatus
        } else {
            doctor.verificationStatus = status === 'approved' ? 'Verified' : 'Inactive'
        }

        if (status === 'approved') {
            doctor.lastVerifiedDate = new Date()
            if (!doctor.bookingStatus || doctor.bookingStatus === 'unconfirmed') {
                doctor.bookingStatus = 'accepting'
            }
            if (doctor.available === false || doctor.available === undefined) {
                doctor.available = true
            }
            if (!Array.isArray(doctor.availability) || doctor.availability.length === 0) {
                doctor.availability = defaultAvailability
            }
            if (!doctor.consultationModes || !doctor.consultationModes.offline) {
                const feeNum = doctor.fees || 500
                doctor.consultationModes = {
                    offline: { enabled: !doctor.isOnlineOnly, fee: feeNum, allowPayAtClinic: true },
                    online: { enabled: Boolean(doctor.isOnlineOnly), fee: feeNum, instructions: '' }
                }
            }
            if (doctor.isOnlineOnly || doctor.serviceType === 'online_only') {
                if (doctor.consultationModes?.online) {
                    doctor.consultationModes.online.enabled = true
                    doctor.consultationModes.online.approvalStatus = 'approved'
                    doctor.consultationModes.online.approvedAt = new Date()
                }
            }
        } else {
            doctor.bookingStatus = 'not_accepting_online'
            doctor.available = false
        }

        if (sourceReference !== undefined) {
            doctor.sourceReference = String(sourceReference).trim().slice(0, 300)
        }

        await doctor.save()

        // The doctor's own clinic becomes visible to patients once the doctor is approved
        if (status === 'approved' && doctor.hospitalId) {
            await hospitalModel.findByIdAndUpdate(doctor.hospitalId, {
                verified: true,
                verificationStatus: 'Verified',
                lastVerifiedDate: new Date()
            })
        }

        await logAudit({
            actorId: req.adminId,
            action: status === 'approved' ? 'doctor.verified' : 'doctor.rejected',
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Doctor "${doctor.name}" marked ${status} (${doctor.verificationStatus})`,
            details: { status, verificationStatus: doctor.verificationStatus, note: doctor.approvalNote }
        })

        if (status === 'approved') {
            await notifyDoctorByEmail(doctor, 'Registration approved', 'Your doctor account is approved. You can now login, set your working hours and receive appointments.')
        } else {
            const reason = doctor.approvalNote ? ` Reason: ${doctor.approvalNote}` : ''
            await notifyDoctorByEmail(doctor, 'Registration not approved', `Your registration could not be approved.${reason}`)
        }

        res.json({ success: true, message: `Doctor ${status}` })
    } catch (error) {
        sendServerError(res, error, 'Unable to update approval')
    }
}


// PUT /api/admin/doctors/:id
const updateDoctor = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'doctor')
        }

        const {
            name,
            speciality,
            degree,
            experience,
            about,
            fees,
            phone,
            available,
            hospitalId,
            password,
            registrationNumber,
            medicalCouncil,
            verificationStatus,
            sourceReference,
            bookingStatus,
            clinicAddress,
            city,
            district,
            state,
            pinCode,
            latitude,
            longitude,
            consultationModes,
            availability,
            slotDuration
        } = req.body || {}

        if (name !== undefined && !String(name).trim()) {
            return res.status(400).json({ success: false, message: 'Name cannot be empty' })
        }

        if (fees !== undefined && (isNaN(fees) || Number(fees) < 0)) {
            return res.status(400).json({ success: false, message: 'Fees must be a number that is 0 or more' })
        }

        if (phone && !isValidPhone(phone)) {
            return res.status(400).json({ success: false, message: 'Please enter a valid phone number (10 to 15 digits)' })
        }

        if (password !== undefined && !isValidPassword(password)) {
            return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' })
        }

        if (verificationStatus !== undefined && !VERIFICATION_STATUSES.includes(verificationStatus)) {
            return res.status(400).json({ success: false, message: 'Invalid verification status' })
        }

        if (bookingStatus !== undefined && !BOOKING_AVAILABILITY_STATES.includes(bookingStatus)) {
            return res.status(400).json({ success: false, message: 'Invalid booking status' })
        }

        if ((latitude !== undefined && latitude !== null && latitude !== '') || (longitude !== undefined && longitude !== null && longitude !== '')) {
            if (!isValidCoordinates(latitude, longitude)) {
                return res.status(400).json({ success: false, message: 'Latitude and longitude must be valid coordinates' })
            }
        }

        if (hospitalId) {
            const exists = isValidId(hospitalId) && await hospitalModel.exists({ _id: hospitalId })

            if (!exists) {
                return res.status(400).json({ success: false, message: 'Selected hospital does not exist' })
            }
        }

        const doctor = await doctorModel.findById(req.params.id)
        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        if (name !== undefined) doctor.name = String(name).trim()
        if (speciality !== undefined) doctor.speciality = normalizeSpecialtyName(speciality)
        if (degree !== undefined) doctor.degree = String(degree).trim()
        if (experience !== undefined) {
            doctor.experience = String(experience).trim()
            doctor.experienceYears = parseExperienceYears(experience)
        }
        if (about !== undefined) doctor.about = String(about).trim()
        if (fees !== undefined) doctor.fees = Number(fees)
        if (phone !== undefined) doctor.phone = String(phone).trim()

        if (available !== undefined) {
            doctor.available = Boolean(available)
            if (bookingStatus === undefined) {
                doctor.bookingStatus = doctor.available ? 'accepting' : 'temporarily_unavailable'
            }
        }
        if (bookingStatus !== undefined) {
            doctor.bookingStatus = bookingStatus
            if (available === undefined) {
                doctor.available = bookingStatus === 'accepting'
            }
        }

        if (consultationModes) {
            const existing = doctor.consultationModes || {}
            const onlineEnabled = consultationModes.online?.enabled !== undefined ? Boolean(consultationModes.online.enabled) : (existing.online?.enabled ?? false)
            let onlineApproval = consultationModes.online?.approvalStatus || existing.online?.approvalStatus || (onlineEnabled ? 'approved' : 'disabled')
            if (onlineEnabled && (onlineApproval === 'disabled' || onlineApproval === 'none' || onlineApproval === 'pending' || onlineApproval === 'pending_approval' || onlineApproval === 'suspended')) {
                // Admin explicitly enabled online mode for this doctor
                onlineApproval = 'approved'
            } else if (!onlineEnabled && onlineApproval === 'approved') {
                onlineApproval = 'suspended'
            }

            doctor.consultationModes = {
                offline: {
                    enabled: consultationModes.offline?.enabled !== undefined ? Boolean(consultationModes.offline.enabled) : (existing.offline?.enabled ?? true),
                    fee: consultationModes.offline?.fee !== undefined && !isNaN(consultationModes.offline.fee) && Number(consultationModes.offline.fee) >= 0 ? Number(consultationModes.offline.fee) : (existing.offline?.fee ?? doctor.fees ?? 500),
                    allowPayAtClinic: consultationModes.offline?.allowPayAtClinic !== undefined ? Boolean(consultationModes.offline.allowPayAtClinic) : (existing.offline?.allowPayAtClinic ?? true)
                },
                online: {
                    enabled: onlineEnabled,
                    approvalStatus: onlineApproval,
                    approvedAt: onlineApproval === 'approved' ? (existing.online?.approvedAt || new Date()) : existing.online?.approvedAt,
                    fee: consultationModes.online?.fee !== undefined && !isNaN(consultationModes.online.fee) && Number(consultationModes.online.fee) >= 0 ? Number(consultationModes.online.fee) : (existing.online?.fee ?? doctor.fees ?? 500),
                    instructions: consultationModes.online?.instructions !== undefined ? String(consultationModes.online.instructions).trim() : (existing.online?.instructions ?? '')
                }
            }
            if (doctor.consultationModes.offline.fee !== undefined) {
                doctor.fees = doctor.consultationModes.offline.fee
            }
        } else if (fees !== undefined) {
            if (!doctor.consultationModes) {
                doctor.consultationModes = {
                    offline: { enabled: true, fee: Number(fees), allowPayAtClinic: true },
                    online: { enabled: false, fee: Number(fees), instructions: '' }
                }
            } else {
                doctor.consultationModes.offline.fee = Number(fees)
            }
        }

        if (slotDuration !== undefined && ALLOWED_SLOT_DURATIONS.includes(Number(slotDuration))) {
            doctor.slotDuration = Number(slotDuration)
        }

        if (Array.isArray(availability) && availability.length > 0) {
            doctor.availability = availability
        } else if (!doctor.availability || doctor.availability.length === 0) {
            doctor.availability = defaultAvailability
        }

        if (hospitalId !== undefined) doctor.hospitalId = hospitalId || null
        if (password !== undefined) doctor.password = await bcrypt.hash(password, 10)
        if (registrationNumber !== undefined) doctor.registrationNumber = String(registrationNumber).trim()
        if (medicalCouncil !== undefined) doctor.medicalCouncil = String(medicalCouncil).trim()
        if (sourceReference !== undefined) doctor.sourceReference = String(sourceReference).trim()
        if (clinicAddress !== undefined) doctor.clinicAddress = String(clinicAddress).trim()
        if (city !== undefined) doctor.city = String(city).trim()
        if (district !== undefined) doctor.district = String(district).trim()
        if (state !== undefined) doctor.state = String(state).trim()
        if (pinCode !== undefined) doctor.pinCode = String(pinCode).trim()

        if (latitude !== undefined && longitude !== undefined) {
            if (latitude === null || latitude === '' || longitude === null || longitude === '') {
                doctor.latitude = null
                doctor.longitude = null
            } else {
                doctor.latitude = Number(latitude)
                doctor.longitude = Number(longitude)
            }
        }

        if (verificationStatus !== undefined) {
            doctor.verificationStatus = verificationStatus
            if (verificationStatus === 'Verified') {
                doctor.approvalStatus = 'approved'
                doctor.lastVerifiedDate = new Date()
                if (doctor.bookingStatus === 'unconfirmed' || !doctor.bookingStatus) {
                    doctor.bookingStatus = 'accepting'
                    doctor.available = true
                }
            } else if (verificationStatus === 'Pending Verification') {
                doctor.approvalStatus = 'pending'
                doctor.bookingStatus = 'unconfirmed'
            } else if (verificationStatus === 'Inactive') {
                doctor.approvalStatus = 'rejected'
                doctor.bookingStatus = 'not_accepting_online'
                doctor.available = false
            }
        }

        await doctor.save()

        await logAudit({
            actorId: req.adminId,
            action: 'doctor.updated',
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Updated doctor profile for "${doctor.name}"`,
            details: { speciality: doctor.speciality, verificationStatus: doctor.verificationStatus, city: doctor.city, state: doctor.state }
        })

        res.json({ success: true, message: 'Doctor updated successfully' })
    } catch (error) {
        sendServerError(res, error, 'Unable to update doctor')
    }
}


// PUT /api/admin/doctors/:id/availability
const updateDoctorAvailabilityByAdmin = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'doctor')
        }

        const doctor = await doctorModel.findById(req.params.id)
        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        const { available, bookingStatus, slotDuration, availability, unavailableDates } = req.body || {}

        if (available !== undefined) doctor.available = Boolean(available)
        if (bookingStatus !== undefined) {
            if (!BOOKING_AVAILABILITY_STATES.includes(bookingStatus)) {
                return res.status(400).json({ success: false, message: 'Invalid booking availability status' })
            }
            doctor.bookingStatus = bookingStatus
        }
        if (slotDuration !== undefined) {
            if (!ALLOWED_SLOT_DURATIONS.includes(Number(slotDuration))) {
                return res.status(400).json({ success: false, message: `Slot duration must be one of ${ALLOWED_SLOT_DURATIONS.join(', ')} mins` })
            }
            doctor.slotDuration = Number(slotDuration)
        }
        if (Array.isArray(availability)) {
            for (const row of availability) {
                const day = Number(row.day)
                if (!Number.isInteger(day) || day < 0 || day > 6 || !isValidTime(row.startTime) || !isValidTime(row.endTime) || timeToMinutes(row.startTime) >= timeToMinutes(row.endTime)) {
                    return res.status(400).json({ success: false, message: 'Each working hours entry requires valid day (0-6) and start/end HH:MM times' })
                }
            }
            doctor.availability = availability
        }
        if (Array.isArray(unavailableDates)) {
            doctor.unavailableDates = unavailableDates.map(d => String(d).trim()).filter(Boolean)
        }

        await doctor.save()

        await logAudit({
            actorId: req.adminId,
            action: 'doctor.availability_updated',
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Admin updated availability for "${doctor.name}" (${doctor.bookingStatus})`,
            details: { available: doctor.available, bookingStatus: doctor.bookingStatus, slotDuration: doctor.slotDuration }
        })

        res.json({ success: true, message: 'Doctor availability updated' })
    } catch (error) {
        sendServerError(res, error, 'Unable to update doctor availability')
    }
}


// DELETE /api/admin/doctors/:id
const deleteDoctor = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'doctor')
        }

        // Patients who are waiting for this doctor must not be left without an answer
        const activeCount = await appointmentModel.countDocuments({
            doctorId: req.params.id,
            status: { $in: ACTIVE_STATUSES }
        })

        if (activeCount > 0) {
            return res.status(409).json({
                success: false,
                message: `This doctor has ${activeCount} pending or confirmed appointment(s). Cancel them first, or mark the doctor as not available instead.`
            })
        }

        const doctor = await doctorModel.findByIdAndDelete(req.params.id)

        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        await logAudit({
            actorId: req.adminId,
            action: 'doctor.deleted',
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Removed doctor "${doctor.name}"`
        })

        res.json({ success: true, message: 'Doctor removed' })
    } catch (error) {
        sendServerError(res, error, 'Unable to remove doctor')
    }
}


// PUT /api/admin/doctors/:id/image  (multipart form, field name "image")
const updateDoctorImageByAdmin = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'doctor')
        }

        const doctor = await doctorModel.findByIdAndUpdate(req.params.id, { image: req.imagePath })

        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        res.json({ success: true, message: 'Photo updated', image: req.imagePath })
    } catch (error) {
        sendServerError(res, error, 'Unable to save the photo')
    }
}


// =============================================================
// PATIENTS
// =============================================================

// GET /api/admin/patients?search=ravi&blocked=true&page=1
const listPatients = async (req, res) => {
    try {
        const { search, blocked } = req.query
        const { page, limit, skip } = getPagination(req.query)

        const filter = { role: { $ne: 'admin' } }

        if (blocked === 'true') filter.isBlocked = true

        if (search) {
            const regex = new RegExp(escapeRegex(search), 'i')
            filter.$or = [{ name: regex }, { email: regex }, { phone: regex }]
        }

        const total = await userModel.countDocuments(filter)

        const patients = await userModel
            .find(filter)
            .select('-password')
            .sort({ _id: -1 })
            .skip(skip)
            .limit(limit)

        const counts = await appointmentModel.aggregate([
            { $match: { userId: { $in: patients.map(patient => patient._id) } } },
            { $group: { _id: '$userId', count: { $sum: 1 } } }
        ])

        const result = patients.map((patient) => {
            const found = counts.find(row => String(row._id) === String(patient._id))

            return { ...patient.toObject(), appointmentCount: found ? found.count : 0 }
        })

        res.json({ success: true, patients: result, total, page, pages: Math.ceil(total / limit) || 1 })
    } catch (error) {
        sendServerError(res, error, 'Unable to load patients')
    }
}


// PUT /api/admin/patients/:id/block   body: { blocked: true | false }
const setPatientBlocked = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'patient')
        }

        const blocked =
            typeof req.body?.blocked === 'boolean'
                ? req.body.blocked
                : req.body?.isBlocked

        if (typeof blocked !== 'boolean') {
            return res.status(400).json({ success: false, message: 'Blocked must be true or false' })
        }

        const patient = await userModel.findOneAndUpdate(
            { _id: req.params.id, role: { $ne: 'admin' } },
            { isBlocked: blocked }
        )

        if (!patient) {
            return res.status(404).json({ success: false, message: 'Patient not found' })
        }

        await logAudit({
            actorId: req.adminId,
            action: blocked ? 'patient.blocked' : 'patient.unblocked',
            targetType: 'system',
            targetId: patient._id,
            targetName: patient.name,
            summary: `${blocked ? 'Blocked' : 'Unblocked'} patient "${patient.name}"`
        })

        res.json({ success: true, message: blocked ? 'Patient blocked' : 'Patient unblocked' })
    } catch (error) {
        sendServerError(res, error, 'Unable to update patient')
    }
}


// =============================================================
// APPOINTMENTS
// =============================================================

// GET /api/admin/appointments?status=Pending&date=2026-11-05&search=ravi&page=1
const listAppointments = async (req, res) => {
    try {
        await syncPastAppointments()
        const { status, date, search, unresolved, disputed } = req.query
        const { page, limit, skip } = getPagination(req.query)

        const filter = {}

        if (status) filter.status = status
        if (date) filter.date = date

        if (unresolved === 'true') {
            filter.$or = [
                { status: 'Awaiting Attendance Confirmation' },
                { unresolvedFlag: true },
                { 'dispute.isDisputed': true }
            ]
        }

        if (disputed === 'true') {
            filter['dispute.isDisputed'] = true
        }

        if (search) {
            const regex = new RegExp(escapeRegex(search), 'i')

            const patients = await userModel.find({ name: regex }).select('_id')
            const doctors = await doctorModel.find({ name: regex }).select('_id')

            filter.$or = [
                { userId: { $in: patients.map(patient => patient._id) } },
                { doctorId: { $in: doctors.map(doctor => doctor._id) } }
            ]
        }

        const total = await appointmentModel.countDocuments(filter)

        const appointments = await appointmentModel
            .find(filter)
            .sort({ date: -1, time: -1 })
            .skip(skip)
            .limit(limit)
            .populate('userId', 'name email phone')
            .populate('doctorId', 'name speciality')

        res.json({ success: true, appointments, total, page, pages: Math.ceil(total / limit) || 1 })
    } catch (error) {
        sendServerError(res, error, 'Unable to load appointments')
    }
}


// PUT /api/admin/appointments/:id/resolve-dispute
// Admin resolves a disputed attendance record with mandatory audit reason
const resolveAppointmentDispute = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'appointment')
        }

        const { resolution, auditReason } = req.body || {}

        const validResolutions = [
            'Completed',
            'Patient No-Show',
            'Doctor/Clinic No-Show',
            'Cancelled'
        ]

        if (!resolution || !validResolutions.includes(resolution)) {
            return res.status(400).json({
                success: false,
                message: `Please specify a valid resolution status: ${validResolutions.join(', ')}`
            })
        }

        if (!auditReason || String(auditReason).trim().length < 5) {
            return res.status(400).json({
                success: false,
                message: 'A detailed audit reason (at least 5 characters) is required to resolve a dispute.'
            })
        }

        const appointment = await appointmentModel.findById(req.params.id)
            .populate('doctorId', 'name email')
            .populate('userId', 'name email')

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' })
        }

        const adminName = req.user?.name || 'Administrator'
        const previousStatus = appointment.status

        // Update dispute block
        if (!appointment.dispute) {
            appointment.dispute = { isDisputed: true }
        }
        appointment.dispute.resolutionStatus = `resolved_${resolution.toLowerCase().replace(/[\s\/-]+/g, '_')}`
        appointment.dispute.resolvedBy = {
            role: 'admin',
            id: req.user?._id || null,
            name: adminName
        }
        appointment.dispute.resolvedAt = new Date()
        appointment.dispute.resolutionNote = String(auditReason).trim()

        await changeStatus(
            appointment,
            resolution,
            'admin',
            `Dispute resolved: ${String(auditReason).trim()}`,
            {
                actorId: req.user?._id || null,
                actorName: adminName,
                attendanceEvent: 'ADMIN_RESOLVED_DISPUTE'
            }
        )

        // If resolution is Doctor/Clinic No-Show or Cancelled and patient paid, set refund pending
        if (['Doctor/Clinic No-Show', 'Cancelled'].includes(resolution) && appointment.paymentStatus === 'Paid') {
            appointment.paymentStatus = 'Refund pending'
            await appointment.save()
        }

        // Notify patient and doctor of administrative resolution
        const when = formatSlot(appointment.date, appointment.time)
        await notifyPatient(
            appointment.userId?._id || appointment.userId,
            'Dispute Resolved',
            `Your appointment dispute for ${when} has been reviewed by administration and resolved as "${resolution}". Note: ${auditReason}`,
            appointment._id
        )

        await logAudit({
            req,
            action: 'RESOLVE_APPOINTMENT_DISPUTE',
            targetType: 'appointment',
            targetId: appointment._id,
            details: {
                previousStatus,
                newStatus: resolution,
                auditReason,
                resolvedBy: adminName
            }
        })

        res.json({
            success: true,
            message: `Dispute successfully resolved as "${resolution}".`,
            appointment
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to resolve appointment dispute')
    }
}


// PUT /api/admin/appointments/:id/status
// Corrects appointment status with a mandatory audit reason
const updateAppointmentStatusByAdmin = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'appointment')
        }

        const { status, auditReason } = req.body || {}

        if (!status) {
            return res.status(400).json({ success: false, message: 'Please provide a valid new status' })
        }

        if (!auditReason || String(auditReason).trim().length < 5) {
            return res.status(400).json({
                success: false,
                message: 'A mandatory audit reason (at least 5 characters) must be provided for status corrections.'
            })
        }

        const appointment = await appointmentModel.findById(req.params.id)
        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' })
        }

        const adminName = req.user?.name || 'Administrator'
        const previousStatus = appointment.status

        await changeStatus(
            appointment,
            status,
            'admin',
            String(auditReason).trim(),
            {
                actorId: req.user?._id || null,
                actorName: adminName,
                attendanceEvent: 'ADMIN_CORRECTED_STATUS'
            }
        )

        await logAudit({
            req,
            action: 'ADMIN_UPDATE_APPOINTMENT_STATUS',
            targetType: 'appointment',
            targetId: appointment._id,
            details: {
                previousStatus,
                newStatus: status,
                auditReason,
                adminName
            }
        })

        res.json({
            success: true,
            message: `Appointment status updated to "${status}".`,
            appointment
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to update appointment status')
    }
}


// GET /api/admin/appointments/monitoring/doctor-metrics
// Returns doctor attendance reliability, no-show rates, and unresolved appointments
const getDoctorAttendanceMetrics = async (req, res) => {
    try {
        const metrics = await appointmentModel.aggregate([
            {
                $group: {
                    _id: '$doctorId',
                    total: { $sum: 1 },
                    completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
                    patientNoShow: { $sum: { $cond: [{ $in: ['$status', ['Patient No-Show', 'No-Show']] }, 1, 0] } },
                    doctorNoShow: { $sum: { $cond: [{ $eq: ['$status', 'Doctor/Clinic No-Show'] }, 1, 0] } },
                    awaitingConfirmation: { $sum: { $cond: [{ $eq: ['$status', 'Awaiting Attendance Confirmation'] }, 1, 0] } },
                    disputed: { $sum: { $cond: [{ $or: [{ $eq: ['$status', 'Disputed'] }, { $eq: ['$dispute.isDisputed', true] }] }, 1, 0] } }
                }
            },
            {
                $lookup: {
                    from: 'doctors',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'doctor'
                }
            },
            { $unwind: '$doctor' },
            {
                $project: {
                    doctorId: '$_id',
                    doctorName: '$doctor.name',
                    speciality: '$doctor.speciality',
                    email: '$doctor.email',
                    total: 1,
                    completed: 1,
                    patientNoShow: 1,
                    doctorNoShow: 1,
                    awaitingConfirmation: 1,
                    disputed: 1
                }
            },
            { $sort: { doctorNoShow: -1, awaitingConfirmation: -1, disputed: -1 } }
        ])

        res.json({ success: true, metrics })
    } catch (error) {
        sendServerError(res, error, 'Unable to load doctor attendance metrics')
    }
}


// PUT /api/admin/appointments/:id/cancel   body: { note }
const cancelAppointmentByAdmin = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'appointment')
        }

        const appointment = await appointmentModel.findById(req.params.id)

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' })
        }

        if (!canChangeStatus('admin', appointment.status, 'Cancelled')) {
            return res.status(400).json({
                success: false,
                message: `A ${appointment.status.toLowerCase()} appointment cannot be cancelled`
            })
        }

        const note = req.body?.note ? String(req.body.note).trim().slice(0, 300) : ''

        await changeStatus(appointment, 'Cancelled', 'admin', note)

        const when = formatSlot(appointment.date, appointment.time)
        const reasonText = note ? ` Reason: ${note}` : ''

        await notifyPatient(appointment.userId, 'Appointment cancelled', `Your appointment on ${when} was cancelled by the admin.${reasonText}`, appointment._id)
        await notifyDoctor(appointment.doctorId, 'Appointment cancelled', `The appointment on ${when} was cancelled by the admin.${reasonText}`, appointment._id)

        res.json({ success: true, message: 'Appointment cancelled' })
    } catch (error) {
        sendServerError(res, error, 'Unable to cancel appointment')
    }
}


// PUT /api/admin/appointments/:id/refund
const markRefunded = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'appointment')
        }

        const appointment = await appointmentModel.findById(req.params.id)

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' })
        }

        if (appointment.paymentStatus !== 'Refund pending') {
            return res.status(400).json({ success: false, message: 'This appointment has no refund pending' })
        }

        appointment.paymentStatus = 'Refunded'
        await appointment.save()

        await notifyPatient(appointment.userId, 'Refund completed', `Your refund of ₹${appointment.amount} was processed.`, appointment._id)

        res.json({ success: true, message: 'Marked as refunded' })
    } catch (error) {
        sendServerError(res, error, 'Unable to update the refund')
    }
}


// =============================================================
// HOSPITALS AND CLINICS (CRUD delegated to hospitalController.js)
// =============================================================

// GET /api/admin/hospitals?search=&state=&city=&district=&pinCode=&specialty=&type=&verificationStatus=&page=1
const listHospitals = async (req, res) => {
    try {
        const { search, state, city, district, pinCode, speciality, specialty, type, verificationStatus } = req.query
        const specialtyFilter = speciality || specialty
        const { page, limit, skip } = getPagination(req.query)

        const filter = {}
        const andConditions = []

        if (state && state !== 'All') {
            filter.state = new RegExp(`^${escapeRegex(String(state).trim())}$`, 'i')
        }
        if (city && String(city).trim()) {
            const cityRegex = buildCitySearchRegex(String(city).trim())
            if (cityRegex) {
                andConditions.push({
                    $or: [
                        { city: cityRegex },
                        { district: cityRegex },
                        { line1: cityRegex },
                        { address: cityRegex }
                    ]
                })
            }
        }
        if (district && String(district).trim()) {
            const distRegex = buildCitySearchRegex(String(district).trim())
            if (distRegex) {
                andConditions.push({
                    $or: [{ district: distRegex }, { city: distRegex }]
                })
            }
        }
        if (pinCode && String(pinCode).trim()) {
            filter.pinCode = new RegExp(`^${escapeRegex(String(pinCode).trim())}`, 'i')
        }
        if (type && type !== 'All') {
            filter.type = new RegExp(`^${escapeRegex(String(type).trim())}$`, 'i')
        }
        if (verificationStatus && VERIFICATION_STATUSES.includes(verificationStatus)) {
            filter.verificationStatus = verificationStatus
        }

        if (req.query.conflictOnly === 'true' || req.query.conflictOnly === true) {
            filter.conflictFlag = true
        }
        if (req.query.missingField && req.query.missingField !== 'All') {
            filter.missingFields = req.query.missingField
        }

        if (specialtyFilter && String(specialtyFilter).trim()) {
            const normSpec = normalizeSpecialtyName(String(specialtyFilter).trim())
            const specRegex = new RegExp(escapeRegex(normSpec || String(specialtyFilter).trim()), 'i')
            const docHospitalIds = await doctorModel
                .find({ hospitalId: { $ne: null }, speciality: specRegex })
                .distinct('hospitalId')
            andConditions.push({
                $or: [
                    { availableSpecialties: specRegex },
                    { _id: { $in: docHospitalIds } }
                ]
            })
        }

        if (search) {
            const regex = new RegExp(escapeRegex(search), 'i')
            andConditions.push({
                $or: [
                    { name: regex },
                    { city: regex },
                    { district: regex },
                    { state: regex },
                    { pinCode: regex },
                    { line1: regex },
                    { address: regex },
                    { type: regex },
                    { availableSpecialties: regex }
                ]
            })
        }

        if (andConditions.length > 0) {
            filter.$and = andConditions
        }

        const total = await hospitalModel.countDocuments(filter)
        const hospitals = await hospitalModel
            .find(filter)
            .sort({ state: 1, name: 1 })
            .skip(skip)
            .limit(limit)

        const doctorCounts = await doctorModel.aggregate([
            { $match: { hospitalId: { $ne: null } } },
            { $group: { _id: '$hospitalId', count: { $sum: 1 } } }
        ])

        const result = hospitals.map((hospital) => {
            const found = doctorCounts.find(row => String(row._id) === String(hospital._id))

            return { ...hospital.toObject(), doctorCount: found ? found.count : 0 }
        })

        res.json({
            success: true,
            hospitals: result,
            total,
            page,
            pages: Math.ceil(total / limit) || 1
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to load hospitals')
    }
}

// GET /api/admin/hospitals/:id
const getHospitalAdminById = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'hospital')
        }

        const hospital = await hospitalModel.findById(req.params.id)
        if (!hospital) {
            return res.status(404).json({ success: false, message: 'Hospital not found' })
        }

        const doctorCount = await doctorModel.countDocuments({ hospitalId: hospital._id })
        res.json({
            success: true,
            hospital: { ...hospital.toObject(), doctorCount }
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to load hospital')
    }
}

// PUT /api/admin/hospitals/:id/verify
const verifyHospital = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'hospital')
        }

        const { verificationStatus, verified, sourceReference, consultationAvailability, appointmentBookingAvailable } = req.body || {}

        const hospital = await hospitalModel.findById(req.params.id)
        if (!hospital) {
            return res.status(404).json({ success: false, message: 'Hospital not found' })
        }

        if (verificationStatus !== undefined) {
            if (!VERIFICATION_STATUSES.includes(verificationStatus)) {
                return res.status(400).json({ success: false, message: 'Invalid verification status' })
            }
            hospital.verificationStatus = verificationStatus
            hospital.verified = verificationStatus === 'Verified'
        } else if (verified !== undefined) {
            hospital.verified = Boolean(verified)
            hospital.verificationStatus = hospital.verified ? 'Verified' : 'Pending Verification'
        }

        if (sourceReference !== undefined) {
            hospital.sourceReference = String(sourceReference).trim()
        }
        if (consultationAvailability !== undefined && BOOKING_AVAILABILITY_STATES.includes(consultationAvailability)) {
            hospital.consultationAvailability = consultationAvailability
        }
        if (appointmentBookingAvailable !== undefined) {
            hospital.appointmentBookingAvailable = Boolean(appointmentBookingAvailable)
        }

        if (hospital.verificationStatus === 'Verified') {
            hospital.lastVerifiedDate = new Date()
        }

        await hospital.save()

        await logAudit({
            actorId: req.adminId,
            action: 'hospital.verified',
            targetType: 'hospital',
            targetId: hospital._id,
            targetName: hospital.name,
            summary: `Set hospital "${hospital.name}" status to ${hospital.verificationStatus}`,
            details: { verificationStatus: hospital.verificationStatus, sourceReference: hospital.sourceReference }
        })

        res.json({ success: true, message: `Hospital marked ${hospital.verificationStatus}`, hospital })
    } catch (error) {
        sendServerError(res, error, 'Unable to update hospital verification')
    }
}


// =============================================================
// BULK CSV IMPORT (HOSPITALS & DOCTORS)
// =============================================================

// POST /api/admin/import/hospitals  body: { csvText, dryRun }
const bulkImportHospitals = async (req, res) => {
    try {
        const { csvText, dryRun = false } = req.body || {}
        const { rows, error } = parseCsvText(csvText)

        if (error) {
            return res.status(400).json({ success: false, message: error })
        }

        const errors = []
        let created = 0
        let updated = 0

        for (const row of rows) {
            const name = row.name || row.hospitalname || ''
            const city = row.city || ''
            const state = row.state || ''

            if (!name || !city || !state) {
                errors.push(`Row ${row._rowNumber}: name, city, and state are required`)
                continue
            }

            const rawType = row.type || row.hospitaltype || 'Multi-Specialty Hospital'
            const matchedType = HOSPITAL_TYPES.find(t => t.toLowerCase() === rawType.toLowerCase()) || 'Multi-Specialty Hospital'
            const rawStatus = row.verificationstatus || 'Pending Verification'
            const verificationStatus = VERIFICATION_STATUSES.find(s => s.toLowerCase() === rawStatus.toLowerCase()) || 'Pending Verification'

            const latNum = row.latitude !== undefined && row.latitude !== '' ? Number(row.latitude) : null
            const lngNum = row.longitude !== undefined && row.longitude !== '' ? Number(row.longitude) : null
            if ((latNum !== null || lngNum !== null) && !isValidCoordinates(latNum, lngNum)) {
                errors.push(`Row ${row._rowNumber} (${name}): invalid latitude/longitude`)
                continue
            }

            const docPayload = {
                name: name.trim(),
                type: matchedType,
                address: row.address || row.line1 || '',
                line1: row.address || row.line1 || '',
                city: city.trim(),
                district: (row.district || city).trim(),
                state: state.trim(),
                pinCode: (row.pincode || '').trim(),
                latitude: latNum,
                longitude: lngNum,
                phone: (row.phone || '').trim(),
                website: (row.website || '').trim(),
                about: (row.about || '').trim(),
                availableSpecialties: parseListField(row.availablespecialties || row.specialties || '').map(normalizeSpecialtyName),
                facilities: parseListField(row.facilities || ''),
                operatingHours: (row.operatinghours || '').trim(),
                emergencyServices: (row.emergencyservices || '').trim(),
                consultationAvailability: BOOKING_AVAILABILITY_STATES.includes(row.consultationavailability)
                    ? row.consultationavailability
                    : 'not_accepting_online',
                appointmentBookingAvailable: String(row.appointmentbookingavailable || '').toLowerCase() === 'true',
                verificationStatus,
                verified: verificationStatus === 'Verified',
                sourceReference: (row.sourcereference || 'Admin CSV Import').trim(),
                lastVerifiedDate: verificationStatus === 'Verified' ? new Date() : null
            }

            if (dryRun) {
                created++
                continue
            }

            const existing = await hospitalModel.findOne({
                name: new RegExp(`^${escapeRegex(docPayload.name)}$`, 'i'),
                city: new RegExp(`^${escapeRegex(docPayload.city)}$`, 'i'),
                state: new RegExp(`^${escapeRegex(docPayload.state)}$`, 'i')
            })

            if (existing) {
                Object.assign(existing, docPayload)
                await existing.save()
                updated++
            } else {
                await hospitalModel.create(docPayload)
                created++
            }
        }

        if (!dryRun) {
            await logAudit({
                actorId: req.adminId,
                action: 'import.hospitals',
                targetType: 'import',
                targetName: 'Hospital CSV Bulk Import',
                summary: `Imported hospitals CSV: ${created} created, ${updated} updated, ${errors.length} skipped`,
                details: { created, updated, errorCount: errors.length }
            })
        }

        res.json({
            success: true,
            dryRun: Boolean(dryRun),
            created,
            updated,
            skipped: errors.length,
            errors,
            message: dryRun
                ? `Validation complete: ${created} valid row(s), ${errors.length} error(s)`
                : `Import complete: ${created} added, ${updated} updated${errors.length ? `, ${errors.length} skipped` : ''}`
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to import hospitals CSV')
    }
}

// POST /api/admin/import/doctors  body: { csvText, dryRun }
const bulkImportDoctors = async (req, res) => {
    try {
        const { csvText, dryRun = false } = req.body || {}
        const { rows, error } = parseCsvText(csvText)

        if (error) {
            return res.status(400).json({ success: false, message: error })
        }

        const errors = []
        let created = 0

        for (const row of rows) {
            const name = row.name || row.doctorname || ''
            const email = String(row.email || '').trim().toLowerCase()
            const speciality = normalizeSpecialtyName(row.speciality || row.specialty || 'General Physician')

            if (!name || !email || !isValidEmail(email)) {
                errors.push(`Row ${row._rowNumber}: valid name and email are required`)
                continue
            }

            if (!dryRun && await doctorModel.exists({ email })) {
                errors.push(`Row ${row._rowNumber} (${email}): doctor email already exists`)
                continue
            }

            let linkedHospital = null
            if (row.hospitalname) {
                const hospQuery = { name: new RegExp(`^${escapeRegex(row.hospitalname)}$`, 'i') }
                if (row.city) hospQuery.city = new RegExp(`^${escapeRegex(row.city)}$`, 'i')
                linkedHospital = await hospitalModel.findOne(hospQuery)
            }

            const verificationStatus =
                row.verificationstatus && VERIFICATION_STATUSES.includes(row.verificationstatus)
                    ? row.verificationstatus
                    : 'Pending Verification'

            const approvalStatus =
                verificationStatus === 'Verified'
                    ? 'approved'
                    : verificationStatus === 'Inactive'
                        ? 'rejected'
                        : 'pending'

            if (dryRun) {
                created++
                continue
            }

            const rawPassword = row.password && isValidPassword(row.password)
                ? row.password
                : crypto.randomBytes(12).toString('hex')
            const passwordHash = await bcrypt.hash(rawPassword, 10)

            await doctorModel.create({
                name: name.trim(),
                email,
                password: passwordHash,
                speciality,
                degree: (row.degree || row.qualification || 'MBBS').trim(),
                experience: (row.experience || '').trim(),
                experienceYears: parseExperienceYears(row.experience),
                fees: Number(row.fees) >= 0 ? Number(row.fees) : 0,
                phone: (row.phone || '').trim(),
                hospitalId: linkedHospital ? linkedHospital._id : null,
                clinicAddress: (row.clinicaddress || linkedHospital?.address || '').trim(),
                city: (row.city || linkedHospital?.city || '').trim(),
                district: (row.district || linkedHospital?.district || '').trim(),
                state: (row.state || linkedHospital?.state || '').trim(),
                pinCode: (row.pincode || linkedHospital?.pinCode || '').trim(),
                latitude: linkedHospital?.latitude ?? null,
                longitude: linkedHospital?.longitude ?? null,
                registrationNumber: (row.registrationnumber || '').trim(),
                medicalCouncil: (row.medicalcouncil || '').trim(),
                verificationStatus,
                approvalStatus,
                sourceReference: (row.sourcereference || 'Admin CSV Import').trim(),
                lastVerifiedDate: verificationStatus === 'Verified' ? new Date() : null,
                bookingStatus: BOOKING_AVAILABILITY_STATES.includes(row.bookingstatus)
                    ? row.bookingstatus
                    : approvalStatus === 'approved'
                        ? 'accepting'
                        : 'unconfirmed',
                available: approvalStatus === 'approved'
            })

            created++
        }

        if (!dryRun) {
            await logAudit({
                actorId: req.adminId,
                action: 'import.doctors',
                targetType: 'import',
                targetName: 'Doctor CSV Bulk Import',
                summary: `Imported doctors CSV: ${created} added, ${errors.length} skipped`,
                details: { created, errorCount: errors.length }
            })
        }

        res.json({
            success: true,
            dryRun: Boolean(dryRun),
            created,
            skipped: errors.length,
            errors,
            message: dryRun
                ? `Validation complete: ${created} valid row(s), ${errors.length} error(s)`
                : `Import complete: ${created} doctor(s) added${errors.length ? `, ${errors.length} skipped` : ''}`
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to import doctors CSV')
    }
}


// =============================================================
// SPECIALTIES MANAGEMENT
// =============================================================

const listSpecialties = async (req, res) => {
    try {
        const specialties = await specialtyModel.find().sort({ name: 1 })
        const doctorCounts = await doctorModel.aggregate([
            { $group: { _id: '$speciality', count: { $sum: 1 } } }
        ])

        const enriched = specialties.map((spec) => {
            const count = doctorCounts
                .filter(c => normalizeSpecialtyName(c._id).toLowerCase() === spec.name.toLowerCase())
                .reduce((sum, c) => sum + c.count, 0)
            return { ...spec.toObject(), doctorCount: count }
        })

        res.json({ success: true, specialties: enriched })
    } catch (error) {
        sendServerError(res, error, 'Unable to load specialties')
    }
}

const createSpecialty = async (req, res) => {
    try {
        const name = String(req.body?.name || '').trim()
        const category = String(req.body?.category || 'Clinical Specialty').trim()
        const description = String(req.body?.description || '').trim()

        if (!name) {
            return res.status(400).json({ success: false, message: 'Specialty name is required' })
        }

        const exists = await specialtyModel.exists({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') })
        if (exists) {
            return res.status(409).json({ success: false, message: 'This specialty already exists' })
        }

        const specialty = await specialtyModel.create({ name, category, description, active: true })

        await logAudit({
            actorId: req.adminId,
            action: 'specialty.created',
            targetType: 'specialty',
            targetId: specialty._id,
            targetName: specialty.name,
            summary: `Added medical specialty "${specialty.name}"`
        })

        res.status(201).json({ success: true, message: 'Specialty added', specialty })
    } catch (error) {
        sendServerError(res, error, 'Unable to add specialty')
    }
}

const updateSpecialty = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return sendInvalidId(res, 'specialty')
        }

        const specialty = await specialtyModel.findById(req.params.id)
        if (!specialty) {
            return res.status(404).json({ success: false, message: 'Specialty not found' })
        }

        if (req.body?.name !== undefined && String(req.body.name).trim()) {
            specialty.name = String(req.body.name).trim()
        }
        if (req.body?.category !== undefined) specialty.category = String(req.body.category).trim()
        if (req.body?.description !== undefined) specialty.description = String(req.body.description).trim()
        if (req.body?.active !== undefined) specialty.active = Boolean(req.body.active)

        await specialty.save()

        await logAudit({
            actorId: req.adminId,
            action: 'specialty.updated',
            targetType: 'specialty',
            targetId: specialty._id,
            targetName: specialty.name,
            summary: `Updated medical specialty "${specialty.name}"`
        })

        res.json({ success: true, message: 'Specialty updated', specialty })
    } catch (error) {
        sendServerError(res, error, 'Unable to update specialty')
    }
}


// =============================================================
// AUDIT LOGS
// =============================================================

const listAuditLogs = async (req, res) => {
    try {
        const { targetType, search } = req.query
        const { page, limit, skip } = getPagination(req.query)

        const filter = {}
        if (targetType && targetType !== 'all') filter.targetType = targetType
        if (search) {
            const regex = new RegExp(escapeRegex(search), 'i')
            filter.$or = [{ summary: regex }, { targetName: regex }, { action: regex }, { actorEmail: regex }]
        }

        const total = await auditLogModel.countDocuments(filter)
        const logs = await auditLogModel
            .find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)

        res.json({
            success: true,
            logs,
            total,
            page,
            pages: Math.ceil(total / limit) || 1
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to load audit logs')
    }
}


// =============================================================
// CONTACT MESSAGES
// =============================================================

// GET /api/admin/messages?search=appointment&page=1
const listMessages = async (req, res) => {
    try {
        const { search, status, department, category, priority } = req.query
        const { page, limit, skip } = getPagination(req.query)

        const filter = {}
        if (status && status !== 'All') filter.status = status
        if (department && department !== 'All') filter.department = department
        if (category && category !== 'All') filter.category = category
        if (priority && priority !== 'All') filter.priority = priority

        if (search) {
            const regex = new RegExp(escapeRegex(search), 'i')
            filter.$or = [
                { ticketId: regex },
                { name: regex },
                { email: regex },
                { subject: regex },
                { message: regex },
                { category: regex },
                { department: regex }
            ]
        }

        const total = await contactModel.countDocuments(filter)

        const messages = await contactModel
            .find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('assignedTo.staffId', 'name email role department')

        res.json({ success: true, messages, total, page, pages: Math.ceil(total / limit) || 1 })
    } catch (error) {
        sendServerError(res, error, 'Unable to load messages')
    }
}


// =============================================================
// DOCTOR VIDEO CONSULTATION APPROVALS & MANAGEMENT
// =============================================================

// GET /api/admin/consultations/doctors
const listConsultationDoctors = async (req, res) => {
    try {
        const { status, search } = req.query
        const { page, limit, skip } = getPagination(req.query)

        const filter = {
            approvalStatus: { $in: ['approved', null] }
        }

        if (status && status !== 'all') {
            if (status === 'pending_approval') {
                filter['consultationModes.online.approvalStatus'] = 'pending_approval'
            } else if (status === 'approved') {
                filter['consultationModes.online.approvalStatus'] = 'approved'
            } else if (status === 'rejected') {
                filter['consultationModes.online.approvalStatus'] = 'rejected'
            } else if (status === 'suspended') {
                filter['consultationModes.online.approvalStatus'] = 'suspended'
            } else if (status === 'disabled') {
                filter.$or = [
                    { 'consultationModes.online.approvalStatus': 'disabled' },
                    { 'consultationModes.online.approvalStatus': { $exists: false } }
                ]
            }
        }

        if (search) {
            const regex = new RegExp(escapeRegex(search), 'i')
            filter.$and = filter.$and || []
            filter.$and.push({
                $or: [
                    { name: regex },
                    { speciality: regex },
                    { email: regex },
                    { registrationNumber: regex }
                ]
            })
        }

        const total = await doctorModel.countDocuments(filter)
        const doctors = await doctorModel
            .find(filter)
            .sort({ 'consultationModes.online.requestedAt': -1, updatedAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('hospitalId', hospitalFields)

        const pendingCount = await doctorModel.countDocuments({
            'consultationModes.online.approvalStatus': 'pending_approval'
        })
        const approvedCount = await doctorModel.countDocuments({
            'consultationModes.online.approvalStatus': 'approved'
        })

        const reliabilityMap = await getReliabilityMap(doctors.map(d => d._id))

        res.json({
            success: true,
            doctors: doctors.map(d => toDoctorResponse(d, reliabilityMap, { isOwner: true })),
            total,
            page,
            pages: Math.ceil(total / limit) || 1,
            pendingCount,
            approvedCount
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to load consultation doctor requests')
    }
}

// PUT /api/admin/consultations/:doctorId/approve
const approveDoctorVideoConsultation = async (req, res) => {
    try {
        const { doctorId } = req.params
        if (!isValidId(doctorId)) return sendInvalidId(res, 'doctor')

        const doctor = await doctorModel.findById(doctorId)
        if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' })

        if (!doctor.consultationModes) {
            doctor.consultationModes = {
                offline: { enabled: true, fee: doctor.fees || 500, allowPayAtClinic: true },
                online: { enabled: true, fee: doctor.fees || 500 }
            }
        }

        const { fee } = req.body || {}
        if (fee !== undefined && !isNaN(fee) && Number(fee) >= 0) {
            doctor.consultationModes.online.fee = Number(fee)
        }

        doctor.consultationModes.online.approvalStatus = 'approved'
        doctor.consultationModes.online.enabled = true
        doctor.consultationModes.online.approvedAt = new Date()
        doctor.consultationModes.online.rejectionReason = ''
        doctor.onlineConsultationStatus = 'approved'
        doctor.isOnlineConsultationEnabled = true
        doctor.onlineConsentGiven = true
        if (!doctor.onlineConsentDate) {
            doctor.onlineConsentDate = new Date()
        }

        doctor.markModified('consultationModes')
        await doctor.save()

        await logAudit({
            actorId: req.adminId,
            action: 'doctor.video_consultation_approved',
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Online Video Consultation approved for Dr. ${doctor.name} (${doctor.speciality})`,
            details: {
                onlineFee: doctor.consultationModes.online.fee,
                approvedAt: doctor.consultationModes.online.approvedAt
            }
        })

        await notifyDoctorByEmail(
            doctor,
            'Video Consultation Approved',
            `Congratulations Dr. ${doctor.name}! Your request to provide Online Video Consultations on Prescripto has been approved by the Administration. Patients can now book online appointments with you.`
        )

        const reliabilityMap = await getReliabilityMap([doctor._id])
        res.json({
            success: true,
            message: `Online Video Consultation approved for Dr. ${doctor.name}`,
            doctor: toDoctorResponse(doctor, reliabilityMap, { isOwner: true })
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to approve video consultation')
    }
}

// PUT /api/admin/consultations/:doctorId/reject
const rejectDoctorVideoConsultation = async (req, res) => {
    try {
        const { doctorId } = req.params
        const { reason } = req.body || {}

        if (!isValidId(doctorId)) return sendInvalidId(res, 'doctor')
        if (!reason || !String(reason).trim()) {
            return res.status(400).json({ success: false, message: 'A rejection reason is required' })
        }

        const doctor = await doctorModel.findById(doctorId)
        if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' })

        if (!doctor.consultationModes) {
            doctor.consultationModes = {
                offline: { enabled: true, fee: doctor.fees || 500, allowPayAtClinic: true },
                online: { enabled: false, fee: doctor.fees || 500 }
            }
        }

        const trimmedReason = String(reason).trim().slice(0, 500)
        doctor.consultationModes.online.approvalStatus = 'rejected'
        doctor.consultationModes.online.enabled = false
        doctor.consultationModes.online.rejectionReason = trimmedReason
        doctor.onlineConsultationStatus = 'rejected'
        doctor.isOnlineConsultationEnabled = false

        doctor.markModified('consultationModes')
        await doctor.save()

        await logAudit({
            actorId: req.adminId,
            action: 'doctor.video_consultation_rejected',
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Online Video Consultation rejected for Dr. ${doctor.name}. Reason: ${trimmedReason}`,
            details: { rejectionReason: trimmedReason }
        })

        await notifyDoctorByEmail(
            doctor,
            'Video Consultation Request Update',
            `Your request for Online Video Consultation could not be approved at this time. Reason: ${trimmedReason}`
        )

        const reliabilityMap = await getReliabilityMap([doctor._id])
        res.json({
            success: true,
            message: `Online Video Consultation rejected for Dr. ${doctor.name}`,
            doctor: toDoctorResponse(doctor, reliabilityMap, { isOwner: true })
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to reject video consultation')
    }
}

// PUT /api/admin/consultations/:doctorId/suspend
const suspendDoctorVideoConsultation = async (req, res) => {
    try {
        const { doctorId } = req.params
        const { reason } = req.body || {}

        if (!isValidId(doctorId)) return sendInvalidId(res, 'doctor')

        const doctor = await doctorModel.findById(doctorId)
        if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' })

        if (!doctor.consultationModes) {
            doctor.consultationModes = {
                offline: { enabled: true, fee: doctor.fees || 500, allowPayAtClinic: true },
                online: { enabled: false, fee: doctor.fees || 500 }
            }
        }

        const trimmedReason = reason ? String(reason).trim().slice(0, 500) : 'Temporarily suspended by administration'
        doctor.consultationModes.online.approvalStatus = 'suspended'
        doctor.consultationModes.online.enabled = false
        doctor.consultationModes.online.rejectionReason = trimmedReason
        doctor.onlineConsultationStatus = 'suspended'
        doctor.isOnlineConsultationEnabled = false

        doctor.markModified('consultationModes')
        await doctor.save()

        await logAudit({
            actorId: req.adminId,
            action: 'doctor.video_consultation_suspended',
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Online Video Consultation suspended for Dr. ${doctor.name}`,
            details: { reason: trimmedReason }
        })

        const reliabilityMap = await getReliabilityMap([doctor._id])
        res.json({
            success: true,
            message: `Online Video Consultation suspended for Dr. ${doctor.name}`,
            doctor: toDoctorResponse(doctor, reliabilityMap, { isOwner: true })
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to suspend video consultation')
    }
}

// GET /api/admin/consultations/analytics
const getConsultationAnalytics = async (req, res) => {
    try {
        // Human Doctor Appointments Breakdown
        const doctorAppointments = await appointmentModel.aggregate([
            {
                $group: {
                    _id: '$consultationType',
                    count: { $sum: 1 },
                    completed: {
                        $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] }
                    },
                    totalRevenue: {
                        $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$amount', 0] }
                    }
                }
            }
        ])

        const offlineStats = doctorAppointments.find(a => a._id === 'offline') || { count: 0, completed: 0, totalRevenue: 0 }
        const onlineStats = doctorAppointments.find(a => a._id === 'online') || { count: 0, completed: 0, totalRevenue: 0 }

        // AI Health Assistant Consultations Breakdown
        const totalAiConsultations = await aiConsultationModel.countDocuments()
        const completedAiConsultations = await aiConsultationModel.countDocuments({ status: 'Completed' })
        const inProgressAiConsultations = await aiConsultationModel.countDocuments({ status: 'In Progress' })

        // Doctor Online Video Approval Status Breakdown
        const totalDoctors = await doctorModel.countDocuments({ approvalStatus: 'approved' })
        const videoApprovedDoctors = await doctorModel.countDocuments({
            approvalStatus: 'approved',
            'consultationModes.online.approvalStatus': 'approved'
        })
        const videoPendingDoctors = await doctorModel.countDocuments({
            approvalStatus: 'approved',
            'consultationModes.online.approvalStatus': 'pending_approval'
        })
        const videoRejectedDoctors = await doctorModel.countDocuments({
            approvalStatus: 'approved',
            'consultationModes.online.approvalStatus': 'rejected'
        })
        const videoSuspendedDoctors = await doctorModel.countDocuments({
            approvalStatus: 'approved',
            'consultationModes.online.approvalStatus': 'suspended'
        })

        const onlinePayload = {
            totalBookings: onlineStats.count,
            completed: onlineStats.completed,
            revenue: onlineStats.totalRevenue
        }

        const payload = {
            humanConsultations: {
                offline: {
                    totalBookings: offlineStats.count,
                    completed: offlineStats.completed,
                    revenue: offlineStats.totalRevenue
                },
                online: onlinePayload,
                onlineVideo: onlinePayload
            },
            aiConsultations: {
                totalSessions: totalAiConsultations,
                completed: completedAiConsultations,
                inProgress: inProgressAiConsultations
            },
            doctorApprovals: {
                totalDoctors,
                approved: videoApprovedDoctors,
                pending: videoPendingDoctors,
                rejected: videoRejectedDoctors,
                suspended: videoSuspendedDoctors
            },
            doctorVideoApprovals: {
                totalDoctors,
                approved: videoApprovedDoctors,
                pending: videoPendingDoctors,
                rejected: videoRejectedDoctors,
                suspended: videoSuspendedDoctors
            }
        }

        res.json({
            success: true,
            analytics: payload,
            ...payload
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to load consultation analytics')
    }
}

// GET /api/admin/online-doctors/diagnostic
const getOnlineDoctorDiagnosticReport = async (req, res) => {
    try {
        const totalDoctors = await doctorModel.countDocuments({})
        const verifiedDoctors = await doctorModel.countDocuments({
            $or: [
                { verificationStatus: 'Verified' },
                { approvalStatus: 'approved' }
            ]
        })
        const onlinePermissionApproved = await doctorModel.countDocuments({
            'consultationModes.online.approvalStatus': 'approved',
            'consultationModes.online.enabled': true
        })
        const awaitingApproval = await doctorModel.countDocuments({
            'consultationModes.online.approvalStatus': 'pending_approval'
        })
        const consentedDoctors = await doctorModel.countDocuments({
            onlineConsentGiven: true
        })
        const onlineNowDoctors = await doctorModel.countDocuments({
            'consultationModes.online.approvalStatus': 'approved',
            'consultationModes.online.enabled': true,
            liveAvailabilityStatus: 'online_now'
        })
        const availableTodayDoctors = await doctorModel.countDocuments({
            'consultationModes.online.approvalStatus': 'approved',
            'consultationModes.online.enabled': true,
            $or: [
                { liveAvailabilityStatus: { $in: ['online_now', 'available_today'] } },
                { 'consultationModes.online.instantConsultationEnabled': true }
            ]
        })

        // Specialty breakdown
        const specialtyBreakdown = await doctorModel.aggregate([
            {
                $group: {
                    _id: '$speciality',
                    total: { $sum: 1 },
                    onlineApproved: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ['$consultationModes.online.approvalStatus', 'approved'] },
                                        { $eq: ['$consultationModes.online.enabled', true] }
                                    ]
                                },
                                1,
                                0
                            ]
                        }
                    },
                    onlineNow: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ['$consultationModes.online.approvalStatus', 'approved'] },
                                        { $eq: ['$consultationModes.online.enabled', true] },
                                        { $eq: ['$liveAvailabilityStatus', 'online_now'] }
                                    ]
                                },
                                1,
                                0
                            ]
                        }
                    }
                }
            },
            { $sort: { _id: 1 } }
        ])

        // Detailed exclusion analysis for all doctors
        const allDocs = await doctorModel.find(
            {},
            'name email speciality verificationStatus approvalStatus status consultationModes onlineConsentGiven liveAvailabilityStatus serviceType isOnlineOnly registrationNumber'
        ).lean()

        const doctorExclusions = []
        let eligibleOnlineCount = 0

        for (const doc of allDocs) {
            const reasons = []
            const isVerified = doc.verificationStatus === 'Verified' || doc.approvalStatus === 'approved'
            const isOnlineApproved = doc.consultationModes?.online?.approvalStatus === 'approved' && doc.consultationModes?.online?.enabled === true
            const hasConsent = Boolean(doc.onlineConsentGiven)
            const hasSlots = Array.isArray(doc.consultationModes?.online?.availableSlots) && doc.consultationModes.online.availableSlots.length > 0
            const isActive = doc.status !== 'inactive'

            if (!isActive) reasons.push('Account inactive / suspended')
            if (!isVerified) reasons.push('Professional verification pending')
            if (!isOnlineApproved) {
                if (doc.consultationModes?.online?.approvalStatus === 'pending_approval') {
                    reasons.push('Online consultation approval pending admin review')
                } else if (doc.consultationModes?.online?.approvalStatus === 'rejected') {
                    reasons.push('Online consultation request rejected')
                } else if (doc.consultationModes?.online?.approvalStatus === 'suspended') {
                    reasons.push('Online consultation suspended')
                } else {
                    reasons.push('Online consultation permission not granted / disabled')
                }
            }
            if (!hasConsent) reasons.push('Doctor has not consented to telemedicine / online consultation')
            if (!hasSlots) reasons.push('No available online time slots configured')

            const isEligible = reasons.length === 0
            if (isEligible) {
                eligibleOnlineCount++
            }

            doctorExclusions.push({
                doctorId: doc._id,
                name: doc.name,
                email: doc.email,
                speciality: doc.speciality,
                registrationNumber: doc.registrationNumber || 'N/A',
                isEligible,
                onlineApproved: isOnlineApproved,
                consentGiven: hasConsent,
                verificationStatus: doc.verificationStatus,
                liveAvailabilityStatus: doc.liveAvailabilityStatus || 'offline',
                exclusionReasons: reasons
            })
        }

        const summaryMessage = eligibleOnlineCount === 0
            ? 'No approved doctors are currently available for online consultation.'
            : `${eligibleOnlineCount} verified doctors are actively approved and ready for online consultation.`

        return res.json({
            success: true,
            summaryMessage,
            metrics: {
                totalDoctors,
                verifiedDoctors,
                onlinePermissionApproved,
                awaitingApproval,
                consentedDoctors,
                onlineNowDoctors,
                availableTodayDoctors,
                eligibleOnlineCount
            },
            specialtyBreakdown,
            doctorExclusions
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to generate online doctor diagnostic report')
    }
}

// POST /api/admin/online-doctors/add
const adminAddOnlineDoctor = async (req, res) => {
    try {
        const {
            name,
            email,
            password,
            speciality,
            degree,
            experience,
            about,
            fees,
            phone,
            registrationNumber,
            medicalCouncil,
            serviceType = 'online_only',
            languages = ['English', 'Hindi'],
            availableDays,
            availableSlots,
            slotDuration = 30,
            liveAvailabilityStatus = 'online_now',
            instantConsultationEnabled = true,
            onlineConsentGiven = true,
            city,
            state,
            district,
            pinCode
        } = req.body || {}

        if (!name || !email || !password || !speciality) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, password and speciality are required'
            })
        }

        const cleanEmailStr = String(email).trim().toLowerCase()
        if (!isValidEmail(cleanEmailStr)) {
            return res.status(400).json({ success: false, message: 'Please enter a valid email address' })
        }
        if (!isValidPassword(password)) {
            return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' })
        }

        const existing = await doctorModel.findOne({ email: cleanEmailStr })
        if (existing) {
            return res.status(409).json({ success: false, message: 'A doctor with this email already exists' })
        }

        const isOnlineOnly = serviceType === 'online_only'
        const onlineFee = fees !== undefined && !isNaN(fees) && Number(fees) >= 0 ? Number(fees) : 500
        const hashedPassword = await bcrypt.hash(password, 10)

        const defaultDays = Array.isArray(availableDays) && availableDays.length > 0
            ? availableDays
            : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

        const defaultSlots = Array.isArray(availableSlots) && availableSlots.length > 0
            ? availableSlots
            : ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00']

        let parsedLanguages = ['English', 'Hindi']
        if (Array.isArray(languages)) parsedLanguages = languages
        else if (typeof languages === 'string') {
            try {
                const parsed = JSON.parse(languages)
                if (Array.isArray(parsed) && parsed.length > 0) parsedLanguages = parsed
                else parsedLanguages = languages.split(',').map(s => s.trim()).filter(Boolean)
            } catch {
                parsedLanguages = languages.split(',').map(s => s.trim()).filter(Boolean)
            }
        }

        const regNum = registrationNumber || `NMC/TC/${Math.floor(100000 + Math.random() * 900000)}`
        const council = medicalCouncil || 'National Medical Commission'

        const doctor = await doctorModel.create({
            name: String(name).trim(),
            email: cleanEmailStr,
            password: hashedPassword,
            speciality: normalizeSpecialtyName(speciality) || speciality,
            degree: degree || 'MBBS',
            experience: experience || '5 Years',
            experienceYears: parseExperienceYears(experience || '5 Years'),
            about: about || `Dr. ${name} is an experienced ${speciality} providing verified online teleconsultations on Prescripto.`,
            fees: onlineFee,
            phone: phone || '',
            serviceType: isOnlineOnly ? 'online_only' : 'both',
            isOnlineOnly,
            languages: parsedLanguages,
            registrationNumber: regNum,
            medicalCouncil: council,
            registrationDetails: {
                registrationNumber: regNum,
                medicalCouncil: council,
                registrationYear: 2018
            },
            approvalStatus: 'approved',
            verificationStatus: 'Verified',
            onlineConsentGiven: Boolean(onlineConsentGiven),
            onlineConsentDate: onlineConsentGiven ? new Date() : null,
            isOnlineConsultationEnabled: true,
            onlineConsultationStatus: 'approved',
            liveAvailabilityStatus: liveAvailabilityStatus || 'online_now',
            consultationModes: {
                offline: {
                    enabled: !isOnlineOnly,
                    fee: onlineFee,
                    allowPayAtClinic: true
                },
                online: {
                    enabled: true,
                    fee: onlineFee,
                    approvalStatus: 'approved',
                    approvedAt: new Date(),
                    rejectionReason: '',
                    availableDays: defaultDays,
                    availableSlots: defaultSlots,
                    slotDuration: Number(slotDuration) || 30,
                    instantConsultationEnabled: Boolean(instantConsultationEnabled),
                    instructions: 'Please join the video room 5 minutes prior to the scheduled consultation.'
                }
            },
            availability: [0, 1, 2, 3, 4, 5, 6].map(day => ({
                day,
                startTime: '09:00',
                endTime: '22:00'
            })),
            slotDuration: Number(slotDuration) || 30,
            available: true,
            bookingStatus: 'accepting',
            clinicAddress: isOnlineOnly ? 'Online Practice Only (Nationwide Teleconsultation)' : '',
            city: city || '',
            district: district || '',
            state: state || '',
            pinCode: pinCode || '',
            sourceReference: 'Admin Verified Online Doctor',
            lastVerifiedDate: new Date()
        })

        await logAudit({
            actorId: req.adminId,
            action: 'doctor.online_onboarded',
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Online Consultation Doctor Dr. ${doctor.name} (${doctor.speciality}) onboarded by admin`,
            details: {
                speciality: doctor.speciality,
                serviceType: doctor.serviceType,
                registrationNumber: doctor.registrationNumber,
                onlineFee
            }
        })

        const safeDoctor = doctor.toObject()
        delete safeDoctor.password

        return res.status(201).json({
            success: true,
            message: `Online doctor Dr. ${doctor.name} added and activated successfully`,
            doctor: safeDoctor
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to add online consultation doctor')
    }
}

// =============================================================
// EXTERNAL DOCTOR DISCOVERY, DIAGNOSTIC & CLAIM MANAGEMENT
// =============================================================

// GET /api/admin/doctors/diagnostic
const getComprehensiveDoctorDiagnostic = async (req, res) => {
    try {
        const [
            totalDoctors,
            totalSeededDoctors,
            totalAdminAddedDoctors,
            totalSelfRegisteredDoctors,
            totalExternalDiscoveredDoctors,
            totalProfessionallyVerifiedDoctors,
            totalApprovedBookableDoctors,
            totalOnlineConsultationDoctors,
            pendingVerificationDoctors,
            pendingClaimsCount,
            invitationsCount,
            conflictCount,
            externalBySource
        ] = await Promise.all([
            doctorModel.countDocuments({}),
            doctorModel.countDocuments({
                $or: [
                    { onboardingOrigin: 'seeded' },
                    { sourceReference: /Prescripto Verified Sample Network/i },
                    { email: /@prescripto-sample\.com$/i }
                ]
            }),
            doctorModel.countDocuments({
                $or: [
                    { onboardingOrigin: 'admin_added' },
                    { source: 'manual' },
                    { sourceReference: /Admin/i }
                ]
            }),
            doctorModel.countDocuments({
                $or: [
                    { onboardingOrigin: 'self_registered' },
                    { sourceReference: /Self-Registration/i }
                ]
            }),
            doctorModel.countDocuments({ profileCategory: 'external_discovered' }),
            doctorModel.countDocuments({ verificationStatus: 'Verified' }),
            doctorModel.countDocuments({
                profileCategory: { $ne: 'external_discovered' },
                hasJoinedPrescripto: { $ne: false },
                available: true,
                approvalStatus: { $nin: ['pending', 'rejected'] },
                verificationStatus: { $nin: ['Pending Verification', 'Inactive'] }
            }),
            doctorModel.countDocuments({
                profileCategory: { $ne: 'external_discovered' },
                hasJoinedPrescripto: { $ne: false },
                'consultationModes.online.enabled': true,
                'consultationModes.online.approvalStatus': 'approved'
            }),
            doctorModel.countDocuments({ verificationStatus: 'Pending Verification' }),
            doctorClaimModel.countDocuments({ type: 'claim', status: 'pending' }),
            doctorClaimModel.countDocuments({ type: 'invitation' }),
            doctorModel.countDocuments({ conflictFlag: true }),
            doctorModel.aggregate([
                { $match: { profileCategory: 'external_discovered' } },
                { $group: { _id: '$source', count: { $sum: 1 } } }
            ])
        ])

        return res.json({
            success: true,
            diagnostic: {
                totalDoctors,
                totalSeededDoctors,
                totalAdminAddedDoctors,
                totalSelfRegisteredDoctors,
                totalExternalDiscoveredDoctors,
                totalProfessionallyVerifiedDoctors,
                totalApprovedBookableDoctors,
                totalOnlineConsultationDoctors,
                pendingVerificationDoctors,
                pendingClaimsCount,
                invitationsCount,
                conflictCount,
                externalBySource
            }
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to generate comprehensive doctor diagnostic')
    }
}

// GET /api/admin/external-doctors/status
const getExternalDoctorIntegrationStatus = async (req, res) => {
    try {
        const integrationStatus = getExternalRegistryIntegrationStatus()
        const latestLogs = await externalSyncLogModel.find().sort({ createdAt: -1 }).limit(5).lean()
        return res.json({
            success: true,
            integrationStatus,
            latestLogs
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to load external integration status')
    }
}

// POST /api/admin/external-doctors/sync
const syncExternalDoctorsAdmin = async (req, res) => {
    try {
        const {
            source = 'all',
            state = '',
            district = '',
            city = '',
            pinCode = '',
            speciality = '',
            name = '',
            registrationNumber = '',
            hprId = '',
            radiusKm = 25
        } = req.body || {}

        const result = await syncExternalDoctors({
            source,
            state,
            district,
            city,
            pinCode,
            speciality,
            name,
            registrationNumber,
            hprId,
            radiusKm,
            triggeredByAdminId: req.adminId
        })

        await logAudit({
            actorId: req.adminId,
            action: 'doctor.external_sync',
            targetType: 'doctor',
            targetName: `External Sync (${source})`,
            summary: `Synced external doctors (${source}): ${result.createdCount} created, ${result.updatedCount} updated, ${result.conflictCount} conflicts`,
            details: result
        })

        return res.json({
            success: true,
            ...result
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to sync external doctors')
    }
}

// GET /api/admin/external-doctors
const listExternalDoctorsAdmin = async (req, res) => {
    try {
        const { source, verificationStatus, claimStatus, conflictOnly, search } = req.query
        const { page, limit, skip } = getPagination(req.query)

        const filter = {
            $or: [
                { profileCategory: 'external_discovered' },
                { conflictFlag: true }
            ]
        }

        if (source && source !== 'all') filter.source = source
        if (verificationStatus && VERIFICATION_STATUSES.includes(verificationStatus)) {
            filter.verificationStatus = verificationStatus
        }
        if (claimStatus && claimStatus !== 'all') filter.claimStatus = claimStatus
        if (conflictOnly === 'true') filter.conflictFlag = true

        if (search && String(search).trim()) {
            const regex = new RegExp(escapeRegex(String(search).trim()), 'i')
            filter.$and = [
                {
                    $or: [
                        { name: regex },
                        { speciality: regex },
                        { registrationNumber: regex },
                        { hprId: regex },
                        { city: regex },
                        { state: regex }
                    ]
                }
            ]
        }

        const total = await doctorModel.countDocuments(filter)
        const doctors = await doctorModel
            .find(filter)
            .sort({ conflictFlag: -1, lastSyncedAt: -1, createdAt: -1 })
            .skip(skip)
            .limit(limit)

        return res.json({
            success: true,
            doctors: doctors.map(d => toDoctorResponse(d, null, { isOwner: true })),
            total,
            page,
            pages: Math.ceil(total / limit) || 1
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to list external doctor profiles')
    }
}

// POST /api/admin/external-doctors/:id/verify-nmc
const verifyDoctorNmcAdmin = async (req, res) => {
    try {
        const { id } = req.params
        const { registrationNumber, medicalCouncil, nmrUid, manualDecision, verificationNotes } = req.body || {}

        if (!isValidId(id)) return sendInvalidId(res, 'doctor')
        const doctor = await doctorModel.findById(id)
        if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' })

        const regToCheck = registrationNumber || doctor.registrationNumber
        const councilToCheck = medicalCouncil || doctor.medicalCouncil

        if (manualDecision && ['Verified', 'Information Unconfirmed', 'Inactive'].includes(manualDecision)) {
            doctor.registrationNumber = regToCheck || doctor.registrationNumber
            doctor.medicalCouncil = councilToCheck || doctor.medicalCouncil
            if (nmrUid) doctor.nmrUid = String(nmrUid).trim()
            doctor.verificationStatus = manualDecision
            doctor.verificationSource = 'NMC IMR/NMR (Admin Assisted Verification)'
            doctor.verificationDate = manualDecision === 'Verified' ? new Date() : null
            doctor.lastVerifiedDate = manualDecision === 'Verified' ? new Date() : doctor.lastVerifiedDate
            doctor.lastCheckedDate = new Date()
            doctor.verificationNotes = String(verificationNotes || '').trim()
            await doctor.save()

            await logAudit({
                actorId: req.adminId,
                action: 'doctor.nmc_manual_verified',
                targetType: 'doctor',
                targetId: doctor._id,
                targetName: doctor.name,
                summary: `Admin recorded NMC verification (${manualDecision}) for ${doctor.name}`,
                details: { registrationNumber: doctor.registrationNumber, medicalCouncil: doctor.medicalCouncil, manualDecision }
            })

            return res.json({
                success: true,
                message: `NMC verification status updated to ${manualDecision}`,
                doctor: toDoctorResponse(doctor, null, { isOwner: true })
            })
        }

        const nmcRes = await verifyDoctorWithNmc({
            name: doctor.name,
            registrationNumber: regToCheck,
            medicalCouncil: councilToCheck,
            state: doctor.state
        })

        doctor.lastCheckedDate = nmcRes.lastCheckedDate || new Date()
        doctor.verificationSource = nmcRes.verificationSource
        if (nmcRes.automatedVerified) {
            doctor.verificationStatus = 'Verified'
            doctor.verificationDate = nmcRes.verificationDate || new Date()
            doctor.lastVerifiedDate = doctor.verificationDate
            if (nmcRes.nmrUid) doctor.nmrUid = nmcRes.nmrUid
        }
        await doctor.save()

        return res.json({
            success: true,
            nmcResult: nmcRes,
            doctor: toDoctorResponse(doctor, null, { isOwner: true })
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to run NMC verification')
    }
}

// POST /api/admin/external-doctors/:id/resolve-conflict
const resolveDoctorConflictAdmin = async (req, res) => {
    try {
        const { id } = req.params
        const { resolution = 'keep_local' } = req.body || {}
        if (!isValidId(id)) return sendInvalidId(res, 'doctor')

        const doctor = await doctorModel.findById(id)
        if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' })

        if (resolution === 'accept_external' && doctor.conflictDetails?.externalData) {
            const ext = doctor.conflictDetails.externalData
            if (ext.registrationNumber) doctor.registrationNumber = ext.registrationNumber
            if (ext.medicalCouncil) doctor.medicalCouncil = ext.medicalCouncil
            if (ext.degree) doctor.degree = ext.degree
        }

        doctor.conflictFlag = false
        doctor.conflictDetails = null
        await doctor.save()

        await logAudit({
            actorId: req.adminId,
            action: 'doctor.conflict_resolved',
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Resolved external sync conflict (${resolution}) for ${doctor.name}`
        })

        return res.json({
            success: true,
            message: `Conflict resolved (${resolution})`,
            doctor: toDoctorResponse(doctor, null, { isOwner: true })
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to resolve conflict')
    }
}

// GET /api/admin/external-doctors/claims
const listDoctorClaimsAdmin = async (req, res) => {
    try {
        const { type, status } = req.query
        const filter = {}
        if (type && ['claim', 'invitation'].includes(type)) filter.type = type
        if (status && ['pending', 'approved', 'rejected'].includes(status)) filter.status = status

        const claims = await doctorClaimModel
            .find(filter)
            .sort({ createdAt: -1 })
            .limit(100)
            .populate('doctorId', 'name speciality registrationNumber medicalCouncil source externalRegistrySource city state')
            .populate('requestedByUserId', 'name email')

        return res.json({ success: true, claims })
    } catch (error) {
        sendServerError(res, error, 'Unable to load doctor claims and invitations')
    }
}

// PUT /api/admin/external-doctors/claims/:claimId/review
const reviewDoctorClaimAdmin = async (req, res) => {
    try {
        const { claimId } = req.params
        const { decision, reviewNote = '' } = req.body || {}

        if (!isValidId(claimId)) return sendInvalidId(res, 'claim')
        if (!['approved', 'rejected'].includes(decision)) {
            return res.status(400).json({ success: false, message: 'Decision must be approved or rejected' })
        }

        const claim = await doctorClaimModel.findById(claimId)
        if (!claim) return res.status(404).json({ success: false, message: 'Claim not found' })

        const doctor = await doctorModel.findById(claim.doctorId)
        if (!doctor) return res.status(404).json({ success: false, message: 'Associated doctor profile not found' })

        claim.status = decision
        claim.reviewedBy = isValidId(req.adminId) ? req.adminId : null
        claim.reviewedAt = new Date()
        claim.reviewNote = String(reviewNote || '').trim().slice(0, 500)
        await claim.save()

        if (claim.type === 'claim') {
            if (decision === 'approved') {
                if (!claim.consentDisplayProfile || !claim.consentAcceptAppointments || !claim.termsAccepted) {
                    return res.status(400).json({
                        success: false,
                        message: 'Cannot approve claim without explicit doctor consents.'
                    })
                }
                doctor.name = claim.submittedName || doctor.name
                doctor.email = claim.submittedEmail
                doctor.password = claim.passwordHash
                doctor.phone = claim.submittedPhone || doctor.phone
                doctor.registrationNumber = claim.submittedRegistrationNumber || doctor.registrationNumber
                doctor.medicalCouncil = claim.submittedMedicalCouncil || doctor.medicalCouncil
                doctor.degree = claim.submittedDegree || doctor.degree
                if (claim.submittedHprId) doctor.hprId = claim.submittedHprId
                if (claim.submittedSpeciality) doctor.speciality = claim.submittedSpeciality
                doctor.serviceType = claim.serviceType || 'both'
                doctor.isOnlineOnly = claim.serviceType === 'online_only'
                doctor.fees = claim.fees || 500
                doctor.languages = claim.languages?.length ? claim.languages : ['English', 'Hindi']

                doctor.profileCategory = 'prescripto_registered'
                doctor.hasJoinedPrescripto = true
                doctor.onboardingOrigin = 'claimed'
                doctor.claimStatus = 'claimed'
                doctor.approvalStatus = 'approved'
                doctor.verificationStatus = 'Verified'
                doctor.verificationSource = 'Prescripto Admin Claim Verification'
                doctor.verificationDate = new Date()
                doctor.lastVerifiedDate = new Date()
                doctor.bookingConsentGiven = true
                doctor.bookingConsentDate = claim.consentTimestamp || new Date()
                doctor.termsAccepted = true
                doctor.termsAcceptedAt = claim.consentTimestamp || new Date()
                doctor.available = true
                doctor.bookingStatus = 'accepting'
                doctor.availability = defaultAvailability

                doctor.consultationModes = {
                    offline: {
                        enabled: claim.serviceType !== 'online_only',
                        fee: doctor.fees,
                        allowPayAtClinic: true
                    },
                    online: {
                        enabled: Boolean(claim.consentOnlineConsultations),
                        fee: doctor.fees,
                        approvalStatus: claim.consentOnlineConsultations ? 'approved' : 'disabled',
                        approvedAt: claim.consentOnlineConsultations ? new Date() : null
                    }
                }
                if (claim.consentOnlineConsultations) {
                    doctor.onlineConsentGiven = true
                    doctor.onlineConsentDate = new Date()
                    doctor.isOnlineConsultationEnabled = true
                    doctor.onlineConsultationStatus = 'approved'
                }

                await doctor.save()
                await notifyDoctorByEmail(
                    doctor,
                    'Profile Claim Approved – Welcome to Prescripto',
                    `Your profile claim for ${doctor.name} has been verified and approved. You can now log in to your Doctor Dashboard.`
                )
            } else {
                doctor.claimStatus = 'rejected'
                await doctor.save()
            }
        }

        await logAudit({
            actorId: req.adminId,
            action: `doctor.claim_${decision}`,
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Admin ${decision} ${claim.type} for ${doctor.name}`
        })

        return res.json({
            success: true,
            message: `${claim.type === 'claim' ? 'Profile claim' : 'Invitation'} ${decision}`,
            claim
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to review claim')
    }
}

// POST /api/admin/external-doctors/test-abdm
const testAbdmConnectionAdmin = async (req, res) => {
    try {
        const result = await testAbdmConnection()
        return res.json({ success: true, ...result })
    } catch (error) {
        sendServerError(res, error, 'Unable to test ABDM HPR connection')
    }
}

// GET /api/admin/external-doctors/sync-logs
const listExternalSyncLogsAdmin = async (req, res) => {
    try {
        const logs = await externalSyncLogModel.find().sort({ createdAt: -1 }).limit(30).lean()
        return res.json({ success: true, logs })
    } catch (error) {
        sendServerError(res, error, 'Unable to load external sync logs')
    }
}

const getCurrentMonthString = () => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

const computeDoctorDefaultSalary = (doc) => {
    const fee = Number(doc.consultationModes?.offline?.fee ?? doc.fees ?? 500)
    const exp = Number(doc.experienceYears || 3)
    const specBonusMap = {
        Cardiologist: 18000,
        Neurologist: 16000,
        Orthopedist: 14000,
        Surgeon: 15000,
        'Plastic Surgeon': 15000,
        Gastroenterologist: 12000,
        Gynecologist: 10000,
        Pediatricians: 8000,
        Dermatologist: 7000
    }
    const specBonus = specBonusMap[doc.speciality] || 4000
    const idSeed = String(doc._id || doc.name || '')
        .split('')
        .reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    const variance = (idSeed % 7) * 1000
    const raw = 38000 + Math.min(25, Math.max(1, exp)) * 2200 + Math.max(0, fee - 300) * 35 + specBonus + variance
    return Math.round(raw / 1000) * 1000
}

// GET /api/admin/payroll/summary?month=YYYY-MM
const getDoctorPayrollSummaryAdmin = async (req, res) => {
    try {
        const monthParam = String(req.query.month || '').trim()
        const month = /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : getCurrentMonthString()

        const [doctors, monthAppointments, payouts] = await Promise.all([
            doctorModel
                .find({
                    profileCategory: { $ne: 'external_discovered' },
                    isRemoved: { $ne: true }
                })
                .select('name speciality image fees experienceYears consultationModes monthlySalary salaryConfiguredByAdmin platformCommissionPercent approvalStatus')
                .sort({ name: 1 })
                .lean(),
            appointmentModel
                .find({
                    date: { $regex: `^${month}-` },
                    status: { $nin: ['Cancelled', 'Rejected'] },
                    paymentStatus: 'Paid'
                })
                .select('doctorId amount consultationFee convenienceFee platformCommissionAmount doctorEarningsAmount')
                .lean(),
            doctorSalaryPayoutModel.find({ month }).lean()
        ])

        const payoutMap = new Map(payouts.map((p) => [String(p.doctorId), p]))
        const statsByDoctor = new Map()

        for (const appt of monthAppointments) {
            const key = String(appt.doctorId)
            if (!statsByDoctor.has(key)) {
                statsByDoctor.set(key, {
                    totalConsultations: 0,
                    grossFeeCollected: 0,
                    convenienceFeeCollected: 0,
                    adminCommissionAmount: 0,
                    doctorFeeShare: 0
                })
            }
            const entry = statsByDoctor.get(key)
            const fee = Number(appt.consultationFee ?? appt.amount ?? 0)
            const convFee = Number(appt.convenienceFee || 0)
            entry.totalConsultations += 1
            entry.grossFeeCollected += fee
            entry.convenienceFeeCollected += convFee
            entry.adminCommissionAmount += Number(appt.platformCommissionAmount || 0)
            entry.doctorFeeShare += Number(appt.doctorEarningsAmount || 0)
        }

        let totalPatientPaymentsCollected = 0
        let totalConvenienceFeesCollected = 0
        let totalAdminCommissionKept = 0
        let totalDoctorFeeShare = 0
        let totalMonthlySalaries = 0
        let totalSalariesPaid = 0
        let totalSalariesPending = 0
        let paidDoctorsCount = 0
        let pendingDoctorsCount = 0

        const doctorRows = doctors.map((doc) => {
            const docId = String(doc._id)
            const commPct = Number.isFinite(Number(doc.platformCommissionPercent))
                ? Number(doc.platformCommissionPercent)
                : 10
            const fixedSalary = doc.salaryConfiguredByAdmin && Number(doc.monthlySalary) > 0
                ? Number(doc.monthlySalary)
                : computeDoctorDefaultSalary(doc)

            const apptStats = statsByDoctor.get(docId) || {
                totalConsultations: 0,
                grossFeeCollected: 0,
                convenienceFeeCollected: 0,
                adminCommissionAmount: 0,
                doctorFeeShare: 0
            }

            // Backfill commission split for older paid appointments that didn't store split fields
            let adminComm = apptStats.adminCommissionAmount
            let docShare = apptStats.doctorFeeShare
            if (apptStats.grossFeeCollected > 0 && adminComm === 0 && docShare === 0) {
                adminComm = Math.round(apptStats.grossFeeCollected * (commPct / 100))
                docShare = Math.max(0, apptStats.grossFeeCollected - adminComm)
            }

            const payout = payoutMap.get(docId)
            const isPaid = payout?.status === 'Paid'

            totalPatientPaymentsCollected += apptStats.grossFeeCollected + apptStats.convenienceFeeCollected
            totalConvenienceFeesCollected += apptStats.convenienceFeeCollected
            totalAdminCommissionKept += adminComm
            totalDoctorFeeShare += docShare
            totalMonthlySalaries += fixedSalary

            if (isPaid) {
                paidDoctorsCount += 1
                totalSalariesPaid += Number(payout.paidAmount || fixedSalary)
            } else {
                pendingDoctorsCount += 1
                totalSalariesPending += fixedSalary
            }

            return {
                doctorId: doc._id,
                name: doc.name,
                speciality: doc.speciality,
                image: doc.image,
                approvalStatus: doc.approvalStatus,
                shownFee: Number(doc.consultationModes?.offline?.fee ?? doc.fees ?? 500),
                onlineFee: Number(doc.consultationModes?.online?.fee ?? doc.fees ?? 500),
                monthlySalary: fixedSalary,
                platformCommissionPercent: commPct,
                totalConsultations: apptStats.totalConsultations,
                grossFeeCollected: apptStats.grossFeeCollected,
                convenienceFeeCollected: apptStats.convenienceFeeCollected,
                adminCommissionAmount: adminComm,
                doctorFeeShare: docShare,
                payoutStatus: isPaid ? 'Paid' : 'Pending',
                paidAmount: isPaid ? Number(payout.paidAmount || fixedSalary) : 0,
                paidAt: payout?.paidAt || null,
                paymentMethod: payout?.paymentMethod || '',
                transactionRef: payout?.transactionRef || '',
                notes: payout?.notes || ''
            }
        })

        return res.json({
            success: true,
            month,
            paymentDestination: 'Platform / Admin Razorpay Account (100% collected by Admin)',
            summary: {
                totalDoctors: doctorRows.length,
                totalPatientPaymentsCollected,
                totalConvenienceFeesCollected,
                totalAdminCommissionKept,
                totalPlatformRevenue: totalAdminCommissionKept + totalConvenienceFeesCollected,
                totalDoctorFeeShare,
                totalMonthlySalaries,
                totalSalariesPaid,
                totalSalariesPending,
                paidDoctorsCount,
                pendingDoctorsCount
            },
            doctors: doctorRows
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to load doctor payroll summary')
    }
}

// PUT /api/admin/payroll/doctor/:doctorId/config
const updateDoctorPayrollConfigAdmin = async (req, res) => {
    try {
        const { doctorId } = req.params
        const { monthlySalary, platformCommissionPercent } = req.body || {}

        if (!isValidId(doctorId)) return sendInvalidId(res, 'doctor')

        const update = {}
        if (monthlySalary !== undefined) {
            const sal = Number(monthlySalary)
            if (!Number.isFinite(sal) || sal < 0) {
                return res.status(400).json({ success: false, message: 'Monthly salary must be a valid non-negative number' })
            }
            update.monthlySalary = Math.round(sal)
            update.salaryConfiguredByAdmin = true
        }
        if (platformCommissionPercent !== undefined) {
            const pct = Number(platformCommissionPercent)
            if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
                return res.status(400).json({ success: false, message: 'Admin commission % must be between 0 and 100' })
            }
            update.platformCommissionPercent = pct
        }

        const doctor = await doctorModel.findByIdAndUpdate(doctorId, update, { new: true })
            .select('name monthlySalary platformCommissionPercent')
        if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' })

        await logAudit({
            actorRole: 'admin',
            actorId: req.adminId,
            action: 'PAYROLL_CONFIG_UPDATED',
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Updated salary ₹${doctor.monthlySalary}, Admin commission ${doctor.platformCommissionPercent}%`
        })

        return res.json({
            success: true,
            message: 'Doctor salary & commission settings updated',
            doctor
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to update doctor payroll config')
    }
}

// POST /api/admin/payroll/doctor/:doctorId/pay
const markDoctorSalaryPaidAdmin = async (req, res) => {
    try {
        const { doctorId } = req.params
        const {
            month,
            paidAmount,
            paymentMethod = 'Bank Transfer / NEFT',
            transactionRef = '',
            notes = ''
        } = req.body || {}

        if (!isValidId(doctorId)) return sendInvalidId(res, 'doctor')
        const targetMonth = /^\d{4}-\d{2}$/.test(String(month || '').trim())
            ? String(month).trim()
            : getCurrentMonthString()

        const doctor = await doctorModel.findById(doctorId)
            .select('name speciality fees experienceYears consultationModes monthlySalary salaryConfiguredByAdmin platformCommissionPercent')
        if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' })

        const fixedSalary = doctor.salaryConfiguredByAdmin && Number(doctor.monthlySalary) > 0
            ? Number(doctor.monthlySalary)
            : computeDoctorDefaultSalary(doctor)
        const commPct = Number.isFinite(Number(doctor.platformCommissionPercent)) ? Number(doctor.platformCommissionPercent) : 10
        const finalPaidAmount = paidAmount !== undefined && Number(paidAmount) > 0
            ? Math.round(Number(paidAmount))
            : fixedSalary

        const monthAppts = await appointmentModel.find({
            doctorId,
            date: { $regex: `^${targetMonth}-` },
            status: { $nin: ['Cancelled', 'Rejected'] },
            paymentStatus: 'Paid'
        }).select('amount consultationFee platformCommissionAmount doctorEarningsAmount').lean()

        let grossFeeCollected = 0
        let adminCommissionAmount = 0
        let doctorFeeShare = 0
        for (const a of monthAppts) {
            const fee = Number(a.consultationFee ?? a.amount ?? 0)
            grossFeeCollected += fee
            adminCommissionAmount += Number(a.platformCommissionAmount || 0)
            doctorFeeShare += Number(a.doctorEarningsAmount || 0)
        }
        if (grossFeeCollected > 0 && adminCommissionAmount === 0 && doctorFeeShare === 0) {
            adminCommissionAmount = Math.round(grossFeeCollected * (commPct / 100))
            doctorFeeShare = Math.max(0, grossFeeCollected - adminCommissionAmount)
        }

        const payout = await doctorSalaryPayoutModel.findOneAndUpdate(
            { doctorId, month: targetMonth },
            {
                $set: {
                    doctorId,
                    month: targetMonth,
                    fixedMonthlySalary: fixedSalary,
                    totalConsultations: monthAppts.length,
                    grossFeeCollected,
                    adminCommissionPercent: commPct,
                    adminCommissionAmount,
                    doctorFeeShare,
                    paidAmount: finalPaidAmount,
                    status: 'Paid',
                    paidAt: new Date(),
                    paidBy: isValidId(req.adminId) ? req.adminId : null,
                    paymentMethod,
                    transactionRef: String(transactionRef || '').trim().slice(0, 120),
                    notes: String(notes || '').trim().slice(0, 500)
                }
            },
            { upsert: true, new: true }
        )

        await notifyDoctor(
            doctorId,
            'Monthly Salary Paid',
            `Your salary of ₹${finalPaidAmount} for ${targetMonth} has been paid by Prescripto Admin (${paymentMethod}${transactionRef ? `, Ref: ${transactionRef}` : ''}).`,
            null
        )

        await logAudit({
            actorRole: 'admin',
            actorId: req.adminId,
            action: 'DOCTOR_SALARY_PAID',
            targetType: 'doctor',
            targetId: doctor._id,
            targetName: doctor.name,
            summary: `Paid ₹${finalPaidAmount} salary for ${targetMonth} (${paymentMethod})`
        })

        return res.json({
            success: true,
            message: `Salary marked Paid for Dr. ${doctor.name} (${targetMonth})`,
            payout
        })
    } catch (error) {
        sendServerError(res, error, 'Unable to record salary payout')
    }
}

export {
    listDoctors,
    setDoctorApproval,
    updateDoctor,
    updateDoctorAvailabilityByAdmin,
    deleteDoctor,
    updateDoctorImageByAdmin,
    listPatients,
    setPatientBlocked,
    listAppointments,
    cancelAppointmentByAdmin,
    resolveAppointmentDispute,
    updateAppointmentStatusByAdmin,
    getDoctorAttendanceMetrics,
    markRefunded,
    listHospitals,
    getHospitalAdminById,
    addHospital,
    createHospital,
    updateHospital,
    verifyHospital,
    deleteHospital,
    bulkImportHospitals,
    bulkImportDoctors,
    listSpecialties,
    createSpecialty,
    updateSpecialty,
    listAuditLogs,
    listMessages,
    validateHospitalFields,
    listConsultationDoctors,
    approveDoctorVideoConsultation,
    rejectDoctorVideoConsultation,
    suspendDoctorVideoConsultation,
    getConsultationAnalytics,
    getOnlineDoctorDiagnosticReport,
    adminAddOnlineDoctor,
    getComprehensiveDoctorDiagnostic,
    getExternalDoctorIntegrationStatus,
    syncExternalDoctorsAdmin,
    listExternalDoctorsAdmin,
    verifyDoctorNmcAdmin,
    resolveDoctorConflictAdmin,
    listDoctorClaimsAdmin,
    reviewDoctorClaimAdmin,
    listExternalSyncLogsAdmin,
    testAbdmConnectionAdmin,
    getDoctorPayrollSummaryAdmin,
    updateDoctorPayrollConfigAdmin,
    markDoctorSalaryPaidAdmin
}
