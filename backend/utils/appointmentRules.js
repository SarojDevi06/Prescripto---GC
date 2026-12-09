import { APPOINTMENT_STATUS as STATUS } from './constants.js'

// Which status can change into which status, depending on who is changing it.
// Anything not listed here is not allowed.
const doctorRules = {
    [STATUS.PENDING]: [STATUS.CONFIRMED, STATUS.REJECTED, STATUS.CANCELLED],
    [STATUS.UPCOMING]: [STATUS.CONFIRMED, STATUS.CANCELLED],
    [STATUS.CONFIRMED]: [
        STATUS.CHECKED_IN,
        STATUS.IN_PROGRESS,
        STATUS.COMPLETED,
        STATUS.PATIENT_NO_SHOW,
        STATUS.DOCTOR_NO_SHOW,
        STATUS.CANCELLED,
        STATUS.NO_SHOW
    ],
    [STATUS.AWAITING_CONFIRMATION]: [
        STATUS.CHECKED_IN,
        STATUS.IN_PROGRESS,
        STATUS.COMPLETED,
        STATUS.PATIENT_NO_SHOW,
        STATUS.DOCTOR_NO_SHOW,
        STATUS.CANCELLED,
        STATUS.NO_SHOW
    ],
    [STATUS.CHECKED_IN]: [
        STATUS.IN_PROGRESS,
        STATUS.COMPLETED,
        STATUS.PATIENT_NO_SHOW,
        STATUS.CANCELLED
    ],
    [STATUS.IN_PROGRESS]: [
        STATUS.COMPLETED,
        STATUS.CANCELLED
    ],
    [STATUS.DISPUTED]: [
        STATUS.COMPLETED,
        STATUS.PATIENT_NO_SHOW,
        STATUS.DOCTOR_NO_SHOW
    ]
}

const patientRules = {
    [STATUS.PENDING]: [STATUS.CANCELLED],
    [STATUS.UPCOMING]: [STATUS.CANCELLED],
    [STATUS.CONFIRMED]: [STATUS.CANCELLED]
}

const adminRules = {
    [STATUS.PENDING]: [STATUS.CANCELLED, STATUS.CONFIRMED],
    [STATUS.UPCOMING]: [STATUS.CANCELLED, STATUS.CONFIRMED],
    [STATUS.CONFIRMED]: [
        STATUS.CANCELLED,
        STATUS.CHECKED_IN,
        STATUS.IN_PROGRESS,
        STATUS.COMPLETED,
        STATUS.PATIENT_NO_SHOW,
        STATUS.DOCTOR_NO_SHOW
    ],
    [STATUS.AWAITING_CONFIRMATION]: [
        STATUS.CANCELLED,
        STATUS.COMPLETED,
        STATUS.PATIENT_NO_SHOW,
        STATUS.DOCTOR_NO_SHOW,
        STATUS.CONFIRMED
    ],
    [STATUS.CHECKED_IN]: [
        STATUS.CANCELLED,
        STATUS.COMPLETED,
        STATUS.PATIENT_NO_SHOW
    ],
    [STATUS.IN_PROGRESS]: [
        STATUS.CANCELLED,
        STATUS.COMPLETED
    ],
    [STATUS.DISPUTED]: [
        STATUS.COMPLETED,
        STATUS.PATIENT_NO_SHOW,
        STATUS.DOCTOR_NO_SHOW,
        STATUS.CANCELLED,
        STATUS.CONFIRMED
    ],
    [STATUS.PATIENT_NO_SHOW]: [
        STATUS.COMPLETED,
        STATUS.DOCTOR_NO_SHOW,
        STATUS.CANCELLED
    ],
    [STATUS.DOCTOR_NO_SHOW]: [
        STATUS.COMPLETED,
        STATUS.PATIENT_NO_SHOW,
        STATUS.CANCELLED
    ],
    [STATUS.COMPLETED]: [
        STATUS.DISPUTED,
        STATUS.PATIENT_NO_SHOW,
        STATUS.DOCTOR_NO_SHOW
    ]
}

const systemRules = {
    [STATUS.PENDING]: [STATUS.AWAITING_CONFIRMATION],
    [STATUS.UPCOMING]: [STATUS.AWAITING_CONFIRMATION],
    [STATUS.CONFIRMED]: [STATUS.AWAITING_CONFIRMATION]
}

const rulesByRole = {
    doctor: doctorRules,
    staff: doctorRules,
    patient: patientRules,
    admin: adminRules,
    system: systemRules
}

export const canChangeStatus = (role, fromStatus, toStatus) => {
    const allowed = (rulesByRole[role] || {})[fromStatus] || []
    return allowed.includes(toStatus)
}

// Rejected, cancelled, and rescheduled appointments give the time slot back to other patients
export const freesSlot = (status) => {
    return (
        status === STATUS.REJECTED ||
        status === STATUS.CANCELLED ||
        status === STATUS.RESCHEDULED
    )
}

// Builds the text used to block a slot. The database has a unique index on this
// field, so two patients can never hold the same doctor, date and time.
export const makeSlotKey = (doctorId, date, time) => {
    return `${doctorId}_${date}_${time}`
}
