import test from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'

import {
    QUERY_CATEGORIES,
    QUERY_DEPARTMENTS,
    STAFF_ROLES,
    DEPARTMENT_ROLES_MAP,
    isStaffRoleEligibleForDepartment
} from '../utils/queryHelpers.js'

import contactModel from '../models/contactModel.js'
import staffModel from '../models/staffModel.js'
import auditLogModel from '../models/auditLogModel.js'

import {
    assignQuery,
    updateQueryStatus,
    getQueryAnalytics,
    replyToQuery
} from '../controllers/queryController.js'

import { listStaff } from '../controllers/staffController.js'

// In unit tests, audit logging mock
auditLogModel.create = async () => ({})

const createMockReqRes = ({ body = {}, params = {}, query = {}, isStaff = false, isAdmin = false, staff = null, staffId = null, actor = {} } = {}) => {
    let statusCode = 200
    let jsonResponse = null

    const req = {
        body,
        params,
        query,
        headers: {},
        isStaff,
        isAdmin,
        staff,
        staffId: staffId || (staff ? staff._id : new mongoose.Types.ObjectId().toString()),
        adminId: isAdmin ? new mongoose.Types.ObjectId().toString() : null,
        actor: {
            id: actor.id || (isAdmin ? 'admin-user-id' : 'staff-user-id'),
            name: actor.name || (isAdmin ? 'System Administrator' : 'Support Specialist'),
            role: actor.role || (isAdmin ? 'admin' : 'staff'),
            email: actor.email || (isAdmin ? 'admin@prescripto.com' : 'specialist@prescripto.com')
        }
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

test('QUERY-STAFF SEPARATION: Department to authorized roles mapping verification', () => {
    assert.ok(DEPARTMENT_ROLES_MAP['Appointment Support'].includes('Support Executive'))
    assert.ok(DEPARTMENT_ROLES_MAP['Technical Support'].includes('Technical Support'))
    assert.ok(DEPARTMENT_ROLES_MAP['Payment Support'].includes('Payment Support'))
    assert.ok(DEPARTMENT_ROLES_MAP['Doctor/Hospital Coordinator'].includes('Doctor/Hospital Coordinator'))
    assert.ok(DEPARTMENT_ROLES_MAP['Clinical Support'].includes('Clinical Support Coordinator'))

    // Clinical support is restricted to Clinical Support Coordinator
    assert.equal(isStaffRoleEligibleForDepartment('Support Executive', 'Clinical Support'), false)
    assert.equal(isStaffRoleEligibleForDepartment('Payment Support', 'Clinical Support'), false)
    assert.equal(isStaffRoleEligibleForDepartment('Clinical Support Coordinator', 'Clinical Support'), true)

    // General support is accessible to all support staff
    assert.equal(isStaffRoleEligibleForDepartment('Support Executive', 'General Support'), true)
    assert.equal(isStaffRoleEligibleForDepartment('Clinical Support Coordinator', 'General Support'), true)
})

test('QUERY-STAFF SEPARATION: Department-based staff filtering and inactive staff exclusion', async () => {
    const activeExecId = new mongoose.Types.ObjectId()
    const inactiveExecId = new mongoose.Types.ObjectId()
    const activeClinicalId = new mongoose.Types.ObjectId()

    const mockStaff = [
        {
            _id: activeExecId,
            name: 'Priya Sharma',
            email: 'priya@prescripto.com',
            role: 'Support Executive',
            department: 'Appointment Support',
            isActive: true,
            toObject: () => ({ name: 'Priya Sharma', department: 'Appointment Support' })
        },
        {
            _id: inactiveExecId,
            name: 'Rohan Verma',
            email: 'rohan@prescripto.com',
            role: 'Support Executive',
            department: 'Appointment Support',
            isActive: false,
            toObject: () => ({ name: 'Rohan Verma', department: 'Appointment Support' })
        },
        {
            _id: activeClinicalId,
            name: 'Dr. Anita Roy',
            email: 'anita@prescripto.com',
            role: 'Clinical Support Coordinator',
            department: 'Clinical Support',
            isActive: true,
            toObject: () => ({ name: 'Dr. Anita Roy', department: 'Clinical Support' })
        }
    ]

    staffModel.find = (filter) => {
        let results = mockStaff
        if (filter.isActive !== undefined) {
            results = results.filter(s => s.isActive === filter.isActive)
        }
        if (filter.$or) {
            results = results.filter(s => {
                return filter.$or.some(cond => {
                    if (cond.department && s.department === cond.department) return true
                    if (cond.role?.$in && cond.role.$in.includes(s.role)) return true
                    return false
                })
            })
        }
        return {
            select: () => ({
                sort: () => Promise.resolve(results)
            })
        }
    }

    contactModel.aggregate = async () => []

    // Test 1: Active staff query for Appointment Support
    const { req, res, getStatus, getJson } = createMockReqRes({
        query: { status: 'active', eligibleForDepartment: 'Appointment Support' },
        isAdmin: true
    })

    await listStaff(req, res)
    assert.equal(getStatus(), 200)
    const json = getJson()
    assert.equal(json.success, true)
    // Only active appointment staff (Priya) should be returned; Rohan (inactive) is excluded
    assert.equal(json.total, 1)
    assert.equal(json.staff[0].name, 'Priya Sharma')
})

test('QUERY-STAFF SEPARATION: assignQuery rejects inactive staff member with 400', async () => {
    const staffId = new mongoose.Types.ObjectId()
    const queryId = new mongoose.Types.ObjectId()

    staffModel.findById = async (id) => ({
        _id: staffId,
        name: 'Inactive Agent',
        email: 'inactive@prescripto.com',
        role: 'Support Executive',
        department: 'Appointment Support',
        isActive: false
    })

    contactModel.findById = async (id) => ({
        _id: queryId,
        department: 'Appointment Support',
        status: 'Reviewed',
        assignedTo: { staffId: null }
    })

    const { req, res, getStatus, getJson } = createMockReqRes({
        params: { id: queryId.toString() },
        body: { staffId: staffId.toString(), department: 'Appointment Support' },
        isAdmin: true
    })

    await assignQuery(req, res)
    assert.equal(getStatus(), 400)
    assert.match(getJson().message, /inactive/)
})

test('QUERY-STAFF SEPARATION: assignQuery rejects staff assigned to unauthorized department with 400', async () => {
    const techStaffId = new mongoose.Types.ObjectId()
    const clinicalQueryId = new mongoose.Types.ObjectId()

    staffModel.findById = async (id) => ({
        _id: techStaffId,
        name: 'Amit Patel',
        email: 'amit@prescripto.com',
        role: 'Technical Support',
        department: 'Technical Support',
        isActive: true
    })

    contactModel.findById = async (id) => ({
        _id: clinicalQueryId,
        department: 'Clinical Support',
        status: 'Reviewed',
        assignedTo: { staffId: null }
    })

    const { req, res, getStatus, getJson } = createMockReqRes({
        params: { id: clinicalQueryId.toString() },
        body: { staffId: techStaffId.toString(), department: 'Clinical Support' },
        isAdmin: true
    })

    await assignQuery(req, res)
    assert.equal(getStatus(), 400)
    assert.match(getJson().message, /not authorized for "Clinical Support"/)
})

test('QUERY-STAFF SEPARATION: assignQuery keeps query unassigned when no active staff available', async () => {
    const queryId = new mongoose.Types.ObjectId()
    let savedQuery = null

    contactModel.findById = async (id) => ({
        _id: queryId,
        ticketId: 'TKT-20261127-9999',
        department: 'Appointment Support',
        status: 'Assigned',
        assignedTo: { staffId: new mongoose.Types.ObjectId(), name: 'Previous Agent' },
        activityLog: [],
        save: async function () {
            savedQuery = this
            return this
        }
    })

    const { req, res, getStatus, getJson } = createMockReqRes({
        params: { id: queryId.toString() },
        body: {
            staffId: 'unassigned',
            department: 'Appointment Support',
            priority: 'High',
            deadline: '2026-12-01T10:00:00Z',
            reason: 'Staff member went on leave; query pending reassignment'
        },
        isAdmin: true
    })

    await assignQuery(req, res)
    assert.equal(getStatus(), 200)
    assert.equal(getJson().success, true)
    assert.equal(savedQuery.assignedTo.staffId, null)
    assert.equal(savedQuery.assignedTo.name, '')
    // Reverts from Assigned back to Reviewed
    assert.equal(savedQuery.status, 'Reviewed')
    assert.equal(savedQuery.priority, 'High')
    assert.ok(savedQuery.deadline instanceof Date)
})

test('QUERY-STAFF SEPARATION: Staff can record investigation findings and submit resolution', async () => {
    const staffId = new mongoose.Types.ObjectId()
    const queryId = new mongoose.Types.ObjectId()
    let savedQuery = null

    staffModel.findByIdAndUpdate = async () => ({})

    contactModel.findById = async (id) => ({
        _id: queryId,
        ticketId: 'TKT-20261127-1111',
        department: 'Payment Support',
        status: 'In Progress',
        assignedTo: { staffId, name: 'Siddharth Roy' },
        activityLog: [],
        save: async function () {
            savedQuery = this
            return this
        }
    })

    const { req, res, getStatus, getJson } = createMockReqRes({
        params: { id: queryId.toString() },
        body: {
            status: 'Resolved',
            investigationFindings: 'Checked bank transaction code #RZP9812; refund authorized via gateway.',
            resolutionSummary: 'Your refund of INR 800 has been processed to your source account within 3 business days.'
        },
        isStaff: true,
        staffId: staffId.toString(),
        staff: { _id: staffId, department: 'Payment Support' },
        actor: { name: 'Siddharth Roy', role: 'staff' }
    })

    await updateQueryStatus(req, res)
    assert.equal(getStatus(), 200)
    assert.equal(savedQuery.status, 'Resolved')
    assert.equal(savedQuery.investigationFindings, 'Checked bank transaction code #RZP9812; refund authorized via gateway.')
    assert.equal(savedQuery.resolutionSummary, 'Your refund of INR 800 has been processed to your source account within 3 business days.')
    assert.ok(savedQuery.resolvedAt instanceof Date)
    assert.equal(savedQuery.resolvedBy, 'Siddharth Roy')
})

test('QUERY-STAFF SEPARATION: Admin reviews resolution and closes or reopens ticket', async () => {
    const queryId = new mongoose.Types.ObjectId()
    let savedQuery = null

    // Subtest A: Admin approves resolution and Closes ticket
    contactModel.findById = async (id) => ({
        _id: queryId,
        ticketId: 'TKT-20261127-2222',
        department: 'Payment Support',
        status: 'Resolved',
        resolvedAt: new Date(),
        resolvedBy: 'Siddharth Roy',
        resolutionSummary: 'Refund completed',
        activityLog: [],
        save: async function () {
            savedQuery = this
            return this
        }
    })

    const { req, res, getStatus } = createMockReqRes({
        params: { id: queryId.toString() },
        body: { status: 'Closed', reason: 'Admin verified and approved resolution' },
        isAdmin: true,
        actor: { name: 'Administrator', role: 'admin' }
    })

    await updateQueryStatus(req, res)
    assert.equal(getStatus(), 200)
    assert.equal(savedQuery.status, 'Closed')
    assert.ok(savedQuery.closedAt instanceof Date)
    assert.equal(savedQuery.closedBy, 'Administrator')

    // Subtest B: Admin reopens closed ticket (resets resolvedAt and closedAt)
    const { req: reopenReq, res: reopenRes, getStatus: getReopenStatus } = createMockReqRes({
        params: { id: queryId.toString() },
        body: { status: 'In Progress', reason: 'User reported refund not reflected in statement' },
        isAdmin: true,
        actor: { name: 'Administrator', role: 'admin' }
    })

    await updateQueryStatus(reopenReq, reopenRes)
    assert.equal(getReopenStatus(), 200)
    assert.equal(savedQuery.status, 'In Progress')
    assert.equal(savedQuery.resolvedAt, null)
    assert.equal(savedQuery.closedAt, null)
})

test('QUERY-STAFF SEPARATION: RBAC restricts staff from updating queries outside their department', async () => {
    const staffId = new mongoose.Types.ObjectId()
    const clinicalQueryId = new mongoose.Types.ObjectId()

    contactModel.findById = async (id) => ({
        _id: clinicalQueryId,
        department: 'Clinical Support',
        status: 'New',
        assignedTo: { staffId: null }
    })

    // Staff in Payment Support attempts to resolve Clinical Support ticket
    const { req, res, getStatus, getJson } = createMockReqRes({
        params: { id: clinicalQueryId.toString() },
        body: { status: 'Resolved' },
        isStaff: true,
        staffId: staffId.toString(),
        staff: { _id: staffId, department: 'Payment Support' }
    })

    await updateQueryStatus(req, res)
    assert.equal(getStatus(), 403)
    assert.match(getJson().message, /outside your assigned department/)
})
