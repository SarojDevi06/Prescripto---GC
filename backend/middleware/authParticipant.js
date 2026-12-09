import jwt from 'jsonwebtoken'

/**
 * Middleware that authenticates either the patient or the doctor participating in an appointment.
 * Sets req.participant = { id, role } as well as req.userId (for patients) or req.doctorId (for doctors).
 */
export const authParticipant = (req, res, next) => {
    const token =
        req.headers.token ||
        req.headers.dtoken ||
        req.headers.atoken ||
        (req.headers.authorization?.startsWith('Bearer ')
            ? req.headers.authorization.slice(7)
            : null)

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Not authorized. Please login to access consultation'
        })
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        const role = decoded.role || 'patient'

        if (role !== 'patient' && role !== 'doctor' && role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Only registered patients and doctors can join consultations'
            })
        }

        req.participant = { id: decoded.id, role }

        if (role === 'doctor') {
            req.doctorId = decoded.id
        }
        if (role === 'patient') {
            req.userId = decoded.id
        }

        next()
    } catch {
        return res.status(401).json({
            success: false,
            message: 'Session expired or invalid. Please login again'
        })
    }
}

export default authParticipant
