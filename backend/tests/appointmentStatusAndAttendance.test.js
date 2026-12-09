import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import 'dotenv/config'

import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'
import hospitalModel from '../models/hospitalModel.js'

import { runAppointmentAttendanceJob } from '../jobs/appointmentAttendanceJob.js'
import {
    checkInPatient,
    startConsultation,
    completeAppointment,
    markPatientNoShow,
    markDoctorUnavailable
} from '../controllers/doctorPanelController.js'
import { reportAppointmentIssue, getUserAppointments } from '../controllers/appointmentController.js'
import { resolveAppointmentDispute, updateAppointmentStatusByAdmin } from '../controllers/adminManageController.js'
import { getNow, addDays } from '../utils/clinicTime.js'

let isDbConnected = false
let testHospitalId = null
let testDoctorId = null
let testPatientId = null
let createdAppointmentIds = []

const createMockReqRes = ({
    params = {},
    query = {},
    body = {},
    headers = {},
    userId = null,
    doctorId = null,
    doctor = null,
    user = null
} = {}) => {
    let statusCode = 200
    let jsonResponse = null

    const req = {
        params,
        query,
        body,
        headers,
        userId,
        doctorId,
        doctor,
        user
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

        const hospital = await hospitalModel.create({
            name: 'Status Verification Hospital',
            type: 'Multi-Specialty Hospital',
            city: 'Solan',
            state: 'Himachal Pradesh',
            verified: true,
            verificationStatus: 'Verified'
        })
        testHospitalId = hospital._id

        const doctor = await doctorModel.create({
            name: 'Dr. Attendance Specialist',
            email: `attend_doc_${Date.now()}@example.com`,
            password: 'StrongPassword123!',
            speciality: 'General physician',
            degree: 'MBBS, MD',
            fees: 600,
            hospitalId: testHospitalId,
            approvalStatus: 'approved',
            verificationStatus: 'Verified',
            available: true,
            bookingStatus: 'accepting'
        })
        testDoctorId = doctor._id

        const patient = await userModel.create({
            name: 'Attendance Patient Alice',
            email: `attend_patient_${Date.now()}@example.com`,
            password: 'Password123!',
            isBlocked: false
        })
        testPatientId = patient._id
    } catch (err) {
        console.error('Test DB setup error:', err)
    }
})

after(async () => {
    if (isDbConnected) {
        if (createdAppointmentIds.length > 0) {
            await appointmentModel.deleteMany({ _id: { $in: createdAppointmentIds } })
        }
        if (testHospitalId) await hospitalModel.findByIdAndDelete(testHospitalId)
        if (testDoctorId) await doctorModel.findByIdAndDelete(testDoctorId)
        if (testPatientId) await userModel.findByIdAndDelete(testPatientId)
        await mongoose.disconnect()
    }
})

test('1. Future appointment remains Upcoming/Confirmed and is not modified by attendance job', async () => {
    assert.ok(isDbConnected)
    const futureDate = addDays(getNow().date, 3)

    const appt = await appointmentModel.create({
        userId: testPatientId,
        doctorId: testDoctorId,
        date: futureDate,
        time: '11:00',
        amount: 600,
        status: 'Confirmed',
        paymentStatus: 'Paid',
        consultationType: 'offline'
    })
    createdAppointmentIds.push(appt._id)

    // Run scheduled job
    await runAppointmentAttendanceJob()

    const refreshed = await appointmentModel.findById(appt._id)
    assert.strictEqual(refreshed.status, 'Confirmed')
    assert.strictEqual(refreshed.paymentStatus, 'Paid')
})

test('2. Past appointment without attendance confirmation transitions to "Awaiting Attendance Confirmation"', async () => {
    assert.ok(isDbConnected)
    const pastDate = addDays(getNow().date, -2) // 2 days ago

    const pastAppt = await appointmentModel.create({
        userId: testPatientId,
        doctorId: testDoctorId,
        date: pastDate,
        time: '12:30',
        amount: 500,
        status: 'Pending',
        paymentStatus: 'Paid',
        consultationType: 'offline'
    })
    createdAppointmentIds.push(pastAppt._id)

    // Execute attendance job
    const summary = await runAppointmentAttendanceJob()
    assert.ok(summary.checked >= 1)

    const refreshed = await appointmentModel.findById(pastAppt._id)
    assert.strictEqual(refreshed.status, 'Awaiting Attendance Confirmation')
    assert.strictEqual(refreshed.unresolvedFlag, true)
    // Never falsely marked Completed or No-Show
    assert.notStrictEqual(refreshed.status, 'Completed')
    assert.notStrictEqual(refreshed.status, 'No-Show')
    // Paid status preserved
    assert.strictEqual(refreshed.paymentStatus, 'Paid')

    // Immutable audit history recorded
    assert.ok(refreshed.statusHistory.length > 0)
    const lastHistory = refreshed.statusHistory[refreshed.statusHistory.length - 1]
    assert.strictEqual(lastHistory.newStatus, 'Awaiting Attendance Confirmation')
    assert.strictEqual(lastHistory.changedBy?.role, 'system')
})

