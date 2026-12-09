import bcrypt from 'bcryptjs'
import staffModel from '../models/staffModel.js'
import userModel from '../models/userModel.js'
import contactModel from '../models/contactModel.js'
import auditLogModel from '../models/auditLogModel.js'
import generateToken from '../utils/generateToken.js'
import { cleanEmail, isValidEmail, isValidPhone } from '../utils/validators.js'
import { STAFF_ROLES, QUERY_DEPARTMENTS, DEPARTMENT_ROLES_MAP } from '../utils/queryHelpers.js'

// Helper to log audit events
const logAudit = async ({ actorId, actorEmail, action, targetId, targetName, summary, details = {} }) => {
    try {
        await auditLogModel.create({
            actorId: actorId || null,
            actorEmail: actorEmail || '',
            action,
            targetType: 'staff',
            targetId: String(targetId || ''),
            targetName: String(targetName || ''),
            summary,
            details
        })
    } catch (err) {
        console.error('Audit log write error:', err.message)
    }
}

// =========================================================================
// 1. ADMIN-ONLY: CREATE STAFF ACCOUNT
// =========================================================================
export const createStaff = async (req, res) => {
    try {
        const { name, phone, role, department, permissions } = req.body || {}
        const email = cleanEmail(req.body?.email)
        const rawPassword = String(req.body?.password || '').trim()

        if (!name || !email || !rawPassword || !role || !department) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, password, role, and department are required.'
            })
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a valid email address.'
            })
        }

        if (phone && !isValidPhone(phone)) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a valid phone number (10 to 15 digits).'
            })
        }

        if (rawPassword.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 8 characters long.'
            })
        }

        if (!STAFF_ROLES.includes(role)) {
            return res.status(400).json({
                success: false,
                message: `Invalid staff role. Must be one of: ${STAFF_ROLES.join(', ')}`
            })
        }

        if (!QUERY_DEPARTMENTS.includes(department)) {
            return res.status(400).json({
                success: false,
                message: `Invalid department. Must be one of: ${QUERY_DEPARTMENTS.join(', ')}`
            })
        }

        // Check uniqueness in both staffModel and userModel
        const [existingStaff, existingUser] = await Promise.all([
            staffModel.findOne({ email }),
            userModel.findOne({ email })
        ])

        if (existingStaff || existingUser) {
            return res.status(409).json({
                success: false,
                message: 'An account with this email address already exists.'
            })
        }

        const hashedPassword = await bcrypt.hash(rawPassword, 10)

        const staff = await staffModel.create({
            name: String(name).trim(),
            email,
            password: hashedPassword,
            phone: String(phone || '').trim(),
            role,
            department,
            permissions: Array.isArray(permissions) && permissions.length > 0
                ? permissions
                : ['view_queries', 'reply_queries', 'update_status', 'add_notes', 'escalate_queries'],
            isActive: true,
            createdBy: req.adminId || null
        })

        await logAudit({
            actorId: req.adminId,
            actorEmail: req.actor?.email,
            action: 'staff.created',
            targetId: staff._id,
            targetName: staff.name,
            summary: `Created staff account "${staff.name}" (${staff.role} in ${staff.department})`,
            details: { role: staff.role, department: staff.department, email: staff.email }
        })

        res.status(201).json({
            success: true,
            message: `Staff member ${staff.name} successfully created.`,
            staff: {
                id: staff._id,
                name: staff.name,
                email: staff.email,
                phone: staff.phone,
                role: staff.role,
                department: staff.department,
                isActive: staff.isActive,
                permissions: staff.permissions
            }
        })
    } catch (error) {
        console.error('createStaff error:', error)
        res.status(500).json({ success: false, message: 'Failed to create staff account.' })
    }
}

// =========================================================================
// 2. ADMIN-ONLY: LIST ALL STAFF MEMBERS
// =========================================================================
export const listStaff = async (req, res) => {
    try {
        const { department, role, status, search, eligibleForDepartment } = req.query || {}
        const filter = {}

        if (department && department !== 'All') {
            filter.department = department
        }
        if (role && role !== 'All') {
            filter.role = role
        }
        if (eligibleForDepartment && eligibleForDepartment !== 'All') {
            const allowedRoles = DEPARTMENT_ROLES_MAP[eligibleForDepartment] || []
            if (eligibleForDepartment === 'General Support') {
                // All staff can handle General Support
            } else {
                filter.$or = [
                    { department: eligibleForDepartment },
                    { role: { $in: allowedRoles } }
                ]
            }
        }
        if (status === 'active') {
            filter.isActive = true
        } else if (status === 'inactive') {
            filter.isActive = false
        }

        if (search && search.trim()) {
            const regex = new RegExp(search.trim(), 'i')
            filter.$or = [{ name: regex }, { email: regex }, { phone: regex }]
        }

        const staffList = await staffModel
            .find(filter)
            .select('-password')
            .sort({ createdAt: -1 })

        // Augment with real-time assigned and active query counts from contactModel
        const staffIds = staffList.map(s => s._id)
        const queryCounts = await contactModel.aggregate([
            { $match: { 'assignedTo.staffId': { $in: staffIds } } },
            {
                $group: {
                    _id: { staffId: '$assignedTo.staffId', status: '$status' },
                    count: { $sum: 1 }
                }
            }
        ])

        const augmented = staffList.map(staff => {
            const sIdStr = String(staff._id)
            let openQueries = 0
            let resolvedQueries = 0

            queryCounts.forEach(q => {
                if (String(q._id.staffId) === sIdStr) {
                    if (['Resolved', 'Closed'].includes(q._id.status)) {
                        resolvedQueries += q.count
                    } else {
                        openQueries += q.count
                    }
                }
            })

            return {
                ...staff.toObject(),
                openQueries,
                resolvedQueries,
                totalQueries: openQueries + resolvedQueries
            }
        })

        res.json({
            success: true,
            total: augmented.length,
            staff: augmented
        })
    } catch (error) {
        console.error('listStaff error:', error)
        res.status(500).json({ success: false, message: 'Failed to retrieve staff list.' })
    }
}

