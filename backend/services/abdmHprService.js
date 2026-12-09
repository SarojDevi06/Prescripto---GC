import crypto from 'crypto'
import { normalizeSpecialtyName } from '../utils/constants.js'

/**
 * ABDM Healthcare Professionals Registry (HPR) Integration Service
 *
 * Official resources:
 * - HPR Portal: https://hpr.abdm.gov.in/
 * - ABDM Sandbox: https://sandbox.abdm.gov.in/
 * - ABDM Documentation: https://abdm.gov.in/
 *
 * Credentials are read strictly from backend environment variables:
 *   ABDM_ENV (sandbox | production)
 *   ABDM_CLIENT_ID
 *   ABDM_CLIENT_SECRET
 *   ABDM_X_CM_ID
 *   ABDM_GATEWAY_URL
 *   ABDM_HPR_BASE_URL
 *   ABDM_HPR_API_URL
 */

const REQUEST_TIMEOUT_MS = 12000
const MIN_REQUEST_INTERVAL_MS = 350 // Respect rate limits
const CACHE_TTL_MS = 5 * 60 * 1000

let tokenCache = {
    accessToken: null,
    expiresAt: 0,
    inflightPromise: null
}

let lastRequestTime = 0
const responseCache = new Map()

const getAbdmConfig = () => {
    const env = (process.env.ABDM_ENV || 'sandbox').trim().toLowerCase()
    const isProd = env === 'production' || env === 'prod'

    const clientId = (process.env.ABDM_CLIENT_ID || '').trim()
    const clientSecret = (process.env.ABDM_CLIENT_SECRET || '').trim()
    const cmId = (process.env.ABDM_X_CM_ID || (isProd ? 'nha' : 'sbx')).trim()

    const gatewayUrl = (
        process.env.ABDM_GATEWAY_URL ||
        (isProd ? 'https://live.abdm.gov.in' : 'https://dev.abdm.gov.in')
    ).replace(/\/+$/, '')

    const hprBaseUrl = (
        process.env.ABDM_HPR_BASE_URL ||
        (isProd ? 'https://hprid.abdm.gov.in' : 'https://hpridsbx.abdm.gov.in')
    ).replace(/\/+$/, '')

    const hprApiUrl = (
        process.env.ABDM_HPR_API_URL ||
        (isProd ? 'https://apihsp.abdm.gov.in' : 'https://apihspsbx.abdm.gov.in')
    ).replace(/\/+$/, '')

    return {
        env: isProd ? 'production' : 'sandbox',
        configured: Boolean(clientId && clientSecret),
        hasClientId: Boolean(clientId),
        hasClientSecret: Boolean(clientSecret),
        clientId,
        clientSecret,
        cmId,
        gatewayUrl,
        hprBaseUrl,
        hprApiUrl
    }
}

export const getAbdmHprStatus = () => {
    const cfg = getAbdmConfig()
    const missingCredentials = []
    if (!cfg.hasClientId) missingCredentials.push('ABDM_CLIENT_ID')
    if (!cfg.hasClientSecret) missingCredentials.push('ABDM_CLIENT_SECRET')

    return {
        provider: 'ABDM Healthcare Professionals Registry (HPR)',
        environment: cfg.env,
        configured: cfg.configured,
        missingCredentials,
        gatewayUrl: cfg.gatewayUrl,
        hprBaseUrl: cfg.hprBaseUrl,
        hprApiUrl: cfg.hprApiUrl,
        tokenCached: Boolean(tokenCache.accessToken && Date.now() < tokenCache.expiresAt),
        officialPortal: 'https://hpr.abdm.gov.in/',
        sandboxPortal: 'https://sandbox.abdm.gov.in/',
        message: cfg.configured
            ? `ABDM HPR (${cfg.env}) credentials configured.`
            : `ABDM HPR (${cfg.env}) requires approved NHA credentials (${missingCredentials.join(', ')}) from https://sandbox.abdm.gov.in/ before live registry queries can run.`
    }
}

const waitRateLimit = async () => {
    const now = Date.now()
    const elapsed = now - lastRequestTime
    if (elapsed < MIN_REQUEST_INTERVAL_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_REQUEST_INTERVAL_MS - elapsed))
    }
    lastRequestTime = Date.now()
}

const fetchWithTimeout = async (url, options = {}) => {
    await waitRateLimit()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    try {
        return await fetch(url, { ...options, signal: controller.signal })
    } finally {
        clearTimeout(timer)
    }
}

/**
 * Obtains & caches an ABDM Gateway Bearer access token using client_credentials.
 */
