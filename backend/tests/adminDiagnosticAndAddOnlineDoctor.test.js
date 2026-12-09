import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../.env') })

import doctorModel from '../models/doctorModel.js'
import {
    getOnlineDoctorDiagnosticReport,
    adminAddOnlineDoctor
} from '../controllers/adminManageController.js'
import { getDoctors } from '../controllers/doctorController.js'

let isDbConnected = false

const createMockReqRes = ({ body = {}, params = {}, query = {}, adminId = 'admin_tester' } = {}) => {
    let statusCode = 200
    let jsonResponse = null

    const req = { body, params, query, adminId }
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

    return { req, res, getStatusCode: () => statusCode, getJSON: () => jsonResponse }
}

before(async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 })
        isDbConnected = mongoose.connection.readyState === 1
    } catch (err) {
        console.warn('MongoDB connection warning:', err.message)
    }
})

after(async () => {
    if (isDbConnected) {
        await mongoose.disconnect()
    }
})

test('Admin Diagnostic Report: returns metrics, specialty breakdown, and doctor exclusion reasons', async (t) => {
    if (!isDbConnected) {
        t.skip('Database not connected')
        return
    }

    const mock = createMockReqRes()
    await getOnlineDoctorDiagnosticReport(mock.req, mock.res)

    assert.equal(mock.getStatusCode(), 200)
    const data = mock.getJSON()
    assert.equal(data.success, true)
    assert.ok(data.metrics, 'Expected metrics object')
    assert.ok(data.metrics.totalDoctors > 0, 'Expected positive total doctors count')
    assert.ok(data.metrics.verifiedDoctors > 0, 'Expected positive verified doctors count')
    assert.ok(data.metrics.onlinePermissionApproved > 0, 'Expected approved online doctors')
    assert.ok(data.metrics.consentedDoctors > 0, 'Expected consented doctors')
    assert.ok(data.metrics.eligibleOnlineCount > 0, 'Expected eligible online doctors > 0')
    assert.ok(Array.isArray(data.specialtyBreakdown), 'Expected specialtyBreakdown array')
    assert.ok(Array.isArray(data.doctorExclusions), 'Expected doctorExclusions array')

    console.log('Diagnostic Metrics:', data.metrics)
    console.log('Summary Message:', data.summaryMessage)
})

test('Admin Add Online Doctor: registers, activates online permission, and captures consent', async (t) => {
    if (!isDbConnected) {
        t.skip('Database not connected')
        return
    }

    const testEmail = `dr_telemed_${Date.now()}@prescripto-online.in`
    const mock = createMockReqRes({
        body: {
            name: 'Dr. Diagnostic Test Online',
            email: testEmail,
            password: 'StrongPassword123!',
            speciality: 'Neurologist',
            degree: 'MBBS, DM (Neurology)',
            experience: '9 Years',
            fees: 750,
            registrationNumber: 'NMC/DEL/2018/998877',
            medicalCouncil: 'Delhi Medical Council',
            serviceType: 'online_only',
            languages: ['English', 'Hindi', 'Bengali'],
            onlineConsentGiven: true
        }
    })

    await adminAddOnlineDoctor(mock.req, mock.res)

    assert.equal(mock.getStatusCode(), 201)
    const data = mock.getJSON()
    assert.equal(data.success, true)
    assert.ok(data.doctor, 'Expected doctor object')
    assert.equal(data.doctor.isOnlineOnly, true)
    assert.equal(data.doctor.onlineConsentGiven, true)
    assert.equal(data.doctor.consultationModes.online.enabled, true)
    assert.equal(data.doctor.consultationModes.online.approvalStatus, 'approved')

    // Verify doctor appears in getDoctors with mode=online
    const listMock = createMockReqRes({
        query: { mode: 'online', speciality: 'Neurologist' }
    })
    await getDoctors(listMock.req, listMock.res)
    assert.equal(listMock.getStatusCode(), 200)
    const listData = listMock.getJSON()
    assert.ok(listData.doctors.some(d => String(d._id) === String(data.doctor._id)), 'Newly added doctor should appear in online list')

    // Clean up test doctor
    await doctorModel.findByIdAndDelete(data.doctor._id)
})
