import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import 'dotenv/config'

import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'
import hospitalModel from '../models/hospitalModel.js'

import {
    addDoctor,
    getDoctorSlots,
    registerDoctor
} from '../controllers/doctorController.js'

import {
    setDoctorApproval,
    updateDoctor
} from '../controllers/adminManageController.js'

import { bookAppointment } from '../controllers/appointmentController.js'
import { getNow, addDays } from '../utils/clinicTime.js'

let isDbConnected = false
let testHospitalId = null
let testDoctorId = null
let testPatientId = null
let selfRegDoctorId = null

const createMockReqRes = ({
    body = {},
    params = {},
    query = {},
    headers = {},
    userId = null,
    doctorId = null,
    adminId = 'admin_tester'
} = {}) => {
    let statusCode = 200
    let jsonResponse = null

    const req = {
        body,
        params,
        query,
        headers,
        userId,
        doctorId,
        adminId
    }

    const res = {
        status(code) {
            statusCode = code
            return this
        },
        json(payload) {
            jsonResponse = payload
            return this
        }
    }

    return {
        req,
        res,
        getStatus: () => statusCode,
        getBody: () => jsonResponse
    }
}

// Find a valid future working day (Monday - Saturday)
const getTestBookingDate = () => {
    const today = getNow().date
    for (let i = 1; i <= 14; i++) {
        const candidate = addDays(today, i)
        const d = new Date(`${candidate}T00:00:00Z`).getUTCDay()
        if (d >= 1 && d <= 6) {
            return candidate
        }
    }
    return addDays(today, 1)
}

before(async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI)
        isDbConnected = true

        // Create a test hospital
        const hospital = await hospitalModel.create({
            name: 'Availability Test Clinic',
            type: 'Multi-Specialty Hospital',
            city: 'Shimla',
            state: 'Himachal Pradesh',
            verified: true,
            verificationStatus: 'Verified'
        })
        testHospitalId = hospital._id

        // Create a test patient
        const patient = await userModel.create({
            name: 'Booking Test Patient',
            email: `patient_test_${Date.now()}@example.com`,
            password: 'HashedPassword123!',
            isBlocked: false
        })
        testPatientId = patient._id
    } catch (err) {
        console.error('Test DB setup error:', err)
    }
})

after(async () => {
    if (isDbConnected) {
        if (testHospitalId) await hospitalModel.findByIdAndDelete(testHospitalId)
        if (testPatientId) await userModel.findByIdAndDelete(testPatientId)
        if (testDoctorId) {
            await appointmentModel.deleteMany({ doctorId: testDoctorId })
            await doctorModel.findByIdAndDelete(testDoctorId)
        }
        if (selfRegDoctorId) {
            await appointmentModel.deleteMany({ doctorId: selfRegDoctorId })
            await doctorModel.findByIdAndDelete(selfRegDoctorId)
        }
        await mongoose.disconnect()
    }
})

test('1. Admin manually adds a doctor with default accepting status, fees and working hours', async () => {
    assert.ok(isDbConnected, 'Database must be connected')

    const email = `admin_doc_${Date.now()}@example.com`
    const { req, res, getStatus, getBody } = createMockReqRes({
        body: {
            name: 'Dr. Admin Created Specialist',
            email,
            password: 'StrongPassword123!',
            speciality: 'Cardiologist',
            degree: 'MBBS, MD',
            experience: '5 Years',
            fees: 750,
            phone: '9876543210',
            hospitalId: String(testHospitalId),
            city: 'Shimla',
            state: 'Himachal Pradesh',
            pinCode: '171001'
        }
    })

    await addDoctor(req, res)
    assert.strictEqual(getStatus(), 201, 'Expected 201 Created from addDoctor')
    const body = getBody()
    assert.strictEqual(body.success, true)
    assert.ok(body.doctor?._id, 'Doctor ID must be returned')
    testDoctorId = body.doctor._id

    // Check MongoDB record directly
    const savedDoc = await doctorModel.findById(testDoctorId).lean()
    assert.strictEqual(savedDoc.approvalStatus, 'approved', 'Newly added doctor must have approvalStatus: approved')
    assert.strictEqual(savedDoc.verificationStatus, 'Verified', 'Newly added doctor must have verificationStatus: Verified')
    assert.strictEqual(savedDoc.available, true, 'Newly added doctor must have available: true')
    assert.strictEqual(savedDoc.bookingStatus, 'accepting', 'Newly added doctor must have bookingStatus: accepting')
    assert.strictEqual(savedDoc.fees, 750, 'Main fee must be 750')
    assert.strictEqual(savedDoc.consultationModes?.offline?.enabled, true, 'Offline mode must be enabled')
    assert.strictEqual(savedDoc.consultationModes?.offline?.fee, 750, 'Offline fee must be synced to 750')
    assert.ok(Array.isArray(savedDoc.availability) && savedDoc.availability.length > 0, 'Availability schedule must be populated')
})

