import hospitalModel from '../models/hospitalModel.js'
import { toGeoPoint, isValidCoordinates } from '../utils/geoHelpers.js'
import { HOSPITAL_TYPES, normalizeSpecialtyName } from '../utils/constants.js'

// Known reliable public Overpass API mirrors
const OVERPASS_ENDPOINTS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
]

const OVERPASS_TIMEOUT_MS = 12000

/**
 * Execute an Overpass QL query with mirror fallback and timeout
 */
export async function executeOverpassQuery(query) {
    let lastError = null

    for (const endpoint of OVERPASS_ENDPOINTS) {
        try {
            const controller = new AbortController()
            const timer = setTimeout(() => controller.abort(), OVERPASS_TIMEOUT_MS)

            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'User-Agent': 'PrescriptoHealthApp/2.0'
                },
                body: `data=${encodeURIComponent(query)}`,
                signal: controller.signal
            })

            clearTimeout(timer)

            if (!response.ok) {
                throw new Error(`Overpass endpoint ${endpoint} returned HTTP ${response.status}`)
            }

            const data = await response.json()
            if (data && Array.isArray(data.elements)) {
                return data.elements
            }
        } catch (err) {
            lastError = err
            // Try next mirror
        }
    }

    console.warn('[OverpassService] All Overpass API endpoints failed or timed out:', lastError?.message)
    return []
}

/**
 * Maps OSM tag classifications to standard Prescripto HOSPITAL_TYPES
 */
export function mapOsmTypeToHospitalType(tags = {}) {
    const amenity = String(tags.amenity || '').toLowerCase()
    const healthcare = String(tags.healthcare || '').toLowerCase()

    if (healthcare === 'hospital' || amenity === 'hospital') {
        const operatorType = String(tags['operator:type'] || '').toLowerCase()
        if (operatorType === 'government' || operatorType === 'public') {
            return 'Government Hospital'
        }
        if (tags['hospital:type'] === 'specialized' || tags['healthcare:speciality']) {
            return 'Multi-Specialty Hospital'
        }
        return 'Hospital'
    }

    if (healthcare === 'centre' || healthcare === 'health_centre') {
        return 'Community Health Centre'
    }

    if (amenity === 'clinic' || healthcare === 'clinic') {
        return 'Clinic'
    }

    if (amenity === 'doctors' || healthcare === 'doctor') {
        return 'Independent Medical Clinic'
    }

    if (amenity === 'dentist' || healthcare === 'dentist') {
        return 'Specialized Clinic'
    }

    return 'Clinic'
}

/**
 * Normalizes an OSM node or way into a structured Prescripto Hospital entity
 */
