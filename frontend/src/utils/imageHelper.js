import { doctorFallbackAvatars } from '../assets/assets_frontend/assets'

/**
 * Prescripto Universal Image URL Resolver
 * Handles uploaded backend files (/uploads/...), public assets (/doc1.png),
 * external URLs (http/https), and data URLs.
 */
export const resolveImageUrl = (image, backendUrl = '') => {
    if (!image) return null

    // Absolute URLs or data URLs
    if (
        image.startsWith('http://') ||
        image.startsWith('https://') ||
        image.startsWith('data:') ||
        image.startsWith('blob:')
    ) {
        return image
    }

    // Backend uploaded photos stored in backend/uploads/
    if (image.startsWith('/uploads/') || image.startsWith('uploads/')) {
        const cleanPath = image.startsWith('/') ? image : `/${image}`
        const cleanBackend = backendUrl.endsWith('/') ? backendUrl.slice(0, -1) : backendUrl
        return `${cleanBackend}${cleanPath}`
    }

    // Frontend public static assets (e.g. /doc1.png, /doc2.png)
    return image.startsWith('/') ? image : `/${image}`
}

/**
 * Deterministically pick an authentic fallback doctor avatar
 * when an image is missing or broken.
 */
export const getDoctorFallbackImage = (identifier = '') => {
    if (!identifier || doctorFallbackAvatars.length === 0) {
        return doctorFallbackAvatars[0]
    }
    let hash = 0
    const str = String(identifier)
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash)
    }
    const idx = Math.abs(hash) % doctorFallbackAvatars.length
    return doctorFallbackAvatars[idx]
}

/**
 * Resolves doctor image with seamless fallback to verified doctor illustration
 */
export const resolveDoctorImage = (doctor, backendUrl = '') => {
    if (!doctor) return doctorFallbackAvatars[0]
    const resolved = resolveImageUrl(doctor.image, backendUrl)
    if (resolved) return resolved
    return getDoctorFallbackImage(doctor.name || doctor._id || 'doctor')
}

export default resolveImageUrl
