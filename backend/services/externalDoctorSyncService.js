import doctorModel from '../models/doctorModel.js'
import externalSyncLogModel from '../models/externalSyncLogModel.js'
import { fetchAbdmProfessionalInfo, getAbdmHprStatus } from './abdmHprService.js'
import { discoverOsmDoctors } from './osmDoctorDiscoveryService.js'
import { getNmcVerificationStatus } from './nmcVerificationService.js'
import { escapeRegex } from '../utils/pagination.js'

let emailIndexChecked = false

/**
 * Ensures MongoDB's email index on `doctors` is a partial unique index
 * so external discovered doctors without an email do not collide on `null`.
 */
export async function ensureDoctorEmailPartialIndex() {
    if (emailIndexChecked) return
    try {
        const indexes = await doctorModel.collection.indexes()
        const emailIdx = indexes.find(idx => idx.name === 'email_1')
        if (emailIdx && !emailIdx.partialFilterExpression) {
            await doctorModel.collection.dropIndex('email_1')
            await doctorModel.collection.createIndex(
                { email: 1 },
                { unique: true, partialFilterExpression: { email: { $type: 'string' } } }
            )
        }
        emailIndexChecked = true
    } catch (err) {
        console.warn('[ExternalDoctorSync] Partial email index check warning:', err.message)
    }
}

/**
 * Finds an existing doctor matching an external record to prevent duplicates.
 */
async function findDuplicateDoctor(extDoc) {
    const orClauses = []

    if (extDoc.externalSourceId) {
        orClauses.push({ externalSourceId: extDoc.externalSourceId })
    }
    if (extDoc.hprId) {
        orClauses.push({ hprId: extDoc.hprId })
    }
    if (extDoc.nmrUid) {
        orClauses.push({ nmrUid: extDoc.nmrUid })
    }
    if (extDoc.registrationNumber && extDoc.medicalCouncil) {
        orClauses.push({
            registrationNumber: new RegExp(`^${escapeRegex(extDoc.registrationNumber)}$`, 'i'),
            medicalCouncil: new RegExp(`^${escapeRegex(extDoc.medicalCouncil)}$`, 'i')
        })
    } else if (extDoc.registrationNumber) {
        orClauses.push({
            registrationNumber: new RegExp(`^${escapeRegex(extDoc.registrationNumber)}$`, 'i')
        })
    }

    if (extDoc.name && extDoc.city) {
        orClauses.push({
            name: new RegExp(`^${escapeRegex(extDoc.name)}$`, 'i'),
            city: new RegExp(`^${escapeRegex(extDoc.city)}$`, 'i')
        })
    }

    if (orClauses.length === 0) return null
    return doctorModel.findOne({ $or: orClauses })
}

/**
 * Safely synchronizes external doctor records into `doctorModel`:
 * - Never overwrites Prescripto-registered or Admin-verified data
 * - Flags conflicts for Admin review
 * - Logs sync run in `externalSyncLogModel`
 */
