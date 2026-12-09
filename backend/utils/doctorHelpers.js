import mongoose from 'mongoose'
import appointmentModel from '../models/appointmentModel.js'
import { calculateReliability } from './reliability.js'
import { defaultAvailability } from './slots.js'
import { getNow, addDays } from './clinicTime.js'
import {
    MAX_BOOKING_DAYS,
    BOOKING_AVAILABILITY_LABELS,
    normalizeSpecialtyName
} from './constants.js'

// Doctors that patients are allowed to book on Prescripto.
// Excludes unclaimed externally discovered registry profiles.
export const approvedDoctorFilter = {
    profileCategory: { $ne: 'external_discovered' },
    hasJoinedPrescripto: { $ne: false },
    approvalStatus: { $nin: ['pending', 'rejected'] },
    verificationStatus: { $nin: ['Pending Verification', 'Inactive'] }
}

// Strict eligibility check for booking appointments (offline or online)
export const isDoctorBookable = (doctor, consultationType = 'offline') => {
    if (!doctor) return { bookable: false, reason: 'Doctor not found' }
    if (doctor.profileCategory === 'external_discovered' || doctor.hasJoinedPrescripto === false) {
        return { bookable: false, reason: 'This external registry doctor has not joined Prescripto or consented to accept appointments yet.' }
    }
    if (doctor.approvalStatus === 'pending' || doctor.approvalStatus === 'rejected') {
        return { bookable: false, reason: 'Doctor registration is not approved' }
    }
    if (doctor.verificationStatus === 'Pending Verification' || doctor.verificationStatus === 'Inactive') {
        return { bookable: false, reason: 'Doctor credentials are not verified' }
    }
    if (doctor.bookingConsentGiven === false || doctor.termsAccepted === false) {
        return { bookable: false, reason: 'Doctor has not consented to Prescripto booking terms' }
    }
    if (!doctor.available || resolveDoctorBookingStatus(doctor) !== 'accepting') {
        return { bookable: false, reason: 'This doctor is not accepting appointments right now' }
    }
    if (consultationType === 'online') {
        const onlineMode = doctor.consultationModes?.online
        if (!onlineMode?.enabled || onlineMode?.approvalStatus !== 'approved') {
            return { bookable: false, reason: 'This doctor is not currently approved for online video consultations.' }
        }
        if (doctor.onlineConsentGiven === false) {
            return { bookable: false, reason: 'Doctor has not provided explicit online consultation consent.' }
        }
    }
    return { bookable: true }
}

// What a hospital looks like when it is attached to a doctor
export const hospitalFields =
    'name type line1 address city district state pinCode latitude longitude phone website availableSpecialties facilities consultationAvailability operatingHours emergencyServices appointmentBookingAvailable verificationStatus lastVerifiedDate sourceReference verified'

export const resolveDoctorBookingStatus = (doctorObj) => {
    if (doctorObj.verificationStatus === 'Pending Verification' || doctorObj.approvalStatus === 'pending') {
        return 'unconfirmed'
    }
    if (doctorObj.verificationStatus === 'Inactive' || doctorObj.approvalStatus === 'rejected') {
        return 'not_accepting_online'
    }
    if (doctorObj.available === false) {
        return 'temporarily_unavailable'
    }
    if (doctorObj.bookingStatus && doctorObj.bookingStatus !== 'unconfirmed') {
        return doctorObj.bookingStatus
    }
    return 'accepting'
}

// Counts completed appointments and appointments cancelled by the doctor,
// then turns the counts into reliability numbers. One database query for all doctors.
export const getReliabilityMap = async (doctorIds) => {
    if (!doctorIds || doctorIds.length === 0) return new Map()

    const objectIds = doctorIds.map(id => new mongoose.Types.ObjectId(String(id)))

    const counts = await appointmentModel.aggregate([
        {
            $match: {
                doctorId: { $in: objectIds },
                $or: [
                    { status: 'Completed' },
                    { status: 'Cancelled', cancelledBy: 'doctor' }
                ]
            }
        },
        {
            $group: {
                _id: { doctorId: '$doctorId', status: '$status' },
                count: { $sum: 1 }
            }
        }
    ])

    const map = new Map()

    doctorIds.forEach(id => map.set(String(id), { completed: 0, cancelled: 0 }))

    counts.forEach((row) => {
        const entry = map.get(String(row._id.doctorId))
        if (!entry) return

        if (row._id.status === 'Completed') {
            entry.completed = row.count
        } else {
            entry.cancelled = row.count
        }
    })

    const result = new Map()

    map.forEach((value, key) => {
        result.set(key, calculateReliability(value.completed, value.cancelled))
    })

    return result
}