export async function getGatewayAccessToken() {
    const cfg = getAbdmConfig()
    if (!cfg.configured) {
        const err = new Error('ABDM_CLIENT_ID and ABDM_CLIENT_SECRET are not configured')
        err.code = 'ABDM_CREDENTIALS_REQUIRED'
        throw err
    }

    if (tokenCache.accessToken && Date.now() < tokenCache.expiresAt - 60000) {
        return tokenCache.accessToken
    }

    if (tokenCache.inflightPromise) {
        return tokenCache.inflightPromise
    }

    tokenCache.inflightPromise = (async () => {
        try {
            const response = await fetchWithTimeout(`${cfg.gatewayUrl}/gateway/v0.5/sessions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'REQUEST-ID': crypto.randomUUID(),
                    TIMESTAMP: new Date().toISOString(),
                    'X-CM-ID': cfg.cmId
                },
                body: JSON.stringify({
                    clientId: cfg.clientId,
                    clientSecret: cfg.clientSecret,
                    grantType: 'client_credentials'
                })
            })

            if (!response.ok) {
                const text = await response.text().catch(() => '')
                const err = new Error(`ABDM Gateway session error HTTP ${response.status}: ${text.slice(0, 200)}`)
                err.code = response.status === 401 || response.status === 403 ? 'ABDM_AUTH_FAILED' : 'ABDM_GATEWAY_ERROR'
                throw err
            }

            const data = await response.json()
            if (!data?.accessToken) {
                const err = new Error('ABDM Gateway did not return an accessToken')
                err.code = 'ABDM_INVALID_TOKEN_RESPONSE'
                throw err
            }

            const expiresInSec = Number(data.expiresIn) || 1200
            tokenCache.accessToken = data.accessToken
            tokenCache.expiresAt = Date.now() + expiresInSec * 1000
            return data.accessToken
        } finally {
            tokenCache.inflightPromise = null
        }
    })()

    return tokenCache.inflightPromise
}

/**
 * Normalizes an ABDM HPR practitioner payload into Prescripto's external discovered doctor format.
 * Never invents availability, login credentials, or clinic addresses not present in the source.
 */
export function normalizeAbdmPractitioner(raw = {}) {
    const p = raw.practitioner || raw
    const hprId = String(p.hprId || p.id || p.healthProfessionalId || '').trim()
    const name = String(p.name || p.fullName || '').trim()
    const regNum = String(p.registrationNumber || p.councilRegistrationNumber || '').trim()
    const council = String(p.stateCouncilName || p.medicalCouncil || p.councilName || '').trim()
    const rawSpec = String(p.speciality || p.specialty || p.specialization || 'General Physician').trim()
    const speciality = normalizeSpecialtyName(rawSpec) || 'General Physician'

    const degreeList = Array.isArray(p.qualifications)
        ? p.qualifications.map(q => q.degree || q.qualification || q).filter(Boolean)
        : []
    const degree = degreeList.length > 0 ? degreeList.join(', ') : String(p.degree || p.qualification || '').trim()

    const state = String(p.state || p.stateName || '').trim()
    const district = String(p.district || p.districtName || '').trim()
    const city = String(p.city || p.cityName || '').trim()
    const pinCode = String(p.pinCode || p.pincode || '').trim()

    const verifiedInHpr = Boolean(p.verified || p.status === 'ACTIVE' || p.kycVerified)

    return {
        name: name.startsWith('Dr.') ? name : `Dr. ${name}`,
        speciality,
        specialties: [speciality],
        degree,
        registrationNumber: regNum,
        medicalCouncil: council,
        registrationDetails: {
            registrationNumber: regNum,
            medicalCouncil: council,
            registrationYear: p.registrationYear ? Number(p.registrationYear) : null
        },
        hprId,
        systemOfMedicine: String(p.systemOfMedicine || 'Modern Medicine').trim(),
        state,
        district,
        city,
        pinCode,
        source: 'abdm_hpr',
        externalSourceId: hprId ? `abdm_hpr:${hprId}` : (regNum ? `abdm_hpr:${regNum}` : ''),
        externalRegistrySource: 'ABDM Healthcare Professionals Registry (HPR)',
        profileCategory: 'external_discovered',
        hasJoinedPrescripto: false,
        onboardingOrigin: 'external_discovered',
        claimStatus: 'unclaimed',
        bookingConsentGiven: false,
        termsAccepted: false,
        available: false,
        bookingStatus: 'unconfirmed',
        verificationStatus: verifiedInHpr ? 'Verified' : 'Pending Verification',
        verificationSource: 'ABDM Healthcare Professionals Registry (HPR)',
        verificationDate: verifiedInHpr ? new Date() : null,
        lastCheckedDate: new Date(),
        lastSyncedAt: new Date(),
        sourceReference: 'ABDM Healthcare Professionals Registry (HPR)',
        rawExternalPayload: p
    }
}

/**
 * Fetches professional info from ABDM HPR Milestone 4 API:
 * POST /v4/int/apis/v1/doctors/fetch-professional-info
 */
export async function fetchAbdmProfessionalInfo({
    hprId = '',
    name = '',
    state = '',
    registrationNumber = '',
    stateCouncilName = '',
    contactNumber = ''
} = {}) {
    const cfg = getAbdmConfig()
    if (!cfg.configured) {
        return {
            success: false,
            code: 'ABDM_CREDENTIALS_REQUIRED',
            message: getAbdmHprStatus().message,
            doctors: []
        }
    }

    const cacheKey = `hpr_info:${JSON.stringify({ hprId, name, state, registrationNumber, stateCouncilName })}`
    const cached = responseCache.get(cacheKey)
    if (cached && Date.now() < cached.expiresAt) {
        return cached.value
    }

    try {
        const accessToken = await getGatewayAccessToken()
        const response = await fetchWithTimeout(
            `${cfg.hprApiUrl}/v4/int/apis/v1/doctors/fetch-professional-info`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${accessToken}`,
                    'REQUEST-ID': crypto.randomUUID(),
                    TIMESTAMP: new Date().toISOString(),
                    'X-CM-ID': cfg.cmId
                },
                body: JSON.stringify({
                    practitioner: {
                        id: hprId || '',
                        name: name || '',
                        contactNumber: contactNumber || '',
                        state: state ? state.toUpperCase() : '',
                        registrationNumber: registrationNumber || '',
                        stateCouncilName: stateCouncilName || ''
                    }
                })
            }
        )

        if (!response.ok) {
            const errText = await response.text().catch(() => '')
            return {
                success: false,
                code: `ABDM_HTTP_${response.status}`,
                message: `ABDM HPR API returned HTTP ${response.status}${errText ? `: ${errText.slice(0, 150)}` : ''}`,
                doctors: []
            }
        }

        const data = await response.json()
        const rawList = Array.isArray(data?.practitioners)
            ? data.practitioners
            : data?.practitioner
            ? [data.practitioner]
            : data?.id || data?.hprId || data?.name
            ? [data]
            : []

        const doctors = rawList
            .filter(item => item && (item.name || item.fullName || item.hprId || item.id))
            .map(normalizeAbdmPractitioner)

        const result = {
            success: true,
            source: 'abdm_hpr',
            doctors,
            total: doctors.length
        }
        responseCache.set(cacheKey, { value: result, expiresAt: Date.now() + CACHE_TTL_MS })
        return result
    } catch (error) {
        return {
            success: false,
            code: error.code || 'ABDM_NETWORK_ERROR',
            message: error.message || 'Unable to reach ABDM HPR API',
            doctors: []
        }
    }
}

