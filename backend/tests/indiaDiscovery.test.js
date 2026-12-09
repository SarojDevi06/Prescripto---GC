import test from 'node:test'
import assert from 'node:assert/strict'

import {
    PRIORITY_STATES,
    INDIAN_STATES_AND_UTS,
    MEDICAL_SPECIALTIES,
    HOSPITAL_TYPES,
    BOOKING_AVAILABILITY_LABELS,
    ALLOWED_DISTANCES_KM,
    normalizeSpecialtyName
} from '../utils/constants.js'
import {
    isValidCoordinates,
    toGeoPoint,
    haversineDistanceKm,
    resolveIndiaLocationQuery,
    buildCitySearchRegex
} from '../utils/geoHelpers.js'
import { indiaHospitalsCatalog } from '../utils/indiaHospitalsData.js'
import { parseCsvText, parseListField } from '../utils/csvParser.js'
import { extractSearchFiltersDeterministically } from '../controllers/assistantController.js'
import {
    listHospitals,
    addHospital,
    updateHospital,
    deleteHospital,
    readHospitalFields,
    validateHospitalFields,
    computeReviewSummary,
    addHospitalReview
} from '../controllers/hospitalController.js'

test('constants define priority states, 20 medical specialties, booking labels, and distances', () => {
    assert.equal(PRIORITY_STATES[0], 'Punjab')
    assert.equal(PRIORITY_STATES[1], 'Himachal Pradesh')
    assert.ok(INDIAN_STATES_AND_UTS.includes('Chandigarh'))
    assert.ok(INDIAN_STATES_AND_UTS.includes('Jammu and Kashmir'))
    assert.ok(MEDICAL_SPECIALTIES.length >= 20)
    assert.ok(MEDICAL_SPECIALTIES.includes('Cardiologist'))
    assert.ok(MEDICAL_SPECIALTIES.includes('General Surgeon'))
    assert.ok(HOSPITAL_TYPES.includes('Government Hospital'))
    assert.ok(HOSPITAL_TYPES.includes('Community Health Centre'))
    assert.deepEqual(ALLOWED_DISTANCES_KM, [2, 5, 10, 25, 50, 100])
    assert.equal(BOOKING_AVAILABILITY_LABELS.accepting, 'Currently accepting appointments')
    assert.equal(BOOKING_AVAILABILITY_LABELS.unconfirmed, 'Availability not confirmed')
    assert.equal(BOOKING_AVAILABILITY_LABELS.temporarily_unavailable, 'Temporarily unavailable')
    assert.equal(BOOKING_AVAILABILITY_LABELS.not_accepting_online, 'Not accepting online bookings')
})

test('normalizeSpecialtyName maps legacy names and medical department names', () => {
    assert.equal(normalizeSpecialtyName('Cardiology'), 'Cardiologist')
    assert.equal(normalizeSpecialtyName('Pediatricians'), 'Pediatrician')
    assert.equal(normalizeSpecialtyName('Orthopaedics'), 'Orthopedic Surgeon')
    assert.equal(normalizeSpecialtyName('ENT'), 'ENT Specialist')
    assert.equal(normalizeSpecialtyName('General physician'), 'General Physician')
    assert.equal(normalizeSpecialtyName(''), '')
})

test('geoHelpers validate coordinates, build GeoJSON points, and compute haversine distance', () => {
    assert.equal(isValidCoordinates(30.901, 75.8573), true)
    assert.equal(isValidCoordinates(95, 75), false)
    assert.equal(isValidCoordinates(30, 200), false)
    assert.equal(isValidCoordinates('abc', 75), false)

    assert.deepEqual(toGeoPoint(30.901, 75.8573), {
        type: 'Point',
        coordinates: [75.8573, 30.901]
    })
    assert.equal(toGeoPoint(95, 75), undefined)

    // Chandigarh (~30.7333, 76.7794) to Mohali (~30.7046, 76.7179) is ~6-7 km
    const dist = haversineDistanceKm(30.7333, 76.7794, 30.7046, 76.7179)
    assert.ok(dist > 4 && dist < 10)
    assert.equal(haversineDistanceKm(30.7333, 76.7794, 30.7333, 76.7794), 0)
    assert.equal(haversineDistanceKm(999, 76, 30, 76), null)
})

test('resolveIndiaLocationQuery resolves Punjab, Himachal Pradesh cities and PIN codes', () => {
    const ludhianaPin = resolveIndiaLocationQuery({ pinCode: '141001' })
    assert.ok(ludhianaPin)
    assert.equal(ludhianaPin.matchedLabel, 'ludhiana')

    const shimlaPin = resolveIndiaLocationQuery({ pinCode: '171001' })
    assert.ok(shimlaPin)
    assert.equal(shimlaPin.matchedLabel, 'shimla')

    const dharamshala = resolveIndiaLocationQuery({ city: 'Dharamshala' })
    assert.ok(dharamshala)
    assert.equal(dharamshala.matchedLabel, 'dharamshala')

    const punjab = resolveIndiaLocationQuery({ state: 'Punjab' })
    assert.ok(punjab)
    assert.equal(punjab.matchedLabel, 'punjab')

    assert.equal(resolveIndiaLocationQuery({}), null)
})

