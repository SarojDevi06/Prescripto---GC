import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import 'dotenv/config'

import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'

import {
    addDoctor,
    registerDoctor,
    getDoctors,
    updateDoctorLiveStatus,
    updateDoctorProfile
} from '../controllers/doctorController.js'

import {
    requestInstantConsultation,
    getInstantConsultationStatus,
    getDoctorInstantRequests,
    respondInstantConsultation
} from '../controllers/appointmentController.js'

import {
    completeAppointment,
    getDashboard
} from '../controllers/doctorPanelController.js'

import { setDoctorApproval } from '../controllers/adminManageController.js'

let isDbConnected = false
let testOnlineDoctorId = null
let testSelfRegDoctorId = null
let testPatientId = null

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
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
        isDbConnected = mongoose.connection.readyState === 1

        if (isDbConnected) {
            // Create test patient
            const patient = await userModel.create({
                name: 'Online Patient Test',
                email: `test_online_patient_${Date.now()}@example.com`,
                password: 'hashed_password_123',
                phone: '9876543210'
            })
            testPatientId = patient._id
        }
    } catch (err) {
        console.warn('MongoDB connection failed during before hook:', err.message)
        isDbConnected = false
    }
})

after(async () => {
    if (isDbConnected) {
        try {
            if (testPatientId) await userModel.findByIdAndDelete(testPatientId)
            if (testOnlineDoctorId) {
                await doctorModel.findByIdAndDelete(testOnlineDoctorId)
                await appointmentModel.deleteMany({ docId: testOnlineDoctorId })
            }
            if (testSelfRegDoctorId) {
                await doctorModel.findByIdAndDelete(testSelfRegDoctorId)
                await appointmentModel.deleteMany({ docId: testSelfRegDoctorId })
            }
            await mongoose.disconnect()
        } catch (err) {
            console.warn('Cleanup failed:', err.message)
        }
    }
})

test('Test 1: Admin adds Online-Only doctor without physical clinic address or hospital', async (t) => {
    if (!isDbConnected) {
        t.skip('Database disconnected')
        return
    }

    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        body: {
            name: 'Dr. Online Specialist',
            email: `dr_online_${Date.now()}@example.com`,
            password: 'SecurePassword123!',
            speciality: 'General physician',
            degree: 'MBBS, MD',
            experience: '8 Years',
            about: 'Specialized in virtual healthcare, telehealth and remote triage.',
            fees: 499,
            serviceType: 'online_only',
            isOnlineOnly: true,
            languages: JSON.stringify(['English', 'Hindi', 'Bengali']),
            registrationNumber: `NMC-ONL-${Date.now().toString().slice(-6)}`,
            registrationCouncil: 'National Medical Commission'
            // address and hospital omitted!
        }
    })

    await addDoctor(req, res)
    assert.equal(getStatusCode(), 201, 'Expected status 201 for online-only doctor creation')
    const response = getJSON()
    assert.equal(response.success, true, 'Expected success: true')
    assert.ok(response.doctor, 'Expected doctor object in response')
    assert.equal(response.doctor.serviceType, 'online_only')
    assert.equal(response.doctor.isOnlineOnly, true)
    assert.deepEqual(response.doctor.languages, ['English', 'Hindi', 'Bengali'])
    assert.equal(response.doctor.consultationModes.online.enabled, true)
    assert.equal(response.doctor.consultationModes.online.fee, 499)
    assert.equal(response.doctor.consultationModes.offline.enabled, false)

    testOnlineDoctorId = String(response.doctor._id)

    // Ensure doctor is active, approved, and has online approved
    await doctorModel.findByIdAndUpdate(testOnlineDoctorId, {
        isApproved: true,
        approvalStatus: 'approved',
        status: 'Active',
        isProfileComplete: true,
        acceptingAppointments: true,
        liveAvailabilityStatus: 'online_now',
        'consultationModes.online.approvalStatus': 'approved',
        'consultationModes.online.enabled': true,
        'consultationModes.online.instantConsultationEnabled': true
    })
})

