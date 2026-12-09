import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import 'dotenv/config'

import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'
import hospitalModel from '../models/hospitalModel.js'

import { getPaymentReceipt } from '../controllers/paymentController.js'

let isDbConnected = false
let testHospitalId = null
let testDoctorId = null
let patientAId = null
let patientBId = null
let paidAppointmentId = null
let clinicAppointmentId = null

const createMockReqRes = ({
    params = {},
    query = {},
    headers = {},
    userId = null
} = {}) => {
    let statusCode = 200
    let jsonResponse = null

    const req = {
        params,
        query,
        headers,
        userId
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

before(async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI)
        isDbConnected = true

        // Create hospital
        const hospital = await hospitalModel.create({
            name: 'Receipt Verification Hospital',
            type: 'Multi-Specialty Hospital',
            city: 'Solan',
            state: 'Himachal Pradesh',
            verified: true,
            verificationStatus: 'Verified'
        })
        testHospitalId = hospital._id

        // Create doctor
        const doctor = await doctorModel.create({
            name: 'Dr. Receipt Specialist',
            email: `receipt_doc_${Date.now()}@example.com`,
            password: 'StrongPassword123!',
            speciality: 'Neurologist',
            degree: 'MBBS, DM',
            fees: 900,
            hospitalId: testHospitalId,
            approvalStatus: 'approved',
            verificationStatus: 'Verified',
            available: true,
            bookingStatus: 'accepting'
        })
        testDoctorId = doctor._id

        // Create Patient A and Patient B
        const patientA = await userModel.create({
            name: 'Patient Alice',
            email: `alice_${Date.now()}@example.com`,
            password: 'Password123!',
            isBlocked: false
        })
        patientAId = patientA._id

        const patientB = await userModel.create({
            name: 'Patient Bob',
            email: `bob_${Date.now()}@example.com`,
            password: 'Password123!',
            isBlocked: false
        })
        patientBId = patientB._id

        // Create Paid Appointment for Patient A
        const paidAppt = await appointmentModel.create({
            userId: patientAId,
            doctorId: testDoctorId,
            date: '2026-12-05',
            time: '11:00',
            amount: 900,
            status: 'Confirmed',
            paymentStatus: 'Paid',
            paymentId: 'pay_official_receipt_test_7788',
            paymentOrderId: 'order_test_9988',
            paymentMethod: 'Razorpay UPI',
            paymentDate: new Date(),
            consultationType: 'online'
        })
        paidAppointmentId = paidAppt._id

        // Create Pay-at-Clinic Appointment for Patient A
        const clinicAppt = await appointmentModel.create({
            userId: patientAId,
            doctorId: testDoctorId,
            date: '2026-12-06',
            time: '14:00',
            amount: 900,
            status: 'Confirmed',
            paymentStatus: 'Unpaid',
            isPayAtClinic: true,
            consultationType: 'offline'
        })
        clinicAppointmentId = clinicAppt._id
    } catch (err) {
        console.error('Test DB setup error:', err)
    }
})

after(async () => {
    if (isDbConnected) {
        if (paidAppointmentId) await appointmentModel.findByIdAndDelete(paidAppointmentId)
        if (clinicAppointmentId) await appointmentModel.findByIdAndDelete(clinicAppointmentId)
        if (testHospitalId) await hospitalModel.findByIdAndDelete(testHospitalId)
        if (testDoctorId) await doctorModel.findByIdAndDelete(testDoctorId)
        if (patientAId) await userModel.findByIdAndDelete(patientAId)
        if (patientBId) await userModel.findByIdAndDelete(patientBId)
        await mongoose.disconnect()
    }
})

