// Small helper functions used to check data sent by the user.

// Remove extra spaces and make the email lowercase
export const cleanEmail = (email) => {
    return String(email || '').trim().toLowerCase()
}

export const isValidEmail = (email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

// Password must be at least 8 characters
export const isValidPassword = (password) => {
    return typeof password === 'string' && password.length >= 8
}

// Phone number: 10 to 15 digits, optional + at the start (allows spaces/hyphens/parentheses)
export const isValidPhone = (phone) => {
    const cleaned = String(phone || '').replace(/[\s()-]/g, '').trim()
    return /^\+?\d{10,15}$/.test(cleaned)
}

// MongoDB ids are 24 character hexadecimal strings (accepts strings or Mongoose ObjectIds)
export const isValidId = (id) => {
    if (!id) return false
    const str = typeof id === 'string' ? id : (typeof id?.toString === 'function' ? id.toString() : String(id))
    return /^[a-f\d]{24}$/i.test(str)
}

// Stops user text from being treated as HTML (used in emails)
export const escapeHtml = (text) => {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}