test('Test 2: Online-Only Doctor Self-Registration (No clinic/hospital required)', async (t) => {
    if (!isDbConnected) {
        t.skip('Database disconnected')
        return
    }

    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        body: {
            name: 'Dr. Self Online',
            email: `dr_self_online_${Date.now()}@example.com`,
            password: 'SecurePassword123!',
            speciality: 'Dermatologist',
            degree: 'MBBS, DVD',
            experience: '5 Years',
            about: 'Online tele-dermatology expert.',
            fees: 600,
            serviceType: 'online_only',
            isOnlineOnly: true,
            languages: ['Hindi', 'Punjabi'],
            registrationNumber: `REG-ONL-${Date.now().toString().slice(-6)}`,
            registrationCouncil: 'Punjab Medical Council'
        }
    })

    await registerDoctor(req, res)
    assert.equal(getStatusCode(), 201, 'Expected 201 for online-only doctor self-registration')
    const json = getJSON()
    assert.equal(json.success, true)
    assert.ok(json.doctor)
    assert.equal(json.doctor.serviceType, 'online_only')
    assert.equal(json.doctor.isOnlineOnly, true)

    testSelfRegDoctorId = String(json.doctor._id)

    // Admin approves the self-registered doctor
    const approveReq = createMockReqRes({
        params: { id: testSelfRegDoctorId },
        body: { status: 'approved', reason: 'Verified NMC registration' }
    })
    await setDoctorApproval(approveReq.req, approveReq.res)
    assert.equal(approveReq.getStatusCode(), 200)

    const updated = await doctorModel.findById(testSelfRegDoctorId)
    assert.equal(updated.approvalStatus, 'approved')
    assert.equal(updated.consultationModes.online.enabled, true)
})

test('Test 3: Online Marketplace Nationwide Discovery & Filters', async (t) => {
    if (!isDbConnected) {
        t.skip('Database disconnected')
        return
    }

    // 3a. Search with consultationMode=online - online doctor should be returned nationwide
    const onlineReq = createMockReqRes({
        query: {
            consultationMode: 'online',
            language: 'Bengali'
        }
    })
    await getDoctors(onlineReq.req, onlineReq.res)
    assert.equal(onlineReq.getStatusCode(), 200)
    const onlineRes = onlineReq.getJSON()
    assert.equal(onlineRes.success, true)
    const foundDoc = onlineRes.doctors.find((d) => d._id.toString() === testOnlineDoctorId.toString())
    assert.ok(foundDoc, 'Expected Dr. Online Specialist to be discovered in online marketplace with language Bengali')
    assert.equal(foundDoc.serviceType, 'online_only')
    assert.equal(foundDoc.isOnlineOnly, true)
    assert.equal(foundDoc.liveAvailabilityStatus, 'online_now')

    // 3b. Search with language Tamil - doctor should NOT match
    const tamilReq = createMockReqRes({
        query: {
            consultationMode: 'online',
            language: 'Tamil'
        }
    })
    await getDoctors(tamilReq.req, tamilReq.res)
    const tamilRes = tamilReq.getJSON()
    const foundTamilDoc = tamilRes.doctors.find((d) => d._id.toString() === testOnlineDoctorId.toString())
    assert.equal(foundTamilDoc, undefined, 'Doctor without Tamil should not match language Tamil filter')

    // 3c. Search with onlineNow=true
    const onlineNowReq = createMockReqRes({
        query: {
            consultationMode: 'online',
            onlineNow: 'true'
        }
    })
    await getDoctors(onlineNowReq.req, onlineNowReq.res)
    const onlineNowRes = onlineNowReq.getJSON()
    const foundOnlineNow = onlineNowRes.doctors.find((d) => d._id.toString() === testOnlineDoctorId.toString())
    assert.ok(foundOnlineNow, 'Doctor with status online_now should match onlineNow filter')
})

