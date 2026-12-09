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

import {
    addDoctor,
    getDoctors
} from '../controllers/doctorController.js'

import {
    bookAppointment,
    validateVideoRoomAccess,
    sendVideoSignal,
    getVideoSignals,
    escalateDoctorNoShow
} from '../controllers/appointmentController.js'

import {
    completeAppointment
} from '../controllers/doctorPanelController.js'

import { getNow, addDays, minutesToTime } from '../utils/clinicTime.js'

let isDbConnected = false
let testPatient = null
let testOnlineDocId = null
let testOfflineDocId = null
let testAppointmentId = null
let testNoShowAppointmentId = null

const createMockReqRes = ({
    body = {},
    params = {},
    query = {},
    headers = {},
    userId = null,
    doctorId = null,
    doctor = null,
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
        doctor,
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
        getStatusCode: () => statusCode,
        getJSON: () => jsonResponse
    }
}

before(async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 })
        isDbConnected = mongoose.connection.readyState === 1

        if (isDbConnected) {
            testPatient = await userModel.create({
                name: 'E2E Online Patient',
                email: `patient_e2e_${Date.now()}@prescripto-test.in`,
                password: 'HashedPassword123!',
                phone: '9876543210'
            })
        }
    } catch (err) {
        console.warn('MongoDB connection failed during before hook:', err.message)
        isDbConnected = false
    }
})

after(async () => {
    if (isDbConnected) {
        try {
            if (testPatient?._id) await userModel.findByIdAndDelete(testPatient._id)
            if (testOnlineDocId) {
                await doctorModel.findByIdAndDelete(testOnlineDocId)
                await appointmentModel.deleteMany({ $or: [{ docId: testOnlineDocId }, { doctorId: testOnlineDocId }] })
            }
            if (testOfflineDocId) {
                await doctorModel.findByIdAndDelete(testOfflineDocId)
                await appointmentModel.deleteMany({ $or: [{ docId: testOfflineDocId }, { doctorId: testOfflineDocId }] })
            }
        } catch (err) {
            console.warn('Cleanup error:', err.message)
        } finally {
            await mongoose.disconnect()
        }
    }
})

test('Step 1-4: Admin adds genuine Online-Only doctor without requiring clinic address, approves online mode and fee', async (t) => {
    if (!isDbConnected) {
        t.skip('Database disconnected')
        return
    }

    const email = `dr_telehealth_${Date.now()}@prescripto-telehealth.in`
    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        body: {
            name: 'Dr. Meera Nambiar',
            email,
            password: 'SecurePassword123!',
            speciality: 'Cardiologist',
            degree: 'MBBS, MD (Cardiology), DM',
            experience: '12 Years',
            about: 'Senior online cardiology consultant providing preventive and remote cardiac care.',
            fees: 650,
            serviceType: 'online_only',
            isOnlineOnly: true,
            languages: ['English', 'Hindi', 'Tamil'],
            registrationNumber: `TNMC-${Date.now().toString().slice(-6)}`,
            medicalCouncil: 'Tamil Nadu Medical Council',
            slotDuration: 30,
            consultationModes: {
                offline: { enabled: false, fee: 650, allowPayAtClinic: false },
                online: {
                    enabled: true,
                    fee: 650,
                    approvalStatus: 'approved',
                    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
                    availableSlots: ['09:00 - 13:00', '14:00 - 18:00', '18:00 - 22:00']
                }
            }
            // clinicAddress and hospitalId omitted!
        }
    })

    await addDoctor(req, res)
    assert.equal(getStatusCode(), 201)
    const json = getJSON()
    assert.equal(json.success, true)
    assert.ok(json.doctor)
    assert.equal(json.doctor.serviceType, 'online_only')
    assert.equal(json.doctor.isOnlineOnly, true)
    assert.equal(json.doctor.consultationModes.online.enabled, true)
    assert.equal(json.doctor.consultationModes.online.approvalStatus, 'approved')
    assert.equal(json.doctor.consultationModes.online.fee, 650)
    assert.equal(json.doctor.verificationStatus, 'Verified')
    assert.equal(json.doctor.approvalStatus, 'approved')

    testOnlineDocId = String(json.doctor._id)
})

