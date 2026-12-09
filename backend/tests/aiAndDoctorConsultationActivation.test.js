import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import 'dotenv/config'

import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'
import aiConsultationModel from '../models/aiConsultationModel.js'
import auditLogModel from '../models/auditLogModel.js'

import {
    bookAppointment
} from '../controllers/appointmentController.js'

import {
    requestVideoConsultationActivation,
    toggleOnlineVideoConsultation,
    updateDoctorProfile,
    getDoctors
} from '../controllers/doctorController.js'

import {
    listConsultationDoctors,
    approveDoctorVideoConsultation,
    rejectDoctorVideoConsultation,
    suspendDoctorVideoConsultation,
    getConsultationAnalytics
} from '../controllers/adminManageController.js'

import {
    startAiConsultation,
    sendAiConsultationMessage,
    endAiConsultation,
    getPatientAiConsultations,
    getAiConsultationDetails,
    cancelAiConsultation
} from '../controllers/assistantController.js'

let isDbConnected = false
let testDoctor = null
let testDoctorId = null
let testPatient = null
let testPatientId = null
let testAdminUser = null

const createMockReqRes = ({ body = {}, params = {}, query = {}, headers = {}, userId = null, doctorId = null, user = null, doctor = null } = {}) => {
    let statusCode = 200
    let jsonResponse = null

    const req = {
        body,
        params,
        query,
        headers,
        userId,
        doctorId,
        user,
        doctor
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
            // Setup test patient
            testPatient = await userModel.create({
                name: 'Activation Test Patient',
                email: `act_patient_${Date.now()}@prescripto.test`,
                password: 'password123',
                phone: '9876543210'
            })
            testPatientId = testPatient._id.toString()

            // Setup test doctor
            testDoctor = await doctorModel.create({
                name: 'Dr. Video Test Specialist',
                email: `act_doctor_${Date.now()}@prescripto.test`,
                password: 'password123',
                speciality: 'General Physician',
                degree: 'MBBS, MD',
                experience: '6 Years',
                about: 'Test physician for consultation activation workflow.',
                fees: 500,
                address: { line1: 'Health Street', line2: 'Suite 101' },
                available: true,
                accountStatus: 'Active',
                verificationStatus: 'Verified',
                approvalStatus: 'approved',
                slotDuration: 30,
                availability: [0, 1, 2, 3, 4, 5, 6].map(day => ({ day, startTime: '09:00', endTime: '18:00' })),
                consultationModes: {
                    offline: {
                        enabled: true,
                        fee: 500,
                        allowPayAtClinic: true
                    },
                    online: {
                        enabled: false,
                        approvalStatus: 'disabled',
                        fee: 650,
                        availableDays: ['Monday', 'Wednesday', 'Friday'],
                        availableSlots: ['10:00 AM', '11:00 AM', '02:00 PM', '03:00 PM'],
                        slotDuration: 30
                    }
                }
            })
            testDoctorId = testDoctor._id.toString()

            testAdminUser = {
                _id: new mongoose.Types.ObjectId(),
                email: 'admin@prescripto.test',
                role: 'admin'
            }
        }
    } catch (err) {
        console.warn('MongoDB connection not available for consultation tests, running in-memory checks if needed:', err.message)
    }
})

after(async () => {
    if (isDbConnected) {
        try {
            if (testDoctorId) await doctorModel.findByIdAndDelete(testDoctorId)
            if (testPatientId) await userModel.findByIdAndDelete(testPatientId)
            await appointmentModel.deleteMany({ patientId: testPatientId })
            await aiConsultationModel.deleteMany({ userId: testPatientId })
            await auditLogModel.deleteMany({ targetId: testDoctorId })
            await mongoose.disconnect()
        } catch (cleanupErr) {
            console.warn('Cleanup error:', cleanupErr.message)
        }
    }
})

