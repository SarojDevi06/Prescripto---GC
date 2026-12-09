import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../.env') })

import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'
import doctorClaimModel from '../models/doctorClaimModel.js'
import { getDoctors, addDoctor, doctorLogin, inviteExternalDoctor, claimExternalDoctorProfile } from '../controllers/doctorController.js'
import { bookAppointment } from '../controllers/appointmentController.js'
import { getComprehensiveDoctorDiagnostic, reviewDoctorClaimAdmin } from '../controllers/adminManageController.js'
import { getAbdmHprStatus, fetchAbdmProfessionalInfo } from '../services/abdmHprService.js'
import { verifyDoctorWithNmc } from '../services/nmcVerificationService.js'
import { getNow, addDays } from '../utils/clinicTime.js'

let isDbConnected = false
let testPatient = null
let testPrescriptoDocId = null
let testExternalDocId = null
let testClaimId = null

const createMockReqRes = ({ body = {}, params = {}, query = {}, userId = null, adminId = 'admin_tester' } = {}) => {
    let statusCode = 200
    let jsonResponse = null
    const req = { body, params, query, userId, adminId }
    const res = {
        status(code) { statusCode = code; return this },
        json(payload) { jsonResponse = payload; return this }
    }
    return { req, res, getStatus: () => statusCode, getJSON: () => jsonResponse }
}

before(async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 })
        isDbConnected = mongoose.connection.readyState === 1
        if (isDbConnected) {
            testPatient = await userModel.create({
                name: 'External Discovery Test Patient',
                email: `ext_patient_${Date.now()}@prescripto-test.in`,
                password: 'HashedPassword123!'
            })
        }
    } catch (err) {
        console.warn('MongoDB unavailable:', err.message)
    }
})

after(async () => {
    if (isDbConnected) {
        if (testPatient?._id) await userModel.findByIdAndDelete(testPatient._id)
        if (testPrescriptoDocId) {
            await appointmentModel.deleteMany({ doctorId: testPrescriptoDocId })
            await doctorModel.findByIdAndDelete(testPrescriptoDocId)
        }
        if (testExternalDocId) {
            await doctorClaimModel.deleteMany({ doctorId: testExternalDocId })
            await appointmentModel.deleteMany({ doctorId: testExternalDocId })
            await doctorModel.findByIdAndDelete(testExternalDocId)
        }
        await mongoose.disconnect()
    }
})

test('1 & 2. Existing manually added & seeded doctors remain visible and diagnostic reports counts', async (t) => {
    if (!isDbConnected) return t.skip('DB disconnected')

    const addMock = createMockReqRes({
        body: {
            name: 'Dr. Existing Manual Test',
            email: `manual_doc_${Date.now()}@prescripto-test.in`,
            password: 'StrongPassword123!',
            speciality: 'Cardiologist',
            degree: 'MBBS, MD',
            fees: 600,
            city: 'Chandigarh',
            state: 'Chandigarh',
            registrationNumber: `PB/MC/${Date.now().toString().slice(-5)}`,
            medicalCouncil: 'Punjab Medical Council'
        }
    })
    await addDoctor(addMock.req, addMock.res)
    assert.equal(addMock.getStatus(), 201)
    testPrescriptoDocId = String(addMock.getJSON().doctor._id)

    const listMock = createMockReqRes({ query: { speciality: 'Cardiologist' } })
    await getDoctors(listMock.req, listMock.res)
    assert.equal(listMock.getStatus(), 200)
    assert.ok(listMock.getJSON().doctors.some(d => String(d._id) === testPrescriptoDocId))

    const diagMock = createMockReqRes()
    await getComprehensiveDoctorDiagnostic(diagMock.req, diagMock.res)
    assert.equal(diagMock.getStatus(), 200)
    const diag = diagMock.getJSON().diagnostic
    assert.ok(diag.totalDoctors > 0)
    assert.ok(diag.totalApprovedBookableDoctors > 0)
})

