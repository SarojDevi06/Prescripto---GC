import contactModel from '../models/contactModel.js'
import staffModel from '../models/staffModel.js'
import auditLogModel from '../models/auditLogModel.js'
import sendEmail from '../utils/sendEmail.js'
import { escapeHtml } from '../utils/validators.js'
import {
    QUERY_CATEGORIES,
    QUERY_DEPARTMENTS,
    QUERY_STATUSES,
    QUERY_PRIORITIES,
    getDepartmentForCategory,
    DEPARTMENT_ROLES_MAP,
    isStaffRoleEligibleForDepartment
} from '../utils/queryHelpers.js'

// Helper to log audit events
const logAudit = async ({ actorId, actorEmail, action, targetId, targetName, summary, details = {} }) => {
    try {
        await auditLogModel.create({
            actorId: actorId || null,
            actorEmail: actorEmail || '',
            action,
            targetType: 'query',
            targetId: String(targetId || ''),
            targetName: String(targetName || ''),
            summary,
            details
        })
    } catch (err) {
        console.error('Audit log write error:', err.message)
    }
}

// Helper to send query notification email to patient
const sendQueryEmailUpdate = async ({ toEmail, patientName, ticketId, subject, updateTitle, updateBody, replyMessage = null }) => {
    const hasEmailCreds = Boolean(process.env.EMAIL_USER && (process.env.EMAIL_PASSWORD || process.env.EMAIL_PASS))
    if (!hasEmailCreds || !toEmail) {
        return { sent: false, reason: 'unconfigured' }
    }

    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background-color: #ffffff;">
        <div style="background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%); color: #ffffff; padding: 22px 28px; text-align: center;">
            <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Prescripto Support Desk</h1>
            <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">Ticket Update: ${escapeHtml(ticketId)}</p>
        </div>
        <div style="padding: 24px 28px;">
            <p style="margin: 0 0 12px; font-size: 15px; color: #1e293b;">Hello <strong>${escapeHtml(patientName)}</strong>,</p>
            <p style="margin: 0 0 16px; font-size: 14px; color: #475569; line-height: 1.5;">${escapeHtml(updateBody)}</p>

            ${replyMessage ? `
            <div style="background-color: #f8fafc; border-left: 4px solid #4f46e5; border-radius: 4px; padding: 14px 16px; margin: 16px 0; font-size: 14px; color: #1e293b; line-height: 1.6; white-space: pre-wrap;">
                <strong>Support Team Response:</strong><br />
                ${escapeHtml(replyMessage)}
            </div>
            ` : ''}

            <div style="background-color: #f1f5f9; border-radius: 8px; padding: 12px 16px; margin-top: 16px; font-size: 12px; color: #64748b;">
                <p style="margin: 0 0 4px;"><strong>Ticket ID:</strong> ${escapeHtml(ticketId)}</p>
                <p style="margin: 0 0 4px;"><strong>Subject:</strong> ${escapeHtml(subject)}</p>
                <p style="margin: 0;"><strong>Status:</strong> ${escapeHtml(updateTitle)}</p>
            </div>

            <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; text-align: center;">
                <p style="margin: 0;">Prescripto Healthcare Support & Query Resolution System</p>
            </div>
        </div>
    </div>`

    try {
        const res = await sendEmail(toEmail, `[${ticketId}] ${updateTitle}: ${subject}`, updateBody, {
            rawSubject: true,
            html
        })
        return res
    } catch (err) {
        console.warn('[QueryEmail] Outbound email notice:', err.message)
        return { sent: false, reason: err.message }
    }
}

// =========================================================================
// 1. LIST QUERIES (ADMIN & STAFF WITH RBAC)
// =========================================================================
export const listQueries = async (req, res) => {
    try {
        const {
            status,
            department,
            category,
            priority,
            assigned, // 'me' | 'unassigned' | 'assigned' | staffId
            search,
            sortBy = 'newest',
            page = 1,
            limit = 20
        } = req.query || {}

        const filter = {}

        // RBAC: If requester is a staff member (not full admin), restrict to their department or assigned to them
        if (req.isStaff && !req.isAdmin) {
            filter.$or = [
                { 'assignedTo.staffId': req.staffId },
                { department: req.staff.department }
            ]
        }

        if (status && status !== 'All') {
            filter.status = status
        }
        if (department && department !== 'All') {
            filter.department = department
        }
        if (category && category !== 'All') {
            filter.category = category
        }
        if (priority && priority !== 'All') {
            filter.priority = priority
        }

        if (assigned === 'me' && (req.staffId || req.adminId)) {
            filter['assignedTo.staffId'] = req.staffId || req.adminId
        } else if (assigned === 'unassigned') {
            filter['assignedTo.staffId'] = null
            filter.status = { $in: ['New', 'Reviewed'] }
        } else if (assigned === 'assigned') {
            filter['assignedTo.staffId'] = { $ne: null }
        } else if (assigned && assigned !== 'All') {
            filter['assignedTo.staffId'] = assigned
        }

        if (search && search.trim()) {
            const regex = new RegExp(search.trim(), 'i')
            const searchConditions = [
                { ticketId: regex },
                { name: regex },
                { email: regex },
                { phone: regex },
                { subject: regex },
                { message: regex }
            ]
            if (filter.$or) {
                filter.$and = [{ $or: filter.$or }, { $or: searchConditions }]
                delete filter.$or
            } else {
                filter.$or = searchConditions
            }
        }

        const pageNum = Math.max(1, parseInt(page, 10) || 1)
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20))
        const skip = (pageNum - 1) * limitNum

        let sortObj = { createdAt: -1 }
        if (sortBy === 'oldest') sortObj = { createdAt: 1 }
        if (sortBy === 'priority') {
            sortObj = { priority: -1, createdAt: -1 }
        }

        const [queries, total] = await Promise.all([
            contactModel.find(filter).sort(sortObj).skip(skip).limit(limitNum),
            contactModel.countDocuments(filter)
        ])

        res.json({
            success: true,
            total,
            page: pageNum,
            pages: Math.ceil(total / limitNum) || 1,
            queries
        })
    } catch (error) {
        console.error('listQueries error:', error)
        res.status(500).json({ success: false, message: 'Failed to retrieve queries.' })
    }
}

// =========================================================================
// 2. GET QUERY BY ID (WITH FULL CONVERSATION & AUDIT HISTORY)
// =========================================================================
export const getQueryById = async (req, res) => {
    try {
        const { id } = req.params
        const query = await contactModel.findById(id).populate('assignedTo.staffId', 'name email role department')

        if (!query) {
            return res.status(404).json({ success: false, message: 'Support query ticket not found.' })
        }

        // RBAC: Staff can only view tickets within their department or assigned to them
        if (req.isStaff && !req.isAdmin) {
            const isAssigned = query.assignedTo?.staffId && String(query.assignedTo.staffId._id || query.assignedTo.staffId) === String(req.staffId)
            const isDept = query.department === req.staff.department
            if (!isAssigned && !isDept) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You do not have permission to view queries outside your assigned department.'
                })
            }
        }

        // If status was New, mark as Reviewed automatically on first admin/staff inspection
        if (query.status === 'New') {
            query.status = 'Reviewed'
            query.activityLog.push({
                action: 'reviewed',
                fromStatus: 'New',
                toStatus: 'Reviewed',
                actorId: req.actor.id,
                actorName: req.actor.name,
                actorRole: req.actor.role,
                timestamp: new Date(),
                reason: 'Initial ticket review by support team'
            })
            await query.save()
        }

        res.json({
            success: true,
            query
        })
    } catch (error) {
        console.error('getQueryById error:', error)
        res.status(500).json({ success: false, message: 'Failed to load query details.' })
    }
}

// =========================================================================
// 3. ASSIGN QUERY TO STAFF / DEPARTMENT (ADMIN OR AUTHORIZED STAFF)
// =========================================================================
export const assignQuery = async (req, res) => {
    try {
        const { id } = req.params
        const { staffId, department, category, priority, deadline, reason } = req.body || {}

        const query = await contactModel.findById(id)
        if (!query) {
            return res.status(404).json({ success: false, message: 'Query ticket not found.' })
        }

        // RBAC: Staff can only assign/reassign tickets within their department or assigned to them
        if (req.isStaff && !req.isAdmin) {
            const isAssigned = query.assignedTo?.staffId && String(query.assignedTo.staffId._id || query.assignedTo.staffId) === String(req.staffId)
            const isDept = query.department === req.staff.department
            if (!isAssigned && !isDept) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You cannot assign tickets outside your assigned department.'
                })
            }
        }

        const prevAssignedName = query.assignedTo?.name || 'Unassigned'
        const prevStatus = query.status

        // Optional Recategorization
        if (category && QUERY_CATEGORIES.includes(category)) {
            query.category = category
        }

        const targetDept = department && QUERY_DEPARTMENTS.includes(department)
            ? department
            : query.department || 'General Support'

        let assignedStaff = null
        if (staffId && staffId !== 'unassigned') {
            assignedStaff = await staffModel.findById(staffId)
            if (!assignedStaff) {
                return res.status(404).json({ success: false, message: 'Selected staff member not found.' })
            }
            if (!assignedStaff.isActive) {
                return res.status(400).json({ success: false, message: 'Selected staff member account is inactive.' })
            }

            // Department authorization check: Clinical queries must be handled by Clinical coordinators
            if (targetDept !== 'General Support') {
                const isEligible = assignedStaff.department === targetDept || isStaffRoleEligibleForDepartment(assignedStaff.role, targetDept)
                if (!isEligible) {
                    return res.status(400).json({
                        success: false,
                        message: `Staff member "${assignedStaff.name}" (${assignedStaff.role} in ${assignedStaff.department}) is not authorized for "${targetDept}" queries.`
                    })
                }
            }

            query.assignedTo = {
                staffId: assignedStaff._id,
                name: assignedStaff.name,
                email: assignedStaff.email,
                role: assignedStaff.role,
                assignedAt: new Date(),
                assignedBy: req.actor.name
            }

            query.department = targetDept

            // Progress status from New / Reviewed to Assigned
            if (['New', 'Reviewed'].includes(query.status)) {
                query.status = 'Assigned'
            }
        } else if (staffId === null || staffId === '' || staffId === 'unassigned') {
            // Unassign staff or keep unassigned when no active staff is available
            query.assignedTo = {
                staffId: null,
                name: '',
                email: '',
                role: '',
                assignedAt: null,
                assignedBy: req.actor.name
            }

            query.department = targetDept

            // If previously in Assigned state, revert to Reviewed
            if (query.status === 'Assigned') {
                query.status = 'Reviewed'
            }
        } else {
            query.department = targetDept
        }

        if (priority && QUERY_PRIORITIES.includes(priority)) {
            query.priority = priority
        }

        if (deadline !== undefined) {
            if (!deadline) {
                query.deadline = null
            } else {
                const parsedDate = new Date(deadline)
                if (!isNaN(parsedDate.getTime())) {
                    query.deadline = parsedDate
                }
            }
        }

        const newAssignedName = query.assignedTo?.name || 'Unassigned'
        const actionDesc = assignedStaff
            ? `Assigned ticket to ${assignedStaff.name} (${assignedStaff.role} - ${query.department})`
            : `Updated department to ${query.department} (Unassigned)`

        query.activityLog.push({
            action: 'assigned',
            fromStatus: prevStatus,
            toStatus: query.status,
            actorId: req.actor.id,
            actorName: req.actor.name,
            actorRole: req.actor.role,
            timestamp: new Date(),
            reason: reason || `${actionDesc} (previously ${prevAssignedName})`
        })

        await query.save()

        // Increment staff workload counter if assigned
        if (assignedStaff) {
            await staffModel.findByIdAndUpdate(assignedStaff._id, { $inc: { assignedQueriesCount: 1 } })
        }

        await logAudit({
            actorId: req.actor.id,
            actorEmail: req.actor.email,
            action: 'query.assigned',
            targetType: 'query',
            targetId: query._id,
            targetName: query.ticketId,
            summary: `${req.actor.name} assigned ticket ${query.ticketId} to ${newAssignedName} (${query.department})`,
            details: { previous: prevAssignedName, current: newAssignedName, department: query.department, priority: query.priority }
        })

        res.json({
            success: true,
            message: `Ticket ${query.ticketId} successfully updated and assigned.`,
            query
        })
    } catch (error) {
        console.error('assignQuery error:', error)
        res.status(500).json({ success: false, message: 'Failed to assign query ticket.' })
    }
}

// =========================================================================
// 4. UPDATE QUERY STATUS (LIFECYCLE TRANSITIONS)
// =========================================================================
export const updateQueryStatus = async (req, res) => {
    try {
        const { id } = req.params
        const { status, reason, resolutionSummary, investigationFindings } = req.body || {}

        if (!status || !QUERY_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status. Must be one of: ${QUERY_STATUSES.join(', ')}`
            })
        }

        const query = await contactModel.findById(id)
        if (!query) {
            return res.status(404).json({ success: false, message: 'Query ticket not found.' })
        }

        // RBAC: Staff can only update their own or their department's queries
        if (req.isStaff && !req.isAdmin) {
            const isAssigned = query.assignedTo?.staffId && String(query.assignedTo.staffId._id || query.assignedTo.staffId) === String(req.staffId)
            const isDept = query.department === req.staff.department
            if (!isAssigned && !isDept) {
                return res.status(403).json({
                    success: false,
                    message: 'You cannot update status on tickets outside your assigned department.'
                })
            }
        }

        const fromStatus = query.status
        query.status = status

        if (investigationFindings !== undefined && investigationFindings !== null) {
            query.investigationFindings = String(investigationFindings).trim()
        }

        if (status === 'Resolved') {
            query.resolvedAt = new Date()
            query.resolvedBy = req.actor.name
            if (resolutionSummary) query.resolutionSummary = String(resolutionSummary).trim()
            if (query.assignedTo?.staffId) {
                await staffModel.findByIdAndUpdate(query.assignedTo.staffId, { $inc: { resolvedQueriesCount: 1 } })
            }
        } else if (status === 'Closed') {
            query.closedAt = new Date()
            query.closedBy = req.actor.name
        } else if (['In Progress', 'Assigned', 'Reviewed'].includes(status) && ['Resolved', 'Closed'].includes(fromStatus)) {
            // Reopening ticket
            query.resolvedAt = null
            query.closedAt = null
        }

        query.activityLog.push({
            action: `status_changed_to_${status.toLowerCase().replace(/\s+/g, '_')}`,
            fromStatus,
            toStatus: status,
            actorId: req.actor.id,
            actorName: req.actor.name,
            actorRole: req.actor.role,
            timestamp: new Date(),
            reason: reason || (status === 'Resolved' && resolutionSummary
                ? `Resolved: ${resolutionSummary}`
                : `Status transitioned from "${fromStatus}" to "${status}"`)
        })

        await query.save()

        // Send user status update email when resolved or closed
        if (['Resolved', 'Closed'].includes(status)) {
            sendQueryEmailUpdate({
                toEmail: query.email,
                patientName: query.name,
                ticketId: query.ticketId,
                subject: query.subject,
                updateTitle: `Ticket ${status}`,
                updateBody: resolutionSummary
                    ? `Your inquiry has been marked as ${status}. Resolution summary: ${resolutionSummary}`
                    : `Your support inquiry has been resolved by our healthcare administration team.`
            })
        }

        await logAudit({
            actorId: req.actor.id,
            actorEmail: req.actor.email,
            action: 'query.status_updated',
            targetType: 'query',
            targetId: query._id,
            targetName: query.ticketId,
            summary: `Updated ticket ${query.ticketId} status to "${status}"`,
            details: { fromStatus, toStatus: status, reason, resolutionSummary: query.resolutionSummary }
        })

        res.json({
            success: true,
            message: `Ticket ${query.ticketId} updated to ${status}.`,
            query
        })
    } catch (error) {
        console.error('updateQueryStatus error:', error)
        res.status(500).json({ success: false, message: 'Failed to update ticket status.' })
    }
}

