import express from 'express'
import {
    createOrder,
    verifyPayment,
    getPaymentStatus,
    failPayment,
    getPaymentReceipt,
    paymentWebhook
} from '../controllers/paymentController.js'
import authUser from '../middleware/authUser.js'

const paymentRouter = express.Router()

paymentRouter.get('/status', getPaymentStatus)
paymentRouter.post('/create-order', authUser, createOrder)
paymentRouter.post('/verify', authUser, verifyPayment)
paymentRouter.post('/fail', authUser, failPayment)
paymentRouter.get('/receipt/:appointmentId', authUser, getPaymentReceipt)
paymentRouter.post('/webhook', paymentWebhook)

export default paymentRouter