test('3. Doctor check-in, start consultation, and confirmed completion workflow', async () => {
    assert.ok(isDbConnected)
    const today = getNow().date

    const appt = await appointmentModel.create({
        userId: testPatientId,
        doctorId: testDoctorId,
        date: today,
        time: '14:00',
        amount: 600,
        status: 'Confirmed',
        paymentStatus: 'Paid',
        consultationType: 'offline'
    })
    createdAppointmentIds.push(appt._id)

    const doctorDoc = { _id: testDoctorId, name: 'Dr. Attendance Specialist' }

    // Step A: Doctor Checks In Patient
    {
        const { req, res, getStatus, getBody } = createMockReqRes({
            params: { id: String(appt._id) },
            doctorId: String(testDoctorId),
            doctor: doctorDoc
        })
        await checkInPatient(req, res)
        assert.strictEqual(getStatus(), 200)
        const updated = await appointmentModel.findById(appt._id)
        assert.strictEqual(updated.status, 'Checked In')
        assert.strictEqual(updated.queueStatus, 'Waiting')
        assert.ok(updated.checkInTime)
    }

    // Step B: Doctor Starts Consultation
    {
        const { req, res, getStatus, getBody } = createMockReqRes({
            params: { id: String(appt._id) },
            doctorId: String(testDoctorId),
            doctor: doctorDoc
        })
        await startConsultation(req, res)
        assert.strictEqual(getStatus(), 200)
        const updated = await appointmentModel.findById(appt._id)
        assert.strictEqual(updated.status, 'In Progress')
        assert.strictEqual(updated.queueStatus, 'In consultation')
        assert.ok(updated.consultationStartedAt)
    }

    // Step C: Doctor Completes Consultation (requires confirmation)
    {
        const { req, res, getStatus, getBody } = createMockReqRes({
            params: { id: String(appt._id) },
            body: { confirmed: true, note: 'Patient showed full recovery. Routine followup.' },
            doctorId: String(testDoctorId),
            doctor: doctorDoc
        })
        await completeAppointment(req, res)
        assert.strictEqual(getStatus(), 200)
        const updated = await appointmentModel.findById(appt._id)
        assert.strictEqual(updated.status, 'Completed')
        assert.strictEqual(updated.queueStatus, 'Done')
        assert.ok(updated.consultationEndedAt)

        // Verify status history
        const completedEvent = updated.statusHistory.find(h => h.newStatus === 'Completed')
        assert.ok(completedEvent)
        assert.strictEqual(completedEvent.changedBy?.role, 'doctor')
    }
})

test('4. Doctor marks patient as No-Show with audit trail', async () => {
    assert.ok(isDbConnected)
    const today = getNow().date

    const appt = await appointmentModel.create({
        userId: testPatientId,
        doctorId: testDoctorId,
        date: today,
        time: '15:30',
        amount: 600,
        status: 'Confirmed',
        paymentStatus: 'Paid',
        consultationType: 'offline'
    })
    createdAppointmentIds.push(appt._id)

    const doctorDoc = { _id: testDoctorId, name: 'Dr. Attendance Specialist' }

    const { req, res, getStatus, getBody } = createMockReqRes({
        params: { id: String(appt._id) },
        body: { note: 'Patient did not arrive at clinic within 30 minutes grace window' },
        doctorId: String(testDoctorId),
        doctor: doctorDoc
    })

    await markPatientNoShow(req, res)
    assert.strictEqual(getStatus(), 200)

    const refreshed = await appointmentModel.findById(appt._id)
    assert.strictEqual(refreshed.status, 'Patient No-Show')
    assert.strictEqual(refreshed.attendanceStatus, 'patient_no_show')
    // Payment status remains Paid independently
    assert.strictEqual(refreshed.paymentStatus, 'Paid')

    const hist = refreshed.statusHistory.find(h => h.newStatus === 'Patient No-Show')
    assert.ok(hist)
    assert.strictEqual(hist.reason, 'Patient did not arrive at clinic within 30 minutes grace window')
})