// =========================================================================
// 3. ADMIN-ONLY: UPDATE STAFF ACCOUNT
// =========================================================================
export const updateStaff = async (req, res) => {
    try {
        const { id } = req.params
        const { name, phone, role, department, permissions, password } = req.body || {}

        const staff = await staffModel.findById(id)
        if (!staff) {
            return res.status(404).json({ success: false, message: 'Staff member not found.' })
        }

        if (name) staff.name = String(name).trim()
        if (phone !== undefined) staff.phone = String(phone).trim()
        if (role) {
            if (!STAFF_ROLES.includes(role)) {
                return res.status(400).json({ success: false, message: 'Invalid role.' })
            }
            staff.role = role
        }
        if (department) {
            if (!QUERY_DEPARTMENTS.includes(department)) {
                return res.status(400).json({ success: false, message: 'Invalid department.' })
            }
            staff.department = department
        }
        if (Array.isArray(permissions)) {
            staff.permissions = permissions
        }
        if (password && String(password).trim().length >= 8) {
            staff.password = await bcrypt.hash(String(password).trim(), 10)
        }

        await staff.save()

        await logAudit({
            actorId: req.adminId,
            actorEmail: req.actor?.email,
            action: 'staff.updated',
            targetId: staff._id,
            targetName: staff.name,
            summary: `Updated staff profile for "${staff.name}" (${staff.role})`,
            details: { role: staff.role, department: staff.department }
        })

        res.json({
            success: true,
            message: 'Staff profile updated successfully.',
            staff: {
                id: staff._id,
                name: staff.name,
                email: staff.email,
                phone: staff.phone,
                role: staff.role,
                department: staff.department,
                isActive: staff.isActive,
                permissions: staff.permissions
            }
        })
    } catch (error) {
        console.error('updateStaff error:', error)
        res.status(500).json({ success: false, message: 'Failed to update staff profile.' })
    }
}

// =========================================================================
// 4. ADMIN-ONLY: TOGGLE STAFF ACTIVE STATUS (ACTIVATE / DEACTIVATE)
// =========================================================================
export const toggleStaffActive = async (req, res) => {
    try {
        const { id } = req.params
        const staff = await staffModel.findById(id)
        if (!staff) {
            return res.status(404).json({ success: false, message: 'Staff member not found.' })
        }

        staff.isActive = !staff.isActive
        await staff.save()

        await logAudit({
            actorId: req.adminId,
            actorEmail: req.actor?.email,
            action: staff.isActive ? 'staff.activated' : 'staff.deactivated',
            targetId: staff._id,
            targetName: staff.name,
            summary: `${staff.isActive ? 'Activated' : 'Deactivated'} staff account "${staff.name}"`,
            details: { isActive: staff.isActive }
        })

        res.json({
            success: true,
            message: `Staff member ${staff.name} is now ${staff.isActive ? 'Active' : 'Deactivated'}.`,
            isActive: staff.isActive
        })
    } catch (error) {
        console.error('toggleStaffActive error:', error)
        res.status(500).json({ success: false, message: 'Failed to toggle staff status.' })
    }
}

