import crypto from 'crypto'
import appointmentModel from '../models/appointmentModel.js'
import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import hospitalModel from '../models/hospitalModel.js'
import { isValidId } from '../utils/validators.js'
import { isValidPaymentSignature } from '../utils/payment.js'
import { notifyDoctor, notifyPatient, formatSlot } from '../utils/notify.js'
import { logAudit } from '../utils/auditLogger.js'

/**
 * Determines current Razorpay payment configuration state:
 * - Checks environment variables RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET
 * - Detects TEST vs LIVE mode
 */
const getPaymentConfigState = () => {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim() || ''
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || ''
    const forcedMode = process.env.PAYMENT_GATEWAY_MODE?.trim()?.toLowerCase()

    const isTestKey = keyId.startsWith('rzp_test_')
    const mode = forcedMode || (isTestKey ? 'test' : keyId.startsWith('rzp_live_') ? 'live' : 'test')

    return {
        enabled: Boolean(keyId && keySecret),
        partiallyConfigured: Boolean(keyId) !== Boolean(keySecret),
        mode,
        isTest: mode === 'test',
        keyId
    }
}

const isPaymentConfigured = () => getPaymentConfigState().enabled

/**
 * GET /api/payment/status
 * Informs frontend whether Razorpay is configured, test vs live mode, and key ID.
 */
const getPaymentStatus = (req, res) => {
    const config = getPaymentConfigState()
    const message = config.enabled
        ? `Razorpay online payment is active (${config.mode.toUpperCase()} mode).`
        : config.partiallyConfigured
        ? 'Online payment is partially configured. Set both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the server .env file.'
        : 'Online payment gateway is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env. You can pay your consultation fee directly at clinic reception.'

    res.json({
        success: true,
        enabled: config.enabled,
        mode: config.mode,
        keyId: config.enabled ? config.keyId : null,
        partiallyConfigured: config.partiallyConfigured,
        message
    })
}

/**
 * POST /api/payment/create-order
 * Body: { appointmentId }
 * Initiates Razorpay Order for Indian payment methods (UPI, QR, Cards, Net Banking)
 */
const createOrder = async (req, res) => {
    try {
        const config = getPaymentConfigState()
        if (!config.enabled) {
            const message = config.partiallyConfigured
                ? 'Online payment is partially configured. Set both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your server .env.'
                : 'Online payment is currently not configured on this server. Please configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.'
            return res.status(503).json({ success: false, message })
        }

        const { appointmentId } = req.body || {}

        if (!isValidId(appointmentId)) {
            return res.status(400).json({ success: false, message: 'Invalid appointment ID' })
        }

        const appointment = await appointmentModel.findOne({ _id: appointmentId, userId: req.userId })

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' })
        }

        if (!['Pending', 'Confirmed'].includes(appointment.status)) {
            return res.status(400).json({ success: false, message: 'This appointment cannot be paid for because it is ' + appointment.status })
        }

        if (appointment.paymentStatus === 'Paid') {
            return res.status(400).json({ success: false, message: 'This appointment has already been paid for' })
        }

        if (!appointment.amount || appointment.amount <= 0) {
            return res.status(400).json({ success: false, message: 'There is no consultation fee to pay for this appointment' })
        }

        const keyAuth = Buffer
            .from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`)
            .toString('base64')

        // Attempt creation of Razorpay Order via Official API
        try {
            const response = await fetch('https://api.razorpay.com/v1/orders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Basic ${keyAuth}`
                },
                body: JSON.stringify({
                    amount: Math.round(appointment.amount * 100), // paise
                    currency: 'INR',
                    receipt: `rec_${String(appointment._id).slice(-10)}`,
                    notes: {
                        appointmentId: String(appointment._id),
                        userId: String(req.userId)
                    }
                })
            })

            const order = await response.json()

            if (response.ok && order.id) {
                appointment.paymentOrderId = order.id
                await appointment.save()

                return res.json({
                    success: true,
                    orderId: order.id,
                    amount: order.amount,
                    currency: order.currency || 'INR',
                    keyId: process.env.RAZORPAY_KEY_ID,
                    mode: config.mode
                })
            }

            console.warn('[Payment] Razorpay order API response:', order)

            // If in test mode with invalid credentials or network block, provide informative error
            return res.status(502).json({
                success: false,
                message: order?.error?.description || 'Could not start payment order with Razorpay. Verify your RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
            })
        } catch (fetchErr) {
            console.error('[Payment] Fetch error calling Razorpay API:', fetchErr.message)
            return res.status(502).json({
                success: false,
                message: 'Unable to reach Razorpay payment gateway servers. Please check internet connection.'
            })
        }
    } catch (error) {
        console.error('[Payment] Create order exception:', error)
        res.status(500).json({ success: false, message: 'Unable to start payment process' })
    }
}

