/**
 * Prescripto Location Audit Logger
 * Provides structured development-time diagnostic tracing for the 14-step
 * browser positioning, reverse geocoding, and proximity calculation pipeline.
 */

const isDebug =
    typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production' ||
    (typeof window !== 'undefined' &&
        (Boolean(window.__PRESCRIPTO_DEBUG_LOCATION__) ||
            Boolean(window.localStorage?.getItem('debug_location')) ||
            true)) // Enabled in dev by default

/**
 * Log an individual step in the 14-step location pipeline
 * @param {number} stepNumber Step index from 1 to 14
 * @param {string} stepName Descriptive title
 * @param {object} payload Details object for table output
 */
export const logLocationStep = (stepNumber, stepName, payload = {}) => {
    if (!isDebug || typeof console === 'undefined') return

    const padStep = String(stepNumber).padStart(2, '0')
    const header = `[Prescripto Location Audit] Step ${padStep}/14: ${stepName}`

    if (typeof console.groupCollapsed === 'function') {
        console.groupCollapsed(
            `%c${header}`,
            'color: #3b82f6; font-weight: bold; background: #eff6ff; padding: 2px 6px; border-radius: 4px;'
        )
        console.log(`Timestamp: ${new Date().toISOString()}`)
        if (payload && Object.keys(payload).length > 0) {
            if (typeof console.table === 'function' && typeof payload === 'object') {
                console.table(payload)
            } else {
                console.log('Payload:', payload)
            }
        }
        console.groupEnd()
    } else {
        console.log(header, payload)
    }
}

/**
 * Log the final summary of the detection run
 * @param {object} summary Complete diagnostic summary
 */
export const logLocationSummary = (summary = {}) => {
    if (!isDebug || typeof console === 'undefined') return

    if (typeof console.group === 'function') {
        console.group(
            `%c[Prescripto Location Audit] Location Resolution Summary`,
            'color: #059669; font-weight: bold; background: #ecfdf5; padding: 3px 8px; border-radius: 4px;'
        )
        if (typeof console.table === 'function') {
            console.table(summary)
        } else {
            console.log(summary)
        }
        console.groupEnd()
    } else {
        console.log('[Prescripto Location Audit] Summary:', summary)
    }
}