test('parseCsvText handles quoted fields, escaped quotes, headers, and list fields', () => {
    const csv = [
        'name,type,city,state,availableSpecialties',
        '"Indira Gandhi Medical College, Shimla",Medical College Hospital,Shimla,Himachal Pradesh,"Cardiologist|Neurologist|General Surgeon"',
        '"Dayanand ""DMC"" Hospital",Multi-Specialty Hospital,Ludhiana,Punjab,Cardiologist;Orthopedic Surgeon'
    ].join('\n')

    const parsed = parseCsvText(csv)
    assert.equal(parsed.error, null)
    assert.equal(parsed.rows.length, 2)
    assert.equal(parsed.rows[0].name, 'Indira Gandhi Medical College, Shimla')
    assert.equal(parsed.rows[1].name, 'Dayanand "DMC" Hospital')
    assert.deepEqual(parseListField(parsed.rows[0].availablespecialties), [
        'Cardiologist',
        'Neurologist',
        'General Surgeon'
    ])
    assert.deepEqual(parseListField(parsed.rows[1].availablespecialties), [
        'Cardiologist',
        'Orthopedic Surgeon'
    ])

    assert.ok(parseCsvText('').error)
    assert.ok(parseCsvText('only_header_row').error)
})

test('extractSearchFiltersDeterministically parses Indian healthcare natural language queries', () => {
    const q1 = extractSearchFiltersDeterministically('Find a government hospital in Shimla with a cardiology department')
    assert.equal(q1.city, 'Shimla')
    assert.equal(q1.state, 'Himachal Pradesh')
    assert.equal(q1.hospitalType, 'Government Hospital')
    assert.equal(q1.speciality, 'Cardiologist')
    assert.equal(q1.intent, 'hospital')

    const q2 = extractSearchFiltersDeterministically('Orthopedic doctors in Ludhiana 141001 within 10 km accepting appointments')
    assert.equal(q2.city, 'Ludhiana')
    assert.equal(q2.state, 'Punjab')
    assert.equal(q2.pinCode, '141001')
    assert.equal(q2.speciality, 'Orthopedic Surgeon')
    assert.equal(q2.radiusKm, 10)
    assert.equal(q2.onlyAcceptingAppointments, true)
    assert.equal(q2.intent, 'doctor')
})

test('validateHospitalFields enforces Phase 1 Indian hospital CRUD validation rules', () => {
    assert.equal(validateHospitalFields({}, { requireName: true }), 'Hospital name is required')
    assert.equal(validateHospitalFields({ name: '   ' }), 'Hospital name cannot be empty')
    assert.match(validateHospitalFields({ name: 'Test', type: 'Invalid Type' }), /Type must be one of/)
    assert.equal(validateHospitalFields({ name: 'Test', pinCode: '1410' }), 'Indian PIN code must be exactly 6 digits')
    assert.equal(validateHospitalFields({ name: 'Test', website: 'not-a-url' }), 'Official website URL must start with http:// or https://')
    assert.match(validateHospitalFields({ name: 'Test', phone: '123' }), /valid phone number/)
    assert.match(validateHospitalFields({ name: 'Test', latitude: 95, longitude: 75 }), /valid coordinates/)
    assert.equal(validateHospitalFields({ name: 'Test', verificationStatus: 'Bad' }), 'Invalid verification status')
    assert.equal(validateHospitalFields({ name: 'Test', consultationAvailability: 'bad' }), 'Invalid consultation availability state')

    assert.equal(
        validateHospitalFields(
            {
                name: 'Civil Hospital, Ludhiana',
                type: 'Government Hospital',
                city: 'Ludhiana',
                state: 'Punjab',
                pinCode: '141001',
                phone: '+91 161 222 3333',
                website: 'https://ludhiana.nic.in',
                latitude: 30.901,
                longitude: 75.8573,
                verificationStatus: 'Verified',
                consultationAvailability: 'not_accepting_online'
            },
            { requireName: true }
        ),
        null
    )
})