// =========================================================================
// 5. ESCALATE QUERY
// =========================================================================
export const escalateQuery = async (req, res) => {
    try {
        const { id } = req.params
        const { reason, targetDepartment } = req.body || {}

        if (!reason || String(reason).trim().length < 5) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a clear reason for escalating this ticket (minimum 5 characters).'
            })
        }

        const query = await contactModel.findById(id)
        if (!query) {
            return res.status(404).json({ success: false, message: 'Query ticket not found.' })
        }

        // RBAC: Staff can only escalate tickets within their department or assigned to them
        if (req.isStaff && !req.isAdmin) {
            const isAssigned = query.assignedTo?.staffId && String(query.assignedTo.staffId._id || query.assignedTo.staffId) === String(req.staffId)
            const isDept = query.department === req.staff.department
            if (!isAssigned && !isDept) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You cannot escalate tickets outside your assigned department.'
                })
            }
        }

        const prevStatus = query.status
        query.status = 'Escalated'
        query.priority = 'Urgent'
        query.escalation = {
            isEscalated: true,
            escalatedAt: new Date(),
            escalatedBy: req.actor.name,
            reason: String(reason).trim(),
            targetDepartment: targetDepartment || query.department
        }

        if (targetDepartment && QUERY_DEPARTMENTS.includes(targetDepartment)) {
            query.department = targetDepartment
        }

        query.activityLog.push({
            action: 'escalated',
            fromStatus: prevStatus,
            toStatus: 'Escalated',
            actorId: req.actor.id,
            actorName: req.actor.name,
            actorRole: req.actor.role,
            timestamp: new Date(),
            reason: `Escalated: ${reason}`
        })

        await query.save()

        await logAudit({
            actorId: req.actor.id,
            actorEmail: req.actor.email,
            action: 'query.escalated',
            targetType: 'query',
            targetId: query._id,
            targetName: query.ticketId,
            summary: `Ticket ${query.ticketId} escalated by ${req.actor.name}: "${reason}"`,
            details: { reason, targetDepartment: query.department }
        })

        res.json({
            success: true,
            message: `Ticket ${query.ticketId} has been escalated for senior review.`,
            query
        })
    } catch (error) {
        console.error('escalateQuery error:', error)
        res.status(500).json({ success: false, message: 'Failed to escalate query.' })
    }
}

