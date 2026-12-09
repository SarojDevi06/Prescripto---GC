import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import 'dotenv/config'

import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'
import patientPrescriptionModel from '../models/patientPrescriptionModel.js'

import {
    bookAppointment,
    validateVideoRoomAccess,
    sendVideoSignal,
    getVideoSignals,
    endVideoCall,
    getAppointmentPrescription
} from '../controllers/appointmentController.js'

import {
    checkInPatient,
    completeAppointment,
    createAppointmentPrescription
} from '../controllers/doctorPanelController.js'

import { updateDoctorProfile } from '../controllers/doctorController.js'

let isDbConnected = false
let testDoctorId = null
let testDoctor = null
let testPatientId = null
let testPatient = null
let otherPatientId = null

const createMockReqRes = ({ body = {}, params = {}, query = {}, headers = {}, userId = null, doctorId = null, participant = null, doctor = null } = {}) => {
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
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 3000 })
        isDbConnected = mongoose.connection.readyState === 1

        if (isDbConnected) {
            // Setup test patient
            const patient = await userModel.create({
                name: 'Test Consultation Patient',
                email: `testpatient_${Date.now()}@prescripto.test`,
                password: 'password123',
                phone: '9876543210'
            })
            testPatientId = patient._id
            testPatient = patient

            // Setup another patient for security/authorization isolation testing
            const other = await userModel.create({
                name: 'Unauthorized Stranger',
                email: `stranger_${Date.now()}@prescripto.test`,
                password: 'password123',
                phone: '9876543211'
            })
            otherPatientId = other._id

            // Setup test doctor
            const doctor = await doctorModel.create({
                name: 'Dr. Consultation Expert',
                email: `doctorexpert_${Date.now()}@prescripto.test`,
                password: 'password123',
                speciality: 'General physician',
                degree: 'MBBS, MD',
                experience: '8 Years',
                about: 'Specialist in telemedicine and clinical offline care',
                fees: 500,
                slotDuration: 30,
                availability: [0, 1, 2, 3, 4, 5, 6].map(day => ({ day, startTime: '09:00', endTime: '18:00' })),
                address: { line1: 'Room 204, City Health Clinic', line2: 'Medical Enclave' },
                available: true,
                approvalStatus: 'approved',
                consultationModes: {
                    offline: { enabled: true, fee: 600, allowPayAtClinic: true },
                    online: { enabled: true, approvalStatus: 'approved', fee: 450, instructions: 'Join 5 mins before' }
                }
            })
            testDoctorId = doctor._id
            testDoctor = doctor
        }
    } catch (err) {
        console.warn('MongoDB connection failed in test setup:', err.message)
        isDbConnected = false
    }
})

after(async () => {
    if (isDbConnected) {
        try {
            if (testPatientId) await userModel.findByIdAndDelete(testPatientId)
            if (otherPatientId) await userModel.findByIdAndDelete(otherPatientId)
            if (testDoctorId) {
                await appointmentModel.deleteMany({ doctorId: testDoctorId })
                await patientPrescriptionModel.deleteMany({ doctorId: testDoctorId })
                await doctorModel.findByIdAndDelete(testDoctorId)
            }
        } finally {
            await mongoose.disconnect()
        }
    }
})

test('1. Doctor Consultation Modes & Fee Settings Update', async (t) => {
    if (!isDbConnected) {
        t.skip('Skipping: Database not connected')
        return
    }

    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        doctorId: testDoctorId,
        body: {
            consultationModes: {
                offline: { enabled: true, fee: 700, allowPayAtClinic: true },
                online: { enabled: true, fee: 550, instructions: 'Please check your audio/video before joining' }
            },
            address: { line1: 'Prescripto Center Room 101', line2: 'Green Avenue' }
        }
    })

    await updateDoctorProfile(req, res)

    assert.equal(getStatusCode(), 200)
    const json = getJSON()
    assert.equal(json.success, true)

    // Verify persisted record
    const updated = await doctorModel.findById(testDoctorId)
    assert.equal(updated.consultationModes.offline.fee, 700)
    assert.equal(updated.consultationModes.online.fee, 550)
    assert.equal(updated.consultationModes.online.instructions, 'Please check your audio/video before joining')
})

