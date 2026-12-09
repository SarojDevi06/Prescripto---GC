import test from 'node:test'
import assert from 'node:assert/strict'

import { resolvePincode } from '../utils/indiaPincodeService.js'
import { toDoctorResponse } from '../utils/doctorHelpers.js'
import contactModel from '../models/contactModel.js'
import { indiaHospitalsCatalog } from '../utils/indiaHospitalsData.js'

test('resolvePincode successfully resolves Indian PIN codes to location centroids', async () => {
    // Solan / Nauni
    const solan = await resolvePincode('173212')
    assert.ok(solan, 'PIN 173212 should resolve')
    assert.equal(solan.success, true)
    assert.equal(solan.pincode, '173212')
    assert.equal(solan.state, 'Himachal Pradesh')
    assert.equal(solan.district, 'Solan')
    assert.ok(solan.lat > 30 && solan.lat < 32)
    assert.ok(solan.lng > 76 && solan.lng < 78)

    // Sirmaur / Nahan
    const sirmaur = await resolvePincode('173001')
    assert.ok(sirmaur, 'PIN 173001 should resolve')
    assert.equal(sirmaur.success, true)
    assert.equal(sirmaur.pincode, '173001')
    assert.equal(sirmaur.district, 'Sirmaur')
    assert.equal(sirmaur.state, 'Himachal Pradesh')

    // Sri Anandpur Sahib
    const anandpur = await resolvePincode('140118')
    assert.ok(anandpur, 'PIN 140118 should resolve')
    assert.equal(anandpur.success, true)
    assert.equal(anandpur.district, 'Rupnagar')
    assert.equal(anandpur.state, 'Punjab')

    // Invalid PIN codes
    const inv1 = await resolvePincode('abc')
    assert.equal(inv1.success, false)
    const inv2 = await resolvePincode('123')
    assert.equal(inv2.success, false)
})

test('toDoctorResponse accurately formats distances in meters (<1km) and kilometers (>=1km)', () => {
    const mockDoctor = {
        _id: '507f1f77bcf86cd799439011',
        name: 'Dr. Test Proximity',
        speciality: 'Cardiologist',
        available: true,
        verificationStatus: 'Verified'
    }

    // Distance < 1 km
    const subKm = toDoctorResponse(mockDoctor, null, { distanceKm: 0.65 })
    assert.equal(subKm.distanceKm, 0.65)
    assert.equal(subKm.distanceMeters, 650)
    assert.equal(subKm.formattedDistance, '650 m')

    // Distance >= 1 km
    const multiKm = toDoctorResponse(mockDoctor, null, { distanceKm: 3.421 })
    assert.equal(multiKm.distanceKm, 3.421)
    assert.equal(multiKm.distanceMeters, 3421)
    assert.equal(multiKm.formattedDistance, '3.42 km')
})

test('contactModel schema includes audit tracking fields for email delivery', () => {
    const paths = contactModel.schema.paths
    assert.ok(paths.submittedAt, 'Schema must define submittedAt')
    assert.ok(paths.emailDeliveryStatus, 'Schema must define emailDeliveryStatus')
    assert.ok(paths.deliveryError, 'Schema must define deliveryError')

    const allowedStatuses = paths.emailDeliveryStatus.enumValues
    assert.deepEqual(
        allowedStatuses.sort(),
        ['Delivered', 'Failed', 'Pending', 'Unconfigured'].sort()
    )
})

test('indiaHospitalsCatalog contains verified healthcare facilities in Solan and Sirmaur', () => {
    const solanHospitals = indiaHospitalsCatalog.filter(
        h => h.district === 'Solan' || h.city === 'Solan'
    )
    assert.ok(solanHospitals.length >= 4, `Expected at least 4 Solan hospitals, got ${solanHospitals.length}`)
    assert.ok(solanHospitals.some(h => h.name.includes('Regional Hospital Solan')))
    assert.ok(solanHospitals.some(h => h.pinCode === '173212' || h.name.includes('Nauni')))

    const sirmaurHospitals = indiaHospitalsCatalog.filter(
        h => h.district === 'Sirmaur' || h.state_district === 'Sirmaur'
    )
    assert.ok(sirmaurHospitals.length >= 4, `Expected at least 4 Sirmaur hospitals, got ${sirmaurHospitals.length}`)
    assert.ok(sirmaurHospitals.some(h => h.name.includes('Dr. YSP GMC') || h.name.includes('Nahan')))
})