test('hospitalController exports listHospitals and CRUD handlers with input guards', async () => {
    assert.equal(typeof listHospitals, 'function')
    assert.equal(typeof addHospital, 'function')
    assert.equal(typeof updateHospital, 'function')
    assert.equal(typeof deleteHospital, 'function')

    const parsed = readHospitalFields({
        name: '  IGMC Shimla  ',
        address: 'Lakkar Bazar',
        specialties: 'Cardiology, Orthopaedics, Cardiology',
        pinCode: '171001'
    })
    assert.equal(parsed.name, 'IGMC Shimla')
    assert.equal(parsed.line1, 'Lakkar Bazar')
    assert.deepEqual(parsed.availableSpecialties, ['Cardiologist', 'Orthopedic Surgeon'])

    const callController = async (fn, { body = {}, params = {}, query = {} } = {}) => {
        const res = {
            statusCode: 200,
            payload: null,
            status(code) { this.statusCode = code; return this },
            json(data) { this.payload = data; return this }
        }
        await fn({ body, params, query }, res)
        return res
    }

    const badAdd = await callController(addHospital, { body: {} })
    assert.equal(badAdd.statusCode, 400)
    assert.equal(badAdd.payload.message, 'Hospital name is required')

    const badPin = await callController(addHospital, { body: { name: 'Test', pinCode: '123' } })
    assert.equal(badPin.statusCode, 400)
    assert.match(badPin.payload.message, /6 digits/)

    const badUpdateId = await callController(updateHospital, { params: { id: 'not-an-id' }, body: { name: 'Test' } })
    assert.equal(badUpdateId.statusCode, 400)
    assert.equal(badUpdateId.payload.message, 'Invalid hospital')

    const badDeleteId = await callController(deleteHospital, { params: { id: 'not-an-id' } })
    assert.equal(badDeleteId.statusCode, 400)
    assert.equal(badDeleteId.payload.message, 'Invalid hospital')

    const emptySummary = computeReviewSummary([])
    assert.equal(emptySummary.averageRating, null)
    assert.equal(emptySummary.reviewCount, 0)

    const summary = computeReviewSummary([
        { rating: 4, comment: 'Good', createdAt: '2026-11-01T10:00:00Z' },
        { rating: 5, comment: 'Excellent', createdAt: '2026-11-05T10:00:00Z' }
    ])
    assert.equal(summary.averageRating, 4.5)
    assert.equal(summary.reviewCount, 2)
    assert.equal(summary.reviews[0].rating, 5)

    const badReviewId = await callController(addHospitalReview, { params: { id: 'bad' }, body: { rating: 5 } })
    assert.equal(badReviewId.statusCode, 400)
    const badRating = await callController(addHospitalReview, { params: { id: '507f1f77bcf86cd799439011' }, body: { rating: 6 } })
    assert.equal(badRating.statusCode, 400)
})

test('indiaHospitalsCatalog covers all 36 Indian States and UTs without duplicates', () => {
    const catalogStates = new Set(indiaHospitalsCatalog.map(h => h.state))
    for (const state of INDIAN_STATES_AND_UTS) {
        assert.ok(catalogStates.has(state), `Missing hospital coverage for state/UT: ${state}`)
    }

    const seenKeys = new Set()
    for (const h of indiaHospitalsCatalog) {
        assert.ok(h.name && h.state && h.city, `Missing basic identity fields on ${h.name}`)
        const key = `${h.name.toLowerCase()}::${h.state.toLowerCase()}`
        assert.equal(seenKeys.has(key), false, `Duplicate catalog hospital: ${h.name} (${h.state})`)
        seenKeys.add(key)

        if (h.pinCode) {
            assert.match(String(h.pinCode), /^\d{6}$/, `Invalid PIN code on ${h.name}: ${h.pinCode}`)
        }
        assert.equal(isValidCoordinates(h.latitude, h.longitude), true, `Invalid coords on ${h.name}`)
    }
})

test('buildCitySearchRegex matches canonical Indian city aliases bidirectionally', () => {
    const gurgaonRx = buildCitySearchRegex('Gurgaon')
    assert.ok(gurgaonRx.test('Gurugram'))
    assert.ok(gurgaonRx.test('Gurgaon'))

    const mohaliRx = buildCitySearchRegex('SAS Nagar')
    assert.ok(mohaliRx.test('Mohali'))
    assert.ok(mohaliRx.test('Sahibzada Ajit Singh Nagar'))

    const tandaRx = buildCitySearchRegex('Tanda')
    assert.ok(tandaRx.test('Kangra'))

    const allahabadRx = buildCitySearchRegex('Allahabad')
    assert.ok(allahabadRx.test('Prayagraj'))

    const trivandrumRx = buildCitySearchRegex('Trivandrum')
    assert.ok(trivandrumRx.test('Thiruvananthapuram'))
})

test('hospitalModel defines compound indexes for state, city, and specialty (availableSpecialties)', async () => {
    const { default: hospitalModel } = await import('../models/hospitalModel.js')
    const indexes = hospitalModel.schema.indexes().map(([fields]) => fields)

    assert.ok(
        indexes.some(idx => idx.state === 1 && idx.city === 1 && idx.availableSpecialties === 1),
        'Expected compound index on { state: 1, city: 1, availableSpecialties: 1 }'
    )
    assert.ok(
        indexes.some(idx => idx.verified === 1 && idx.state === 1 && idx.city === 1 && idx.availableSpecialties === 1),
        'Expected compound index on { verified: 1, state: 1, city: 1, availableSpecialties: 1 }'
    )
    assert.ok(
        indexes.some(idx => idx.availableSpecialties === 1 && idx.state === 1 && idx.city === 1),
        'Expected compound index on { availableSpecialties: 1, state: 1, city: 1 }'
    )
})