test('Test 4: Doctor Live Availability Status Switcher (PUT /api/doctor/live-status)', async (t) => {
    if (!isDbConnected) {
        t.skip('Database disconnected')
        return
    }

    // Doctor updates live status to busy
    const busyReq = createMockReqRes({
        doctorId: testOnlineDoctorId,
        body: { liveStatus: 'busy' }
    })
    await updateDoctorLiveStatus(busyReq.req, busyReq.res)
    assert.equal(busyReq.getStatusCode(), 200)
    assert.equal(busyReq.getJSON().success, true)
    assert.equal(busyReq.getJSON().liveAvailabilityStatus, 'busy')

    const docInDb = await doctorModel.findById(testOnlineDoctorId)
    assert.equal(docInDb.liveAvailabilityStatus, 'busy')

    // Switch back to online_now
    const onlineReq = createMockReqRes({
        doctorId: testOnlineDoctorId,
        body: { liveStatus: 'online_now' }
    })
    await updateDoctorLiveStatus(onlineReq.req, onlineReq.res)
    assert.equal(onlineReq.getStatusCode(), 200)
    assert.equal(onlineReq.getJSON().liveAvailabilityStatus, 'online_now')
})

test('Test 5: Patient initiates Instant Consultation Request ("Consult Now")', async (t) => {
    if (!isDbConnected) {
        t.skip('Database disconnected')
        return
    }

    const { req, res, getStatusCode, getJSON } = createMockReqRes({
        userId: testPatientId,
        body: {
            doctorId: testOnlineDoctorId,
            chiefComplaint: 'Acute seasonal fever and persistent coughing since yesterday.',
            preferredLanguage: 'Hindi'
        }
    })

    await requestInstantConsultation(req, res)
    assert.equal(getStatusCode(), 201, 'Expected status 201 for instant consultation request')
    const response = getJSON()
    assert.equal(response.success, true)
    assert.ok(response.appointmentId, 'Expected appointmentId to be generated')
    assert.equal(response.instantRequestStatus, 'pending')

    const appointmentId = response.appointmentId

    // Verify doctor status transitioned to busy
    const doctor = await doctorModel.findById(testOnlineDoctorId)
    assert.equal(doctor.liveAvailabilityStatus, 'busy', 'Doctor should be marked busy during pending instant request')

    // 5b. Doctor checks pending instant requests
    const docCheckReq = createMockReqRes({
        doctorId: testOnlineDoctorId
    })
    await getDoctorInstantRequests(docCheckReq.req, docCheckReq.res)
    assert.equal(docCheckReq.getStatusCode(), 200)
    const docCheckRes = docCheckReq.getJSON()
    assert.equal(docCheckRes.success, true)
    assert.ok(docCheckRes.requests.length >= 1, 'Doctor should receive incoming instant request')
    const incomingReq = docCheckRes.requests.find((r) => r._id.toString() === appointmentId.toString())
    assert.ok(incomingReq)
    assert.equal(incomingReq.chiefComplaint, 'Acute seasonal fever and persistent coughing since yesterday.')
    assert.equal(incomingReq.preferredLanguage, 'Hindi')

    // 5c. Patient polls instant status
    const pollReq = createMockReqRes({
        params: { appointmentId }
    })
    await getInstantConsultationStatus(pollReq.req, pollReq.res)
    assert.equal(pollReq.getStatusCode(), 200)
    assert.equal(pollReq.getJSON().instantRequestStatus, 'pending')

    // 5d. Doctor accepts the instant consultation
    const respondReq = createMockReqRes({
        doctorId: testOnlineDoctorId,
        params: { appointmentId },
        body: { action: 'accept' }
    })
    await respondInstantConsultation(respondReq.req, respondReq.res)
    assert.equal(respondReq.getStatusCode(), 200)
    const respondRes = respondReq.getJSON()
    assert.equal(respondRes.success, true)
    assert.equal(respondRes.instantRequestStatus, 'accepted')
    assert.ok(respondRes.videoRoomUrl, 'Expected videoRoomUrl')

    // 5e. Patient polls again and sees accepted
    const pollAcceptedReq = createMockReqRes({
        params: { appointmentId }
    })
    await getInstantConsultationStatus(pollAcceptedReq.req, pollAcceptedReq.res)
    assert.equal(pollAcceptedReq.getStatusCode(), 200)
    const pollAcceptedRes = pollAcceptedReq.getJSON()
    assert.equal(pollAcceptedRes.instantRequestStatus, 'accepted')
    assert.ok(pollAcceptedRes.videoRoomUrl)

    // 5f. Doctor completes appointment and earnings are credited
    const completeReq = createMockReqRes({
        doctorId: testOnlineDoctorId,
        doctor: doctor,
        params: { id: appointmentId },
        body: { consultationNotes: 'Consultation completed successfully via online video room.' }
    })
    await completeAppointment(completeReq.req, completeReq.res)
    assert.equal(completeReq.getStatusCode(), 200)
    assert.equal(completeReq.getJSON().success, true)

    // Verify doctor earnings and status restored
    const updatedDoctor = await doctorModel.findById(testOnlineDoctorId)
    assert.equal(updatedDoctor.liveAvailabilityStatus, 'online_now', 'Doctor should be restored to online_now')
    assert.ok(updatedDoctor.earnings.onlineEarnings >= 400, 'Doctor online earnings should be credited')
    assert.ok(updatedDoctor.earnings.totalEarnings >= 400, 'Doctor total earnings should be credited')
})

