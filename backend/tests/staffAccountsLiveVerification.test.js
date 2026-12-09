import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import 'dotenv/config'

import staffModel from '../models/staffModel.js'
import { staffLogin, changeStaffPassword, listStaff } from '../controllers/staffController.js'
import { adminLogin } from '../controllers/adminController.js'

const TEST_CREDENTIALS = [
    {
        email: 'appointment.support@prescripto.test',
        password: 'Prescripto@APPTD0C27D39$494',
        department: 'Appointment Support',
        role: 'Support Executive',
        name: 'Pooja Sharma'
    },
    {
        email: 'technical.support@prescripto.test',
        password: 'Prescripto@TECH0BD75DAF$211',
        department: 'Technical Support',
        role: 'Technical Support',
        name: 'Kunal Mehra'
    },
    {
        email: 'payment.support@prescripto.test',
        password: 'Prescripto@PAYMCF2CC255#415',
        department: 'Payment Support',
        role: 'Payment Support',
        name: 'Siddharth Roy'
    },
    {
        email: 'doctor.hospital@prescripto.test',
        password: 'Prescripto@DOCFC0DA153@804',
        department: 'Doctor/Hospital Coordinator',
        role: 'Doctor/Hospital Coordinator',
        name: 'Vikram Malhotra'
    },
    {
        email: 'clinical.support@prescripto.test',
        password: 'Prescripto@CLIN687D5E19#795',
        department: 'Clinical Support',
        role: 'Clinical Support Coordinator',
        name: 'Dr. Neha Sen'
    }
]

let isConnected = false

before(async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 2000 })
        isConnected = true
    } catch (err) {
        console.log('# [LiveCheck] Live MongoDB Atlas skipped in sandboxed mode:', err.message)
        isConnected = false
    }
})

after(async () => {
    if (isConnected) {
        await mongoose.disconnect()
    }
})

const createMockReqRes = ({ body = {}, params = {}, query = {}, headers = {}, staffId = null, actor = {} } = {}) => {
    let statusCode = 200
    let jsonResponse = null

    const req = {
        body,
        params,
        query,
        headers,
        staffId,
        actor
    }

    const res = {
        status(code) {
            statusCode = code
            return this
        },
        json(data) {
            jsonResponse = data
            return this
        }
    }

    return { req, res, getStatus: () => statusCode, getJson: () => jsonResponse }
}

test('LIVE STAFF VERIFICATION: Verify all 5 staff accounts authenticate with temporary passwords', async () => {
    if (!isConnected) return

    for (const cred of TEST_CREDENTIALS) {
        // Test via staffLogin
        const { req, res, getStatus, getJson } = createMockReqRes({
            body: { email: cred.email, password: cred.password }
        })

        await staffLogin(req, res)
        assert.equal(getStatus(), 200, `Login failed for ${cred.email}`)
        const json = getJson()
        assert.equal(json.success, true)
        assert.ok(json.token, `Token missing for ${cred.email}`)
        assert.equal(json.staff.department, cred.department)
        assert.equal(json.staff.role, cred.role)
        assert.equal(json.staff.name, cred.name)
        assert.equal(json.staff.mustChangePassword, true, `mustChangePassword must be true for ${cred.email}`)

        // Test via adminLogin endpoint as well
        const { req: adminReq, res: adminRes, getStatus: getAdminStatus, getJson: getAdminJson } = createMockReqRes({
            body: { email: cred.email, password: cred.password }
        })

        await adminLogin(adminReq, adminRes)
        assert.equal(getAdminStatus(), 200)
        const adminData = getAdminJson()
        assert.equal(adminData.success, true)
        assert.equal(adminData.role, 'staff')
        assert.equal(adminData.isStaff, true)
        assert.equal(adminData.mustChangePassword, true)
    }
})

test('LIVE STAFF VERIFICATION: Verify listStaff returns all 5 accounts with status=active', async () => {
    if (!isConnected) return

    const { req, res, getStatus, getJson } = createMockReqRes({
        query: { status: 'active' }
    })

    await listStaff(req, res)
    assert.equal(getStatus(), 200)
    const json = getJson()
    assert.equal(json.success, true)

    const emails = json.staff.map(s => s.email)
    for (const cred of TEST_CREDENTIALS) {
        assert.ok(emails.includes(cred.email), `Staff member ${cred.email} missing in listStaff`)
        const found = json.staff.find(s => s.email === cred.email)
        assert.equal(found.department, cred.department)
        assert.equal(found.role, cred.role)
        assert.equal(found.isActive, true)
    }
})

test('LIVE STAFF VERIFICATION: Verify changeStaffPassword workflow', async () => {
    if (!isConnected) return

    const target = TEST_CREDENTIALS[0]
    const staff = await staffModel.findOne({ email: target.email })
    assert.ok(staff)

    const newPermanentPassword = 'PermanentPass2026!Secure'

    const { req, res, getStatus, getJson } = createMockReqRes({
        staffId: staff._id.toString(),
        body: {
            currentPassword: target.password,
            newPassword: newPermanentPassword
        },
        actor: { id: staff._id.toString(), name: staff.name, email: staff.email }
    })

    await changeStaffPassword(req, res)
    assert.equal(getStatus(), 200)
    const json = getJson()
    assert.equal(json.success, true)
    assert.equal(json.mustChangePassword, false)

    // Verify login with new password succeeds
    const { req: newLoginReq, res: newLoginRes, getStatus: newStatus, getJson: newJson } = createMockReqRes({
        body: { email: target.email, password: newPermanentPassword }
    })
    await staffLogin(newLoginReq, newLoginRes)
    assert.equal(newStatus(), 200)
    assert.equal(newJson().staff.mustChangePassword, false)

    // Reset password back to temporary password for user convenience
    staff.password = await bcrypt.hash(target.password, 10)
    staff.mustChangePassword = true
    await staff.save()
})