export async function syncExternalDoctors({
    source = 'all',
    state = '',
    district = '',
    city = '',
    pinCode = '',
    speciality = '',
    name = '',
    registrationNumber = '',
    hprId = '',
    lat = null,
    lng = null,
    radiusKm = 25,
    triggeredByAdminId = null
} = {}) {
    const startedAt = Date.now()
    await ensureDoctorEmailPartialIndex()

    const results = []
    const errors = []

    if (source === 'abdm_hpr' || source === 'all') {
        const abdmRes = await fetchAbdmProfessionalInfo({
            hprId,
            name,
            state,
            registrationNumber
        })
        if (abdmRes.success) {
            results.push(...abdmRes.doctors)
        } else {
            errors.push({ source: 'abdm_hpr', code: abdmRes.code, message: abdmRes.message })
        }
    }

    if (source === 'osm' || source === 'all') {
        if (city || district || state || pinCode || (lat != null && lng != null)) {
            const osmRes = await discoverOsmDoctors({
                state,
                district,
                city,
                pinCode,
                lat,
                lng,
                radiusKm
            })
            if (osmRes.success) {
                results.push(...osmRes.doctors)
            } else {
                errors.push({ source: 'osm', code: osmRes.code, message: osmRes.message })
            }
        }
    }

    let createdCount = 0
    let updatedCount = 0
    let duplicateSkippedCount = 0
    let conflictCount = 0

    for (const ext of results) {
        try {
            const existing = await findDuplicateDoctor(ext)

            if (!existing) {
                await doctorModel.create(ext)
                createdCount++
                continue
            }

            // Preserve Prescripto-registered & Admin-approved records!
            if (existing.profileCategory === 'prescripto_registered' || existing.hasJoinedPrescripto) {
                const hasConflict =
                    (ext.registrationNumber && existing.registrationNumber &&
                        ext.registrationNumber.toLowerCase() !== existing.registrationNumber.toLowerCase()) ||
                    (ext.speciality && existing.speciality &&
                        ext.speciality.toLowerCase() !== existing.speciality.toLowerCase())

                if (hasConflict) {
                    existing.conflictFlag = true
                    existing.conflictDetails = {
                        source: ext.externalRegistrySource,
                        externalSourceId: ext.externalSourceId,
                        detectedAt: new Date(),
                        externalData: {
                            name: ext.name,
                            speciality: ext.speciality,
                            registrationNumber: ext.registrationNumber,
                            medicalCouncil: ext.medicalCouncil,
                            degree: ext.degree
                        }
                    }
                    conflictCount++
                }
                existing.lastSyncedAt = new Date()
                await existing.save()
                duplicateSkippedCount++
                continue
            }

            // Existing external discovered profile: update only non-admin-overridden registry metadata
            let dirty = false
            if (!existing.hprId && ext.hprId) { existing.hprId = ext.hprId; dirty = true }
            if (!existing.registrationNumber && ext.registrationNumber) { existing.registrationNumber = ext.registrationNumber; dirty = true }
            if (!existing.degree && ext.degree) { existing.degree = ext.degree; dirty = true }
            existing.lastSyncedAt = new Date()
            existing.lastCheckedDate = new Date()
            if (dirty) {
                await existing.save()
                updatedCount++
            } else {
                duplicateSkippedCount++
            }
        } catch (err) {
            errors.push({ source: ext.source, code: 'SYNC_SAVE_ERROR', message: err.message })
        }
    }

    const status = errors.length === 0
        ? 'success'
        : results.length > 0
        ? 'partial'
        : errors.every(e => e.code === 'ABDM_CREDENTIALS_REQUIRED')
        ? 'credentials_required'
        : 'error'

    const logEntry = await externalSyncLogModel.create({
        source,
        queryParams: { state, district, city, pinCode, speciality, name, registrationNumber, hprId },
        status,
        fetchedCount: results.length,
        createdCount,
        updatedCount,
        duplicateSkippedCount,
        conflictCount,
        errorCode: errors[0]?.code || '',
        errorMessage: errors.map(e => `${e.source}: ${e.message}`).join(' | '),
        durationMs: Date.now() - startedAt,
        triggeredByAdminId
    })

    return {
        success: status === 'success' || status === 'partial',
        status,
        fetchedCount: results.length,
        createdCount,
        updatedCount,
        duplicateSkippedCount,
        conflictCount,
        errors,
        syncLogId: logEntry._id
    }
}

export function getExternalRegistryIntegrationStatus() {
    return {
        abdmHpr: getAbdmHprStatus(),
        nmcNmr: getNmcVerificationStatus(),
        osmHealthcare: {
            provider: 'OpenStreetMap Healthcare Registry (Overpass API)',
            configured: true,
            mode: 'public_overpass_api',
            note: 'Discovers mapped practitioner chambers across India; does NOT verify NMC registration (profiles marked Information Unconfirmed).'
        }
    }
}