test('1. Patient A retrieves official payment receipt for paid consultation without crashing', async () => {
    assert.ok(isDbConnected, 'DB must be connected')
    assert.ok(paidAppointmentId, 'Paid appointment must exist')

    const { req, res, getStatus, getBody } = createMockReqRes({
        params: { appointmentId: String(paidAppointmentId) },
        userId: String(patientAId)
    })

    await getPaymentReceipt(req, res)
    assert.strictEqual(getStatus(), 200, 'Expected 200 OK from getPaymentReceipt')
    const body = getBody()
    assert.strictEqual(body.success, true)
    assert.ok(body.receipt, 'Receipt object must be present')

    // Prescripto & Receipt metadata
    assert.ok(body.receipt.receiptNumber, 'Receipt number must be generated')
    assert.strictEqual(body.receipt.prescripto?.name, 'Prescripto Healthcare Platform')

    // Patient info
    assert.strictEqual(body.receipt.patient?.name, 'Patient Alice')

    // Doctor & Hospital info
    assert.strictEqual(body.receipt.doctor?.name, 'Dr. Receipt Specialist')
    assert.strictEqual(body.receipt.doctor?.speciality, 'Neurologist')
    assert.strictEqual(body.receipt.hospital?.name, 'Receipt Verification Hospital')

    // Payment info
    assert.strictEqual(body.receipt.payment?.isPaid, true, 'Payment must be marked isPaid: true')
    assert.strictEqual(body.receipt.payment?.totalPaid, 900)
    assert.strictEqual(body.receipt.payment?.transactionId, 'pay_official_receipt_test_7788')
    assert.strictEqual(body.receipt.payment?.orderId, 'order_test_9988')
    assert.strictEqual(body.receipt.payment?.paymentStatusDisplay, 'Paid')
})

test('2. Unauthorized Patient B is strictly blocked (403) from accessing Patient A receipt', async () => {
    assert.ok(paidAppointmentId, 'Paid appointment must exist')
    assert.ok(patientBId, 'Patient B must exist')

    const { req, res, getStatus, getBody } = createMockReqRes({
        params: { appointmentId: String(paidAppointmentId) },
        userId: String(patientBId)
    })

    await getPaymentReceipt(req, res)
    assert.strictEqual(getStatus(), 403, 'Expected 403 Forbidden when accessing another patient receipt')
    const body = getBody()
    assert.strictEqual(body.success, false)
    assert.match(body.message, /unauthorized/i)
})

test('3. Pay at Clinic appointment generates receipt showing Payment Due at Clinic, not falsely marked Paid', async () => {
    assert.ok(clinicAppointmentId, 'Clinic appointment must exist')

    const { req, res, getStatus, getBody } = createMockReqRes({
        params: { appointmentId: String(clinicAppointmentId) },
        userId: String(patientAId)
    })

    await getPaymentReceipt(req, res)
    assert.strictEqual(getStatus(), 200, 'Expected 200 OK')
    const body = getBody()
    assert.strictEqual(body.success, true)

    // Must not be falsely marked as paid
    assert.strictEqual(body.receipt.payment?.isPaid, false, 'Pay at clinic must not have isPaid: true')
    assert.strictEqual(body.receipt.payment?.isPayAtClinic, true)
    assert.strictEqual(body.receipt.payment?.paymentStatusDisplay, 'Payment Due at Clinic')
    assert.strictEqual(body.receipt.payment?.amountDue, 900)
    assert.strictEqual(body.receipt.payment?.totalPaid, 0)
    assert.match(body.receipt.payment?.transactionId, /pending/i)
})

test('4. Non-existent and malformed appointment IDs return proper 404 and 400', async () => {
    // Malformed ID
    const badIdContext = createMockReqRes({
        params: { appointmentId: 'not_an_id_123' },
        userId: String(patientAId)
    })
    await getPaymentReceipt(badIdContext.req, badIdContext.res)
    assert.strictEqual(badIdContext.getStatus(), 400)

    // Non-existent valid ObjectId
    const fakeId = new mongoose.Types.ObjectId()
    const notFoundContext = createMockReqRes({
        params: { appointmentId: String(fakeId) },
        userId: String(patientAId)
    })
    await getPaymentReceipt(notFoundContext.req, notFoundContext.res)
    assert.strictEqual(notFoundContext.getStatus(), 404)
})

test('5. Receipt number is persisted to MongoDB appointment document and remains stable', async () => {
    assert.ok(paidAppointmentId, 'Paid appointment must exist')

    // Fetch appointment from DB
    const docBefore = await appointmentModel.findById(paidAppointmentId).lean()
    assert.ok(docBefore.receiptNumber, 'Receipt number must be persisted in DB')

    // Second call should return the exact same receiptNumber
    const { req, res, getStatus, getBody } = createMockReqRes({
        params: { appointmentId: String(paidAppointmentId) },
        userId: String(patientAId)
    })
    await getPaymentReceipt(req, res)
    assert.strictEqual(getStatus(), 200)
    assert.strictEqual(getBody().receipt.receiptNumber, docBefore.receiptNumber, 'Receipt number must remain stable')
})