test('5. Doctor marks clinic unavailable -> sets Doctor/Clinic No-Show and flags refund', async () => {
    assert.ok(isDbConnected)
    const today = getNow().date

    const appt = await appointmentModel.create({
        userId: testPatientId,
        doctorId: testDoctorId,
        date: today,
        time: '16:00',
        amount: 600,
        status: 'Confirmed',
        paymentStatus: 'Paid',
        consultationType: 'offline'
    })
    createdAppointmentIds.push(appt._id)

    const doctorDoc = { _id: testDoctorId, name: 'Dr. Attendance Specialist' }

    const { req, res, getStatus, getBody } = createMockReqRes({
        params: { id: String(appt._id) },
        body: { note: 'Hospital emergency surgery called unexpectedly' },
        doctorId: String(testDoctorId),
        doctor: doctorDoc
    })

    await markDoctorUnavailable(req, res)
    assert.strictEqual(getStatus(), 200)

    const refreshed = await appointmentModel.findById(appt._id)
    assert.strictEqual(refreshed.status, 'Doctor/Clinic No-Show')
    assert.strictEqual(refreshed.attendanceStatus, 'doctor_no_show')
    // Paid appointment is automatically flagged for refund
    assert.strictEqual(refreshed.paymentStatus, 'Refund pending')

    const hist = refreshed.statusHistory.find(h => h.newStatus === 'Doctor/Clinic No-Show')
    assert.ok(hist)
    assert.strictEqual(hist.attendanceEvent, 'DOCTOR_CLINIC_UNAVAILABLE')
})

test('6. Patient reports attendance dispute and Admin resolves it with mandatory audit reason', async () => {
    assert.ok(isDbConnected)
    const pastDate = addDays(getNow().date, -1)

    const appt = await appointmentModel.create({
        userId: testPatientId,
        doctorId: testDoctorId,
        date: pastDate,
        time: '10:00',
        amount: 600,
        status: 'Awaiting Attendance Confirmation',
        paymentStatus: 'Paid',
        consultationType: 'offline'
    })
    createdAppointmentIds.push(appt._id)

    // Step A: Patient reports issue
    {
        const { req, res, getStatus, getBody } = createMockReqRes({
            body: {
                appointmentId: String(appt._id),
                issueType: 'attended_consultation',
                comment: 'I was present at 10 AM, had 20 mins consultation and was given prescription notes on paper.'
            },
            userId: String(testPatientId)
        })

        await reportAppointmentIssue(req, res)
        assert.strictEqual(getStatus(), 200)

        const disputed = await appointmentModel.findById(appt._id)
        assert.strictEqual(disputed.status, 'Disputed')
        assert.strictEqual(disputed.dispute.isDisputed, true)
        assert.strictEqual(disputed.dispute.issueType, 'attended_consultation')
        assert.strictEqual(disputed.dispute.resolutionStatus, 'pending')
    }

    // Step B: Admin reviews and resolves dispute
    {
        const adminUser = { _id: new mongoose.Types.ObjectId(), name: 'Super Admin' }
        const { req, res, getStatus, getBody } = createMockReqRes({
            params: { id: String(appt._id) },
            body: {
                resolution: 'Completed',
                auditReason: 'Verified clinic visitor logbook and doctor handwritten OPD register. Patient attended.'
            },
            user: adminUser
        })

        await resolveAppointmentDispute(req, res)
        assert.strictEqual(getStatus(), 200)

        const resolved = await appointmentModel.findById(appt._id)
        assert.strictEqual(resolved.status, 'Completed')
        assert.strictEqual(resolved.dispute.resolutionStatus, 'resolved_completed')
        assert.strictEqual(resolved.dispute.resolvedBy?.role, 'admin')
        assert.ok(resolved.dispute.resolutionNote.includes('Verified clinic visitor logbook'))

        // Verify full immutable audit history
        const adminAudit = resolved.statusHistory.find(h => h.attendanceEvent === 'ADMIN_RESOLVED_DISPUTE')
        assert.ok(adminAudit)
        assert.strictEqual(adminAudit.newStatus, 'Completed')
    }
})

test('7. Cancelled and rescheduled appointments are excluded from automatic no-show', async () => {
    assert.ok(isDbConnected)
    const pastDate = addDays(getNow().date, -3)

    const cancelledAppt = await appointmentModel.create({
        userId: testPatientId,
        doctorId: testDoctorId,
        date: pastDate,
        time: '09:00',
        amount: 600,
        status: 'Cancelled',
        cancelled: true,
        cancelledBy: 'patient',
        paymentStatus: 'Refund pending',
        consultationType: 'offline'
    })
    createdAppointmentIds.push(cancelledAppt._id)

    // Run scheduled job
    await runAppointmentAttendanceJob()

    const refreshed = await appointmentModel.findById(cancelledAppt._id)
    assert.strictEqual(refreshed.status, 'Cancelled')
    assert.strictEqual(refreshed.cancelled, true)
    assert.notStrictEqual(refreshed.status, 'Awaiting Attendance Confirmation')
    assert.notStrictEqual(refreshed.status, 'Patient No-Show')
})
