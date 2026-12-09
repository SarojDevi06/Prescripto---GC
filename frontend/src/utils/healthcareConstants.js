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
    'Independent Medical Clinic'
]

export const HOSPITAL_CATEGORIES = [
    'District Hospital',
    'Civil Hospital',
    'Medical College',
    'Multi-Speciality Hospital',
    'Specialty Hospital',
    'Community Health Centre',
    'Primary Health Centre',
    'Sub District Hospital',
    'Clinic',
    'Other'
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

export const ALLOWED_DISTANCES_KM = [2, 5, 10, 25, 50, 100]

export const BOOKING_AVAILABILITY_CONFIG = {
    accepting: {
        label: 'Currently accepting appointments',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500'
    },
    unconfirmed: {
        label: 'Availability not confirmed',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        dotClass: 'bg-amber-500'
    },
    temporarily_unavailable: {
        label: 'Temporarily unavailable',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
        dotClass: 'bg-rose-500'
    },
    not_accepting_online: {
        label: 'Not accepting online bookings',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
        dotClass: 'bg-slate-400'
    }
}

export const VERIFICATION_BADGE_CONFIG = {
    Verified: {
        label: 'Verified',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200'
    },
    'Partially Verified': {
        label: 'Partially Verified',
        badgeClass: 'bg-blue-50 text-blue-700 border-blue-200'
    },
    'Pending Verification': {
        label: 'Pending Verification',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200'
    },
    'Information Not Available': {
        label: 'Information Not Available',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200'
    },
    'Information Unconfirmed': {
        label: 'Information Unconfirmed',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200'
    },
    Inactive: {
        label: 'Inactive',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200'
    }
}

export const infoOrUnavailable = (val) => {
    const clean = typeof val === 'string' ? val.trim() : val
    return clean ? clean : 'Information not available'
}

export const formatVerifiedDate = (val) => {
    if (!val) return 'Information not available'
    const d = new Date(val)
    if (Number.isNaN(d.getTime())) return 'Information not available'
    return d.toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    })
}

export const mergeStateOptions = (apiStates = []) => {
    const merged = [...PRIORITY_STATES, ...INDIAN_STATES_AND_UTS, ...(Array.isArray(apiStates) ? apiStates : [])]
    return [...new Set(merged.filter(Boolean))]
}

export const getCityOptionsForState = (citiesByState = {}, selectedState = '') => {
    if (selectedState && Array.isArray(citiesByState?.[selectedState])) {
        return [...new Set(citiesByState[selectedState].filter(Boolean))].sort((a, b) => a.localeCompare(b))
    }
    const all = new Set()
    Object.values(citiesByState || {}).forEach((list) => {
        if (Array.isArray(list)) {
            list.forEach((city) => {
                if (city) all.add(city)
            })
        }
    })
    return [...all].sort((a, b) => a.localeCompare(b))
}

export const normalizeFrontendSpecialty = (value = '') => {
    const clean = String(value || '').trim()
    if (!clean) return 'General Physician'
    const lower = clean.toLowerCase()
    const match = MEDICAL_SPECIALTIES.find(
        s => s.toLowerCase() === lower || s.toLowerCase().replace(/s$/, '') === lower.replace(/s$/, '')
    )
    return match || clean
}