/**
 * Looks up a single Healthcare Professional by HPR ID:
 * GET /v1/search/searchByHprId/{hprId}
 */
export async function lookupByHprId(hprId) {
    const cleanId = String(hprId || '').trim()
    if (!cleanId) {
        return { success: false, code: 'INVALID_HPR_ID', message: 'HPR ID is required', doctor: null }
    }

    const cfg = getAbdmConfig()
    if (!cfg.configured) {
        return {
            success: false,
            code: 'ABDM_CREDENTIALS_REQUIRED',
            message: getAbdmHprStatus().message,
            doctor: null
        }
    }

    try {
        const accessToken = await getGatewayAccessToken()
        const response = await fetchWithTimeout(
            `${cfg.hprBaseUrl}/v1/search/searchByHprId/${encodeURIComponent(cleanId)}`,
            {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'REQUEST-ID': crypto.randomUUID(),
                    TIMESTAMP: new Date().toISOString()
                }
            }
        )

        if (response.status === 404) {
            return { success: true, found: false, doctor: null }
        }
        if (!response.ok) {
            return {
                success: false,
                code: `ABDM_HTTP_${response.status}`,
                message: `HPR ID lookup failed with HTTP ${response.status}`,
                doctor: null
            }
        }

        const data = await response.json()
        return {
            success: true,
            found: true,
            doctor: normalizeAbdmPractitioner(data)
        }
    } catch (error) {
        return {
            success: false,
            code: error.code || 'ABDM_NETWORK_ERROR',
            message: error.message,
            doctor: null
        }
    }
}

export const testAbdmConnection = async () => {
    const cfg = getAbdmConfig()
    const status = getAbdmHprStatus()
    const result = {
        ...status,
        cmId: cfg.cmId,
        authSucceeded: false,
        hprSearchAccessible: false,
        productionAccessPending: cfg.env !== 'production',
        checkedAt: new Date().toISOString(),
        authError: null,
        hprSearchError: null,
        supportedCapabilities: {
            gatewaySessionAuth: 'POST /gateway/v0.5/sessions',
            hprIdLookup: 'GET /v1/search/searchByHprId/{hprId}',
            professionalInfoSearch: 'POST /v4/int/apis/v1/doctors/fetch-professional-info'
        }
    }

    if (!cfg.configured) {
        result.authError = `Missing required credentials: ${status.missingCredentials.join(', ')}`
        result.hprSearchError = 'Skipped because ABDM credentials are not configured.'
        return result
    }

    let accessToken = null
    try {
        accessToken = await getGatewayAccessToken()
        result.authSucceeded = Boolean(accessToken)
    } catch (error) {
        result.authError = error.message
        result.hprSearchError = 'Skipped because ABDM authentication failed.'
        return result
    }

    try {
        const probe = await fetchAbdmProfessionalInfo({ name: 'test', state: '' })
        if (probe.success) {
            result.hprSearchAccessible = true
        } else {
            result.hprSearchAccessible = false
            result.hprSearchError = probe.message || `HPR search returned ${probe.code}`
        }
    } catch (error) {
        result.hprSearchAccessible = false
        result.hprSearchError = error.message
    }

    return result
}