// =========================================================================
// 5. ADMIN-ONLY: DELETE STAFF MEMBER
// =========================================================================
export const deleteStaff = async (req, res) => {
    try {
        const { id } = req.params
        const staff = await staffModel.findById(id)
        if (!staff) {
            return res.status(404).json({ success: false, message: 'Staff member not found.' })
        }

        // Unassign any open tickets assigned to this staff member
        await contactModel.updateMany(
            { 'assignedTo.staffId': staff._id, status: { $in: ['Assigned', 'In Progress', 'Waiting for User'] } },
            {
                $set: {
                    status: 'Reviewed',
                    'assignedTo.staffId': null,
                    'assignedTo.name': '',
                    'assignedTo.email': '',
                    'assignedTo.role': ''
                },
                $push: {
                    activityLog: {
                        action: 'unassigned',
                        fromStatus: 'Assigned',
                        toStatus: 'Reviewed',
                        actorId: String(req.adminId || ''),
                        actorName: req.actor?.name || 'Administrator',
                        actorRole: 'admin',
                        timestamp: new Date(),
                        reason: `Staff member "${staff.name}" account was removed by Administrator.`
                    }
                }
            }
        )

        await staffModel.findByIdAndDelete(id)

        await logAudit({
            actorId: req.adminId,
            actorEmail: req.actor?.email,
            action: 'staff.deleted',
            targetId: staff._id,
            targetName: staff.name,
            summary: `Deleted staff member account "${staff.name}"`,
            details: { email: staff.email, role: staff.role }
        })

        res.json({
            success: true,
            message: `Staff account ${staff.name} has been deleted and pending tickets returned to Reviewed status.`
        })
    } catch (error) {
        console.error('deleteStaff error:', error)
        res.status(500).json({ success: false, message: 'Failed to delete staff account.' })
    }
}

// =========================================================================
// 6. STAFF AUTHENTICATION: LOGIN
// =========================================================================
export const staffLogin = async (req, res) => {
    try {
        const { password } = req.body || {}
        const email = cleanEmail(req.body?.email)

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email and password.'
            })
        }

        const staff = await staffModel.findOne({ email })
        if (!staff) {
            return res.status(401).json({
                success: false,
                message: 'Invalid staff email or password.'
            })
        }

        if (!staff.isActive) {
            return res.status(403).json({
                success: false,
                message: 'Your staff account is currently deactivated. Please contact the administrator.'
            })
        }

        const isMatch = await bcrypt.compare(password, staff.password)
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid staff email or password.'
            })
        }

        staff.lastLogin = new Date()
        await staff.save()

        const token = generateToken(staff._id, 'staff', '1d')

        res.json({
            success: true,
            message: `Welcome back, ${staff.name}`,
            token,
            staff: {
                id: staff._id,
                name: staff.name,
                email: staff.email,
                phone: staff.phone,
                role: staff.role,
                department: staff.department,
                permissions: staff.permissions,
                mustChangePassword: Boolean(staff.mustChangePassword)
            }
        })
    } catch (error) {
        console.error('staffLogin error:', error)
        res.status(500).json({ success: false, message: 'Staff login failed. Please try again.' })
    }
}

// =========================================================================
// 7. STAFF: GET OWN PROFILE & ASSIGNED METRICS
// =========================================================================
export const getStaffProfile = async (req, res) => {
    try {
        const staff = req.staff || await staffModel.findById(req.staffId).select('-password')
        if (!staff) {
            return res.status(404).json({ success: false, message: 'Staff profile not found.' })
        }

        const [assignedOpen, resolvedTotal] = await Promise.all([
            contactModel.countDocuments({
                'assignedTo.staffId': staff._id,
                status: { $in: ['Assigned', 'In Progress', 'Waiting for User', 'Escalated'] }
            }),
            contactModel.countDocuments({
                'assignedTo.staffId': staff._id,
                status: { $in: ['Resolved', 'Closed'] }
            })
        ])

        res.json({
            success: true,
            staff: {
                id: staff._id,
                name: staff.name,
                email: staff.email,
                phone: staff.phone,
                role: staff.role,
                department: staff.department,
                permissions: staff.permissions,
                mustChangePassword: Boolean(staff.mustChangePassword),
                lastLogin: staff.lastLogin,
                stats: {
                    assignedOpen,
                    resolvedTotal
                }
            }
        })
    } catch (error) {
        console.error('getStaffProfile error:', error)
        res.status(500).json({ success: false, message: 'Unable to retrieve staff profile.' })
    }
}

// =========================================================================
// 8. STAFF: CHANGE PASSWORD (ENFORCED ON FIRST LOGIN OR VOLUNTARY)
// =========================================================================
export const changeStaffPassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body || {}
        const staffId = req.staffId || req.actor?.id

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Current password and new password are required.'
            })
        }

        const cleanNew = String(newPassword).trim()
        if (cleanNew.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'New password must be at least 8 characters long.'
            })
        }

        const staff = await staffModel.findById(staffId)
        if (!staff) {
            return res.status(404).json({ success: false, message: 'Staff account not found.' })
        }

        const isMatch = await bcrypt.compare(currentPassword, staff.password)
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Incorrect current password.'
            })
        }

        staff.password = await bcrypt.hash(cleanNew, 10)
        staff.mustChangePassword = false
        await staff.save()

        await logAudit({
            actorId: staff._id,
            actorEmail: staff.email,
            action: 'staff.password_changed',
            targetId: staff._id,
            targetName: staff.name,
            summary: `Staff member "${staff.name}" successfully updated their password`,
            details: { email: staff.email }
        })

        res.json({
            success: true,
            message: 'Password updated successfully. You can now continue using your staff portal.',
            mustChangePassword: false
        })
    } catch (error) {
        console.error('changeStaffPassword error:', error)
        res.status(500).json({ success: false, message: 'Failed to update staff password.' })
    }
}
