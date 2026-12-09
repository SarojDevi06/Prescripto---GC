import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../.env') })
dotenv.config({ path: path.join(__dirname, '../../.env') })

import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'

import {
    validateVideoRoomAccess,
    escalateDoctorNoShow
} from '../controllers/appointmentController.js'

import {
    getDashboard
} from '../controllers/doctorPanelController.js'

import { getNow, addDays } from '../utils/clinicTime.js'

let isDbConnected = false
let testDoctorId = null
let testPatientId = null
let testPaidAppointmentId = null
let testUnpaidAppointmentId = null
let testFutureAppointmentId = null

const createMockReqRes = ({
    body = {},
    params = {},
    query = {},
    headers = {},
    userId = null,
    doctorId = null,
    doctor = null,
    participant = null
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
        doctor,
        participant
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
        getStatusCode: () => statusCode,
        getJSON: () => jsonResponse
    }
}

before(async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
        isDbConnected = mongoose.connection.readyState === 1

        if (isDbConnected) {
            // Create test patient
            const patient = await userModel.create({
                name: 'Paid Video Test Patient',
                email: `test_paid_patient_${Date.now()}@example.com`,
                password: 'HashedPassword123!',
                phone: '9988776655'
            })
            testPatientId = patient._id

            // Create test online doctor
            const doctor = await doctorModel.create({
                name: 'Dr. Video Telehealth Specialist',
                email: `test_video_doc_${Date.now()}@example.com`,
                password: 'HashedPassword123!',
                speciality: 'General physician',
                degree: 'MBBS, MD',
                experience: '10 Years',
                about: 'Test doctor for video consultations.',
                fees: 500,
                serviceType: 'both',
                isApproved: true,
                approvalStatus: 'approved',
                verificationStatus: 'Verified',
                status: 'active',
                available: true,
                bookingStatus: 'accepting',
                consultationModes: {
                    offline: { enabled: true, fee: 500 },
                    online: {
                        enabled: true,
                        fee: 500,
                        approvalStatus: 'approved',
                        instantConsultationEnabled: true
                    }
                }
            })
            testDoctorId = doctor._id

            const today = getNow().date

            // Create Unpaid online appointment
            const unpaidAppt = await appointmentModel.create({
                userId: testPatientId,
                doctorId: testDoctorId,
                date: today,
                time: '12:00',
                amount: 500,
                consultationFee: 500,
                consultationType: 'online',
                status: 'Confirmed',
                paymentStatus: 'Unpaid',
                videoRoomId: `room_unpaid_${Date.now()}`
            })
            testUnpaidAppointmentId = unpaidAppt._id

            // Create Paid online appointment for today
            const paidAppt = await appointmentModel.create({
                userId: testPatientId,
                doctorId: testDoctorId,
                date: today,
                time: '12:00',
                amount: 500,
                consultationFee: 500,
                consultationType: 'online',
                status: 'Confirmed',
                paymentStatus: 'Paid',
                isPaid: true,
                videoRoomId: `room_paid_${Date.now()}`
            })
            testPaidAppointmentId = paidAppt._id

            // Create Future date online appointment
            const futureDate = addDays(today, 3)
            const futureAppt = await appointmentModel.create({
                userId: testPatientId,
                doctorId: testDoctorId,
                date: futureDate,
                time: '14:30',
                amount: 500,
                consultationFee: 500,
                consultationType: 'online',
                status: 'Confirmed',
                paymentStatus: 'Paid',
                isPaid: true,
                videoRoomId: `room_future_${Date.now()}`
            })
            testFutureAppointmentId = futureAppt._id
        }
    } catch (err) {
        console.warn('DB connect failed in test before hook:', err.message)
        isDbConnected = false
    }
})