test('Test 6: Instant Request Rejection / Timeout Flow', async (t) => {
    if (!isDbConnected) {
        t.skip('Database disconnected')
        return
    }

    // 6a. Patient sends instant request
    const req1 = createMockReqRes({
        userId: testPatientId,
        body: {
            doctorId: testOnlineDoctorId,
            chiefComplaint: 'Second test request for rejection.',
            preferredLanguage: 'English'
        }
    })
    await requestInstantConsultation(req1.req, req1.res)
    assert.equal(req1.getStatusCode(), 201)
    const apt1Id = req1.getJSON().appointmentId

    // 6b. Doctor declines the request
    const rejectReq = createMockReqRes({
        doctorId: testOnlineDoctorId,
        params: { appointmentId: apt1Id },
        body: { action: 'reject', reason: 'Currently attending an emergency patient.' }
    })
    await respondInstantConsultation(rejectReq.req, rejectReq.res)
    assert.equal(rejectReq.getStatusCode(), 200)
    assert.equal(rejectReq.getJSON().instantRequestStatus, 'rejected')

    // Verify doctor freed back to online_now
    const freedDoctor = await doctorModel.findById(testOnlineDoctorId)
    assert.equal(freedDoctor.liveAvailabilityStatus, 'online_now')

    // 6c. Test timeout expiration handling
    const req2 = createMockReqRes({
        userId: testPatientId,
        body: {
            doctorId: testOnlineDoctorId,
            chiefComplaint: 'Third test request for expiration.',
            preferredLanguage: 'English'
        }
    })
    await requestInstantConsultation(req2.req, req2.res)
    assert.equal(req2.getStatusCode(), 201)
    const apt2Id = req2.getJSON().appointmentId

    // Simulate 60s timeout by setting instantRequestExpiresAt to past
    await appointmentModel.findByIdAndUpdate(apt2Id, {
        instantRequestExpiresAt: new Date(Date.now() - 5000)
    })

    // Patient status check should detect expiration
    const pollTimeoutReq = createMockReqRes({
        params: { appointmentId: apt2Id }
    })
    await getInstantConsultationStatus(pollTimeoutReq.req, pollTimeoutReq.res)
    assert.equal(pollTimeoutReq.getStatusCode(), 200)
    const timeoutRes = pollTimeoutReq.getJSON()
    assert.equal(timeoutRes.instantRequestStatus, 'expired')

    // Verify doctor status restored after expiration
    const docAfterTimeout = await doctorModel.findById(testOnlineDoctorId)
    assert.equal(docAfterTimeout.liveAvailabilityStatus, 'online_now')
})
