/**
 * NMC Doctor Registration Verification Service
 *
 * Official resources:
 * - Indian Medical Register (IMR): https://nmc.org.in/information-desk/indian-medical-register
 * - National Medical Register (NMR): https://nmr.nmc.org.in/
 *
 * IMPORTANT:
 * NMC / NMR does NOT offer an unrestricted public developer REST API.
 * This service NEVER scrapes restricted pages or bypasses anti-bot/CAPTCHA controls.
 * Instead, it supports:
 *   1. Authorized NMC/NMR API Gateway (when NMC_VERIFICATION_API_URL & NMC_VERIFICATION_API_KEY are configured)
 *   2. Registration number & State Medical Council format validation
 *   3. Admin-assisted verification workflow with official portal references
 */

const NMC_REQUEST_TIMEOUT_MS = 10000

const getNmcConfig = () => {
    const apiUrl = (process.env.NMC_VERIFICATION_API_URL || '').trim().replace(/\/+$/, '')
    const apiKey = (process.env.NMC_VERIFICATION_API_KEY || '').trim()
    const provider = (process.env.NMC_VERIFICATION_PROVIDER || 'authorized_nmc_gateway').trim()
    return {
        configured: Boolean(apiUrl && apiKey),
        apiUrl,
        apiKey,
        provider
    }
}

export const getNmcVerificationStatus = () => {
    const cfg = getNmcConfig()
    return {
        provider: 'NMC Indian Medical Register / National Medical Register (NMR)',
        configured: cfg.configured,
        apiProvider: cfg.configured ? cfg.provider : null,
        officialImrUrl: 'https://nmc.org.in/information-desk/indian-medical-register',
        officialNmrUrl: 'https://nmr.nmc.org.in/',
        mode: cfg.configured ? 'automated_gateway' : 'admin_assisted',
        message: cfg.configured
            ? `Authorized NMC verification gateway configured (${cfg.provider}).`
            : 'NMC/NMR does not provide an unrestricted public API. Admin-assisted verification via official NMC portals is active; set NMC_VERIFICATION_API_URL and NMC_VERIFICATION_API_KEY for automated gateway verification.'
    }
}

export function validateRegistrationFormat(registrationNumber = '', medicalCouncil = '') {
    const cleanReg = String(registrationNumber || '').trim()
    const cleanCouncil = String(medicalCouncil || '').trim()

    if (!cleanReg) {
        return { valid: false, reason: 'Registration number is missing' }
    }
    if (cleanReg.length < 4 || cleanReg.length > 40) {
        return { valid: false, reason: 'Registration number length must be between 4 and 40 characters' }
    }
    if (!/^[A-Za-z0-9/\-.\s]+$/.test(cleanReg)) {
        return { valid: false, reason: 'Registration number contains invalid characters' }
    }

    return {
        valid: true,
        normalizedRegistrationNumber: cleanReg.toUpperCase(),
        medicalCouncil: cleanCouncil || 'State Medical Council / NMC'
    }
}

/**
 * Verifies a doctor's registration details via authorized NMC gateway if configured,
 * otherwise returns an honest admin-assisted verification requirement without marking Verified.
 */
export async function verifyDoctorWithNmc({
    name = '',
    registrationNumber = '',
    medicalCouncil = '',
    state = ''
} = {}) {
    const formatCheck = validateRegistrationFormat(registrationNumber, medicalCouncil)
    const now = new Date()

    if (!formatCheck.valid) {
        return {
            success: false,
            automatedVerified: false,
            verificationStatus: 'Pending Verification',
            verificationSource: 'NMC Format Validation',
            lastCheckedDate: now,
            message: formatCheck.reason
        }
    }

    const cfg = getNmcConfig()
    if (!cfg.configured) {
        return {
            success: true,
            mode: 'admin_assisted_required',
            automatedVerified: false,
            verificationStatus: 'Pending Verification',
            verificationSource: 'NMC IMR/NMR (Admin-Assisted Review Required)',
            registrationNumber: formatCheck.normalizedRegistrationNumber,
            medicalCouncil: formatCheck.medicalCouncil,
            lastCheckedDate: now,
            officialPortals: {
                imr: 'https://nmc.org.in/information-desk/indian-medical-register',
                nmr: 'https://nmr.nmc.org.in/'
            },
            message: 'Automated NMC gateway credentials are not configured. Please verify this registration number on the official NMC IMR/NMR portal and confirm via Admin.'
        }
    }

    try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), NMC_REQUEST_TIMEOUT_MS)

        const response = await fetch(cfg.apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': cfg.apiKey,
                Authorization: `Bearer ${cfg.apiKey}`
            },
            body: JSON.stringify({
                doctor_name: name,
                registration_id: formatCheck.normalizedRegistrationNumber,
                state_medical_council: formatCheck.medicalCouncil,
                state
            }),
            signal: controller.signal
        })

        clearTimeout(timer)

        if (!response.ok) {
            return {
                success: false,
                automatedVerified: false,
                verificationStatus: 'Pending Verification',
                verificationSource: `NMC Gateway (${cfg.provider})`,
                lastCheckedDate: now,
                message: `NMC verification gateway returned HTTP ${response.status}`
            }
        }

        const data = await response.json()
        const isActive = Boolean(
            data?.success &&
            (data?.status === 'active' || data?.verified === true) &&
            data?.verification_data?.is_blacklisted_or_removed !== true
        )

        return {
            success: true,
            mode: 'automated_gateway',
            automatedVerified: isActive,
            verificationStatus: isActive ? 'Verified' : 'Information Unconfirmed',
            verificationSource: `NMC IMR/NMR (${cfg.provider})`,
            registrationNumber: data?.verification_data?.registration_number || formatCheck.normalizedRegistrationNumber,
            medicalCouncil: data?.verification_data?.state_council || formatCheck.medicalCouncil,
            nmrUid: data?.verification_data?.nmr_uid || '',
            qualifications: data?.verification_data?.qualifications || [],
            verificationDate: isActive ? now : null,
            lastCheckedDate: now,
            message: isActive
                ? 'Doctor registration verified via authorized NMC/NMR gateway.'
                : 'Doctor registration could not be confirmed as active.'
        }
    } catch (error) {
        return {
            success: false,
            automatedVerified: false,
            verificationStatus: 'Pending Verification',
            verificationSource: `NMC Gateway (${cfg.provider})`,
            lastCheckedDate: now,
            message: `NMC verification gateway error: ${error.message}`
        }
    }
}