test('2. Newly added doctor returns accepting: true and generated time slots', async () => {
    assert.ok(testDoctorId, 'Test doctor must exist')

    const bookingDate = getTestBookingDate()
    const { req, res, getStatus, getBody } = createMockReqRes({
        params: { id: String(testDoctorId) },
        query: { date: bookingDate }
    })

    await getDoctorSlots(req, res)
    assert.strictEqual(getStatus(), 200, 'Expected 200 OK from getDoctorSlots')
    const body = getBody()
    assert.strictEqual(body.success, true)
    assert.strictEqual(body.accepting, true, 'Doctor must be accepting appointments')
    assert.strictEqual(body.bookingStatus, 'accepting', 'Booking status must be accepting')
    assert.ok(Array.isArray(body.slots), 'Slots must be an array')
    assert.ok(body.slots.length > 0, 'Slots must not be empty on working days')
    assert.ok(body.slots.some(s => s.available), 'At least one slot must be free for booking')
})

test('3. Patient can book an appointment with newly added doctor without any availability errors', async () => {
    assert.ok(testDoctorId, 'Test doctor must exist')
    assert.ok(testPatientId, 'Test patient must exist')

    const bookingDate = getTestBookingDate()

    // Get an open slot
    const slotsContext = createMockReqRes({
        params: { id: String(testDoctorId) },
        query: { date: bookingDate }
    })
    await getDoctorSlots(slotsContext.req, slotsContext.res)
    const openSlot = slotsContext.getBody().slots.find(s => s.available)
    assert.ok(openSlot, 'Should find an open slot')

    const { req, res, getStatus, getBody } = createMockReqRes({
        userId: testPatientId,
        body: {
            doctorId: String(testDoctorId),
            date: bookingDate,
            time: openSlot.time,
            reason: 'Routine health checkup',
            consultationType: 'offline',
            payAtClinic: true
        }
    })

    await bookAppointment(req, res)
    assert.strictEqual(getStatus(), 201, 'Appointment booking must return 201 Created')
    const body = getBody()
    assert.strictEqual(body.success, true)
    assert.strictEqual(body.appointment.amount, 750, 'Appointment amount must match doctor fee')
    assert.ok(['Pending', 'Confirmed'].includes(body.appointment.status), 'Appointment status must be Pending or Confirmed')
})

test('4. Admin toggles doctor to unavailable -> booking blocked with clear message', async () => {
    assert.ok(testDoctorId, 'Test doctor must exist')

    // Admin updates doctor to available: false
    const updateContext = createMockReqRes({
        params: { id: String(testDoctorId) },
        body: {
            available: false
        }
    })
    await updateDoctor(updateContext.req, updateContext.res)
    assert.strictEqual(updateContext.getStatus(), 200)

    // Check slots
    const bookingDate = getTestBookingDate()
    const slotsContext = createMockReqRes({
        params: { id: String(testDoctorId) },
        query: { date: bookingDate }
    })
    await getDoctorSlots(slotsContext.req, slotsContext.res)
    assert.strictEqual(slotsContext.getBody().accepting, false, 'Doctor must not be accepting when available=false')
    assert.strictEqual(slotsContext.getBody().slots.length, 0, 'Slots must be empty when not accepting')

    // Patient booking attempt must be rejected
    const bookContext = createMockReqRes({
        userId: testPatientId,
        body: {
            doctorId: String(testDoctorId),
            date: bookingDate,
            time: '11:00',
            reason: 'Checkup attempt',
            consultationType: 'offline'
        }
    })
    await bookAppointment(bookContext.req, bookContext.res)
    assert.strictEqual(bookContext.getStatus(), 400, 'Booking must be rejected')
    assert.match(bookContext.getBody().message, /not accepting appointments/i)
})

test('5. Admin re-enables doctor appointment acceptance -> doctor bookable again', async () => {
    assert.ok(testDoctorId, 'Test doctor must exist')

    // Admin updates doctor back to available: true
    const updateContext = createMockReqRes({
        params: { id: String(testDoctorId) },
        body: {
            available: true,
            bookingStatus: 'accepting'
        }
    })
    await updateDoctor(updateContext.req, updateContext.res)
    assert.strictEqual(updateContext.getStatus(), 200)

    // Slots are back
    const bookingDate = getTestBookingDate()
    const slotsContext = createMockReqRes({
        params: { id: String(testDoctorId) },
        query: { date: bookingDate }
    })
    await getDoctorSlots(slotsContext.req, slotsContext.res)
    assert.strictEqual(slotsContext.getBody().accepting, true, 'Doctor must accept appointments again')
    assert.ok(slotsContext.getBody().slots.length > 0)
})

