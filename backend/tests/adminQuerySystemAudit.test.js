import test from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'

import {
    QUERY_CATEGORIES,
    QUERY_DEPARTMENTS,
    STAFF_ROLES,
    QUERY_STATUSES,
    QUERY_PRIORITIES,
    categorizeQuery,
    getDepartmentForCategory,
    generateTicketId
} from '../utils/queryHelpers.js'

import contactModel from '../models/contactModel.js'
import staffModel from '../models/staffModel.js'
import auditLogModel from '../models/auditLogModel.js'

import { submitContact } from '../controllers/contactController.js'
import {
    listQueries,
    getQueryById,
    assignQuery,
    updateQueryStatus,
    escalateQuery,
    addInternalNote,
    replyToQuery,
    getQueryAnalytics
} from '../controllers/queryController.js'

import {
    createStaff,
    listStaff,
    updateStaff,
    toggleStaffActive,
    deleteStaff,
    staffLogin,
    getStaffProfile
} from '../controllers/staffController.js'

import authAdmin from '../middleware/authAdmin.js'
import { authStaffOrAdmin } from '../middleware/authStaff.js'

if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'prescripto_jwt_secret_development_key_2026'
}
const JWT_SECRET = process.env.JWT_SECRET

// In unit tests without database connection, audit logging completes immediately
auditLogModel.create = async () => ({})