test('2. Patient Books Offline Appointment with Pay at Clinic', async (t) => {
    if (!isDbConnected) {
        t.skip('Skipping: Database not connected')
        return
    }

    // Pick a date in the future
    const futureDate = new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0]
    const slotTime = '10:00'

    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        userId: testPatientId,
        body: {
            doctorId: String(testDoctorId),
            date: futureDate,
            time: slotTime,
            reason: 'Knee pain and routine checkup',
            consultationType: 'offline',
            payAtClinic: true
        }
    })

    await bookAppointment(req, res)

    if (getStatusCode() !== 201) {
        console.error('Book offline appointment failed:', getStatusCode(), getJSON())
    }

    assert.equal(getStatusCode(), 201)
    const json = getJSON()
    assert.equal(json.success, true)
    assert.equal(json.appointment.consultationType, 'offline')
    assert.equal(json.appointment.amount, 700) // server verifies offline fee
    assert.equal(json.appointment.payAtClinic, true)
    assert.equal(json.appointment.paymentStatus, 'Pay at Clinic')
    assert.ok(json.appointment.clinicAddress.includes('Prescripto Center Room 101'))
    assert.ok(!json.appointment.videoRoomId)
})

test('3. Patient Books Online Video Consultation with Server-Generated Room', async (t) => {
    if (!isDbConnected) {
        t.skip('Skipping: Database not connected')
        return
    }

    const onlineDate = new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0]
    const slotTime = '11:00'

    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        userId: testPatientId,
        body: {
            doctorId: String(testDoctorId),
            date: onlineDate,
            time: slotTime,
            reason: 'Online consultation for seasonal allergy',
            consultationType: 'online',
            payAtClinic: false
        }
    })

    await bookAppointment(req, res)

    if (getStatusCode() !== 201) {
        console.error('Book offline appointment failed:', getStatusCode(), getJSON())
    }

    assert.equal(getStatusCode(), 201)
    const json = getJSON()
    assert.equal(json.success, true)
    assert.equal(json.appointment.consultationType, 'online')
    assert.equal(json.appointment.amount, 550) // verified online fee
    assert.ok(json.appointment.videoRoomId.startsWith('room_'))
    assert.ok(json.appointment.videoRoomToken.length > 10)
    assert.equal(json.appointment.payAtClinic, false)
})

test('4. Security & Access Control: Video Consultation Room Authorization', async (t) => {
    if (!isDbConnected) {
        t.skip('Skipping: Database not connected')
        return
    }

    const onlineAppt = await appointmentModel.findOne({
        doctorId: testDoctorId,
        consultationType: 'online'
    })
    assert.ok(onlineAppt, 'Online appointment should exist')

    // A: Unauthorized stranger patient tries to enter room -> 403 Forbidden
    {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            participant: { id: otherPatientId, role: 'patient' },
            params: { appointmentId: String(onlineAppt._id) }
        })
        await validateVideoRoomAccess(req, res)
        assert.equal(getStatusCode(), 403)
        assert.equal(getJSON().success, false)
    }

    // B: Offline appointment cannot join video room -> 400 Bad Request
    {
        const offlineAppt = await appointmentModel.findOne({
            doctorId: testDoctorId,
            consultationType: 'offline'
        })
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            participant: { id: testPatientId, role: 'patient' },
            params: { appointmentId: String(offlineAppt._id) }
        })
        await validateVideoRoomAccess(req, res)
        assert.equal(getStatusCode(), 400)
        assert.ok(getJSON().message.includes('offline clinic visit'))
    }

    // C: Valid patient enters room -> 200 OK with roomId
    {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            participant: { id: testPatientId, role: 'patient' },
            params: { appointmentId: String(onlineAppt._id) }
        })
        await validateVideoRoomAccess(req, res)
        assert.equal(getStatusCode(), 200)
        assert.equal(getJSON().success, true)
        assert.equal(getJSON().roomId, onlineAppt.videoRoomId)
    }

    // D: Valid doctor enters room -> 200 OK and starts consultation
    {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            participant: { id: testDoctorId, role: 'doctor' },
            params: { appointmentId: String(onlineAppt._id) }
        })
        await validateVideoRoomAccess(req, res)
        assert.equal(getStatusCode(), 200)
        assert.equal(getJSON().success, true)
        assert.ok(getJSON().consultationStartedAt)
    }
})