test('6. Self-registered doctor approval automatically transitions bookingStatus to accepting', async () => {
    assert.ok(testHospitalId, 'Test hospital must exist')

    const email = `selfreg_${Date.now()}@example.com`
    const regContext = createMockReqRes({
        body: {
            name: 'Dr. Self Registering Physician',
            email,
            password: 'StrongPassword123!',
            speciality: 'General Physician',
            degree: 'MBBS',
            experience: '3 Years',
            fees: 600,
            hospitalId: String(testHospitalId),
            registrationNumber: 'HP-REG-8899',
            medicalCouncil: 'Himachal Medical Council'
        }
    })

    await registerDoctor(regContext.req, regContext.res)
    assert.strictEqual(regContext.getStatus(), 201)
    selfRegDoctorId = regContext.getBody().doctorId

    // While pending, doctor slots must NOT be accepting
    const bookingDate = getTestBookingDate()
    const pendingSlotsContext = createMockReqRes({
        params: { id: String(selfRegDoctorId) },
        query: { date: bookingDate }
    })
    await getDoctorSlots(pendingSlotsContext.req, pendingSlotsContext.res)
    // Pending doctor is not approved yet, so getDoctorSlots returns 404 (due to approvedDoctorFilter) or accepting: false
    assert.ok(
        pendingSlotsContext.getStatus() === 404 || pendingSlotsContext.getBody().accepting === false,
        'Pending unapproved doctor must not offer bookable slots'
    )

    // Admin approves the doctor
    const approveContext = createMockReqRes({
        params: { id: String(selfRegDoctorId) },
        body: {
            status: 'approved',
            verificationStatus: 'Verified'
        }
    })
    await setDoctorApproval(approveContext.req, approveContext.res)
    assert.strictEqual(approveContext.getStatus(), 200)

    // Verify MongoDB record
    const approvedDoc = await doctorModel.findById(selfRegDoctorId).lean()
    assert.strictEqual(approvedDoc.approvalStatus, 'approved')
    assert.strictEqual(approvedDoc.verificationStatus, 'Verified')
    assert.strictEqual(approvedDoc.bookingStatus, 'accepting', 'Approved doctor bookingStatus must be automatically updated to accepting')
    assert.strictEqual(approvedDoc.available, true, 'Approved doctor must be available: true')

    // Now doctor slots must be accepting: true
    const approvedSlotsContext = createMockReqRes({
        params: { id: String(selfRegDoctorId) },
        query: { date: bookingDate }
    })
    await getDoctorSlots(approvedSlotsContext.req, approvedSlotsContext.res)
    assert.strictEqual(approvedSlotsContext.getStatus(), 200)
    assert.strictEqual(approvedSlotsContext.getBody().accepting, true, 'Approved doctor slots must be accepting: true')
    assert.ok(approvedSlotsContext.getBody().slots.length > 0)
})

test('7. Inactive or rejected doctor remains completely blocked from booking', async () => {
    assert.ok(selfRegDoctorId, 'Doctor must exist')

    // Admin rejects doctor
    const rejectContext = createMockReqRes({
        params: { id: String(selfRegDoctorId) },
        body: {
            status: 'rejected',
            note: 'Invalid council registration number'
        }
    })
    await setDoctorApproval(rejectContext.req, rejectContext.res)
    assert.strictEqual(rejectContext.getStatus(), 200)

    const rejectedDoc = await doctorModel.findById(selfRegDoctorId).lean()
    assert.strictEqual(rejectedDoc.approvalStatus, 'rejected')
    assert.strictEqual(rejectedDoc.verificationStatus, 'Inactive')
    assert.strictEqual(rejectedDoc.available, false)
    assert.strictEqual(rejectedDoc.bookingStatus, 'not_accepting_online')

    // Patient booking must be rejected
    const bookContext = createMockReqRes({
        userId: testPatientId,
        body: {
            doctorId: String(selfRegDoctorId),
            date: getTestBookingDate(),
            time: '10:00',
            reason: 'Consultation',
            consultationType: 'offline'
        }
    })
    await bookAppointment(bookContext.req, bookContext.res)
    assert.ok(
        bookContext.getStatus() === 404 || bookContext.getStatus() === 400,
        'Booking with rejected/inactive doctor must be refused'
    )
})