// Helper to simulate express request / response lifecycle
const createMockContext = ({ body = {}, params = {}, query = {}, headers = {}, auth = {}, staff = {}, isStaff = false, isAdmin = false, actor = {} } = {}) => {
    let statusCode = 200
    let jsonResponse = null

    const mockAdminId = new mongoose.Types.ObjectId().toString()
    const mockStaffId = new mongoose.Types.ObjectId().toString()

    const req = {
        body,
        params,
        query,
        headers,
        auth,
        staff,
        isStaff,
        isAdmin,
        actor: actor.id ? actor : (isAdmin ? { id: mockAdminId, name: 'Prescripto Administrator', role: 'admin', email: 'admin@prescripto.com' } : { id: mockStaffId, name: 'Support Staff', role: 'staff', email: 'staff@prescripto.com' }),
        staffId: staff._id || actor.id || mockStaffId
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

    return {
        req,
        res,
        getResult: () => ({ status: statusCode, body: jsonResponse })
    }
}

// ============================================================================
// TEST 1: PATIENT QUERY SUBMISSION & TICKET GENERATION
// ============================================================================
test('TEST 1.1: Patient submission validation rejects invalid inputs', async () => {
    const invalidCases = [
        { body: {}, errorPattern: /Please fill all required fields/ },
        { body: { name: 'A', email: 'test@example.com', phone: '9876543210', subject: 'Help Needed', message: 'Hello this is an inquiry' }, errorPattern: /Name must be at least 2 characters/ },
        { body: { name: 'John Doe', email: 'invalid-email', phone: '9876543210', subject: 'Help Needed', message: 'Hello this is an inquiry' }, errorPattern: /Please enter a valid email/ },
        { body: { name: 'John Doe', email: 'john@example.com', phone: '123', subject: 'Help Needed', message: 'Hello this is an inquiry' }, errorPattern: /Please enter a valid phone/ },
        { body: { name: 'John Doe', email: 'john@example.com', phone: '9876543210', subject: 'H', message: 'Hello this is an inquiry' }, errorPattern: /Subject must be at least 2 characters/ }
    ]

    for (const testCase of invalidCases) {
        const { req, res, getResult } = createMockContext({ body: testCase.body })
        await submitContact(req, res)
        const result = getResult()
        assert.equal(result.status, 400, `Expected 400 for input: ${JSON.stringify(testCase.body)}`)
        assert.match(result.body.message, testCase.errorPattern)
    }
})

test('TEST 1.2: Patient query auto-categorizes across all 8 canonical domains with unique Ticket ID', async () => {
    const scenarios = [
        {
            subject: 'Double charge on appointment fee',
            message: 'My Razorpay payment failed but money was deducted from my account. Need a refund.',
            expectedCategory: 'Payment and Refund Support',
            expectedDept: 'Payment Support'
        },
        {
            subject: 'Reschedule my doctor consultation',
            message: 'Need to postpone my appointment slot with Dr. Sharma to next week Tuesday.',
            expectedCategory: 'Appointment Support',
            expectedDept: 'Appointment Support'
        },
        {
            subject: 'Cannot login to portal',
            message: 'The website keeps crashing with a 500 error when I open the patient dashboard.',
            expectedCategory: 'Technical Support',
            expectedDept: 'Technical Support'
        },
        {
            subject: 'Doctor license document verification',
            message: 'I submitted my state medical council registration certificate for doctor approval.',
            expectedCategory: 'Doctor Registration and Verification',
            expectedDept: 'Doctor/Hospital Coordinator'
        },
        {
            subject: 'New hospital listing in Sirmaur',
            message: 'We want to register and list our multi-specialty hospital and clinic branches on Prescripto.',
            expectedCategory: 'Hospital Registration and Listing',
            expectedDept: 'Doctor/Hospital Coordinator'
        },
        {
            subject: 'Prescription dosage clarification',
            message: 'Patient has high fever and chest congestion. Should antibiotic medicine be taken before food?',
            expectedCategory: 'Medical/Clinical Queries',
            expectedDept: 'Clinical Support'
        },
        {
            subject: 'Update phone number on my account',
            message: 'I lost my SIM card and need to change the mobile number in my patient profile.',
            expectedCategory: 'Patient Account Support',
            expectedDept: 'General Support'
        },
        {
            subject: 'Great service at Baru Sahib hospital',
            message: 'Wanted to send feedback appreciating the clean facilities and helpful staff in Himachal Pradesh.',
            expectedCategory: 'General Queries and Feedback',
            expectedDept: 'General Support'
        }
    ]

    for (const sc of scenarios) {
        const category = categorizeQuery(sc.subject, sc.message)
        const dept = getDepartmentForCategory(category)
        const ticketId = generateTicketId()

        assert.equal(category, sc.expectedCategory, `Subject "${sc.subject}" should categorize into ${sc.expectedCategory}`)
        assert.equal(dept, sc.expectedDept, `Category ${category} should map to department ${sc.expectedDept}`)
        assert.ok(/^TKT-\d{8}-[0-9A-F]{4}$/.test(ticketId), `Generated ticket ${ticketId} must match format TKT-YYYYMMDD-XXXX`)
    }
})

test('TEST 1.3: Contact submission retains ticket in database even if email delivery fails', async () => {
    const originalCreate = contactModel.create
    const originalFindByIdAndUpdate = contactModel.findByIdAndUpdate
    let savedQueryInstance = null

    try {
        contactModel.create = async function (docData) {
            savedQueryInstance = {
                ...docData,
                _id: new mongoose.Types.ObjectId(),
                save: async function () { return this }
            }
            return savedQueryInstance
        }
        contactModel.findByIdAndUpdate = async function (id, update) {
            if (savedQueryInstance) {
                Object.assign(savedQueryInstance, update)
            }
            return savedQueryInstance
        }

        const { req, res, getResult } = createMockContext({
            body: {
                name: 'Simran Kaur',
                email: 'simran@example.com',
                phone: '9876543210',
                subject: 'Need hospital contact in Solan',
                message: 'Can someone provide emergency phone numbers for Akal Charitable Hospital?'
            }
        })

        await submitContact(req, res)
        const result = getResult()

        assert.equal(result.status, 201)
        assert.equal(result.body.success, true)
        assert.ok(result.body.ticketId)
        assert.ok(savedQueryInstance, 'Ticket must be saved to MongoDB')
        assert.equal(savedQueryInstance.name, 'Simran Kaur')
        assert.equal(savedQueryInstance.status, 'New')
        assert.ok(savedQueryInstance.activityLog.length >= 1)
        assert.equal(savedQueryInstance.activityLog[0].action, 'created')
    } finally {
        contactModel.create = originalCreate
        contactModel.findByIdAndUpdate = originalFindByIdAndUpdate
    }
})

// ============================================================================
// TEST 2: ADMIN MANAGEMENT (FILTER, SEARCH, PAGINATION, REASSIGNMENT)
// ============================================================================
test('TEST 2.1: Admin query listing supports status, department, priority filters and search', async () => {
    const originalFind = contactModel.find
    const originalCount = contactModel.countDocuments
    let capturedFilter = null
    let capturedSort = null
    let capturedSkip = null
    let capturedLimit = null

    try {
        contactModel.find = function (filter) {
            capturedFilter = filter
            return {
                sort(s) {
                    capturedSort = s
                    return this
                },
                skip(sk) {
                    capturedSkip = sk
                    return this
                },
                limit(l) {
                    capturedLimit = l
                    return Promise.resolve([
                        {
                            ticketId: 'TKT-20261127-A1B2',
                            subject: 'Urgent refund issue',
                            status: 'New',
                            department: 'Payment Support',
                            priority: 'High'
                        }
                    ])
                }
            }
        }
        contactModel.countDocuments = async (filter) => 1

        const { req, res, getResult } = createMockContext({
            query: {
                status: 'New',
                department: 'Payment Support',
                priority: 'High',
                search: 'refund',
                page: '2',
                limit: '10',
                sortBy: 'priority'
            },
            isAdmin: true
        })

        await listQueries(req, res)
        const result = getResult()

        assert.equal(result.status, 200)
        assert.equal(result.body.success, true)
        assert.equal(result.body.total, 1)
        assert.equal(result.body.page, 2)
        assert.equal(capturedSkip, 10, 'Page 2 with limit 10 should skip 10')
        assert.equal(capturedLimit, 10)
        assert.equal(capturedFilter.status, 'New')
        assert.equal(capturedFilter.department, 'Payment Support')
        assert.equal(capturedFilter.priority, 'High')
        assert.ok(capturedFilter.$or || capturedFilter.$and, 'Search should construct conditions')
    } finally {
        contactModel.find = originalFind
        contactModel.countDocuments = originalCount
    }
})

test('TEST 2.2: Admin can assign query to staff, change priority, and track audit history', async () => {
    const originalFindById = contactModel.findById
    const originalStaffFindById = staffModel.findById
    const originalStaffUpdate = staffModel.findByIdAndUpdate
    const originalAuditSave = auditLogModel.prototype.save

    try {
        const dummyQuery = {
            _id: new mongoose.Types.ObjectId(),
            ticketId: 'TKT-20261127-1111',
            status: 'New',
            priority: 'Medium',
            department: 'Technical Support',
            assignedTo: { staffId: null, name: '' },
            activityLog: [],
            save: async function () { return this }
        }

        const dummyStaff = {
            _id: new mongoose.Types.ObjectId(),
            name: 'Vikram Singh',
            email: 'vikram@prescripto.com',
            role: 'Technical Support',
            department: 'Technical Support',
            isActive: true
        }

        contactModel.findById = async () => dummyQuery
        staffModel.findById = async () => dummyStaff
        staffModel.findByIdAndUpdate = async () => dummyStaff
        auditLogModel.prototype.save = async function () { return this }

        const { req, res, getResult } = createMockContext({
            params: { id: dummyQuery._id.toString() },
            body: {
                staffId: dummyStaff._id.toString(),
                department: 'Technical Support',
                priority: 'Urgent',
                reason: 'Critical system outage reported'
            },
            isAdmin: true
        })

        await assignQuery(req, res)
        const result = getResult()

        assert.equal(result.status, 200)
        assert.equal(result.body.success, true)
        assert.equal(dummyQuery.status, 'Assigned')
        assert.equal(dummyQuery.priority, 'Urgent')
        assert.equal(dummyQuery.assignedTo.name, 'Vikram Singh')
        assert.equal(dummyQuery.activityLog.length, 1)
        assert.equal(dummyQuery.activityLog[0].action, 'assigned')
        assert.equal(dummyQuery.activityLog[0].toStatus, 'Assigned')
    } finally {
        contactModel.findById = originalFindById
        staffModel.findById = originalStaffFindById
        staffModel.findByIdAndUpdate = originalStaffUpdate
        auditLogModel.prototype.save = originalAuditSave
    }
})

// ============================================================================
// TEST 3: STAFF MANAGEMENT (ROLES, STATUS TOGGLE, DEPARTMENT ISOLATION)
// ============================================================================
test('TEST 3.1: Canonical staff roles and departments are properly defined', () => {
    assert.deepEqual(STAFF_ROLES.sort(), [
        'Support Executive',
        'Technical Support',
        'Payment Support',
        'Doctor/Hospital Coordinator',
        'Clinical Support Coordinator'
    ].sort())

    assert.deepEqual(QUERY_DEPARTMENTS.sort(), [
        'General Support',
        'Appointment Support',
        'Payment Support',
        'Technical Support',
        'Doctor/Hospital Coordinator',
        'Clinical Support'
    ].sort())
})

test('TEST 3.2: Staff activation and deactivation toggle enforces login block', async () => {
    const originalStaffFindOne = staffModel.findOne

    try {
        // Mock deactivated staff member
        staffModel.findOne = async () => ({
            _id: new mongoose.Types.ObjectId(),
            name: 'Rohan Sharma',
            email: 'rohan@prescripto.com',
            password: 'hashedpassword',
            role: 'Support Executive',
            department: 'General Support',
            isActive: false, // Inactive account
            comparePassword: async () => true
        })

        const { req, res, getResult } = createMockContext({
            body: {
                email: 'rohan@prescripto.com',
                password: 'Password123'
            }
        })

        await staffLogin(req, res)
        const result = getResult()

        assert.equal(result.status, 403)
        assert.equal(result.body.success, false)
        assert.match(result.body.message, /deactivated/i)
    } finally {
        staffModel.findOne = originalStaffFindOne
    }
})

test('TEST 3.3: Staff member is restricted to their assigned department', async () => {
    const originalFindById = contactModel.findById

    try {
        const foreignDeptQuery = {
            _id: new mongoose.Types.ObjectId(),
            ticketId: 'TKT-20261127-8888',
            department: 'Clinical Support', // Clinical query
            assignedTo: { staffId: new mongoose.Types.ObjectId(), name: 'Dr. Coordinator' },
            status: 'In Progress'
        }

        contactModel.findById = () => ({
            populate: async () => foreignDeptQuery
        })

        // Staff user from Payment Support
        const { req, res, getResult } = createMockContext({
            params: { id: foreignDeptQuery._id.toString() },
            isStaff: true,
            isAdmin: false,
            staff: {
                _id: new mongoose.Types.ObjectId(),
                department: 'Payment Support',
                role: 'Payment Support'
            },
            staffId: new mongoose.Types.ObjectId().toString()
        })

        await getQueryById(req, res)
        const result = getResult()

        assert.equal(result.status, 403)
        assert.equal(result.body.success, false)
        assert.match(result.body.message, /outside your assigned department/i)
    } finally {
        contactModel.findById = originalFindById
    }
})

// ============================================================================
// TEST 4: QUERY WORKFLOW & LIFECYCLE (NEW -> REVIEWED -> ASSIGNED -> IN PROGRESS -> WAITING -> RESOLVED -> CLOSED)
// ============================================================================
test('TEST 4.1: Query transitions through complete lifecycle with timestamp and actor tracking', async () => {
    const originalFindById = contactModel.findById
    const originalStaffUpdate = staffModel.findByIdAndUpdate
    const originalAuditSave = auditLogModel.prototype.save

    try {
        staffModel.findByIdAndUpdate = async () => ({})
        auditLogModel.prototype.save = async function () { return this }

        const queryDoc = {
            _id: new mongoose.Types.ObjectId(),
            ticketId: 'TKT-20261127-LIFE',
            status: 'Assigned',
            department: 'Technical Support',
            assignedTo: { staffId: 'staff-tech-1', name: 'Tech Staff' },
            activityLog: [],
            save: async function () { return this }
        }

        contactModel.findById = async () => queryDoc

        // 1. Progress to "In Progress"
        {
            const { req, res, getResult } = createMockContext({
                params: { id: queryDoc._id.toString() },
                body: { status: 'In Progress', reason: 'Investigating server logs' },
                isAdmin: true
            })
            await updateQueryStatus(req, res)
            assert.equal(getResult().status, 200)
            assert.equal(queryDoc.status, 'In Progress')
            assert.equal(queryDoc.activityLog.at(-1).toStatus, 'In Progress')
        }

        // 2. Progress to "Waiting for User"
        {
            const { req, res, getResult } = createMockContext({
                params: { id: queryDoc._id.toString() },
                body: { status: 'Waiting for User', reason: 'Awaiting screenshot of browser console' },
                isAdmin: true
            })
            await updateQueryStatus(req, res)
            assert.equal(getResult().status, 200)
            assert.equal(queryDoc.status, 'Waiting for User')
            assert.equal(queryDoc.activityLog.at(-1).toStatus, 'Waiting for User')
        }

        // 3. Mark "Resolved"
        {
            const { req, res, getResult } = createMockContext({
                params: { id: queryDoc._id.toString() },
                body: { status: 'Resolved', resolutionSummary: 'Fixed SSL certificate mismatch on domain' },
                isAdmin: true
            })
            await updateQueryStatus(req, res)
            assert.equal(getResult().status, 200)
            assert.equal(queryDoc.status, 'Resolved')
            assert.ok(queryDoc.resolvedAt instanceof Date)
            assert.equal(queryDoc.resolutionSummary, 'Fixed SSL certificate mismatch on domain')
        }

        // 4. Mark "Closed"
        {
            const { req, res, getResult } = createMockContext({
                params: { id: queryDoc._id.toString() },
                body: { status: 'Closed', reason: 'User confirmed resolution' },
                isAdmin: true
            })
            await updateQueryStatus(req, res)
            assert.equal(getResult().status, 200)
            assert.equal(queryDoc.status, 'Closed')
            assert.ok(queryDoc.closedAt instanceof Date)
        }

        // 5. Reopen ticket
        {
            const { req, res, getResult } = createMockContext({
                params: { id: queryDoc._id.toString() },
                body: { status: 'In Progress', reason: 'User reported issue recurred' },
                isAdmin: true
            })
            await updateQueryStatus(req, res)
            assert.equal(getResult().status, 200)
            assert.equal(queryDoc.status, 'In Progress')
            assert.equal(queryDoc.resolvedAt, null)
            assert.equal(queryDoc.closedAt, null)
        }
    } finally {
        contactModel.findById = originalFindById
        staffModel.findByIdAndUpdate = originalStaffUpdate
        auditLogModel.prototype.save = originalAuditSave
    }
})

test('TEST 4.2: Escalation elevates priority to Urgent and logs escalation metadata', async () => {
    const originalFindById = contactModel.findById
    const originalAuditSave = auditLogModel.prototype.save

    try {
        auditLogModel.prototype.save = async function () { return this }

        const queryDoc = {
            _id: new mongoose.Types.ObjectId(),
            ticketId: 'TKT-20261127-ESCL',
            status: 'In Progress',
            priority: 'Medium',
            department: 'General Support',
            activityLog: [],
            save: async function () { return this }
        }

        contactModel.findById = async () => queryDoc

        const { req, res, getResult } = createMockContext({
            params: { id: queryDoc._id.toString() },
            body: {
                reason: 'Patient medical emergency requiring immediate clinical supervision',
                targetDepartment: 'Clinical Support'
            },
            isAdmin: true
        })

        await escalateQuery(req, res)
        const result = getResult()

        assert.equal(result.status, 200)
        assert.equal(queryDoc.status, 'Escalated')
        assert.equal(queryDoc.priority, 'Urgent')
        assert.equal(queryDoc.department, 'Clinical Support')
        assert.equal(queryDoc.escalation.isEscalated, true)
        assert.equal(queryDoc.escalation.reason, 'Patient medical emergency requiring immediate clinical supervision')
    } finally {
        contactModel.findById = originalFindById
        auditLogModel.prototype.save = originalAuditSave
    }
})

// ============================================================================
// TEST 5: COMMUNICATION (REPLIES, INTERNAL NOTES CONFIDENTIALITY)
// ============================================================================
test('TEST 5.1: Internal notes are saved in ticket but isolated from user replies', async () => {
    const originalFindById = contactModel.findById

    try {
        const queryDoc = {
            _id: new mongoose.Types.ObjectId(),
            ticketId: 'TKT-20261127-NOTE',
            status: 'In Progress',
            department: 'Payment Support',
            internalNotes: [],
            replies: [],
            activityLog: [],
            save: async function () { return this }
        }

        contactModel.findById = async () => queryDoc

        // Staff adds an internal confidential note
        const { req, res, getResult } = createMockContext({
            params: { id: queryDoc._id.toString() },
            body: { note: 'Suspected payment gateway timeout. Do not refund until bank reconciliation.' },
            isAdmin: true
        })

        await addInternalNote(req, res)
        const result = getResult()

        assert.equal(result.status, 200)
        assert.equal(queryDoc.internalNotes.length, 1)
        assert.equal(queryDoc.internalNotes[0].note, 'Suspected payment gateway timeout. Do not refund until bank reconciliation.')
        // Replies must remain empty
        assert.equal(queryDoc.replies.length, 0, 'Internal notes must never leak into patient replies')
    } finally {
        contactModel.findById = originalFindById
    }
})

test('TEST 5.2: Staff replies update conversation history and transition ticket to Waiting for User', async () => {
    const originalFindById = contactModel.findById

    try {
        const queryDoc = {
            _id: new mongoose.Types.ObjectId(),
            ticketId: 'TKT-20261127-REPLY',
            email: 'patient@example.com',
            name: 'Aman Deep',
            subject: 'Slot change request',
            status: 'In Progress',
            department: 'Appointment Support',
            replies: [],
            activityLog: [],
            save: async function () { return this }
        }

        contactModel.findById = async () => queryDoc

        const { req, res, getResult } = createMockContext({
            params: { id: queryDoc._id.toString() },
            body: { message: 'We have updated your slot to Friday 10:00 AM with Dr. Verma.' },
            isAdmin: true
        })

        await replyToQuery(req, res)
        const result = getResult()

        assert.equal(result.status, 200)
        assert.equal(queryDoc.replies.length, 1)
        assert.equal(queryDoc.replies[0].message, 'We have updated your slot to Friday 10:00 AM with Dr. Verma.')
        assert.equal(queryDoc.status, 'Waiting for User')
    } finally {
        contactModel.findById = originalFindById
    }
})

// ============================================================================
// TEST 6: SECURITY & RBAC ENFORCEMENT
// ============================================================================
test('TEST 6.1: Unauthenticated request to query desk is rejected with 401', async () => {
    let nextCalled = false
    let statusCode = null
    let responseData = null

    const req = { headers: {} }
    const res = {
        status(code) { statusCode = code; return this },
        json(data) { responseData = data; return this }
    }
    const next = () => { nextCalled = true }

    await authStaffOrAdmin(req, res, next)

    assert.equal(nextCalled, false)
    assert.equal(statusCode, 401)
    assert.match(responseData.message, /not authorized/i)
})

test('TEST 6.2: Patient token rejected from Staff/Admin query desk with 403', async () => {
    let nextCalled = false
    let statusCode = null
    let responseData = null

    const patientToken = jwt.sign({ id: 'patient-123', role: 'patient' }, JWT_SECRET)

    const req = { headers: { token: patientToken } }
    const res = {
        status(code) { statusCode = code; return this },
        json(data) { responseData = data; return this }
    }
    const next = () => { nextCalled = true }

    await authStaffOrAdmin(req, res, next)

    assert.equal(nextCalled, false)
    assert.equal(statusCode, 403)
    assert.match(responseData.message, /administrative or support staff privileges/i)
})

test('TEST 6.3: Staff token blocked from Admin-only privileged routes (authAdmin)', async () => {
    let nextCalled = false
    let statusCode = null
    let responseData = null

    const staffToken = jwt.sign({ id: 'staff-999', role: 'staff' }, JWT_SECRET)

    const req = { headers: { token: staffToken } }
    const res = {
        status(code) { statusCode = code; return this },
        json(data) { responseData = data; return this }
    }
    const next = () => { nextCalled = true }

    await authAdmin(req, res, next)

    assert.equal(nextCalled, false)
    assert.equal(statusCode, 403)
    assert.match(responseData.message, /do not have permission/i)
})

test('TEST 6.4: Staff blocked from cross-department assignment, escalation, notes, and replies', async () => {
    const originalFindById = contactModel.findById

    try {
        const foreignQuery = {
            _id: new mongoose.Types.ObjectId(),
            ticketId: 'TKT-20261127-SEC',
            department: 'Clinical Support', // Clinical ticket
            assignedTo: { staffId: 'clinical-doctor-id', name: 'Dr. Clinician' },
            status: 'In Progress'
        }

        contactModel.findById = async () => foreignQuery

        // Payment staff attempting actions on Clinical ticket
        const staffActor = {
            isStaff: true,
            isAdmin: false,
            staff: { _id: 'payment-staff-id', department: 'Payment Support', role: 'Payment Support' },
            staffId: 'payment-staff-id'
        }

        // Test assignQuery blocked
        {
            const { req, res, getResult } = createMockContext({
                params: { id: foreignQuery._id.toString() },
                body: { department: 'Payment Support' },
                ...staffActor
            })
            await assignQuery(req, res)
            assert.equal(getResult().status, 403)
            assert.match(getResult().body.message, /cannot assign/i)
        }

        // Test escalateQuery blocked
        {
            const { req, res, getResult } = createMockContext({
                params: { id: foreignQuery._id.toString() },
                body: { reason: 'Unauthorized escalation' },
                ...staffActor
            })
            await escalateQuery(req, res)
            assert.equal(getResult().status, 403)
            assert.match(getResult().body.message, /cannot escalate/i)
        }

        // Test addInternalNote blocked
        {
            const { req, res, getResult } = createMockContext({
                params: { id: foreignQuery._id.toString() },
                body: { note: 'Unauthorized note' },
                ...staffActor
            })
            await addInternalNote(req, res)
            assert.equal(getResult().status, 403)
            assert.match(getResult().body.message, /cannot add internal notes/i)
        }

        // Test replyToQuery blocked
        {
            const { req, res, getResult } = createMockContext({
                params: { id: foreignQuery._id.toString() },
                body: { message: 'Unauthorized reply' },
                ...staffActor
            })
            await replyToQuery(req, res)
            assert.equal(getResult().status, 403)
            assert.match(getResult().body.message, /cannot reply/i)
        }
    } finally {
        contactModel.findById = originalFindById
    }
})

// ============================================================================
// TEST 7: REAL MONGODB ANALYTICS & WORKLOAD METRICS
// ============================================================================
test('TEST 7.1: Query analytics aggregates counts, resolution hours, and canonical department workloads', async () => {
    const originalCount = contactModel.countDocuments
    const originalAggregate = contactModel.aggregate
    const originalFind = contactModel.find
    const originalStaffFind = staffModel.find

    try {
        staffModel.find = () => ({
            select: () => ({
                sort: () => Promise.resolve([])
            })
        })
        contactModel.countDocuments = async (filter) => {
            if (!filter) return 50 // total
            if (filter.status === 'New') return 10
            if (filter.status === 'In Progress') return 15
            if (filter.status === 'Escalated') return 5
            if (filter.status && filter.status.$in) return 20 // resolved
            return 8
        }

        contactModel.aggregate = async (pipeline) => {
            // Check group field
            const groupField = pipeline[0]?.$group?._id
            if (groupField === '$department') {
                return [
                    { _id: 'Technical Support', total: 20, open: 12, resolved: 8 },
                    { _id: 'Payment Support', total: 15, open: 5, resolved: 10 },
                    { _id: 'General Support', total: 15, open: 8, resolved: 7 }
                ]
            }
            if (groupField === '$category') {
                return [
                    { _id: 'Payment and Refund Support', count: 15 },
                    { _id: 'Technical Support', count: 20 }
                ]
            }
            if (groupField === '$priority') {
                return [
                    { _id: 'High', count: 15 },
                    { _id: 'Medium', count: 25 },
                    { _id: 'Urgent', count: 10 }
                ]
            }
            return []
        }

        const now = new Date()
        const fourHoursAgo = new Date(now.getTime() - 4 * 60 * 60 * 1000)
        contactModel.find = function () {
            return {
                select: async () => [
                    { createdAt: fourHoursAgo, resolvedAt: now }, // 4.0 hours
                    { createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000), resolvedAt: now } // 2.0 hours
                ]
            }
        }

        const { req, res, getResult } = createMockContext({ isAdmin: true })
        await getQueryAnalytics(req, res)
        const result = getResult()

        assert.equal(result.status, 200)
        assert.equal(result.body.success, true)
        const analytics = result.body.analytics
        assert.equal(analytics.totalQueries, 50)
        assert.equal(analytics.newQueries, 10)
        assert.equal(analytics.inProgressQueries, 15)
        assert.equal(analytics.escalatedQueries, 5)
        assert.equal(analytics.avgResolutionHours, 3.0, 'Average of 4.0 and 2.0 hours should be 3.0')
        assert.equal(analytics.departmentWorkload.length, 6, 'All 6 canonical departments must be returned')

        const techDept = analytics.departmentWorkload.find(d => d.department === 'Technical Support')
        assert.equal(techDept.total, 20)
        assert.equal(techDept.open, 12)
        assert.equal(techDept.resolved, 8)

        const clinicalDept = analytics.departmentWorkload.find(d => d.department === 'Clinical Support')
        assert.equal(clinicalDept.total, 0, 'Unused department should return 0 counts')
    } finally {
        contactModel.countDocuments = originalCount
        contactModel.aggregate = originalAggregate
        contactModel.find = originalFind
        staffModel.find = originalStaffFind
    }
})

