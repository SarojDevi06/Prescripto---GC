// Values used across backend models, validators, controllers, and catalog seeding.

export const APPOINTMENT_STATUS = {
    UPCOMING: 'Upcoming',
    CONFIRMED: 'Confirmed',
    AWAITING_CONFIRMATION: 'Awaiting Attendance Confirmation',
    CHECKED_IN: 'Checked In',
    IN_PROGRESS: 'In Progress',
    COMPLETED: 'Completed',
    PATIENT_NO_SHOW: 'Patient No-Show',
    DOCTOR_NO_SHOW: 'Doctor/Clinic No-Show',
    CANCELLED: 'Cancelled',
    RESCHEDULED: 'Rescheduled',
    DISPUTED: 'Disputed',
    // Legacy support
    PENDING: 'Pending',
    REJECTED: 'Rejected',
    NO_SHOW: 'No-Show'
}

export const ALL_APPOINTMENT_STATUSES = [
    'Upcoming',
    'Confirmed',
    'Awaiting Attendance Confirmation',
    'Checked In',
    'In Progress',
    'Completed',
    'Patient No-Show',
    'Doctor/Clinic No-Show',
    'Cancelled',
    'Rescheduled',
    'Disputed',
    'Pending',
    'Rejected',
    'No-Show'
]

// Statuses where the time slot is still taken
export const ACTIVE_STATUSES = [
    'Pending',
    'Upcoming',
    'Confirmed',
    'Checked In',
    'In Progress',
    'Awaiting Attendance Confirmation',
    'Disputed'
]

// How many days ahead a patient can book
export const MAX_BOOKING_DAYS = 30

// A doctor's reliability % is shown only after this many finished appointments
export const MIN_APPOINTMENTS_FOR_RELIABILITY = 5

// Slot lengths (in minutes) a doctor can choose
export const ALLOWED_SLOT_DURATIONS = [10, 15, 20, 30, 45, 60]

// Legacy + Expanded Indian healthcare facility types
export const HOSPITAL_TYPES = [
    'Government Hospital',
    'Private Hospital',
    'Multi-Specialty Hospital',
    'Super-Specialty Hospital',
    'Medical College Hospital',
    'Community Health Centre',
    'Primary Health Centre',
    'Diagnostic Centre',
    'Specialized Clinic',
    'Independent Medical Clinic',
    'Hospital',
    'Clinic',
    'Independent Clinic'
]

export const VERIFICATION_STATUSES = [
    'Verified',
    'Partially Verified',
    'Pending Verification',
    'Information Not Available',
    'Information Unconfirmed',
    'Inactive'
]

export const HOSPITAL_CATEGORIES = [
    'District Hospital',
    'Civil Hospital',
    'Medical College Hospital',
    'Sub-Divisional Hospital',
    'Community Health Centre',
    'Primary Health Centre',
    'Multi-Speciality Hospital',
    'Super-Specialty Hospital',
    'Specialty Hospital',
    'General Hospital',
    'Specialized Clinic',
    'Maternity and Child Hospital',
    'Clinic',
    'Other'
]

export const BOOKING_AVAILABILITY_STATES = [
    'accepting',
    'unconfirmed',
    'temporarily_unavailable',
    'not_accepting_online'
]

export const BOOKING_AVAILABILITY_LABELS = {
    accepting: 'Currently accepting appointments',
    unconfirmed: 'Availability not confirmed',
    temporarily_unavailable: 'Temporarily unavailable',
    not_accepting_online: 'Not accepting online bookings'
}

export const PRIORITY_STATES = [
    'Punjab',
    'Himachal Pradesh',
    'Haryana',
    'Chandigarh',
    'Delhi',
    'Jammu and Kashmir',
    'Rajasthan',
    'Uttar Pradesh',
    'Uttarakhand'
]

export const INDIAN_STATES_AND_UTS = [
    ...PRIORITY_STATES,
    'Andhra Pradesh',
    'Arunachal Pradesh',
    'Assam',
    'Bihar',
    'Chhattisgarh',
    'Goa',
    'Gujarat',
    'Jharkhand',
    'Karnataka',
    'Kerala',
    'Ladakh',
    'Madhya Pradesh',
    'Maharashtra',
    'Manipur',
    'Meghalaya',
    'Mizoram',
    'Nagaland',
    'Odisha',
    'Puducherry',
    'Sikkim',
    'Tamil Nadu',
    'Telangana',
    'Tripura',
    'West Bengal',
    'Andaman and Nicobar Islands',
    'Dadra and Nagar Haveli and Daman and Diu',
    'Lakshadweep'
]

