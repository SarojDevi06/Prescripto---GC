import express from 'express'
import { staffLogin, getStaffProfile, listStaff, changeStaffPassword } from '../controllers/staffController.js'
import { authStaffOrAdmin } from '../middleware/authStaff.js'
import { loginLimiter } from '../middleware/rateLimiter.js'

const staffRouter = express.Router()

// Public staff login
staffRouter.post('/login', loginLimiter, staffLogin)

// Authenticated staff endpoints
staffRouter.get('/profile', authStaffOrAdmin, getStaffProfile)
staffRouter.get('/', authStaffOrAdmin, listStaff)
staffRouter.post('/change-password', authStaffOrAdmin, changeStaffPassword)

export default staffRouter
