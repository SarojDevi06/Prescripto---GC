import { INDIA_LOCATION_CENTROIDS } from './geoHelpers.js'
import { KNOWN_PINCODES } from './indiaPincodeData.js'

export { KNOWN_PINCODES }

// In-memory cache for resolved PIN codes
const pincodeCache = new Map()

/**
 * Prefix-based fallback resolution for all Indian PIN codes
 */
const resolvePincodeByPrefix = (pin) => {
    const s = String(pin).trim()
    if (!/^\d{6}$/.test(s)) return null

    // Exact match first
    if (KNOWN_PINCODES[s]) {
        return { pincode: s, ...KNOWN_PINCODES[s], source: 'direct-catalog' }
    }

    // Centroid database matching
    for (const entry of INDIA_LOCATION_CENTROIDS) {
        if (entry.pins && entry.pins.some(p => s.startsWith(p))) {
            return {
                pincode: s,
                locality: entry.city.charAt(0).toUpperCase() + entry.city.slice(1),
                city: entry.city.charAt(0).toUpperCase() + entry.city.slice(1),
                district: entry.district.charAt(0).toUpperCase() + entry.district.slice(1),
                state: entry.state.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
                lat: entry.lat,
                lng: entry.lng,
                source: 'regional-prefix'
            }
        }
    }

    // Broad Indian Postal Circle heuristic
    const prefix2 = s.slice(0, 2)
    const CIRCLE_MAP = {
        '11': { state: 'Delhi', city: 'Delhi', lat: 28.6139, lng: 77.2090 },
        '12': { state: 'Haryana', city: 'Gurugram', lat: 28.4595, lng: 77.0266 },
        '13': { state: 'Haryana', city: 'Ambala', lat: 30.3782, lng: 76.7767 },
        '14': { state: 'Punjab', city: 'Ludhiana', lat: 30.9010, lng: 75.8573 },
        '15': { state: 'Punjab', city: 'Bathinda', lat: 30.2110, lng: 74.9455 },
        '16': { state: 'Chandigarh', city: 'Chandigarh', lat: 30.7333, lng: 76.7794 },
        '17': { state: 'Himachal Pradesh', city: 'Shimla', lat: 31.1048, lng: 77.1734 },
        '18': { state: 'Jammu and Kashmir', city: 'Jammu', lat: 32.7266, lng: 74.8570 },
        '19': { state: 'Jammu and Kashmir', city: 'Srinagar', lat: 34.0837, lng: 74.7973 },
        '20': { state: 'Uttar Pradesh', city: 'Noida', lat: 28.5355, lng: 77.3910 },
        '21': { state: 'Uttar Pradesh', city: 'Prayagraj', lat: 25.4358, lng: 81.8463 },
        '22': { state: 'Uttar Pradesh', city: 'Lucknow', lat: 26.8467, lng: 80.9462 },
        '24': { state: 'Uttarakhand', city: 'Dehradun', lat: 30.3165, lng: 78.0322 },
        '25': { state: 'Uttar Pradesh', city: 'Meerut', lat: 28.9845, lng: 77.7064 },
        '26': { state: 'Uttarakhand', city: 'Haldwani', lat: 29.2183, lng: 79.5130 },
        '27': { state: 'Uttar Pradesh', city: 'Gorakhpur', lat: 26.7606, lng: 83.3732 },
        '28': { state: 'Uttar Pradesh', city: 'Agra', lat: 27.1767, lng: 78.0081 },
        '30': { state: 'Rajasthan', city: 'Jaipur', lat: 26.9124, lng: 75.7873 },
        '31': { state: 'Rajasthan', city: 'Udaipur', lat: 24.5854, lng: 73.7125 },
        '32': { state: 'Rajasthan', city: 'Kota', lat: 25.2138, lng: 75.8648 },
        '33': { state: 'Rajasthan', city: 'Bikaner', lat: 28.0229, lng: 73.3119 },
        '34': { state: 'Rajasthan', city: 'Jodhpur', lat: 26.2389, lng: 73.0243 },
        '36': { state: 'Gujarat', city: 'Rajkot', lat: 22.3039, lng: 70.8022 },
        '38': { state: 'Gujarat', city: 'Ahmedabad', lat: 23.0225, lng: 72.5714 },
        '39': { state: 'Gujarat', city: 'Surat', lat: 21.1702, lng: 72.8311 },
        '40': { state: 'Maharashtra', city: 'Mumbai', lat: 19.0760, lng: 72.8777 },
        '41': { state: 'Maharashtra', city: 'Pune', lat: 18.5204, lng: 73.8567 },
        '44': { state: 'Maharashtra', city: 'Nagpur', lat: 21.1458, lng: 79.0882 },
        '45': { state: 'Madhya Pradesh', city: 'Indore', lat: 22.7196, lng: 75.8577 },
        '46': { state: 'Madhya Pradesh', city: 'Bhopal', lat: 23.2599, lng: 77.4126 },
        '48': { state: 'Madhya Pradesh', city: 'Jabalpur', lat: 23.1815, lng: 79.9864 },
        '49': { state: 'Chhattisgarh', city: 'Raipur', lat: 21.2514, lng: 81.6296 },
        '50': { state: 'Telangana', city: 'Hyderabad', lat: 17.3850, lng: 78.4867 },
        '51': { state: 'Andhra Pradesh', city: 'Tirupati', lat: 13.6288, lng: 79.4192 },
        '52': { state: 'Andhra Pradesh', city: 'Vijayawada', lat: 16.5062, lng: 80.6480 },
        '53': { state: 'Andhra Pradesh', city: 'Visakhapatnam', lat: 17.6868, lng: 83.2185 },
        '56': { state: 'Karnataka', city: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
        '57': { state: 'Karnataka', city: 'Mysuru', lat: 12.2958, lng: 76.6394 },
        '58': { state: 'Karnataka', city: 'Hubballi', lat: 15.3647, lng: 75.1240 },
        '60': { state: 'Tamil Nadu', city: 'Chennai', lat: 13.0827, lng: 80.2707 },
        '62': { state: 'Tamil Nadu', city: 'Madurai', lat: 9.9252, lng: 78.1198 },
        '63': { state: 'Tamil Nadu', city: 'Vellore', lat: 12.9165, lng: 79.1325 },
        '64': { state: 'Tamil Nadu', city: 'Coimbatore', lat: 11.0168, lng: 76.9558 },
        '67': { state: 'Kerala', city: 'Kozhikode', lat: 11.2588, lng: 75.7804 },
        '68': { state: 'Kerala', city: 'Kochi', lat: 9.9312, lng: 76.2673 },
        '69': { state: 'Kerala', city: 'Thiruvananthapuram', lat: 8.5241, lng: 76.9366 },
        '70': { state: 'West Bengal', city: 'Kolkata', lat: 22.5726, lng: 88.3639 },
        '73': { state: 'West Bengal', city: 'Siliguri', lat: 26.7271, lng: 88.3953 },
        '75': { state: 'Odisha', city: 'Bhubaneswar', lat: 20.2961, lng: 85.8245 },
        '78': { state: 'Assam', city: 'Guwahati', lat: 26.1445, lng: 91.7362 },
        '80': { state: 'Bihar', city: 'Patna', lat: 25.5941, lng: 85.1376 },
        '83': { state: 'Jharkhand', city: 'Ranchi', lat: 23.3441, lng: 85.3096 }
    }

    if (CIRCLE_MAP[prefix2]) {
        const c = CIRCLE_MAP[prefix2]
        return {
            pincode: s,
            locality: c.city,
            city: c.city,
            district: c.city,
            state: c.state,
            lat: c.lat,
            lng: c.lng,
            source: 'postal-circle-fallback'
        }
    }

    return null
}

/**
 * Resolves an Indian PIN code to locality, city, district, state, and coordinates.
 * Tries in-memory cache -> hardcoded catalog -> India Post API -> prefix heuristic.
 */
export async function resolvePincode(rawPin) {
    const pin = String(rawPin || '').trim()
    if (!/^\d{6}$/.test(pin)) {
        return { success: false, message: 'PIN code must be a valid 6-digit Indian postal code' }
    }

    if (pincodeCache.has(pin)) {
        return { success: true, ...pincodeCache.get(pin) }
    }

    // 1. Direct match in local catalog
    const localMatch = resolvePincodeByPrefix(pin)
    if (localMatch && localMatch.source === 'direct-catalog') {
        pincodeCache.set(pin, localMatch)
        return { success: true, ...localMatch }
    }

    // 2. Query India Post Public API
    try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 3500)
        const resp = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
            signal: controller.signal
        })
        clearTimeout(timer)

        if (resp.ok) {
            const data = await resp.json()
            if (Array.isArray(data) && data[0]?.Status === 'Success' && Array.isArray(data[0]?.PostOffice)) {
                const poList = data[0].PostOffice
                const primary = poList[0] || {}
                const locality = primary.Name || ''
                const district = primary.District || ''
                const state = primary.State || ''

                // Match coordinates from centroids
                let lat = null
                let lng = null
                const districtLower = district.toLowerCase()
                const foundCentroid = INDIA_LOCATION_CENTROIDS.find(c =>
                    c.district.toLowerCase() === districtLower ||
                    c.city.toLowerCase() === districtLower ||
                    districtLower.includes(c.district.toLowerCase())
                )

                if (foundCentroid) {
                    lat = foundCentroid.lat
                    lng = foundCentroid.lng
                } else if (localMatch) {
                    lat = localMatch.lat
                    lng = localMatch.lng
                }

                const result = {
                    pincode: pin,
                    locality: locality || district,
                    city: locality || district,
                    district: district || (localMatch?.district || ''),
                    state: state || (localMatch?.state || ''),
                    lat: lat || 20.5937,
                    lng: lng || 78.9629,
                    source: 'india-post-api',
                    postOffices: poList.map(p => p.Name).slice(0, 10)
                }

                pincodeCache.set(pin, result)
                return { success: true, ...result }
            }
        }
    } catch {
        // Fallback to local prefix matcher
    }

    // 3. Fallback to regional prefix lookup
    if (localMatch) {
        pincodeCache.set(pin, localMatch)
        return { success: true, ...localMatch }
    }

    return {
        success: false,
        message: `Could not resolve Indian PIN code ${pin}`
    }
}