test('3 & 11. ABDM HPR & NMC verification handle missing credentials gracefully without crashing directory', async () => {
    const status = getAbdmHprStatus()
    assert.equal(typeof status.configured, 'boolean')

    if (!status.configured) {
        const res = await fetchAbdmProfessionalInfo({ name: 'Sharma', state: 'Delhi' })
        assert.equal(res.success, false)
        assert.equal(res.code, 'ABDM_CREDENTIALS_REQUIRED')
        assert.deepEqual(res.doctors, [])
    }

    const nmcRes = await verifyDoctorWithNmc({
        name: 'Dr. Test',
        registrationNumber: 'PMC-12345',
        medicalCouncil: 'Punjab Medical Council'
    })
    assert.equal(nmcRes.success, true)
    assert.equal(nmcRes.automatedVerified, false)
    assert.equal(nmcRes.verificationStatus, 'Pending Verification')
})

test('4 & 7. External discovered profile is clearly separated, has no login account, and CANNOT receive bookings', async (t) => {
    if (!isDbConnected || !testPatient) return t.skip('Prerequisites missing')

    const extDoc = await doctorModel.create({
        name: 'Dr. External Registry Demo',
        speciality: 'Neurologist',
        degree: 'MBBS, DM',
        registrationNumber: `EXT/REG/${Date.now().toString().slice(-6)}`,
        medicalCouncil: 'Delhi Medical Council',
        city: 'New Delhi',
        state: 'Delhi',
        source: 'abdm_hpr',
        externalSourceId: `abdm_hpr:demo_${Date.now()}`,
        externalRegistrySource: 'ABDM Healthcare Professionals Registry (HPR)',
        profileCategory: 'external_discovered',
        hasJoinedPrescripto: false,
        verificationStatus: 'Pending Verification'
    })
    testExternalDocId = String(extDoc._id)

    // Verify no password was created & login is blocked
    assert.equal(extDoc.password, undefined)
    assert.equal(extDoc.bookingConsentGiven, false)
    assert.equal(extDoc.available, false)

    // Booking attempt MUST be rejected with 403
    const tomorrow = addDays(getNow().date, 1)
    const bookMock = createMockReqRes({
        userId: testPatient._id,
        body: { doctorId: testExternalDocId, date: tomorrow, time: '10:00', consultationType: 'offline' }
    })
    await bookAppointment(bookMock.req, bookMock.res)
    assert.equal(bookMock.getStatus(), 403)
})

test('5 & 6. Invitation & Profile Claim workflow transitions external doctor only after Admin approval + consents', async (t) => {
    if (!isDbConnected || !testExternalDocId) return t.skip('Prerequisites missing')

    const invMock = createMockReqRes({
        params: { id: testExternalDocId },
        userId: testPatient._id,
        body: { note: 'Please join Prescripto' }
    })
    await inviteExternalDoctor(invMock.req, invMock.res)
    assert.equal(invMock.getStatus(), 201)

    const claimEmail = `claimed_doc_${Date.now()}@prescripto-test.in`
    const claimMock = createMockReqRes({
        params: { id: testExternalDocId },
        body: {
            name: 'Dr. External Registry Demo',
            email: claimEmail,
            password: 'StrongPassword123!',
            registrationNumber: 'DMC-998877',
            medicalCouncil: 'Delhi Medical Council',
            degree: 'MBBS, DM',
            fees: 700,
            consentDisplayProfile: true,
            consentAcceptAppointments: true,
            termsAccepted: true
        }
    })
    await claimExternalDoctorProfile(claimMock.req, claimMock.res)
    assert.equal(claimMock.getStatus(), 201)
    testClaimId = String(claimMock.getJSON().claimId)

    // Before admin approval, login must still be blocked
    const preLoginMock = createMockReqRes({ body: { email: claimEmail, password: 'StrongPassword123!' } })
    await doctorLogin(preLoginMock.req, preLoginMock.res)
    assert.equal(preLoginMock.getStatus(), 401)

    // Admin approves claim
    const reviewMock = createMockReqRes({
        params: { claimId: testClaimId },
        body: { decision: 'approved' }
    })
    await reviewDoctorClaimAdmin(reviewMock.req, reviewMock.res)
    assert.equal(reviewMock.getStatus(), 200)

    const updated = await doctorModel.findById(testExternalDocId)
    assert.equal(updated.profileCategory, 'prescripto_registered')
    assert.equal(updated.hasJoinedPrescripto, true)
    assert.equal(updated.bookingConsentGiven, true)
    assert.equal(updated.verificationStatus, 'Verified')
})
