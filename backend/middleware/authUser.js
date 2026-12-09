import jwt from 'jsonwebtoken'
import createAuth from './auth.js'

// Only logged-in patients. The patient id is available as req.userId
export const authUser = createAuth('patient', 'userId')
export default authUser

export const optionalAuthUser = (req, res, next) => {
    const token =
        req.headers.token ||
        (req.headers.authorization?.startsWith('Bearer ')
            ? req.headers.authorization.slice(7)
            : null)

    if (!token) {
        req.userId = null
        return next()
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        const role = decoded.role || 'patient'
        if (role === 'patient') {
            req.userId = decoded.id
        } else {
            req.userId = null
        }
    } catch {
        req.userId = null
    }

    next()
}