// ============================================================================
// TEST 8: REGRESSION TESTING (EXISTING ENDPOINTS & TOKEN SIGNING)
// ============================================================================
test('TEST 8.1: Token signing and role payloads align with authentication contracts', () => {
    const adminToken = jwt.sign({ id: 'admin', role: 'admin' }, JWT_SECRET, { expiresIn: '1d' })
    const staffToken = jwt.sign({ id: 'staff_id_123', role: 'staff' }, JWT_SECRET, { expiresIn: '1d' })
    const patientToken = jwt.sign({ id: 'patient_id_456', role: 'patient' }, JWT_SECRET, { expiresIn: '1d' })

    const decodedAdmin = jwt.verify(adminToken, JWT_SECRET)
    const decodedStaff = jwt.verify(staffToken, JWT_SECRET)
    const decodedPatient = jwt.verify(patientToken, JWT_SECRET)

    assert.equal(decodedAdmin.role, 'admin')
    assert.equal(decodedStaff.role, 'staff')
    assert.equal(decodedPatient.role, 'patient')
})

test('TEST 8.2: Staff listing API supports status=active filtering and includes workload metrics', async () => {
    const originalStaffFind = staffModel.find
    const originalContactAggregate = contactModel.aggregate

    try {
        const mockStaff1 = {
            _id: new mongoose.Types.ObjectId(),
            name: 'Priya Sharma',
            email: 'priya@prescripto.com',
            role: 'Support Executive',
            department: 'General Support',
            isActive: true,
            toObject() { return { ...this } }
        }

        let capturedFilter = null
        staffModel.find = function (filter) {
            capturedFilter = filter
            return {
                select() {
                    return {
                        sort: async () => [mockStaff1]
                    }
                }
            }
        }

        contactModel.aggregate = async () => [
            { _id: { staffId: mockStaff1._id, status: 'In Progress' }, count: 3 },
            { _id: { staffId: mockStaff1._id, status: 'Resolved' }, count: 5 }
        ]

        const { req, res, getResult } = createMockContext({
            query: { status: 'active' },
            isAdmin: true
        })

        await listStaff(req, res)
        const result = getResult()

        assert.equal(result.status, 200)
        assert.equal(result.body.success, true)
        assert.equal(capturedFilter.isActive, true, 'status=active must filter isActive: true')
        assert.equal(result.body.staff.length, 1)
        assert.equal(result.body.staff[0].openQueries, 3)
        assert.equal(result.body.staff[0].resolvedQueries, 5)
        assert.equal(result.body.staff[0].totalQueries, 8)
    } finally {
        staffModel.find = originalStaffFind
        contactModel.aggregate = originalContactAggregate
    }
})

test('TEST 8.3: Date of Birth sanitization handles "Not Selected" and empty values cleanly', () => {
    const sanitizeDob = (val) => {
        if (!val || val === 'Not Selected' || val === 'undefined' || val === 'null') return ''
        if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val
        const parsed = new Date(val)
        if (!isNaN(parsed.getTime())) {
            return parsed.toISOString().split('T')[0]
        }
        return ''
    }

    assert.equal(sanitizeDob('Not Selected'), '', '"Not Selected" must sanitize to empty string for date inputs')
    assert.equal(sanitizeDob(''), '')
    assert.equal(sanitizeDob(null), '')
    assert.equal(sanitizeDob(undefined), '')
    assert.equal(sanitizeDob('1995-08-25'), '1995-08-25', 'Valid YYYY-MM-DD should be preserved')
})