after(async () => {
    if (isDbConnected) {
        try {
            if (testPatientId) await userModel.findByIdAndDelete(testPatientId)
            if (testDoctorId) await doctorModel.findByIdAndDelete(testDoctorId)
            if (testUnpaidAppointmentId) await appointmentModel.findByIdAndDelete(testUnpaidAppointmentId)
            if (testPaidAppointmentId) await appointmentModel.findByIdAndDelete(testPaidAppointmentId)
            if (testFutureAppointmentId) await appointmentModel.findByIdAndDelete(testFutureAppointmentId)
            await mongoose.disconnect()
        } catch (err) {
            console.warn('Cleanup failed:', err.message)
        }
    }
})

test('Test 1: Video room access is blocked with HTTP 402 if fee > 0 and paymentStatus is Unpaid', async (t) => {
    if (!isDbConnected) return t.skip('Database disconnected')

    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        params: { appointmentId: String(testUnpaidAppointmentId) },
        userId: testPatientId,
        participant: { id: testPatientId, role: 'patient' }
    })

    await validateVideoRoomAccess(req, res)
    assert.equal(getStatusCode(), 402, 'Expected HTTP 402 Payment Required for unpaid online consultation')
    const json = getJSON()
    assert.equal(json.success, false)
    assert.equal(json.paymentRequired, true)
    assert.match(json.message, /Payment required/i)
})

test('Test 2: Video room access is granted once payment is verified', async (t) => {
    if (!isDbConnected) return t.skip('Database disconnected')

    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        params: { appointmentId: String(testPaidAppointmentId) },
        userId: testPatientId,
        participant: { id: testPatientId, role: 'patient' }
    })

    await validateVideoRoomAccess(req, res)
    assert.equal(getStatusCode(), 200, 'Expected HTTP 200 for paid online consultation')
    const json = getJSON()
    assert.equal(json.success, true)
    assert.ok(json.roomId, 'Expected valid roomId in response')
    assert.equal(json.paymentStatus, 'Paid')
    assert.equal(json.isPaid, true)
    assert.equal(json.role, 'patient')
})

test('Test 3: Video room access is blocked if scheduled on a future date', async (t) => {
    if (!isDbConnected) return t.skip('Database disconnected')

    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        params: { appointmentId: String(testFutureAppointmentId) },
        userId: testPatientId,
        participant: { id: testPatientId, role: 'patient' }
    })

    await validateVideoRoomAccess(req, res)
    assert.equal(getStatusCode(), 403, 'Expected HTTP 403 for consultation on future date')
    const json = getJSON()
    assert.equal(json.success, false)
    assert.equal(json.notStarted, true)
    assert.match(json.message, /video room opens 15 minutes before/i)
})

test('Test 4: Doctor No-Show Escalation marks status to Doctor/Clinic No-Show and flags dispute', async (t) => {
    if (!isDbConnected) return t.skip('Database disconnected')

    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        body: {
            appointmentId: String(testPaidAppointmentId),
            reason: 'Doctor did not join video room within grace period'
        },
        userId: testPatientId,
        participant: { id: testPatientId, role: 'patient' }
    })

    await escalateDoctorNoShow(req, res)
    assert.equal(getStatusCode(), 200, 'Expected HTTP 200 for doctor no-show escalation')
    const json = getJSON()
    assert.equal(json.success, true)
    assert.equal(json.appointment.status, 'Doctor/Clinic No-Show')
    assert.equal(json.appointment.attendanceStatus, 'doctor_no_show')
    assert.equal(json.appointment.unresolvedFlag, true)
    assert.equal(json.appointment.dispute?.isDisputed, true)
    assert.equal(json.appointment.dispute?.issueType, 'doctor_unavailable')
})

test('Test 5: Doctor Dashboard includes upcoming online video consultations', async (t) => {
    if (!isDbConnected) return t.skip('Database disconnected')

    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        doctorId: testDoctorId,
        doctor: { _id: testDoctorId }
    })

    await getDashboard(req, res)
    assert.equal(getStatusCode(), 200)
    const json = getJSON()
    assert.equal(json.success, true)
    assert.ok(Array.isArray(json.upcomingOnlineConsultations), 'Expected upcomingOnlineConsultations array in dashboard response')
})
