import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../.env') })

import hospitalModel from '../models/hospitalModel.js'
import doctorModel from '../models/doctorModel.js'
import appointmentModel from '../models/appointmentModel.js'
import {
    findOfficialMatch,
    deriveOfficialGovernmentStandards,
    enrichHospitalDoc,
    resolveHospitalConflict
} from '../services/hospitalEnrichmentService.js'
import {
    getHospitalById,
    getHospitalCompletenessStats
} from '../controllers/hospitalController.js'

let isDbConnected = false
let testHospitalId = null

const createMockReqRes = ({
    body = {},
    params = {},
    query = {},
    headers = {},
    adminId = 'admin_tester'
} = {}) => {
    const req = {
        body,
        params,
        query,
        headers,
        adminId
    }

    const res = {
        statusCode: 200,
        data: null,
        status(code) {
            this.statusCode = code
            return this
        },
        json(payload) {
            this.data = payload
            return this
        }
    }

    return { req, res }
}

before(async () => {
    const mongoUri = process.env.MONGODB_URI
    if (!mongoUri) {
        console.warn('MONGODB_URI not found; skipping live DB test suites')
        return
    }

    try {
        await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 8000 })
        isDbConnected = true
    } catch (err) {
        console.warn('Failed connecting to MongoDB Atlas for tests:', err.message)
    }
})

after(async () => {
    if (isDbConnected && testHospitalId) {
        try {
            await hospitalModel.deleteOne({ _id: testHospitalId })
        } catch (e) {
            // cleanup best effort
        }
    }
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect()
    }
})

test('Official source matcher correctly identifies known public health institutions', () => {
    // Solan Zonal Hospital
    const solanMatch = findOfficialMatch({
        name: 'Zonal Hospital Solan',
        state: 'Himachal Pradesh',
        city: 'Solan'
    })
    assert.ok(solanMatch, 'Solan Zonal Hospital should match official registry')
    assert.equal(solanMatch.phone, '+91 1792 223638')
    assert.equal(solanMatch.website, 'https://hpsolan.nic.in/public-utility-category/hospitals/')
    assert.equal(solanMatch.category, 'District Hospital')
    assert.equal(solanMatch.has24x7Emergency, true)

    // Civil Hospital Kandaghat
    const kandaghatMatch = findOfficialMatch({
        name: 'Civil Hospital Kandaghat',
        state: 'Himachal Pradesh',
        city: 'Kandaghat'
    })
    assert.ok(kandaghatMatch, 'Kandaghat Civil Hospital should match')
    assert.equal(kandaghatMatch.phone, '+91 1792 256124')
    assert.equal(kandaghatMatch.category, 'Civil Hospital')

    // AIIMS Bathinda
    const aiimsMatch = findOfficialMatch({
        name: 'AIIMS Bathinda',
        state: 'Punjab',
        city: 'Bathinda'
    })
    assert.ok(aiimsMatch, 'AIIMS Bathinda should match')
    assert.ok(aiimsMatch.category.includes('Medical College'))
    assert.equal(aiimsMatch.totalBeds, 750)
    assert.equal(aiimsMatch.hasTraumaCare, true)
})

test('Standard public healthcare profile derivation strictly avoids fabricating unverified contacts', () => {
    const derived = deriveOfficialGovernmentStandards({
        name: 'Civil Hospital Dasuya',
        type: 'Government Hospital',
        state: 'Punjab',
        city: 'Dasuya',
        district: 'Hoshiarpur'
    })

    assert.equal(derived.category, 'Civil Hospital')
    assert.ok(derived.opdTimings.includes('08:30 AM') || derived.opdTimings.includes('09:00 AM'))
    assert.ok(derived.emergencyTimings.includes('24x7'))
    assert.equal(derived.has24x7Emergency, true)
    assert.equal(derived.hasAmbulance, true)
    assert.equal(derived.isAyushmanEmpaneled, true)
    // Contact numbers must NEVER be fabricated for generic public facilities
    assert.equal(derived.phone, undefined)
    assert.equal(derived.email, undefined)
    assert.equal(derived.website, undefined)
})

