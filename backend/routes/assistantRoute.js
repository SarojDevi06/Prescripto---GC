import express from 'express'
import rateLimit from 'express-rate-limit'
import {
    chat,
    getAssistantStatus,
    uploadPrescription,
    savePatientPrescription,
    getPatientPrescriptions,
    deletePatientPrescription,
    getChatConversations,
    getChatConversation,
    deleteChatConversation,
    clearAllChats,
    searchHealthcare,
    startAiConsultation,
    sendAiConsultationMessage,
    endAiConsultation,
    getPatientAiConsultations,
    getAiConsultationDetails,
    cancelAiConsultation
} from '../controllers/assistantController.js'
import authUser, { optionalAuthUser } from '../middleware/authUser.js'
import { uploadPrescriptionFile } from '../middleware/uploadPrescription.js'

const assistantRouter = express.Router()

// Assistant chat rate limiter: 60 requests per 10 minutes
const assistantLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests. Please wait a few moments before trying again.' }
})

// Prescription upload rate limiter: 20 uploads per 10 minutes
const uploadLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many prescription uploads. Please wait a few moments.' }
})

// 1. Assistant Status
assistantRouter.get('/status', getAssistantStatus)

// 2. Chat with AI (Public or Authenticated Patient)
assistantRouter.post('/chat', assistantLimiter, optionalAuthUser, chat)

// 3. Prescription Upload & Gemini Analysis (Public or Authenticated Patient)
assistantRouter.post(
    '/upload-prescription',
    uploadLimiter,
    optionalAuthUser,
    uploadPrescriptionFile,
    uploadPrescription
)

// 4. Patient Prescriptions (Authenticated Patient Account Protected)
assistantRouter.post('/prescriptions/save', authUser, savePatientPrescription)
assistantRouter.get('/prescriptions', authUser, getPatientPrescriptions)
assistantRouter.delete('/prescriptions/:id', authUser, deletePatientPrescription)

// 5. Patient Chat Conversations (Authenticated Patient Account Protected)
assistantRouter.get('/conversations', authUser, getChatConversations)
assistantRouter.get('/conversations/:id', authUser, getChatConversation)
assistantRouter.delete('/conversations/:id', authUser, deleteChatConversation)
assistantRouter.delete('/conversations', authUser, clearAllChats)

// 6. Natural Language Healthcare Search
assistantRouter.post('/search', assistantLimiter, searchHealthcare)

// 7. AI Health Consultation Sessions (Authenticated Patient Protected)
assistantRouter.post('/consultation/start', authUser, startAiConsultation)
assistantRouter.get('/consultations/my', authUser, getPatientAiConsultations)
assistantRouter.get('/consultation/:id', authUser, getAiConsultationDetails)
assistantRouter.post('/consultation/:id/message', authUser, sendAiConsultationMessage)
assistantRouter.post('/consultation/:id/end', authUser, endAiConsultation)
assistantRouter.put('/consultation/:id/cancel', authUser, cancelAiConsultation)

export default assistantRouter
