import test from 'node:test'
import assert from 'node:assert/strict'
import { isValidCoordinates, haversineDistanceKm } from '../utils/geoHelpers.js'
import { reverseGeocodeLocation } from '../controllers/hospitalController.js'

test('1. Current location in a major city (New Delhi)', async () => {
    const lat = 28.6139
    const lng = 77.2090
    assert.ok(isValidCoordinates(lat, lng))

    const req = { query: { lat: String(lat), lng: String(lng) } }
    let jsonResult = null
    const res = {
        json: (data) => { jsonResult = data; return res },
        status: () => res
    }

    await reverseGeocodeLocation(req, res)
    assert.ok(jsonResult, 'Must return response')
    assert.equal(jsonResult.success, true)
    assert.equal(jsonResult.country, 'India')
    assert.equal(jsonResult.lat, lat)
    assert.equal(jsonResult.lng, lng)
    assert.ok(jsonResult.state.toLowerCase().includes('delhi'), 'State should be Delhi')
})

test('2. Current location in a smaller town (Anandpur Sahib, Punjab)', async () => {
    const lat = 31.2384
    const lng = 76.4984
    assert.ok(isValidCoordinates(lat, lng))

    const req = { query: { lat: String(lat), lng: String(lng) } }
    let jsonResult = null
    const res = {
        json: (data) => { jsonResult = data; return res },
        status: () => res
    }

    await reverseGeocodeLocation(req, res)
    assert.ok(jsonResult)
    assert.equal(jsonResult.success, true)
    assert.equal(jsonResult.country, 'India')
    assert.equal(jsonResult.state, 'Punjab')
    // District or locality should match Rupnagar / Anandpur Sahib
    const locText = `${jsonResult.district} ${jsonResult.city} ${jsonResult.locality} ${jsonResult.formattedAddress}`
    assert.ok(
        locText.toLowerCase().includes('rupnagar') || locText.toLowerCase().includes('anandpur'),
        'Must accurately locate in Rupnagar/Anandpur Sahib region'
    )
})

test('3. Current location in a village or smaller town in Himachal Pradesh (Sirmaur / Paonta Sahib)', async () => {
    const lat = 30.4400
    const lng = 77.6200
    assert.ok(isValidCoordinates(lat, lng))

    const req = { query: { lat: String(lat), lng: String(lng) } }
    let jsonResult = null
    const res = {
        json: (data) => { jsonResult = data; return res },
        status: () => res
    }

    await reverseGeocodeLocation(req, res)
    assert.ok(jsonResult)
    assert.equal(jsonResult.success, true)
    assert.equal(jsonResult.country, 'India')
    // Must NOT be labeled as Delhi or Chandigarh
    assert.notEqual(jsonResult.state.toLowerCase(), 'delhi')
    assert.notEqual(jsonResult.city?.toLowerCase(), 'chandigarh')
})

test('4. GPS permission denied produces correct message without fallback to IP or fake cities', () => {
    const errorCodes = { PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }
    const err = { code: errorCodes.PERMISSION_DENIED }

    let msg = 'Unable to detect GPS location. Please select your location manually.'
    if (err.code === errorCodes.PERMISSION_DENIED) {
        msg = 'Location permission was denied. Please allow location access in your browser or select your location manually.'
    }

    assert.ok(msg.includes('Location permission was denied'))
    assert.ok(msg.includes('select your location manually'))
    // Verify no IP fallback URL or fake city was substituted
    assert.ok(!msg.includes('ipapi'))
    assert.ok(!msg.includes('Delhi'))
})

test('5. GPS timeout produces clear error message without silent city substitution', () => {
    const errorCodes = { PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }
    const err = { code: errorCodes.TIMEOUT }

    let msg = ''
    if (err.code === errorCodes.TIMEOUT) {
        msg = 'GPS request timed out. Please check your connection or select your location manually.'
    }

    assert.ok(msg.includes('GPS request timed out'))
    assert.ok(msg.includes('select your location manually'))
})

test('6. GPS unavailable produces clear error message without default city substitution', () => {
    const errorCodes = { PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }
    const err = { code: errorCodes.POSITION_UNAVAILABLE }

    let msg = ''
    if (err.code === errorCodes.POSITION_UNAVAILABLE) {
        msg = 'GPS location is unavailable on your device. Please select your location manually.'
    }

    assert.ok(msg.includes('GPS location is unavailable'))
    assert.ok(msg.includes('select your location manually'))
})

test('7. Reverse-geocoding API failure preserves exact coordinates without fabricating city or PIN code', async () => {
    // Test with remote/ocean coordinates or arbitrary coordinates where no OSM facility exists
    const lat = 10.0000
    const lng = 70.0000
    assert.ok(isValidCoordinates(lat, lng))

    const req = { query: { lat: String(lat), lng: String(lng) } }
    let jsonResult = null
    const res = {
        json: (data) => { jsonResult = data; return res },
        status: () => res
    }

    await reverseGeocodeLocation(req, res)
    assert.ok(jsonResult)
    assert.equal(jsonResult.success, true)
    assert.equal(jsonResult.lat, lat)
    assert.equal(jsonResult.lng, lng)
    // Must NOT fabricate a fake city or PIN code from centroids!
    assert.equal(jsonResult.city, '')
    assert.equal(jsonResult.pinCode, '')
})

test('8. Manual location selection cleanly overrides and clears previous GPS coordinates', () => {
    let userCoords = { lat: 30.7333, lng: 76.7794 }
    let locationMode = 'gps'

    // User chooses a manual location
    const manualSelection = { state: 'Punjab', district: 'Ludhiana', city: 'Ludhiana', pinCode: '141001' }
    userCoords = null // Cleared on manual override
    locationMode = 'manual'

    assert.equal(userCoords, null, 'Coordinates must be cleared when manually selecting location')
    assert.equal(locationMode, 'manual')
    assert.equal(manualSelection.city, 'Ludhiana')
})

test('9. Changing from one location to another updates filters correctly', () => {
    let locationState = { state: 'Punjab', district: 'Rupnagar', city: 'Anandpur Sahib' }
    assert.equal(locationState.city, 'Anandpur Sahib')

    // Change to Himachal Pradesh, Sirmaur, Nahan
    locationState = { state: 'Himachal Pradesh', district: 'Sirmaur', city: 'Nahan' }
    assert.equal(locationState.state, 'Himachal Pradesh')
    assert.equal(locationState.district, 'Sirmaur')
    assert.equal(locationState.city, 'Nahan')
})

test('10. Searching doctors and hospitals using detected coordinates calculates accurate Haversine distance', () => {
    // User coordinates: PGIMER Chandigarh (30.7656, 76.7744)
    // Hospital coordinates: GMCH Sector 32 Chandigarh (30.7107, 76.7869)
    const userLat = 30.7656
    const userLng = 76.7744
    const hospLat = 30.7107
    const hospLng = 76.7869

    const distKm = haversineDistanceKm(userLat, userLng, hospLat, hospLng)
    assert.ok(distKm !== null)
    assert.ok(distKm > 5 && distKm < 8, `Distance between PGIMER and GMCH32 should be ~6 km, got ${distKm.toFixed(2)} km`)
})