test('5. WebRTC Video Signaling & Call Termination Workflow', async (t) => {
    if (!isDbConnected) {
        t.skip('Skipping: Database not connected')
        return
    }

    const onlineAppt = await appointmentModel.findOne({
        doctorId: testDoctorId,
        consultationType: 'online'
    })

    // Doctor transmits WebRTC Offer signal
    {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            participant: { id: testDoctorId, role: 'doctor' },
            params: { appointmentId: String(onlineAppt._id) },
            body: { signal: { type: 'offer', sdp: 'v=0\r\no=mock_doctor...' } }
        })
        await sendVideoSignal(req, res)
        assert.equal(getStatusCode(), 200)
        assert.equal(getJSON().success, true)
    }

    // Patient queries signals -> Receives Doctor's offer
    {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            participant: { id: testPatientId, role: 'patient' },
            params: { appointmentId: String(onlineAppt._id) },
            query: { since: 0 }
        })
        await getVideoSignals(req, res)
        assert.equal(getStatusCode(), 200)
        const json = getJSON()
        assert.equal(json.success, true)
        assert.ok(json.signals.length >= 1)
        assert.equal(json.signals[0].signal.type, 'offer')
        assert.equal(json.signals[0].senderRole, 'doctor')
    }

    // Doctor ends call -> Records endedAt
    {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            participant: { id: testDoctorId, role: 'doctor' },
            params: { appointmentId: String(onlineAppt._id) }
        })
        await endVideoCall(req, res)
        assert.equal(getStatusCode(), 200)
        assert.equal(getJSON().success, true)

        const ended = await appointmentModel.findById(onlineAppt._id)
        assert.ok(ended.consultationEndedAt)
    }
})

test('6. Doctor Clinic Check-In, Completion & Digital Prescription Workflow', async (t) => {
    if (!isDbConnected) {
        t.skip('Skipping: Database not connected')
        return
    }

    const offlineAppt = await appointmentModel.findOne({
        doctorId: testDoctorId,
        consultationType: 'offline'
    })

    // A: Doctor marks patient checked-in at clinic
    {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            doctorId: testDoctorId,
            doctor: testDoctor,
            params: { id: String(offlineAppt._id) }
        })
        await checkInPatient(req, res)
        assert.equal(getStatusCode(), 200)
        assert.equal(getJSON().success, true)

        const checkedIn = await appointmentModel.findById(offlineAppt._id)
        assert.equal(checkedIn.queueStatus, 'Waiting')
        assert.ok(checkedIn.checkInTime)
    }

    // B: Doctor completes consultation and writes structured digital prescription
    {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            doctorId: testDoctorId,
            doctor: testDoctor,
            params: { id: String(offlineAppt._id) },
            body: {
                diagnosis: 'Osteoarthritis Mild Flare',
                medicines: [
                    { name: 'Paracetamol', dosage: '650mg', frequency: '1-0-1', duration: '5 days', instructions: 'After food' },
                    { name: 'Glucosamine', dosage: '500mg', frequency: '1-0-0', duration: '30 days', instructions: 'Morning' }
                ],
                testsRecommended: ['Knee X-Ray AP/Lateral View'],
                advice: 'Avoid squatting and heavy stair climbing. Cold compress for 15 mins daily.'
            }
        })
        await createAppointmentPrescription(req, res)
        assert.equal(getStatusCode(), 201)
        const json = getJSON()
        assert.equal(json.success, true)
        assert.equal(json.prescription.diagnosis, 'Osteoarthritis Mild Flare')
        assert.equal(json.prescription.medicines.length, 2)
        assert.equal(json.prescription.source, 'doctor_issued')

        // Verify appointment is marked completed and linked to prescription
        const finalized = await appointmentModel.findById(offlineAppt._id)
        assert.equal(finalized.status, 'Completed')
        assert.equal(finalized.queueStatus, 'Done')
        assert.equal(String(finalized.prescriptionId), String(json.prescription._id))
    }

    // C: Patient fetches the issued prescription
    {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            participant: { id: testPatientId, role: 'patient' },
            params: { appointmentId: String(offlineAppt._id) }
        })
        await getAppointmentPrescription(req, res)
        assert.equal(getStatusCode(), 200)
        const json = getJSON()
        assert.equal(json.success, true)
        assert.equal(json.prescription.diagnosis, 'Osteoarthritis Mild Flare')
    }
})