// =========================================================================
// 6. ADD INTERNAL NOTE (NEVER EXPOSED TO PATIENTS/PUBLIC)
// =========================================================================
export const addInternalNote = async (req, res) => {
    try {
        const { id } = req.params
        const { note } = req.body || {}

        if (!note || String(note).trim().length < 2) {
            return res.status(400).json({
                success: false,
                message: 'Note content cannot be empty.'
            })
        }

        const query = await contactModel.findById(id)
        if (!query) {
            return res.status(404).json({ success: false, message: 'Query ticket not found.' })
        }

        // RBAC: Staff can only add notes to tickets within their department or assigned to them
        if (req.isStaff && !req.isAdmin) {
            const isAssigned = query.assignedTo?.staffId && String(query.assignedTo.staffId._id || query.assignedTo.staffId) === String(req.staffId)
            const isDept = query.department === req.staff.department
            if (!isAssigned && !isDept) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You cannot add internal notes to tickets outside your assigned department.'
                })
            }
        }

        const cleanNote = String(note).trim()

        query.internalNotes.push({
            authorId: req.actor.id,
            authorName: req.actor.name,
            authorRole: req.actor.role,
            note: cleanNote,
            createdAt: new Date()
        })

        query.activityLog.push({
            action: 'internal_note_added',
            fromStatus: query.status,
            toStatus: query.status,
            actorId: req.actor.id,
            actorName: req.actor.name,
            actorRole: req.actor.role,
            timestamp: new Date(),
            reason: `Internal note added by ${req.actor.name}`
        })

        await query.save()

        res.json({
            success: true,
            message: 'Internal note recorded successfully.',
            internalNotes: query.internalNotes
        })
    } catch (error) {
        console.error('addInternalNote error:', error)
        res.status(500).json({ success: false, message: 'Failed to record internal note.' })
    }
}

