import { executeOverpassQuery } from './overpassService.js'
import { isValidCoordinates, toGeoPoint, resolveIndiaLocationQuery } from '../utils/geoHelpers.js'
import { normalizeSpecialtyName } from '../utils/constants.js'

/**
 * OpenStreetMap Healthcare Practitioner Discovery Service
 *
 * Uses the public Overpass API to discover independent medical practitioners
 * (`amenity=doctors`, `healthcare=doctor`, `amenity=dentist`, `healthcare=dentist`)
 * across India without requiring hospitals to already exist in MongoDB.
 *
 * NOTE: OSM does NOT verify NMC medical registration. Discovered profiles are
 * strictly marked:
 *   - profileCategory: 'external_discovered'
 *   - hasJoinedPrescripto: false
 *   - verificationStatus: 'Information Unconfirmed'
 */

const OSM_CACHE_TTL_MS = 5 * 60 * 1000
const osmCache = new Map()

export function normalizeOsmDoctorElement(element = {}, defaults = {}) {
    const tags = element.tags || {}
    const rawName = tags.name || tags['name:en'] || tags['official_name'] || ''
    if (!rawName || !rawName.trim()) return null

    const lat = typeof element.lat === 'number' ? element.lat : element.center?.lat
    const lon = typeof element.lon === 'number' ? element.lon : element.center?.lon
    if (!isValidCoordinates(lat, lon)) return null

    const city = String(tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || defaults.city || '').trim()
    const district = String(tags['addr:district'] || tags['addr:county'] || defaults.district || '').trim()
    const state = String(tags['addr:state'] || defaults.state || '').trim()
    const pinCode = String(tags['addr:postcode'] || '').trim()

    const street = tags['addr:street'] || ''
    const housenumber = tags['addr:housenumber'] || ''
    const addressLine = tags['addr:full'] || [housenumber, street, city, district, state].filter(Boolean).join(', ')

    const rawSpec = tags['healthcare:speciality'] || tags['speciality'] || (tags.amenity === 'dentist' || tags.healthcare === 'dentist' ? 'Dentist' : 'General Physician')
    const primarySpec = normalizeSpecialtyName(rawSpec.split(/[,|;]+/)[0]?.trim()) || 'General Physician'

    const cleanName = rawName.trim()
    const sourceId = `osm:${element.type}:${element.id}`

    return {
        name: cleanName,
        speciality: primarySpec,
        specialties: [primarySpec],
        degree: String(tags['qualification'] || '').trim(),
        phone: String(tags.phone || tags['contact:phone'] || '').trim(),
        clinicAddress: addressLine,
        city,
        district,
        state,
        pinCode,
        latitude: lat,
        longitude: lon,
        location: toGeoPoint(lat, lon),
        hospitalId: null, // Never assign to a hospital just to make listing look complete
        source: 'osm',
        externalSourceId: sourceId,
        externalRegistrySource: 'OpenStreetMap Healthcare Registry',
        profileCategory: 'external_discovered',
        hasJoinedPrescripto: false,
        onboardingOrigin: 'external_discovered',
        claimStatus: 'unclaimed',
        bookingConsentGiven: false,
        termsAccepted: false,
        available: false,
        bookingStatus: 'unconfirmed',
        verificationStatus: 'Information Unconfirmed',
        verificationSource: 'OpenStreetMap Healthcare Registry (Pending NMC Verification)',
        lastCheckedDate: new Date(),
        lastSyncedAt: new Date(),
        sourceReference: 'OpenStreetMap Healthcare Registry',
        rawExternalPayload: tags
    }
}

export async function discoverOsmDoctors({
    state = '',
    district = '',
    city = '',
    pinCode = '',
    lat = null,
    lng = null,
    radiusKm = 25,
    limit = 40
} = {}) {
    let targetLat = isValidCoordinates(lat, lng) ? Number(lat) : null
    let targetLng = isValidCoordinates(lat, lng) ? Number(lng) : null

    if (targetLat === null) {
        const resolved = resolveIndiaLocationQuery({ city, district, state, pinCode })
        if (resolved) {
            targetLat = resolved.lat
            targetLng = resolved.lng
        }
    }

    if (!isValidCoordinates(targetLat, targetLng)) {
        return {
            success: false,
            code: 'LOCATION_REQUIRED',
            message: 'Provide a valid Indian city, district, state, PIN code, or coordinates for external OSM discovery.',
            doctors: []
        }
    }

    const radiusMeters = Math.min(Math.max(Number(radiusKm) || 25, 2), 50) * 1000
    const cacheKey = `osm_docs:${targetLat.toFixed(3)},${targetLng.toFixed(3)},${radiusMeters}`
    const cached = osmCache.get(cacheKey)
    if (cached && Date.now() < cached.expiresAt) {
        return cached.value
    }

    const query = `
        [out:json][timeout:12];
        (
          node["amenity"~"doctors|dentist"](around:${radiusMeters},${targetLat},${targetLng});
          way["amenity"~"doctors|dentist"](around:${radiusMeters},${targetLat},${targetLng});
          node["healthcare"~"doctor|dentist"](around:${radiusMeters},${targetLat},${targetLng});
          way["healthcare"~"doctor|dentist"](around:${radiusMeters},${targetLat},${targetLng});
        );
        out center tags ${Math.min(Math.max(Number(limit) || 40, 5), 100)};
    `.trim()

    try {
        const elements = await executeOverpassQuery(query)
        const doctors = []
        for (const el of elements) {
            const doc = normalizeOsmDoctorElement(el, { city, district, state })
            if (doc) doctors.push(doc)
        }

        const result = {
            success: true,
            source: 'osm',
            doctors,
            total: doctors.length
        }
        osmCache.set(cacheKey, { value: result, expiresAt: Date.now() + OSM_CACHE_TTL_MS })
        return result
    } catch (error) {
        return {
            success: false,
            code: 'OSM_OVERPASS_ERROR',
            message: error.message || 'OpenStreetMap Overpass query failed',
            doctors: []
        }
    }
}