test('AI and Doctor Consultation Activation - Test Suite', async (t) => {
    if (!isDbConnected) {
        t.skip('Skipping tests because MongoDB is not connected')
        return
    }

    await t.test('1. Doctor requests online video consultation activation', async () => {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            doctorId: testDoctorId,
            body: {
                fee: 700,
                availableDays: ['Monday', 'Tuesday', 'Wednesday'],
                availableSlots: ['10:00 AM', '02:00 PM'],
                slotDuration: 25,
                instructions: 'Join 5 minutes prior to appointment time.'
            }
        })

        await requestVideoConsultationActivation(req, res)
        assert.equal(getStatusCode(), 200)
        const json = getJSON()
        assert.equal(json.success, true)
        assert.equal(json.approvalStatus, 'pending_approval')

        // Verify in DB that status is pending_approval and enabled is false
        const updatedDoc = await doctorModel.findById(testDoctorId)
        assert.equal(updatedDoc.consultationModes.online.approvalStatus, 'pending_approval')
        assert.equal(updatedDoc.consultationModes.online.enabled, false)
        assert.equal(updatedDoc.consultationModes.online.fee, 700)
        assert.ok(updatedDoc.consultationModes.online.requestedAt)
    })

    await t.test('2. Doctor cannot toggle video consultation enabled=true while approval is pending', async () => {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            doctorId: testDoctorId,
            body: { enabled: true }
        })

        await toggleOnlineVideoConsultation(req, res)
        assert.equal(getStatusCode(), 403)
        const json = getJSON()
        assert.equal(json.success, false)
        assert.match(json.message, /approved by Admin/i)
    })

    await t.test('3. Doctor cannot bypass approval through updateDoctorProfile', async () => {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            doctorId: testDoctorId,
            body: {
                consultationModes: {
                    online: {
                        enabled: true,
                        approvalStatus: 'approved'
                    }
                }
            }
        })

        await updateDoctorProfile(req, res)
        assert.equal(getStatusCode(), 200)

        // Verify in DB that approvalStatus was not elevated and enabled remains false
        const refreshedDoc = await doctorModel.findById(testDoctorId)
        assert.equal(refreshedDoc.consultationModes.online.approvalStatus, 'pending_approval')
        assert.equal(refreshedDoc.consultationModes.online.enabled, false)
    })

    await t.test('4. Patient is blocked from booking online appointment with unapproved doctor', async () => {
        const bookingDate = new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0]
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            userId: testPatientId,
            body: {
                doctorId: testDoctorId,
                date: bookingDate,
                time: '11:00',
                consultationType: 'online'
            }
        })

        await bookAppointment(req, res)
        assert.equal(getStatusCode(), 400)
        const json = getJSON()
        assert.equal(json.success, false)
        assert.match(json.message, /not currently approved for online video consultations/i)
    })

    await t.test('5. Admin lists pending video consultation requests', async () => {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            query: { status: 'pending_approval' }
        })

        await listConsultationDoctors(req, res)
        assert.equal(getStatusCode(), 200)
        const json = getJSON()
        assert.equal(json.success, true)
        const found = json.doctors.find(d => d._id.toString() === testDoctorId)
        assert.ok(found, 'Test doctor should appear in pending_approval list')
    })

    await t.test('6. Admin approves doctor video consultation', async () => {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            params: { doctorId: testDoctorId },
            user: testAdminUser
        })

        await approveDoctorVideoConsultation(req, res)
        assert.equal(getStatusCode(), 200)
        const json = getJSON()
        assert.equal(json.success, true)

        const approvedDoc = await doctorModel.findById(testDoctorId)
        assert.equal(approvedDoc.consultationModes.online.approvalStatus, 'approved')
        assert.equal(approvedDoc.consultationModes.online.enabled, true)
        assert.ok(approvedDoc.consultationModes.online.approvedAt)
    })

    await t.test('7. Patient successfully books online video appointment with approved doctor', async () => {
        const bookingDate = new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0]
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            userId: testPatientId,
            body: {
                doctorId: testDoctorId,
                date: bookingDate,
                time: '11:00',
                consultationType: 'online',
                reason: 'Follow-up regarding blood pressure'
            }
        })

        await bookAppointment(req, res)
        assert.equal(getStatusCode(), 201)
        const json = getJSON()
        assert.equal(json.success, true)
        assert.ok(json.appointment)
        assert.equal(json.appointment.consultationType, 'online')
        assert.equal(json.appointment.consultationFee, 700)
        assert.equal(json.appointment.convenienceFee, 35)
        assert.equal(json.appointment.amount, 735)
    })

    await t.test('8. Admin suspends doctor video consultation', async () => {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            params: { doctorId: testDoctorId },
            user: testAdminUser
        })

        await suspendDoctorVideoConsultation(req, res)
        assert.equal(getStatusCode(), 200)
        const json = getJSON()
        assert.equal(json.success, true)

        const suspendedDoc = await doctorModel.findById(testDoctorId)
        assert.equal(suspendedDoc.consultationModes.online.approvalStatus, 'suspended')
        assert.equal(suspendedDoc.consultationModes.online.enabled, false)
    })

    await t.test('9. Admin rejects doctor video consultation with mandatory reason', async () => {
        // Without reason -> 400
        const badReqRes = createMockReqRes({
            params: { doctorId: testDoctorId },
            user: testAdminUser,
            body: {}
        })
        await rejectDoctorVideoConsultation(badReqRes.req, badReqRes.res)
        assert.equal(badReqRes.getStatusCode(), 400)

        // With reason -> 200
        const { req, res, getStatusCode, getJSON } = createMockReqRes({
            params: { doctorId: testDoctorId },
            user: testAdminUser,
            body: { reason: 'Clinical equipment verification required.' }
        })

        await rejectDoctorVideoConsultation(req, res)
        assert.equal(getStatusCode(), 200)
        const json = getJSON()
        assert.equal(json.success, true)

        const rejectedDoc = await doctorModel.findById(testDoctorId)
        assert.equal(rejectedDoc.consultationModes.online.approvalStatus, 'rejected')
        assert.equal(rejectedDoc.consultationModes.online.enabled, false)
        assert.equal(rejectedDoc.consultationModes.online.rejectionReason, 'Clinical equipment verification required.')
    })

    await t.test('10. AI Health Assistant Consultation - Lifecycle & Disclaimers', async () => {
        // Step A: Start consultation
        const startReqRes = createMockReqRes({
            userId: testPatientId,
            body: {
                chiefComplaint: 'Mild headache and acidity',
                category: 'General Health Guidance',
                preferredLanguage: 'en'
            }
        })

        await startAiConsultation(startReqRes.req, startReqRes.res)
        assert.equal(startReqRes.getStatusCode(), 201)
        const startJson = startReqRes.getJSON()
        assert.equal(startJson.success, true)
        const consultationId = startJson.consultation._id.toString()
        assert.ok(consultationId)
        assert.equal(startJson.consultation.consultationType, 'ai')
        assert.equal(startJson.consultation.isEducationalOnly, true)

        // Initial message must contain non-doctor disclaimer
        assert.match(startJson.consultation.messages[0].content, /not a human doctor/i)
        assert.match(startJson.consultation.messages[0].content, /cannot issue official doctor prescriptions/i)

        // Step B: Send chat message in Hindi / Hinglish
        const msgReqRes = createMockReqRes({
            userId: testPatientId,
            params: { id: consultationId },
            body: {
                message: 'Mujhe 2 din se sar dard ho raha hai aur acidity bhi hai, kya karein?',
                preferredLanguage: 'hi'
            }
        })

        await sendAiConsultationMessage(msgReqRes.req, msgReqRes.res)
        assert.equal(msgReqRes.getStatusCode(), 200)
        const msgJson = msgReqRes.getJSON()
        assert.equal(msgJson.success, true)
        assert.ok(msgJson.message.content)

        // Step C: End consultation and generate structured educational summary
        const endReqRes = createMockReqRes({
            userId: testPatientId,
            params: { id: consultationId }
        })

        await endAiConsultation(endReqRes.req, endReqRes.res)
        assert.equal(endReqRes.getStatusCode(), 200)
        const endJson = endReqRes.getJSON()
        assert.equal(endJson.success, true)
        assert.equal(endJson.consultation.status, 'Completed')
        assert.ok(endJson.summary)
        assert.ok(endJson.summary.educationalDisclaimer)
        assert.match(endJson.summary.educationalDisclaimer, /educational and informational purposes only/i)
        assert.match(endJson.summary.educationalDisclaimer, /NOT an official medical prescription/i)

        // Step D: Patient retrieves AI consultation history
        const listReqRes = createMockReqRes({
            userId: testPatientId
        })
        await getPatientAiConsultations(listReqRes.req, listReqRes.res)
        assert.equal(listReqRes.getStatusCode(), 200)
        const listJson = listReqRes.getJSON()
        assert.equal(listJson.success, true)
        const foundAi = listJson.consultations.find(c => c._id.toString() === consultationId)
        assert.ok(foundAi, 'AI session should be present in patient consultation list')
        assert.equal(foundAi.status, 'Completed')

        // Step E: Patient retrieves details
        const detailsReqRes = createMockReqRes({
            userId: testPatientId,
            params: { id: consultationId }
        })
        await getAiConsultationDetails(detailsReqRes.req, detailsReqRes.res)
        assert.equal(detailsReqRes.getStatusCode(), 200)
        assert.equal(detailsReqRes.getJSON().success, true)
    })

    await t.test('11. Consultation Analytics endpoint separates Offline, Online, and AI', async () => {
        const { req, res, getStatusCode, getJSON } = createMockReqRes({})
        await getConsultationAnalytics(req, res)
        assert.equal(getStatusCode(), 200)
        const json = getJSON()
        assert.equal(json.success, true)
        assert.ok(json.humanConsultations, 'Must contain humanConsultations metrics')
        assert.ok(json.humanConsultations.offline !== undefined, 'Must count offline consultations')
        assert.ok(json.humanConsultations.online !== undefined, 'Must count online consultations')
        assert.ok(json.aiConsultations, 'Must contain aiConsultations metrics')
        assert.ok(json.doctorApprovals, 'Must contain doctorApprovals breakdown')
    })
})
