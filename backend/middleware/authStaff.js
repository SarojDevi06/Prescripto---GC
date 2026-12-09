import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import userModel from '../models/userModel.js'
import staffModel from '../models/staffModel.js'

/**
 * Middleware that allows either a platform Administrator or an active Staff Member.
 * Populates req.actor = { id, role: 'admin' | 'staff', name, email, staffRole?, department? }
 */
export const authStaffOrAdmin = async (req, res, next) => {
    const token = req.headers.token || req.headers.atoken || (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null)

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Not authorized. Please login again.'
        })
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        const role = decoded.role || 'patient'

        // 1. Administrator path
        if (role === 'admin') {
            let adminName = 'Administrator'
            let adminEmail = 'admin@prescripto.local'
            let adminId = decoded.id

            if (mongoose.Types.ObjectId.isValid(decoded.id)) {
                const admin = await userModel.findOne({ _id: decoded.id, role: 'admin' }).select('name email').lean()
                if (admin) {
                    adminName = admin.name || adminName
                    adminEmail = admin.email || adminEmail
                    adminId = admin._id
                }
            }

            req.isAdmin = true
            req.isStaff = false
            req.adminId = adminId
            req.actor = {
                id: String(adminId),
                role: 'admin',
                name: adminName,
                email: adminEmail
            }
            return next()
        }

        // 2. Staff path
        if (role === 'staff') {
            if (!decoded.id || !mongoose.Types.ObjectId.isValid(decoded.id)) {
                return res.status(403).json({
                    success: false,
                    message: 'Staff account not found or access revoked.'
                })
            }

            const staff = await staffModel.findById(decoded.id)
            if (!staff) {
                return res.status(403).json({
                    success: false,
                    message: 'Staff account not found or access revoked.'
                })
            }
            if (!staff.isActive) {
                return res.status(403).json({
                    success: false,
                    message: 'Your staff account has been deactivated. Please contact the administrator.'
                })
            }

            req.isAdmin = false
            req.isStaff = true
            req.staff = staff
            req.staffId = staff._id
            req.actor = {
                id: String(staff._id),
                role: 'staff',
                name: staff.name,
                email: staff.email,
                staffRole: staff.role,
                department: staff.department,
                permissions: staff.permissions || []
            }
            return next()
        }

        return res.status(403).json({
            success: false,
            message: 'You do not have administrative or support staff privileges.'
        })
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Session expired or invalid. Please login again.'
        })
    }
}

export default authStaffOrAdmin