test('Step 5-8: Online Doctors Listing, Specialty, Language, Online Now and Available Today filters', async (t) => {
    if (!isDbConnected || !testOnlineDocId) {
        t.skip('Database disconnected or doctor missing')
        return
    }

    // Ensure doctor has online_now live status and comprehensive slots
    await doctorModel.findByIdAndUpdate(testOnlineDocId, {
        liveAvailabilityStatus: 'online_now',
        availability: [1, 2, 3, 4, 5, 6].map(d => ({ day: d, startTime: '09:00', endTime: '22:00' }))
    })

    // 5a. General Online Listing
    const listReq = createMockReqRes({ query: { mode: 'online' } })
    await getDoctors(listReq.req, listReq.res)
    assert.equal(listReq.getStatusCode(), 200)
    const listRes = listReq.getJSON()
    assert.equal(listRes.success, true)
    const foundDoc = listRes.doctors.find(d => String(d._id) === testOnlineDocId)
    assert.ok(foundDoc, 'Expected Dr. Meera Nambiar to appear in Online Doctors list')

    // 5b. Specialty & Language filter
    const specReq = createMockReqRes({ query: { mode: 'online', speciality: 'Cardiologist', language: 'Tamil' } })
    await getDoctors(specReq.req, specReq.res)
    assert.equal(specReq.getStatusCode(), 200)
    const specRes = specReq.getJSON()
    assert.ok(specRes.doctors.some(d => String(d._id) === testOnlineDocId), 'Expected doctor to match Cardiologist + Tamil')

    // 5c. Online Now filter
    const onlineNowReq = createMockReqRes({ query: { mode: 'online', onlineNow: 'true' } })
    await getDoctors(onlineNowReq.req, onlineNowReq.res)
    assert.equal(onlineNowReq.getStatusCode(), 200)
    const onlineNowRes = onlineNowReq.getJSON()
    assert.ok(onlineNowRes.doctors.some(d => String(d._id) === testOnlineDocId), 'Expected doctor to appear under Online Now')

    // 5d. Available Today filter
    const todayReq = createMockReqRes({ query: { mode: 'online', availableToday: 'true' } })
    await getDoctors(todayReq.req, todayReq.res)
    assert.equal(todayReq.getStatusCode(), 200)
    const todayRes = todayReq.getJSON()
    assert.ok(todayRes.doctors.some(d => String(d._id) === testOnlineDocId), 'Expected doctor to appear under Available Today')
})

test('Step 9-11: Patient books paid online consultation and payment gating blocks unpaid video access', async (t) => {
    if (!isDbConnected || !testOnlineDocId || !testPatient) {
        t.skip('Prerequisites missing')
        return
    }

    const { date } = getNow()
    const tomorrow = addDays(date, 1)
    const slotTime = '11:00'

    // Book online consultation
    const bookReq = createMockReqRes({
        userId: testPatient._id,
        body: {
            doctorId: testOnlineDocId,
            date: tomorrow,
            time: slotTime,
            consultationType: 'online',
            paymentMethod: 'razorpay'
        }
    })
    await bookAppointment(bookReq.req, bookReq.res)
    assert.ok([200, 201].includes(bookReq.getStatusCode()), `Book appointment failed: ${JSON.stringify(bookReq.getJSON())}`)
    const bookRes = bookReq.getJSON()
    assert.equal(bookRes.success, true)
    assert.ok(bookRes.appointment)
    assert.equal(bookRes.appointment.consultationType, 'online')
    assert.equal(bookRes.appointment.consultationFee, 650)
    assert.equal(bookRes.appointment.paymentStatus, 'Unpaid')

    testAppointmentId = String(bookRes.appointment._id)

    // Verify video room access is blocked (HTTP 402 Payment Required)
    const accessReq = createMockReqRes({
        userId: testPatient._id,
        params: { appointmentId: testAppointmentId }
    })
    await validateVideoRoomAccess(accessReq.req, accessReq.res)
    assert.equal(accessReq.getStatusCode(), 402, 'Expected HTTP 402 Payment Required for unpaid online consultation')
})

test('Step 12-14: Payment verification unlocks video room, WebRTC signaling works, consultation completes', async (t) => {
    if (!isDbConnected || !testAppointmentId) {
        t.skip('Prerequisites missing')
        return
    }

    const { date, minutes } = getNow()
    const validCurrentTime = minutesToTime(minutes + 5)

    // Mark appointment as Paid and set within access window today
    await appointmentModel.findByIdAndUpdate(testAppointmentId, {
        date,
        time: validCurrentTime,
        payment: true,
        paymentStatus: 'Paid',
        paymentMethod: 'razorpay',
        paidAt: new Date()
    })

    // Patient checks video access -> Unlocked!
    const patientAccess = createMockReqRes({
        userId: testPatient._id,
        params: { appointmentId: testAppointmentId }
    })
    await validateVideoRoomAccess(patientAccess.req, patientAccess.res)
    assert.equal(patientAccess.getStatusCode(), 200)
    const pData = patientAccess.getJSON()
    assert.equal(pData.success, true)
    assert.ok(pData.roomId, 'Expected room ID')

    // Doctor checks video access -> Same Room ID!
    const doctorAccess = createMockReqRes({
        doctorId: testOnlineDocId,
        params: { appointmentId: testAppointmentId }
    })
    await validateVideoRoomAccess(doctorAccess.req, doctorAccess.res)
    assert.equal(doctorAccess.getStatusCode(), 200)
    const dData = doctorAccess.getJSON()
    assert.equal(dData.roomId, pData.roomId, 'Both patient and doctor must join the exact same video room')

    // WebRTC signaling between patient and doctor
    const signalReq = createMockReqRes({
        userId: testPatient._id,
        params: { appointmentId: testAppointmentId },
        body: {
            signal: { type: 'offer', sdp: 'v=0\r\no=- 123456 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n' }
        }
    })
    await sendVideoSignal(signalReq.req, signalReq.res)
    assert.equal(signalReq.getStatusCode(), 200)

    const getSignalsReq = createMockReqRes({
        doctorId: testOnlineDocId,
        params: { appointmentId: testAppointmentId },
        query: { since: 0 }
    })
    await getVideoSignals(getSignalsReq.req, getSignalsReq.res)
    assert.equal(getSignalsReq.getStatusCode(), 200)
    const sigRes = getSignalsReq.getJSON()
    assert.ok(Array.isArray(sigRes.signals))
    assert.ok(sigRes.signals.some(s => s.senderRole === 'patient'))

    // Doctor completes consultation
    const completeReq = createMockReqRes({
        doctorId: testOnlineDocId,
        doctor: { _id: testOnlineDocId, name: 'Dr. Online Specialist' },
        params: { id: testAppointmentId }
    })
    await completeAppointment(completeReq.req, completeReq.res)
    assert.equal(completeReq.getStatusCode(), 200)
    const compRes = completeReq.getJSON()
    assert.equal(compRes.success, true)
    assert.equal(compRes.appointment.status, 'Completed')
})