// Turns a doctor document into the safe object we send to the frontend.
//   - removes the password
//   - puts the populated hospital in "hospital"
//   - adds the reliability numbers
//   - fills in the default working hours if the doctor has not set any
export const toDoctorResponse = (
    doctor,
    reliabilityMap,
    { isOwner = false, distanceKm = null, distanceMeters = null, formattedDistance = null, matchTier = null } = {}
) => {
    const result = typeof doctor.toObject === 'function' ? doctor.toObject() : { ...doctor }

    delete result.password

    const clinicToday = getNow().date
    const maxBookingDate = addDays(clinicToday, MAX_BOOKING_DAYS)

    result.clinicToday = clinicToday
    result.maxBookingDate = maxBookingDate
    result.upcomingLeaveDates = Array.isArray(result.unavailableDates)
        ? result.unavailableDates.filter(d => d >= clinicToday && d <= maxBookingDate).sort()
        : []

    // Private details are only for the doctor themselves and the admin
    if (!isOwner) {
        delete result.email
        delete result.approvalNote
        delete result.unavailableDates
    }

    const hospital = result.hospitalId && result.hospitalId._id ? result.hospitalId : null

    result.hospital = hospital
    result.hospitalId = hospital ? hospital._id : (result.hospitalId || null)

    // Inherit missing geographic fields safely from affiliated hospital if available
    if (hospital) {
        if (!result.city && hospital.city) result.city = hospital.city
        if (!result.district && hospital.district) result.district = hospital.district
        if (!result.state && hospital.state) result.state = hospital.state
        if (!result.pinCode && hospital.pinCode) result.pinCode = hospital.pinCode
        if (!result.clinicAddress && (hospital.address || hospital.line1)) {
            result.clinicAddress = hospital.address || hospital.line1
        }
        if ((result.latitude === null || result.latitude === undefined) && hospital.latitude != null) {
            result.latitude = hospital.latitude
            result.longitude = hospital.longitude
        }
    }

    if (!result.availability || (Array.isArray(result.availability) && result.availability.length === 0)) {
        result.availability = defaultAvailability
    }

    result.normalizedSpeciality = normalizeSpecialtyName(result.speciality)
    result.specialties = Array.isArray(result.specialties) && result.specialties.length > 0
        ? result.specialties
        : [result.normalizedSpeciality || result.speciality]
    result.practiceLocations = Array.isArray(result.practiceLocations) ? result.practiceLocations : []
    result.registrationDetails = result.registrationDetails || {
        registrationNumber: result.registrationNumber || '',
        medicalCouncil: result.medicalCouncil || '',
        registrationYear: null
    }
    result.source = result.source || 'prescripto'
    result.status = result.status || 'active'
    result.verificationStatus =
        result.verificationStatus ||
        (result.approvalStatus === 'pending'
            ? 'Pending Verification'
            : result.approvalStatus === 'rejected'
                ? 'Inactive'
                : 'Verified')

    const bookingStatus = resolveDoctorBookingStatus(result)
    result.bookingStatus = bookingStatus
    result.bookingStatusLabel = BOOKING_AVAILABILITY_LABELS[bookingStatus] || BOOKING_AVAILABILITY_LABELS.unconfirmed

    if (distanceKm !== null && distanceKm !== undefined) {
        result.distanceKm = Number(distanceKm)
        result.distanceMeters = distanceMeters !== null && distanceMeters !== undefined ? distanceMeters : Math.round(Number(distanceKm) * 1000)
        result.formattedDistance =
            formattedDistance ||
            (Number(distanceKm) < 1 ? `${Math.round(Number(distanceKm) * 1000)} m` : `${Number(distanceKm).toFixed(2)} km`)
    }

    const defaultFee = typeof result.fees === 'number' && result.fees > 0 ? result.fees : 500
    const rawModes = result.consultationModes || {}
    result.consultationModes = {
        offline: {
            enabled: rawModes.offline?.enabled !== undefined ? Boolean(rawModes.offline.enabled) : true,
            fee: typeof rawModes.offline?.fee === 'number' ? rawModes.offline.fee : defaultFee,
            allowPayAtClinic: rawModes.offline?.allowPayAtClinic !== undefined ? Boolean(rawModes.offline.allowPayAtClinic) : true
        },
        online: {
            enabled: rawModes.online?.enabled !== undefined ? Boolean(rawModes.online.enabled) : false,
            fee: typeof rawModes.online?.fee === 'number' ? rawModes.online.fee : defaultFee,
            approvalStatus: rawModes.online?.approvalStatus || 'disabled',
            rejectionReason: isOwner ? (rawModes.online?.rejectionReason || '') : undefined,
            requestedAt: isOwner ? (rawModes.online?.requestedAt || null) : undefined,
            approvedAt: isOwner ? (rawModes.online?.approvedAt || null) : undefined,
            availableDays: Array.isArray(rawModes.online?.availableDays) ? rawModes.online.availableDays : [],
            availableSlots: Array.isArray(rawModes.online?.availableSlots) ? rawModes.online.availableSlots : [],
            slotDuration: rawModes.online?.slotDuration || 30,
            instantConsultationEnabled: rawModes.online?.instantConsultationEnabled !== false,
            instructions: rawModes.online?.instructions || ''
        }
    }

    const isOnlineOnly = result.serviceType === 'online_only' || Boolean(result.isOnlineOnly) || (result.consultationModes.offline.enabled === false && result.consultationModes.online.enabled)
    result.serviceType = isOnlineOnly ? 'online_only' : (result.serviceType || (result.consultationModes.online.enabled ? 'both' : 'offline_only'))
    result.isOnlineOnly = isOnlineOnly
    result.languages = Array.isArray(result.languages) && result.languages.length > 0 ? result.languages : ['English', 'Hindi']

    const LIVE_LABELS = {
        online_now: 'Online Now – Available for Consultation',
        available_today: 'Available Today',
        next_available_slot: 'Next Available Slot',
        busy: 'Busy – In Consultation',
        offline: 'Offline',
        temporarily_unavailable: 'Temporarily Unavailable'
    }
    const liveStatus = result.liveAvailabilityStatus || (result.available ? 'available_today' : 'offline')
    result.liveAvailabilityStatus = liveStatus
    result.liveAvailabilityLabel = LIVE_LABELS[liveStatus] || 'Offline'

    const isExternalDiscovered = result.profileCategory === 'external_discovered' || result.hasJoinedPrescripto === false
    result.profileCategory = isExternalDiscovered ? 'external_discovered' : 'prescripto_registered'
    result.hasJoinedPrescripto = !isExternalDiscovered
    result.isExternalDiscovered = isExternalDiscovered
    result.externalRegistrySource = result.externalRegistrySource || ''
    result.externalSourceId = result.externalSourceId || ''
    result.hprId = result.hprId || ''
    result.nmrUid = result.nmrUid || ''
    result.verificationSource = result.verificationSource || ''
    result.verificationDate = result.verificationDate || result.lastVerifiedDate || null
    result.lastCheckedDate = result.lastCheckedDate || null
    result.lastSyncedAt = result.lastSyncedAt || null
    result.claimStatus = result.claimStatus || (isExternalDiscovered ? 'unclaimed' : 'claimed')

    if (isExternalDiscovered) {
        result.available = false
        result.bookingStatus = 'unconfirmed'
        result.bookingStatusLabel = 'External Registry Profile – Not Joined Prescripto'
        result.liveAvailabilityStatus = 'offline'
        result.liveAvailabilityLabel = 'Registry Directory Only'
        result.availability = []
        result.consultationModes.offline.enabled = false
        result.consultationModes.online.enabled = false
    }

    result.matchTier = matchTier || doctor.matchTier || (result.distanceKm !== null && result.distanceKm > 15 ? 'nearby' : 'exact')

    result.reliability = reliabilityMap
        ? reliabilityMap.get(String(doctor._id))
        : undefined

    return result
}