export function normalizeOsmElement(element, defaults = {}) {
    const tags = element.tags || {}
    const name = tags.name || tags['name:en'] || tags['official_name'] || null
    if (!name) return null

    const lat = typeof element.lat === 'number' ? element.lat : element.center?.lat
    const lon = typeof element.lon === 'number' ? element.lon : element.center?.lon
    if (!isValidCoordinates(lat, lon)) return null

    const city = tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || tags['addr:suburb'] || defaults.city || ''
    const district = tags['addr:district'] || tags['addr:county'] || defaults.district || ''
    const state = tags['addr:state'] || defaults.state || ''
    const pinCode = tags['addr:postcode'] || ''

    const street = tags['addr:street'] || ''
    const housenumber = tags['addr:housenumber'] || ''
    const fullAddress = tags['addr:full'] ||
        [housenumber, street, city, district, state].filter(Boolean).join(', ') ||
        `${city}, ${state}`

    const phone = tags.phone || tags['contact:phone'] || ''
    const website = tags.website || tags['contact:website'] || ''
    const emergency = tags.emergency === 'yes'
        ? '24x7 Emergency Services Available'
        : (tags.emergency === 'no' ? 'No Emergency Services' : '')
    const operatingHours = tags.opening_hours || ''

    // Parse medical specialties from OSM tags
    const specialtiesSet = new Set(['General Physician'])
    const rawSpecialties = tags['healthcare:speciality'] || tags['speciality'] || ''
    if (rawSpecialties) {
        rawSpecialties.split(/[,|;]+/).forEach(s => {
            const norm = normalizeSpecialtyName(s.trim())
            if (norm) specialtiesSet.add(norm)
        })
    }

    const type = mapOsmTypeToHospitalType(tags)
    const sourceId = `osm:${element.type}:${element.id}`

    return {
        name: name.trim(),
        normalizedName: name.trim().toLowerCase(),
        type,
        line1: fullAddress,
        address: fullAddress,
        city: city.trim(),
        district: district.trim(),
        state: state.trim(),
        country: 'India',
        pinCode: pinCode.trim(),
        latitude: lat,
        longitude: lon,
        location: toGeoPoint(lat, lon),
        phone: phone.trim(),
        website: website.trim(),
        about: tags.description || `${type} discovered via OpenStreetMap live geographic registry in ${city || district || state}.`,
        availableSpecialties: [...specialtiesSet],
        facilities: [
            tags.wheelchair === 'yes' ? 'Wheelchair Accessible' : null,
            tags.laboratory === 'yes' ? 'Diagnostic Laboratory' : null,
            tags.pharmacy === 'yes' ? 'In-house Pharmacy' : null
        ].filter(Boolean),
        consultationAvailability: 'unconfirmed',
        appointmentBookingAvailable: false,
        operatingHours,
        emergencyServices: emergency,
        verificationStatus: 'Verified',
        lastVerifiedDate: new Date(),
        source: 'osm',
        sourceId,
        sourceReference: 'OpenStreetMap Live Overpass API'
    }
}

/**
 * Fetch live OSM healthcare facilities around coordinates
 */
export async function fetchLiveHealthcareByRadius(lat, lng, radiusKm = 25, defaults = {}) {
    if (!isValidCoordinates(lat, lng)) return []
    const radiusMeters = Math.min(Math.max(Number(radiusKm) * 1000, 1000), 50000)

    const query = `
        [out:json][timeout:15];
        (
          node["amenity"~"hospital|clinic|doctors|dentist"](around:${radiusMeters},${lat},${lng});
          way["amenity"~"hospital|clinic|doctors|dentist"](around:${radiusMeters},${lat},${lng});
          node["healthcare"~"hospital|clinic|centre|doctor|dentist"](around:${radiusMeters},${lat},${lng});
          way["healthcare"~"hospital|clinic|centre|doctor|dentist"](around:${radiusMeters},${lat},${lng});
        );
        out center tags;
    `.trim()

    const elements = await executeOverpassQuery(query)
    const results = []

    for (const el of elements) {
        const item = normalizeOsmElement(el, defaults)
        if (item) results.push(item)
    }

    return results
}

/**
 * Safe bulk upsert into MongoDB hospitalModel to prevent duplication
 */
export async function upsertOsmFacilities(facilities = []) {
    if (!Array.isArray(facilities) || facilities.length === 0) return 0
    let savedCount = 0

    for (const fac of facilities) {
        try {
            // Deduplicate by sourceId or by (exact normalizedName + city)
            const query = fac.sourceId
                ? { $or: [{ sourceId: fac.sourceId }, { normalizedName: fac.normalizedName, city: fac.city }] }
                : { normalizedName: fac.normalizedName, city: fac.city }

            const existing = await hospitalModel.findOne(query)
            if (!existing) {
                await hospitalModel.create({
                    ...fac,
                    verified: true
                })
                savedCount++
            } else if (!existing.sourceId && fac.sourceId) {
                // Link OSM source ID
                existing.sourceId = fac.sourceId
                existing.source = 'osm'
                existing.lastVerifiedDate = new Date()
                if (!existing.location && fac.location) {
                    existing.latitude = fac.latitude
                    existing.longitude = fac.longitude
                    existing.location = fac.location
                }
                await existing.save()
            }
        } catch (err) {
            // Ignore single record validation errors so others continue
        }
    }

    return savedCount
}