test('Step 15: Doctor No-Show Escalation marks status to Doctor/Clinic No-Show, flags dispute, notifies admin', async (t) => {
    if (!isDbConnected || !testOnlineDocId || !testPatient) {
        t.skip('Prerequisites missing')
        return
    }

    const { date } = getNow()
    // Create an online appointment where doctor failed to join
    const noShowAppt = await appointmentModel.create({
        userId: testPatient._id,
        doctorId: testOnlineDocId,
        date,
        time: '10:00',
        amount: 650,
        consultationFee: 650,
        consultationType: 'online',
        payment: true,
        paymentStatus: 'Paid',
        status: 'Confirmed',
        videoRoomId: `room_${Date.now()}`
    })
    testNoShowAppointmentId = String(noShowAppt._id)

    const escalateReq = createMockReqRes({
        userId: testPatient._id,
        body: { appointmentId: testNoShowAppointmentId }
    })
    await escalateDoctorNoShow(escalateReq.req, escalateReq.res)
    assert.equal(escalateReq.getStatusCode(), 200)
    const escJson = escalateReq.getJSON()
    assert.equal(escJson.success, true)
    assert.equal(escJson.appointment.status, 'Doctor/Clinic No-Show')
    assert.equal(escJson.appointment.attendanceStatus, 'doctor_no_show')
    assert.equal(escJson.appointment.unresolvedFlag, true)
    assert.equal(escJson.appointment.dispute?.isDisputed, true)
})

test('Step 16: Preservation of Offline Booking, Pay at Clinic, and Clinic Address', async (t) => {
    if (!isDbConnected || !testPatient) {
        t.skip('Prerequisites missing')
        return
    }

    // Add an offline-only clinic doctor
    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        body: {
            name: 'Dr. Ramesh Clinic Specialist',
            email: `ramesh_${Date.now()}@prescripto-offline.in`,
            password: 'SecurePassword123!',
            speciality: 'General physician',
            degree: 'MBBS',
            experience: '15 Years',
            fees: 400,
            serviceType: 'offline_only',
            isOnlineOnly: false,
            clinicAddress: 'Room 102, City Health Complex',
            city: 'Ludhiana',
            state: 'Punjab',
            pinCode: '141001',
            consultationModes: {
                offline: { enabled: true, fee: 400, allowPayAtClinic: true },
                online: { enabled: false }
            }
        }
    })
    await addDoctor(req, res)
    assert.equal(getStatusCode(), 201)
    const json = getJSON()
    testOfflineDocId = String(json.doctor._id)

    // Book in-person visit with Pay at Clinic (2 days ahead at 14:00)
    const { date } = getNow()
    const bookReq = createMockReqRes({
        userId: testPatient._id,
        body: {
            doctorId: testOfflineDocId,
            date: addDays(date, 2),
            time: '14:00',
            consultationType: 'offline',
            payAtClinic: true
        }
    })
    await bookAppointment(bookReq.req, bookReq.res)
    assert.ok([200, 201].includes(bookReq.getStatusCode()), `Offline booking failed: ${JSON.stringify(bookReq.getJSON())}`)
    const bookRes = bookReq.getJSON()
    assert.equal(bookRes.success, true)
    assert.equal(bookRes.appointment.consultationType, 'offline')
    assert.equal(bookRes.appointment.payAtClinic, true)

    // Clean up
    await appointmentModel.findByIdAndDelete(bookRes.appointment._id)
})
