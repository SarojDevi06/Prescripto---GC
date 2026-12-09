const rawEnvUrl = (import.meta.env.VITE_BACKEND_URL || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '')

/**
 * Resolves the API base URL safely across local Vite dev (5173 -> 127.0.0.1:3000 proxy),
 * single-process port 3000, and hosted preview URLs.
 */
export const getBackendUrl = () => {
    if (!rawEnvUrl) return ''

    if (typeof window !== 'undefined') {
        const pageHost = window.location.hostname
        const pagePort = window.location.port
        const isPageLocal = pageHost === 'localhost' || pageHost === '127.0.0.1'
        const isEnvLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawEnvUrl)

        // When opened via a remote/hosted HTTPS URL, a localhost env var cannot be reached from the browser.
        if (!isPageLocal && isEnvLocal) {
            return ''
        }

        // In single-process port 3000 or Vite dev server (5173/5174), prefer same-origin relative /api URLs
        // so requests flow cleanly through Vite's proxy or Express directly without CORS/IPv6 drift.
        if (isPageLocal && isEnvLocal && (pagePort === '3000' || pagePort === '5173' || pagePort === '5174')) {
            return ''
        }
    }

    return rawEnvUrl
}

export default getBackendUrl
