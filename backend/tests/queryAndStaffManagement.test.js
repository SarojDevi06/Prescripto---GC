import test from 'node:test'
import assert from 'node:assert/strict'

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

test('1. queryHelpers: categorizeQuery accurately classifies natural language inquiries into canonical categories', () => {
    // Payment and refund queries
    const q1 = categorizeQuery('Fee deducted twice', 'Razorpay transaction failed and money was charged to my account')
    assert.equal(q1, 'Payment and Refund Support')

    // Appointment booking queries
    const q2 = categorizeQuery('Change appointment slot', 'Need to reschedule my doctor appointment visit next Monday')
    assert.equal(q2, 'Appointment Support')

    // Technical & application issues
    const q3 = categorizeQuery('Login failure', 'Website crashes and shows cannot access dashboard')
    assert.equal(q3, 'Technical Support')

    // Doctor verification & onboarding
    const q4 = categorizeQuery('Doctor verification inquiry', 'Submitted state medical council registration certificate for doctor approval')
    assert.equal(q4, 'Doctor Registration and Verification')

    // Hospital listing & onboarding
    const q5 = categorizeQuery('Add clinic', 'We want to list hospital branch and clinic listing facilities on Prescripto')
    assert.equal(q5, 'Hospital Registration and Listing')

    // Clinical / Medical queries
    const q6 = categorizeQuery('Prescription question', 'High fever and severe pain medicine dosage question')
    assert.equal(q6, 'Medical/Clinical Queries')

    // Patient account support
    const q7 = categorizeQuery('Profile update', 'Need to change phone number on my patient profile account')
    assert.equal(q7, 'Patient Account Support')

    // General queries fallback
    const q8 = categorizeQuery('Clinic feedback', 'Very happy with service in Baru Sahib clinic')
    assert.equal(q8, 'General Queries and Feedback')

    // Explicit override respected
    const qExplicit = categorizeQuery('Random subject', 'Some text', 'Technical Support')
    assert.equal(qExplicit, 'Technical Support')
})

test('2. queryHelpers: getDepartmentForCategory routes queries to appropriate authorized departments', () => {
    assert.equal(getDepartmentForCategory('Payment and Refund Support'), 'Payment Support')
    assert.equal(getDepartmentForCategory('Appointment Support'), 'Appointment Support')
    assert.equal(getDepartmentForCategory('Technical Support'), 'Technical Support')
    assert.equal(getDepartmentForCategory('Doctor Registration and Verification'), 'Doctor/Hospital Coordinator')
    assert.equal(getDepartmentForCategory('Hospital Registration and Listing'), 'Doctor/Hospital Coordinator')
    assert.equal(getDepartmentForCategory('Medical/Clinical Queries'), 'Clinical Support')
    assert.equal(getDepartmentForCategory('General Queries and Feedback'), 'General Support')
    assert.equal(getDepartmentForCategory('Other'), 'General Support')
})

test('3. queryHelpers: generateTicketId produces auditable unique Ticket ID matching TKT-YYYYMMDD-XXXX format', () => {
    const id1 = generateTicketId()
    const id2 = generateTicketId()

    assert.ok(/^TKT-\d{8}-[0-9A-F]{4}$/.test(id1), `Ticket ID ${id1} must match pattern TKT-YYYYMMDD-XXXX`)
    assert.ok(/^TKT-\d{8}-[0-9A-F]{4}$/.test(id2), `Ticket ID ${id2} must match pattern TKT-YYYYMMDD-XXXX`)
    assert.notEqual(id1, id2, 'Two successive generated Ticket IDs should be unique')
})

test('4. contactModel: schema defines comprehensive lifecycle, assignment, internal notes, and activity trail', () => {
    const paths = contactModel.schema.paths

    // Core Ticket Attributes
    assert.ok(paths.ticketId, 'Must have ticketId')
    assert.ok(paths.category, 'Must have category')
    assert.ok(paths.department, 'Must have department')
    assert.ok(paths.priority, 'Must have priority')
    assert.ok(paths.status, 'Must have status')

    // Assignment & Staff
    assert.ok(paths['assignedTo.staffId'], 'Must have assignedTo.staffId')
    assert.ok(paths['assignedTo.name'], 'Must have assignedTo.name')
    assert.ok(paths['assignedTo.role'], 'Must have assignedTo.role')

    // Subdocuments / Arrays
    assert.ok(paths.replies, 'Must have replies array')
    assert.ok(paths.internalNotes, 'Must have internalNotes array')
    assert.ok(paths.activityLog, 'Must have activityLog array')

    // Escalation & Resolution
    assert.ok(paths['escalation.isEscalated'], 'Must track escalation status')
    assert.ok(paths['escalation.reason'], 'Must track escalation reason')
    assert.ok(paths.resolvedAt, 'Must track resolvedAt')
    assert.ok(paths.closedAt, 'Must track closedAt')

    // Allowed Enum checks
    assert.deepEqual(paths.status.enumValues.sort(), QUERY_STATUSES.sort())
    assert.deepEqual(paths.department.enumValues.sort(), QUERY_DEPARTMENTS.sort())
    assert.deepEqual(paths.category.enumValues.sort(), QUERY_CATEGORIES.sort())
    assert.deepEqual(paths.priority.enumValues.sort(), QUERY_PRIORITIES.sort())
})

test('5. staffModel: schema defines authorized staff roles, department mapping, and security controls', () => {
    const paths = staffModel.schema.paths

    assert.ok(paths.name, 'Must have name')
    assert.ok(paths.email, 'Must have email')
    assert.ok(paths.password, 'Must have password')
    assert.ok(paths.role, 'Must have role')
    assert.ok(paths.department, 'Must have department')
    assert.ok(paths.isActive, 'Must have isActive')
    assert.ok(paths.permissions, 'Must have permissions')
    assert.ok(paths.assignedQueriesCount, 'Must have assignedQueriesCount')
    assert.ok(paths.resolvedQueriesCount, 'Must have resolvedQueriesCount')

    assert.deepEqual(paths.role.enumValues.sort(), STAFF_ROLES.sort())
    assert.deepEqual(paths.department.enumValues.sort(), QUERY_DEPARTMENTS.sort())
})

test('6. auditLogModel: schema accepts query and staff targets for compliance audit trails', () => {
    const allowed = auditLogModel.schema.paths.targetType.enumValues
    assert.ok(allowed.includes('query'), 'auditLog must allow "query" target')
    assert.ok(allowed.includes('staff'), 'auditLog must allow "staff" target')
    assert.ok(allowed.includes('doctor'), 'auditLog must allow "doctor" target')
    assert.ok(allowed.includes('hospital'), 'auditLog must allow "hospital" target')
})