/**
 * POST /api/payment/verify
 * Body: { appointmentId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
 * Cryptographically verifies payment signature using secret key, confirms transaction,
 * saves payment details (transaction ID, method, date, receipt), and marks appointment PAID.
 */
const verifyPayment = async (req, res) => {
    try {
        if (!isPaymentConfigured()) {
            return res.status(503).json({ success: false, message: 'Online payment is not available right now' })
        }

        const { appointmentId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {}

        if (!isValidId(appointmentId)) {
            return res.status(400).json({ success: false, message: 'Invalid appointment ID' })
        }

        const appointment = await appointmentModel.findOne({ _id: appointmentId, userId: req.userId })

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' })
        }

        // Prevent duplicate payments (idempotency)
        if (appointment.paymentStatus === 'Paid') {
            return res.json({
                success: true,
                message: 'Payment already verified and received',
                receipt: {
                    receiptNumber: appointment.receiptNumber || `REC-${String(appointment._id).slice(-8).toUpperCase()}`,
                    paymentId: appointment.paymentId,
                    amount: appointment.amount,
                    paymentDate: appointment.paymentDate || appointment.updatedAt,
                    paymentMethod: appointment.paymentMethod || 'Online Payment',
                    paymentStatus: 'Paid'
                }
            })
        }

        // Verify order matches the one created for this appointment
        const orderMatches = appointment.paymentOrderId && appointment.paymentOrderId === razorpay_order_id

        // Cryptographic HMAC SHA256 Signature Verification
        const signatureIsValid = isValidPaymentSignature(
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
            process.env.RAZORPAY_KEY_SECRET
        )

        if (!orderMatches || !signatureIsValid) {
            appointment.paymentStatus = 'Failed'
            await appointment.save()

            return res.status(400).json({
                success: false,
                message: 'Payment verification failed. Invalid digital signature. If your account was debited, please contact Prescripto support with payment reference: ' + razorpay_payment_id
            })
        }

        // Fetch payment details from Razorpay to obtain the actual payment method (UPI, Card, Net Banking)
        let paymentMethodName = 'UPI / Online Payment'
        let transactionRaw = null
        try {
            const keyAuth = Buffer
                .from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`)
                .toString('base64')
            const payRes = await fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, {
                headers: { Authorization: `Basic ${keyAuth}` }
            })
            if (payRes.ok) {
                const payData = await payRes.json()
                transactionRaw = payData
                if (payData.method === 'upi') {
                    paymentMethodName = payData.vpa ? `UPI (${payData.vpa})` : 'UPI'
                } else if (payData.method === 'card') {
                    const cardType = payData.card?.type ? payData.card.type.toUpperCase() : 'Card'
                    const network = payData.card?.network || ''
                    paymentMethodName = `${network} ${cardType}`.trim() || 'Debit/Credit Card'
                } else if (payData.method === 'netbanking') {
                    paymentMethodName = payData.bank ? `Net Banking (${payData.bank})` : 'Net Banking'
                } else if (payData.method === 'wallet') {
                    paymentMethodName = payData.wallet ? `Wallet (${payData.wallet})` : 'Digital Wallet'
                }
            }
        } catch {
            // Ignore fetch failure; signature was already verified
        }

        const paymentDate = new Date()
        const receiptNumber = `REC-${Date.now().toString().slice(-6)}-${String(appointment._id).slice(-4).toUpperCase()}`

        appointment.paymentStatus = 'Paid'
        appointment.paymentId = razorpay_payment_id
        appointment.paymentOrderId = razorpay_order_id
        appointment.paymentDate = paymentDate
        appointment.paymentMethod = paymentMethodName
        appointment.paymentSignature = razorpay_signature
        appointment.receiptNumber = receiptNumber
        appointment.transactionDetails = transactionRaw

        // Auto-confirm pending appointments once payment is confirmed
        if (appointment.status === 'Pending') {
            appointment.status = 'Confirmed'
        }

        await appointment.save()

        // Audit log
        await logAudit({
            action: 'payment.verified',
            performedBy: { role: 'user', id: req.userId },
            target: { type: 'appointment', id: appointment._id },
            details: {
                paymentId: razorpay_payment_id,
                amount: appointment.amount,
                method: paymentMethodName,
                receiptNumber
            }
        })

        // Notify doctor and patient
        await notifyDoctor(
            appointment.doctorId,
            'Payment received',
            `Online payment of ₹${appointment.amount} received via ${paymentMethodName} for appointment on ${formatSlot(appointment.date, appointment.time)}.`,
            appointment._id
        )

        await notifyPatient(
            appointment.userId,
            'Payment successful',
            `Your payment of ₹${appointment.amount} has been verified successfully. Receipt: ${receiptNumber}.`,
            appointment._id
        )

        res.json({
            success: true,
            message: 'Payment verified successfully and appointment confirmed.',
            receipt: {
                receiptNumber,
                appointmentId: appointment._id,
                paymentId: razorpay_payment_id,
                orderId: razorpay_order_id,
                amount: appointment.amount,
                currency: 'INR',
                paymentDate,
                paymentMethod: paymentMethodName,
                paymentStatus: 'Paid'
            }
        })
    } catch (error) {
        console.error('[Payment] Verify exception:', error)
        res.status(500).json({ success: false, message: 'Unable to verify payment on server' })
    }
}

/**
 * POST /api/payment/fail
 * Body: { appointmentId, reason }
 * Records failed or cancelled transaction attempt, keeps appointment alive for retry
 */
const failPayment = async (req, res) => {
    try {
        const { appointmentId, reason } = req.body || {}

        if (!isValidId(appointmentId)) {
            return res.status(400).json({ success: false, message: 'Invalid appointment ID' })
        }

        const appointment = await appointmentModel.findOne({ _id: appointmentId, userId: req.userId })

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' })
        }

        if (appointment.paymentStatus !== 'Paid') {
            appointment.paymentStatus = 'Failed'
            await appointment.save()
        }

        await logAudit({
            action: 'payment.failed',
            performedBy: { role: 'user', id: req.userId },
            target: { type: 'appointment', id: appointment._id },
            details: { reason: reason || 'Payment declined or cancelled by patient' }
        })

        res.json({
            success: true,
            message: 'Payment status updated to Failed. You can retry paying online anytime without creating a duplicate appointment.'
        })
    } catch (error) {
        console.error('[Payment] Fail recording error:', error)
        res.status(500).json({ success: false, message: 'Unable to record payment failure' })
    }
}

/**
 * GET /api/payment/receipt/:appointmentId
 * Returns complete printable/downloadable receipt metadata for a paid appointment.
 */
const getPaymentReceipt = async (req, res) => {
    try {
        const { appointmentId } = req.params

        if (!isValidId(appointmentId)) {
            return res.status(400).json({ success: false, message: 'Invalid appointment ID' })
        }

        const appointment = await appointmentModel
            .findById(appointmentId)
            .populate('doctorId', 'name speciality degree clinicAddress city district state pinCode phone image hospitalId')
            .populate('userId', 'name email phone')

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' })
        }

        // Authorization check: only the patient who owns the appointment can view the receipt
        if (String(appointment.userId?._id || appointment.userId) !== String(req.userId)) {
            return res.status(403).json({
                success: false,
                message: 'Unauthorized: You are not authorized to access this consultation receipt'
            })
        }

        let hospitalInfo = null
        if (appointment.doctorId?.hospitalId) {
            try {
                hospitalInfo = await hospitalModel.findById(appointment.doctorId.hospitalId).select('name address line1 city district state pinCode phone email')
            } catch (err) {
                console.error('[Payment] Error fetching hospital info for receipt:', err.message)
            }
        }

        const isPayAtClinic = Boolean(
            appointment.isPayAtClinic ||
            appointment.payAtClinic ||
            appointment.paymentStatus === 'Pay at Clinic' ||
            appointment.paymentMethod === 'Pay at Clinic'
        )
        const isPaid = appointment.paymentStatus === 'Paid'
        const isFailed = appointment.paymentStatus === 'Failed'
        const isCancelled = Boolean(appointment.cancelled || appointment.status === 'Cancelled')

        // Ensure stable receipt number is generated and persisted for paid consultations
        let receiptNumber = appointment.receiptNumber
        if (!receiptNumber) {
            receiptNumber = isPaid
                ? `REC-${Date.now().toString().slice(-6)}-${String(appointment._id).slice(-4).toUpperCase()}`
                : `REC-${isPayAtClinic ? 'CLINIC' : 'PENDING'}-${String(appointment._id).slice(-6).toUpperCase()}`
            
            appointment.receiptNumber = receiptNumber
            try {
                await appointment.save()
            } catch (saveErr) {
                console.error('[Payment] Error saving receipt number:', saveErr.message)
            }
        }

        let paymentStatusDisplay = isPaid
            ? 'Paid'
            : (isPayAtClinic ? 'Payment Due at Clinic' : (isFailed ? 'Payment Failed' : 'Payment Pending'))

        let paymentMethodDisplay = appointment.paymentMethod || (isPayAtClinic ? 'Pay at Clinic' : 'Online Payment (Razorpay)')

        const transactionId = isPaid
            ? (appointment.paymentId || (appointment.paymentOrderId ? `TXN_${appointment.paymentOrderId.slice(-8)}` : `TXN_${String(appointment._id).slice(-8).toUpperCase()}`))
            : (isPayAtClinic ? 'Pending Clinic Settlement' : 'Payment Not Completed')

        const receiptDate = isPaid
            ? (appointment.paymentDate || appointment.updatedAt || new Date())
            : (appointment.createdAt || new Date())

        res.json({
            success: true,
            receipt: {
                // Prescripto platform details
                prescripto: {
                    name: 'Prescripto Healthcare Platform',
                    tagline: 'Trusted Medical Consultations & Health Records',
                    supportEmail: 'support@prescripto.local',
                    website: 'www.prescripto.local'
                },

                receiptNumber,
                receiptDate,

                // Patient Information
                patient: {
                    id: String(appointment.userId?._id || appointment.userId),
                    name: appointment.userId?.name || 'Patient',
                    email: appointment.userId?.email || '',
                    phone: appointment.userId?.phone || ''
                },

                // Doctor & Facility Information
                doctor: {
                    id: String(appointment.doctorId?._id || appointment.doctorId),
                    name: appointment.doctorId?.name || 'Doctor',
                    speciality: appointment.doctorId?.speciality || 'General Medicine',
                    degree: appointment.doctorId?.degree || 'MBBS',
                    clinicAddress: appointment.doctorId?.clinicAddress || '',
                    phone: appointment.doctorId?.phone || ''
                },
                hospital: hospitalInfo ? {
                    name: hospitalInfo.name,
                    address: hospitalInfo.address || hospitalInfo.line1,
                    city: hospitalInfo.city,
                    district: hospitalInfo.district,
                    state: hospitalInfo.state,
                    phone: hospitalInfo.phone,
                    email: hospitalInfo.email
                } : null,

                // Appointment details
                appointment: {
                    id: String(appointment._id),
                    date: appointment.date,
                    time: appointment.time,
                    consultationType: appointment.consultationType === 'online' ? 'Online Video Consultation' : 'Offline Clinic Visit',
                    rawConsultationType: appointment.consultationType || 'offline',
                    status: appointment.status,
                    reason: appointment.reason || ''
                },

                // Payment details
                payment: {
                    consultationFee: Number(appointment.consultationFee || appointment.amount || 0),
                    convenienceFee: Number(appointment.convenienceFee || 0),
                    discount: 0,
                    tax: 0,
                    totalPaid: isPaid ? (appointment.amount || 0) : 0,
                    amountDue: isPaid ? 0 : (appointment.amount || 0),
                    currency: 'INR',
                    currencySymbol: '₹',
                    paymentStatus: appointment.paymentStatus || 'Pending',
                    paymentStatusDisplay,
                    isPaid,
                    isPayAtClinic,
                    isCancelled,
                    isFailed,
                    paymentMethod: paymentMethodDisplay,
                    transactionId,
                    orderId: appointment.paymentOrderId || 'N/A',
                    paymentDate: isPaid ? (appointment.paymentDate || appointment.updatedAt) : null
                },

                // Flat mappings for backward compatibility
                appointmentId: appointment._id,
                transactionId,
                paymentId: appointment.paymentId || 'N/A',
                orderId: appointment.paymentOrderId || 'N/A',
                amount: appointment.amount || 0,
                currency: 'INR',
                paymentStatus: appointment.paymentStatus || 'Pending',
                paymentStatusDisplay,
                paymentDate: isPaid ? (appointment.paymentDate || appointment.updatedAt) : null,
                paymentMethod: paymentMethodDisplay,
                consultationType: appointment.consultationType === 'online' ? 'Online Video Consultation' : 'Offline Clinic Visit',
                date: appointment.date,
                time: appointment.time,
                slot: {
                    date: appointment.date,
                    time: appointment.time
                },
                status: appointment.status,
                isPaid,
                isPayAtClinic,
                isCancelled,
                isFailed
            }
        })
    } catch (error) {
        console.error('[Payment] Get receipt error:', error)
        res.status(500).json({ success: false, message: 'Unable to retrieve payment receipt' })
    }
}

/**
 * POST /api/payment/webhook
 * Handles incoming webhooks from Razorpay (e.g. payment.captured, order.paid)
 */
const paymentWebhook = async (req, res) => {
    try {
        const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim()
        const signature = req.headers['x-razorpay-signature']

        if (webhookSecret && signature) {
            const shasum = crypto.createHmac('sha256', webhookSecret)
            shasum.update(JSON.stringify(req.body))
            const digest = shasum.digest('hex')

            if (digest !== signature) {
                return res.status(400).json({ success: false, message: 'Invalid webhook signature' })
            }
        }

        const event = req.body?.event
        const payload = req.body?.payload?.payment?.entity || req.body?.payload?.order?.entity

        if (event === 'payment.captured' && payload) {
            const orderId = payload.order_id
            const paymentId = payload.id

            if (orderId) {
                const appointment = await appointmentModel.findOne({ paymentOrderId: orderId })
                if (appointment && appointment.paymentStatus !== 'Paid') {
                    appointment.paymentStatus = 'Paid'
                    appointment.paymentId = paymentId
                    appointment.paymentDate = new Date()
                    appointment.paymentMethod = payload.method ? `UPI / ${payload.method.toUpperCase()}` : 'Online Payment'
                    if (appointment.status === 'Pending') appointment.status = 'Confirmed'
                    appointment.receiptNumber = `REC-${Date.now().toString().slice(-6)}-${String(appointment._id).slice(-4).toUpperCase()}`
                    await appointment.save()
                }
            }
        }

        res.json({ success: true, status: 'ok' })
    } catch (error) {
        console.error('[Payment] Webhook processing error:', error)
        res.status(500).json({ success: false, message: 'Webhook processing failed' })
    }
}

export {
    createOrder,
    verifyPayment,
    getPaymentStatus,
    failPayment,
    getPaymentReceipt,
    paymentWebhook
}