// =========================================================================
// 7. REPLY TO QUERY (SENDS MESSAGE TO USER & PRESERVES HISTORY)
// =========================================================================
export const replyToQuery = async (req, res) => {
    try {
        const { id } = req.params
        const { message, markWaiting = true } = req.body || {}

        if (!message || String(message).trim().length < 2) {
            return res.status(400).json({
                success: false,
                message: 'Reply message cannot be empty.'
            })
        }

        const query = await contactModel.findById(id)
        if (!query) {
            return res.status(404).json({ success: false, message: 'Query ticket not found.' })
        }

        // RBAC: Staff can only reply to tickets within their department or assigned to them
        if (req.isStaff && !req.isAdmin) {
            const isAssigned = query.assignedTo?.staffId && String(query.assignedTo.staffId._id || query.assignedTo.staffId) === String(req.staffId)
            const isDept = query.department === req.staff.department
            if (!isAssigned && !isDept) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You cannot reply to tickets outside your assigned department.'
                })
            }
        }

        const cleanMsg = String(message).trim()

        // Dispatch outbound email to user
        const emailResult = await sendQueryEmailUpdate({
            toEmail: query.email,
            patientName: query.name,
            ticketId: query.ticketId,
            subject: query.subject,
            updateTitle: 'Response to your inquiry',
            updateBody: `Our support team has replied to your inquiry:`,
            replyMessage: cleanMsg
        })

        query.replies.push({
            senderRole: req.isAdmin ? 'admin' : 'staff',
            senderName: req.actor.name,
            senderId: req.actor.id,
            message: cleanMsg,
            sentAt: new Date(),
            emailSent: Boolean(emailResult.sent)
        })

        const prevStatus = query.status
        if (markWaiting && ['New', 'Reviewed', 'Assigned', 'In Progress'].includes(query.status)) {
            query.status = 'Waiting for User'
        }

        query.activityLog.push({
            action: 'reply_sent',
            fromStatus: prevStatus,
            toStatus: query.status,
            actorId: req.actor.id,
            actorName: req.actor.name,
            actorRole: req.actor.role,
            timestamp: new Date(),
            reason: `Response sent to user (${emailResult.sent ? 'Email delivered' : 'Recorded in portal'})`
        })

        await query.save()

        res.json({
            success: true,
            message: emailResult.sent
                ? `Reply sent and delivered to ${query.email}.`
                : `Reply recorded in ticket. Note: Outbound email notification could not be sent (SMTP not configured).`,
            emailDelivered: Boolean(emailResult.sent),
            replies: query.replies,
            status: query.status
        })
    } catch (error) {
        console.error('replyToQuery error:', error)
        res.status(500).json({ success: false, message: 'Failed to send reply.' })
    }
}