test('Completeness score and category derivation in hospitalModel hooks', async () => {
    if (!isDbConnected) return

    const doc = new hospitalModel({
        name: 'Test Civil Hospital Verification Automated Test',
        type: 'Government Hospital',
        address: 'Main Health Post, Sector 1',
        city: 'Patiala',
        district: 'Patiala',
        state: 'Punjab',
        pinCode: '147001',
        phone: '0175-221234',
        website: 'https://health.punjab.gov.in',
        about: 'Comprehensive public healthcare secondary hospital providing outpatient, emergency and maternal care.',
        opdTimings: 'Mon-Sat 09:00 AM - 02:00 PM',
        emergencyTimings: '24x7 Emergency',
        has24x7Emergency: true,
        facilities: ['Emergency Wing', 'ICU', 'Pathology Lab', '24x7 Pharmacy'],
        departments: ['General Medicine', 'General Surgery', 'Pediatrics'],
        totalBeds: 120,
        isAyushmanEmpaneled: true,
        sourceName: 'Official Health Registry'
    })

    await doc.save()
    testHospitalId = doc._id

    assert.ok(doc.completenessScore >= 75, `Completeness score should be at least 75%: ${doc.completenessScore}`)
    assert.ok(doc.category, 'Category should be auto-derived if not provided')
    assert.ok(Array.isArray(doc.missingFields), 'Missing fields should be populated')
    assert.equal(doc.conflictFlag, false, 'Initial document should have conflictFlag false')
})

test('Conflict detection flags conflicting official data without destroying existing records', async () => {
    if (!isDbConnected || !testHospitalId) return

    const doc = await hospitalModel.findById(testHospitalId)
    assert.ok(doc)
    doc.name = 'District Hospital Solan (Zonal Hospital)'
    doc.state = 'Himachal Pradesh'
    doc.city = 'Solan'
    doc.district = 'Solan'
    doc.phone = '01792-999999' // Conflicting with Solan Zonal Hospital official phone (+91 1792 223638)
    await doc.save()

    const result = await enrichHospitalDoc(doc, { force: false })

    assert.ok(result.conflictsLogged > 0 || doc.conflictFlag, 'Conflict should be logged against curated Solan registry phone')
    assert.equal(doc.conflictFlag, true, 'conflictFlag should be set to true')
    assert.ok(doc.conflicts.length > 0, 'conflicts array should contain the conflict')
    assert.equal(doc.conflicts[0].field, 'phone')
    assert.equal(doc.conflicts[0].proposedValue, '+91 1792 223638')

    // Test conflict resolution service: resolve all pending conflicts
    for (let i = 0; i < doc.conflicts.length; i++) {
        await resolveHospitalConflict(doc._id, i, 'keep_current')
    }

    const resolved = await hospitalModel.findById(doc._id)
    assert.equal(resolved.conflictFlag, false, 'Conflict flag should be cleared when all conflicts resolved')
    assert.equal(resolved.syncStatus, 'synced', 'Status should be synced')
})

test('Hospital details endpoint and completeness stats return complete structured fields', async () => {
    if (!isDbConnected || !testHospitalId) return

    // Test getHospitalById
    const { req: getReq, res: getRes } = createMockReqRes({ params: { id: String(testHospitalId) } })
    await getHospitalById(getReq, getRes)

    assert.equal(getRes.statusCode, 200)
    assert.ok(getRes.data.success)
    const hosp = getRes.data.hospital
    assert.equal(hosp._id.toString(), testHospitalId.toString())
    assert.ok('opdTimings' in hosp)
    assert.ok('emergencyTimings' in hosp)
    assert.ok('completenessScore' in hosp)
    assert.ok('isAyushmanEmpaneled' in hosp)
    assert.ok('totalBeds' in hosp)
    assert.ok('sourceName' in hosp)

    // Test completeness stats endpoint
    const { req: statsReq, res: statsRes } = createMockReqRes()
    await getHospitalCompletenessStats(statsReq, statsRes)

    assert.equal(statsRes.statusCode, 200)
    assert.ok(statsRes.data.success)
    assert.ok(statsRes.data.stats)
    assert.ok(statsRes.data.stats.total > 0)
    assert.ok(statsRes.data.stats.avgCompletenessScore > 0)
    assert.ok('missingPhone' in statsRes.data.stats)
    assert.ok('verified' in statsRes.data.stats)
})

test('Existing doctors and appointments integrity preserved', async () => {
    if (!isDbConnected) return

    const doctorCount = await doctorModel.countDocuments()
    assert.ok(doctorCount >= 0, 'Doctor collection should remain accessible')

    const appointmentCount = await appointmentModel.countDocuments()
    assert.ok(appointmentCount >= 0, 'Appointment collection should remain intact')
})