export const MEDICAL_SPECIALTIES = [
    'General Physician',
    'Cardiologist',
    'Dermatologist',
    'Neurologist',
    'Orthopedic Surgeon',
    'Gynecologist',
    'Pediatrician',
    'Gastroenterologist',
    'ENT Specialist',
    'Ophthalmologist',
    'Oncologist',
    'Urologist',
    'Nephrologist',
    'Pulmonologist',
    'Psychiatrist',
    'Dentist',
    'Endocrinologist',
    'Radiologist',
    'Physiotherapist',
    'General Surgeon',
    'Rheumatologist',
    'Plastic Surgeon',
    'Anesthesiologist'
]

// Normalize legacy speciality names (e.g. "General physician", "Pediatricians")
// and department names (e.g. "Cardiology" -> "Cardiologist")
const SPECIALTY_SYNONYM_MAP = {
    'general physician': 'General Physician',
    'general medicine': 'General Physician',
    'internal medicine': 'General Physician',
    'cardiologist': 'Cardiologist',
    'cardiology': 'Cardiologist',
    'dermatologist': 'Dermatologist',
    'dermatology': 'Dermatologist',
    'neurologist': 'Neurologist',
    'neurology': 'Neurologist',
    'orthopedic': 'Orthopedic Surgeon',
    'orthopedics': 'Orthopedic Surgeon',
    'orthopaedics': 'Orthopedic Surgeon',
    'orthopedic surgeon': 'Orthopedic Surgeon',
    'gynecologist': 'Gynecologist',
    'gynecology': 'Gynecologist',
    'obstetrics & gynecology': 'Gynecologist',
    'pediatrician': 'Pediatrician',
    'pediatricians': 'Pediatrician',
    'pediatrics': 'Pediatrician',
    'paediatrics': 'Pediatrician',
    'gastroenterologist': 'Gastroenterologist',
    'gastroenterology': 'Gastroenterologist',
    'ent': 'ENT Specialist',
    'ent specialist': 'ENT Specialist',
    'ophthalmologist': 'Ophthalmologist',
    'ophthalmology': 'Ophthalmologist',
    'oncologist': 'Oncologist',
    'oncology': 'Oncologist',
    'urologist': 'Urologist',
    'urology': 'Urologist',
    'nephrologist': 'Nephrologist',
    'nephrology': 'Nephrologist',
    'pulmonologist': 'Pulmonologist',
    'pulmonology': 'Pulmonologist',
    'psychiatrist': 'Psychiatrist',
    'psychiatry': 'Psychiatrist',
    'dentist': 'Dentist',
    'dentistry': 'Dentist',
    'endocrinologist': 'Endocrinologist',
    'endocrinology': 'Endocrinologist',
    'radiologist': 'Radiologist',
    'radiology': 'Radiologist',
    'physiotherapist': 'Physiotherapist',
    'physiotherapy': 'Physiotherapist',
    'general surgeon': 'General Surgeon',
    'general surgery': 'General Surgeon',
    'rheumatologist': 'Rheumatologist',
    'rheumatology': 'Rheumatologist',
    'plastic surgeon': 'Plastic Surgeon',
    'plastic surgery': 'Plastic Surgeon',
    'anesthesiologist': 'Anesthesiologist',
    'anaesthesiologist': 'Anesthesiologist',
    'anesthesia': 'Anesthesiologist'
}

export const normalizeSpecialtyName = (value = '') => {
    const cleaned = String(value || '').trim().toLowerCase()
    if (!cleaned) return ''
    if (SPECIALTY_SYNONYM_MAP[cleaned]) return SPECIALTY_SYNONYM_MAP[cleaned]
    const singular = cleaned.replace(/s$/, '')
    if (SPECIALTY_SYNONYM_MAP[singular]) return SPECIALTY_SYNONYM_MAP[singular]
    return String(value).trim()
}

export const ALLOWED_DISTANCES_KM = [2, 5, 10, 25, 50, 100]
