export const QUERY_CATEGORIES = [
    'Appointment Support',
    'Payment and Refund Support',
    'Technical Support',
    'Doctor Registration and Verification',
    'Hospital Registration and Listing',
    'Patient Account Support',
    'Medical/Clinical Queries',
    'General Queries and Feedback',
    'Other'
]

export const QUERY_DEPARTMENTS = [
    'General Support',
    'Appointment Support',
    'Payment Support',
    'Technical Support',
    'Doctor/Hospital Coordinator',
    'Clinical Support'
]

export const STAFF_ROLES = [
    'Support Executive',
    'Technical Support',
    'Payment Support',
    'Doctor/Hospital Coordinator',
    'Clinical Support Coordinator'
]

export const QUERY_STATUSES = [
    'New',
    'Reviewed',
    'Assigned',
    'In Progress',
    'Waiting for User',
    'Escalated',
    'Resolved',
    'Closed'
]

export const QUERY_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent']

/**
 * Department to authorized staff roles mapping
 * Enforces that queries are only assigned to qualified professionals
 */
export const DEPARTMENT_ROLES_MAP = {
    'Appointment Support': ['Support Executive'],
    'Technical Support': ['Technical Support'],
    'Payment Support': ['Payment Support'],
    'Doctor/Hospital Coordinator': ['Doctor/Hospital Coordinator'],
    'Clinical Support': ['Clinical Support Coordinator'],
    'General Support': [
        'Support Executive',
        'Technical Support',
        'Payment Support',
        'Doctor/Hospital Coordinator',
        'Clinical Support Coordinator'
    ]
}

/**
 * Checks if a staff role is eligible for a given department
 */
export const isStaffRoleEligibleForDepartment = (staffRole, department) => {
    const allowed = DEPARTMENT_ROLES_MAP[department] || DEPARTMENT_ROLES_MAP['General Support']
    return allowed.includes(staffRole)
}

/**
 * Maps category to responsible support department
 */
export const getDepartmentForCategory = (category) => {
    switch (category) {
        case 'Appointment Support':
            return 'Appointment Support'
        case 'Payment and Refund Support':
            return 'Payment Support'
        case 'Technical Support':
            return 'Technical Support'
        case 'Doctor Registration and Verification':
        case 'Hospital Registration and Listing':
            return 'Doctor/Hospital Coordinator'
        case 'Medical/Clinical Queries':
            return 'Clinical Support'
        case 'Patient Account Support':
        case 'General Queries and Feedback':
        case 'Other':
        default:
            return 'General Support'
    }
}

/**
 * Automatically classifies query into category based on explicit selection or natural language keywords
 */
export const categorizeQuery = (subject = '', message = '', explicitCategory = '') => {
    if (explicitCategory && QUERY_CATEGORIES.includes(explicitCategory)) {
        return explicitCategory
    }

    const text = `${subject} ${message}`.toLowerCase()

    if (/\b(refund|payment|charged|deducted|razorpay|gateway|transaction|receipt|fee|billing|money)\b/i.test(text)) {
        return 'Payment and Refund Support'
    }
    if (/\b(appointment|slot|reschedule|booking|cancel appointment|consultation|visit|time slot|calendar)\b/i.test(text)) {
        return 'Appointment Support'
    }
    if (/\b(doctor registration|register doctor|verify doctor|doctor verification|medical council|license|doc approval|doctor approval|doctor profile|doctor practice|doctor onboard)\b/i.test(text)) {
        return 'Doctor Registration and Verification'
    }
    if (/\b(hospital registration|register hospital|hospital listing|list hospital|clinic listing|list clinic|add hospital|add clinic|hospital verification|hospital facilities|list facilities|hospital branch|hospital onboard|new hospital)\b/i.test(text)) {
        return 'Hospital Registration and Listing'
    }
    if (/\b(bug|crash|error|login|password reset|website|mobile app|technical|cannot access|page not loading|500 error)\b/i.test(text)) {
        return 'Technical Support'
    }
    if (/\b(symptom|prescription|medicine|diagnosis|clinical|doctor advice|dosage|treatment|pain|fever)\b/i.test(text)) {
        return 'Medical/Clinical Queries'
    }
    if (/\b(account|profile update|delete account|change email|phone number|patient profile)\b/i.test(text)) {
        return 'Patient Account Support'
    }
    if (/\b(feedback|complaint|suggestion|review|inquiry|general)\b/i.test(text)) {
        return 'General Queries and Feedback'
    }

    return 'General Queries and Feedback'
}

/**
 * Generates an auditable, human-friendly Unique Ticket ID e.g. TKT-20261127-A9F2
 */
export const generateTicketId = () => {
    const now = new Date()
    const yyyy = now.getFullYear()
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const dd = String(now.getDate()).padStart(2, '0')
    const randomHex = Math.floor(1000 + Math.random() * 9000).toString(16).toUpperCase().padStart(4, '0')
    return `TKT-${yyyy}${mm}${dd}-${randomHex}`
}