// =========================================================================
// 8. QUERY DASHBOARD ANALYTICS (REAL MONGODB COUNTS & WORKLOAD METRICS)
// =========================================================================
export const getQueryAnalytics = async (req, res) => {
    try {
        const now = new Date()
        const [
            totalQueries,
            newQueries,
            reviewedQueries,
            unassignedQueries,
            assignedQueries,
            inProgressQueries,
            waitingForUserQueries,
            escalatedQueries,
            resolvedQueries,
            closedQueries,
            overdueQueries,
            departmentStats,
            categoryStats,
            priorityStats,
            resolvedRecords,
            activeStaffMembers
        ] = await Promise.all([
            contactModel.countDocuments(),
            contactModel.countDocuments({ status: 'New' }),
            contactModel.countDocuments({ status: 'Reviewed' }),
            contactModel.countDocuments({
                $or: [
                    { 'assignedTo.staffId': null, status: { $in: ['New', 'Reviewed', 'Escalated'] } },
                    { status: 'New' }
                ]
            }),
            contactModel.countDocuments({
                'assignedTo.staffId': { $ne: null },
                status: { $in: ['Assigned', 'In Progress', 'Waiting for User'] }
            }),
            contactModel.countDocuments({ status: 'In Progress' }),
            contactModel.countDocuments({ status: 'Waiting for User' }),
            contactModel.countDocuments({ status: 'Escalated' }),
            contactModel.countDocuments({ status: 'Resolved' }),
            contactModel.countDocuments({ status: 'Closed' }),
            contactModel.countDocuments({
                deadline: { $lt: now },
                status: { $nin: ['Resolved', 'Closed'] }
            }),

            // Department workload breakdown
            contactModel.aggregate([
                {
                    $group: {
                        _id: '$department',
                        total: { $sum: 1 },
                        open: {
                            $sum: {
                                $cond: [{ $in: ['$status', ['New', 'Reviewed', 'Assigned', 'In Progress', 'Waiting for User', 'Escalated']] }, 1, 0]
                            }
                        },
                        resolved: {
                            $sum: {
                                $cond: [{ $in: ['$status', ['Resolved', 'Closed']] }, 1, 0]
                            }
                        }
                    }
                }
            ]),

            // Category distribution
            contactModel.aggregate([
                { $group: { _id: '$category', count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]),

            // Priority distribution
            contactModel.aggregate([
                { $group: { _id: '$priority', count: { $sum: 1 } } }
            ]),

            // Calculation of average resolution time for completed tickets
            contactModel.find({
                status: { $in: ['Resolved', 'Closed'] },
                resolvedAt: { $ne: null },
                createdAt: { $ne: null }
            }).select('createdAt resolvedAt'),

            // Active staff members for workload monitoring
            staffModel.find({ isActive: true }).select('name email role department assignedQueriesCount resolvedQueriesCount').sort({ name: 1 })
        ])

        // Compute average resolution time in hours
        let avgResolutionHours = null
        if (resolvedRecords.length > 0) {
            const totalHours = resolvedRecords.reduce((sum, item) => {
                const diffMs = new Date(item.resolvedAt) - new Date(item.createdAt)
                return sum + Math.max(0, diffMs / (1000 * 60 * 60))
            }, 0)
            avgResolutionHours = Number((totalHours / resolvedRecords.length).toFixed(1))
        }

        // Format department workload ensuring all canonical departments appear with overdue metrics
        const departmentOverdueCounts = await contactModel.aggregate([
            {
                $match: {
                    deadline: { $lt: now },
                    status: { $nin: ['Resolved', 'Closed'] }
                }
            },
            {
                $group: {
                    _id: '$department',
                    count: { $sum: 1 }
                }
            }
        ])

        const departmentWorkload = QUERY_DEPARTMENTS.map(dept => {
            const found = departmentStats.find(d => d._id === dept)
            const over = departmentOverdueCounts.find(d => d._id === dept)
            return {
                department: dept,
                total: found ? found.total : 0,
                open: found ? found.open : 0,
                resolved: found ? found.resolved : 0,
                overdue: over ? over.count : 0
            }
        })

        // Format staff-wise workload metrics
        const staffIds = activeStaffMembers.map(s => s._id)
        const staffTicketStats = await contactModel.aggregate([
            {
                $match: {
                    'assignedTo.staffId': { $in: staffIds }
                }
            },
            {
                $group: {
                    _id: { staffId: '$assignedTo.staffId', status: '$status' },
                    count: { $sum: 1 },
                    overdueCount: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $lt: ['$deadline', now] },
                                        { $not: [{ $in: ['$status', ['Resolved', 'Closed']] }] }
                                    ]
                                },
                                1,
                                0
                            ]
                        }
                    }
                }
            }
        ])

        const staffWorkload = activeStaffMembers.map(st => {
            const sIdStr = String(st._id)
            let activeAssigned = 0
            let resolved = 0
            let overdue = 0

            staffTicketStats.forEach(stat => {
                if (String(stat._id.staffId) === sIdStr) {
                    if (['Resolved', 'Closed'].includes(stat._id.status)) {
                        resolved += stat.count
                    } else {
                        activeAssigned += stat.count
                        overdue += stat.overdueCount || 0
                    }
                }
            })

            return {
                staffId: st._id,
                name: st.name,
                email: st.email,
                role: st.role,
                department: st.department,
                activeAssigned,
                resolved,
                overdue,
                totalLifetime: (st.assignedQueriesCount || 0)
            }
        })

        res.json({
            success: true,
            analytics: {
                totalQueries,
                newQueries,
                reviewedQueries,
                unassignedQueries,
                assignedQueries,
                inProgressQueries,
                waitingForUserQueries,
                escalatedQueries,
                resolvedQueries,
                closedQueries,
                overdueQueries,
                avgResolutionHours,
                departmentWorkload,
                staffWorkload,
                categoryDistribution: categoryStats.map(c => ({ category: c._id || 'Unspecified', count: c.count })),
                priorityDistribution: priorityStats.map(p => ({ priority: p._id || 'Medium', count: p.count }))
            }
        })
    } catch (error) {
        console.error('getQueryAnalytics error:', error)
        res.status(500).json({ success: false, message: 'Failed to compute query analytics.' })
    }
}
