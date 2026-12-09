import mongoose from 'mongoose'
import fs from 'fs'
import path from 'path'
import doctorModel from '../models/doctorModel.js'
import hospitalModel from '../models/hospitalModel.js'
import assistantChatModel from '../models/assistantChatModel.js'
import patientPrescriptionModel from '../models/patientPrescriptionModel.js'
import aiConsultationModel from '../models/aiConsultationModel.js'
import { getAssistantReply, detectLanguage, DISCLAIMERS, DISCLAIMER } from '../utils/assistantRules.js'
import { approvedDoctorFilter, hospitalFields, getReliabilityMap, toDoctorResponse } from '../utils/doctorHelpers.js'
import { escapeRegex } from '../utils/pagination.js'
import {
    INDIAN_STATES_AND_UTS,
    HOSPITAL_TYPES,
    BOOKING_AVAILABILITY_LABELS,
    normalizeSpecialtyName
} from '../utils/constants.js'
import {
    INDIA_LOCATION_CENTROIDS,
    isValidCoordinates,
    haversineDistanceKm,
    resolveIndiaLocationQuery,
    buildCitySearchRegex
} from '../utils/geoHelpers.js'
import {
    isGeminiConfigured,
    resolveAssistantModel,
    generateHealthcareGuidance,
    analyzePrescriptionDocument,
    extractHealthcareSearchFilters,
    generateEducationalSessionSummary
} from '../utils/geminiClient.js'

const FACILITY_TYPE_KEYWORDS = [
    { pattern: /\b(government|govt|civil hospital|district hospital|zonal hospital|regional hospital|public)\b/i, type: 'Government Hospital' },
    { pattern: /\b(medical college|aiims|pgimer|igmc|gmc)\b/i, type: 'Medical College Hospital' },
    { pattern: /\b(super[\s-]?specialty|superspecialty)\b/i, type: 'Super-Specialty Hospital' },
    { pattern: /\b(multi[\s-]?specialty|multispecialty)\b/i, type: 'Multi-Specialty Hospital' },
    { pattern: /\b(private hospital)\b/i, type: 'Private Hospital' },
    { pattern: /\b(community health centre|chc)\b/i, type: 'Community Health Centre' },
    { pattern: /\b(primary health centre|phc)\b/i, type: 'Primary Health Centre' },
    { pattern: /\b(diagnostic)\b/i, type: 'Diagnostic Centre' },
    { pattern: /\b(clinic)\b/i, type: 'Specialized Clinic' }
]

const SPECIALTY_KEYWORDS = [
    ['cardiology', 'Cardiologist'],
    ['cardiologist', 'Cardiologist'],
    ['heart', 'Cardiologist'],
    ['dermatology', 'Dermatologist'],
    ['dermatologist', 'Dermatologist'],
    ['skin', 'Dermatologist'],
    ['neurology', 'Neurologist'],
    ['neurologist', 'Neurologist'],
    ['orthopedic', 'Orthopedic Surgeon'],
    ['orthopaedic', 'Orthopedic Surgeon'],
    ['orthopedics', 'Orthopedic Surgeon'],
    ['bone', 'Orthopedic Surgeon'],
    ['gynecology', 'Gynecologist'],
    ['gynecologist', 'Gynecologist'],
    ['gynaecology', 'Gynecologist'],
    ['pediatrics', 'Pediatrician'],
    ['pediatrician', 'Pediatrician'],
    ['child', 'Pediatrician'],
    ['gastroenterology', 'Gastroenterologist'],
    ['gastroenterologist', 'Gastroenterologist'],
    ['ent', 'ENT Specialist'],
    ['ear nose throat', 'ENT Specialist'],
    ['ophthalmology', 'Ophthalmologist'],
    ['ophthalmologist', 'Ophthalmologist'],
    ['eye', 'Ophthalmologist'],
    ['oncology', 'Oncologist'],
    ['oncologist', 'Oncologist'],
    ['cancer', 'Oncologist'],
    ['urology', 'Urologist'],
    ['urologist', 'Urologist'],
    ['nephrology', 'Nephrologist'],
    ['nephrologist', 'Nephrologist'],
    ['kidney', 'Nephrologist'],
    ['pulmonology', 'Pulmonologist'],
    ['pulmonologist', 'Pulmonologist'],
    ['chest', 'Pulmonologist'],
    ['psychiatry', 'Psychiatrist'],
    ['psychiatrist', 'Psychiatrist'],
    ['mental health', 'Psychiatrist'],
    ['dental', 'Dentist'],
    ['dentist', 'Dentist'],
    ['endocrinology', 'Endocrinologist'],
    ['endocrinologist', 'Endocrinologist'],
    ['radiology', 'Radiologist'],
    ['radiologist', 'Radiologist'],
    ['physiotherapy', 'Physiotherapist'],
    ['physiotherapist', 'Physiotherapist'],
    ['general surgery', 'General Surgeon'],
    ['general surgeon', 'General Surgeon'],
    ['general medicine', 'General Physician'],
    ['general physician', 'General Physician'],
    ['physician', 'General Physician']
]

export const extractSearchFiltersDeterministically = (queryText = '') => {
    const raw = String(queryText || '').trim()
    const lower = raw.toLowerCase()

    const intent = /\bhospital|centre|center|medical college|chc|phc\b/i.test(raw) && !/\bdoctor|specialist\b/i.test(raw)
        ? 'hospital'
        : /\bdoctor|doctors|specialist|specialists\b/i.test(raw) && !/\bhospital\b/i.test(raw)
        ? 'doctor'
        : 'both'

    const pinMatch = raw.match(/\b(\d{6})\b/)
    const pinCode = pinMatch ? pinMatch[1] : ''

    const distMatch = raw.match(/\bwithin\s+(\d+)\s*km\b/i) || raw.match(/\b(\d+)\s*km\b/i)
    const radiusKm = distMatch ? Math.min(Math.max(Number(distMatch[1]), 1), 250) : null

    const matchedState = INDIAN_STATES_AND_UTS.find(st => new RegExp(`\\b${escapeRegex(st)}\\b`, 'i').test(raw)) || ''

    const matchedCityEntry = INDIA_LOCATION_CENTROIDS.find(entry =>
        new RegExp(`\\b${escapeRegex(entry.city)}\\b`, 'i').test(raw)
    )
    const city = matchedCityEntry
        ? matchedCityEntry.city.replace(/\b\w/g, c => c.toUpperCase())
        : ''

    let hospitalType = ''
    for (const rule of FACILITY_TYPE_KEYWORDS) {
        if (rule.pattern.test(raw)) {
            hospitalType = rule.type
            break
        }
    }

    let speciality = ''
    for (const [kw, canonical] of SPECIALTY_KEYWORDS) {
        if (new RegExp(`\\b${escapeRegex(kw)}\\b`, 'i').test(lower)) {
            speciality = canonical
            break
        }
    }

    const onlyAcceptingAppointments = /\b(accepting|available today|available now|open today|bookable)\b/i.test(raw)

    return {
        intent,
        state: matchedState || (matchedCityEntry ? matchedCityEntry.state.replace(/\b\w/g, c => c.toUpperCase()) : ''),
        city,
        district: '',
        pinCode,
        hospitalType,
        speciality,
        radiusKm,
        onlyAcceptingAppointments,
        keywords: ''
    }
}

// GET /api/assistant/status
export const getAssistantStatus = (req, res) => {
    const enabled = isGeminiConfigured()
    res.json({
        success: true,
        enabled,
        provider: enabled ? 'gemini' : 'rules',
        model: resolveAssistantModel(),
        supportedLanguages: [
            { code: 'auto', name: 'Auto Detect', label: 'Auto Detect (स्वचालित)' },
            { code: 'en', name: 'English', label: 'English' },
            { code: 'hi', name: 'Hindi', label: 'हिंदी (Hindi)' },
            { code: 'hinglish', name: 'Hinglish', label: 'Hinglish (Hindi in English Script)' },
            { code: 'pa', name: 'Punjabi', label: 'ਪੰਜਾਬੀ (Punjabi)' },
            { code: 'ur', name: 'Urdu', label: 'اردو (Urdu)' },
            { code: 'bn', name: 'Bengali', label: 'বাংলা (Bengali)' },
            { code: 'ta', name: 'Tamil', label: 'தமிழ் (Tamil)' },
            { code: 'te', name: 'Telugu', label: 'తెలుగు (Telugu)' },
            { code: 'mr', name: 'Marathi', label: 'मराठी (Marathi)' },
            { code: 'gu', name: 'Gujarati', label: 'ગુજરાતી (Gujarati)' },
            { code: 'ml', name: 'Malayalam', label: 'മലയാളം (Malayalam)' },
            { code: 'kn', name: 'Kannada', label: 'ಕನ್ನಡ (Kannada)' },
            { code: 'or', name: 'Odia', label: 'ଓଡ଼ିଆ (Odia)' }
        ],
        features: {
            multilingual: true,
            prescriptionUpload: true,
            speechToText: true,
            textToSpeech: true,
            voiceConversation: true
        },
        message: enabled
            ? 'Multilingual AI Health Assistant powered by Google Gemini.'
            : 'Using built-in multilingual clinic triage and appointment guide.'
    })
}

// POST /api/assistant/chat
// Accepts: { message, language, conversationId, prescriptionContext, history }
// Optional Auth: if patient logged in (req.userId), persists chat to assistantChatModel
export const chat = async (req, res) => {
    try {
        const message = String(req.body?.message || '').trim()
        const preferredLanguage = String(req.body?.language || 'auto').trim()
        const clientConversationId = req.body?.conversationId || null
        const prescriptionContext = req.body?.prescriptionContext || null
        const conversationHistory = Array.isArray(req.body?.history) ? req.body.history : []

        if (!message) {
            return res.status(400).json({ success: false, message: 'Please type your health question' })
        }

        if (message.length > 500) {
            return res.status(400).json({ success: false, message: 'Your message is too long (maximum 500 characters)' })
        }

        const detectedLang = preferredLanguage !== 'auto' ? preferredLanguage : detectLanguage(message)
        const ruleResult = getAssistantReply(message, preferredLanguage)

        let reply = ruleResult.reply
        let provider = 'rules'
        let modelUsed = null
        const aiEnabled = isGeminiConfigured()
        let notice = ''

        // If not a life-threatening emergency, pass to Gemini for nuanced multilingual dialogue
        if (ruleResult.type !== 'emergency') {
            if (aiEnabled) {
                try {
                    const aiResponse = await generateHealthcareGuidance({
                        message,
                        suggestedSpecialities: ruleResult.specialities,
                        preferredLanguage,
                        prescriptionContext,
                        conversationHistory
                    })
                    reply = aiResponse.text
                    provider = 'gemini'
                    modelUsed = aiResponse.model
                } catch (error) {
                    console.warn('Gemini chat error, falling back to rule engine:', error.message)
                    reply = ruleResult.reply
                    provider = 'rules'
                    notice = 'AI service busy. Provided built-in clinic guidance.'
                }
            } else {
                notice = 'AI is using offline clinical triage rules.'
            }
        }

        // Count doctors for suggested specialities
        const suggestions = []
        const isDbConnected = mongoose.connection.readyState === 1

        if (isDbConnected && Array.isArray(ruleResult.specialities)) {
            for (const speciality of ruleResult.specialities) {
                let doctorCount = 0
                try {
                    doctorCount = await doctorModel.countDocuments({
                        speciality: new RegExp(`^${escapeRegex(normalizeSpecialtyName(speciality))}$`, 'i'),
                        available: true,
                        ...approvedDoctorFilter
                    })
                } catch (err) {
                    console.warn('Doctor count error:', err.message)
                }
                suggestions.push({ speciality, doctorCount })
            }
        }

        const disclaimer = ruleResult.disclaimer || DISCLAIMERS[detectedLang] || DISCLAIMER

        // If patient is logged in, save or update the conversation in MongoDB
        let conversationId = clientConversationId
        if (req.userId && isDbConnected) {
            try {
                let chatDoc = null
                if (clientConversationId && mongoose.isValidObjectId(clientConversationId)) {
                    chatDoc = await assistantChatModel.findOne({ _id: clientConversationId, userId: req.userId })
                }

                if (!chatDoc) {
                    const snippet = message.slice(0, 35) + (message.length > 35 ? '...' : '')
                    chatDoc = new assistantChatModel({
                        userId: req.userId,
                        title: snippet || 'Health Consultation',
                        preferredLanguage,
                        messages: [],
                        prescriptionContext: prescriptionContext
                            ? {
                                  prescriptionId: prescriptionContext.prescriptionId || null,
                                  fileName: prescriptionContext.fileName || '',
                                  summary: prescriptionContext.summary || '',
                                  medicines: prescriptionContext.medicines || []
                              }
                            : undefined
                    })
                }

                // Append user message and assistant reply
                chatDoc.messages.push({
                    role: 'user',
                    content: message,
                    type: 'chat',
                    languageDetected: detectedLang
                })

                chatDoc.messages.push({
                    role: 'assistant',
                    content: reply,
                    type: ruleResult.type || 'chat',
                    suggestions,
                    disclaimer,
                    notice,
                    languageDetected: detectedLang
                })

                if (preferredLanguage) chatDoc.preferredLanguage = preferredLanguage
                if (prescriptionContext && !chatDoc.prescriptionContext?.prescriptionId) {
                    chatDoc.prescriptionContext = {
                        prescriptionId: prescriptionContext.prescriptionId || null,
                        fileName: prescriptionContext.fileName || '',
                        summary: prescriptionContext.summary || '',
                        medicines: prescriptionContext.medicines || []
                    }
                }

                await chatDoc.save()
                conversationId = chatDoc._id.toString()
            } catch (saveErr) {
                console.warn('Could not persist chat message:', saveErr.message)
            }
        }

        res.json({
            success: true,
            type: ruleResult.type,
            provider,
            aiEnabled,
            model: modelUsed,
            languageDetected: detectedLang,
            reply,
            suggestions,
            disclaimer,
            notice,
            conversationId
        })
    } catch (error) {
        console.error('Chat controller error:', error)
        res.status(500).json({ success: false, message: 'Health assistant is currently unavailable' })
    }
}

// POST /api/assistant/upload-prescription
// Middleware: uploadPrescriptionFile (validates types JPG/PNG/WEBP/PDF, <=10MB)
export const uploadPrescription = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Please select a prescription image or PDF to upload.' })
        }

        const userLanguage = req.body?.language || 'auto'

        let extraction = null
        if (isGeminiConfigured()) {
            try {
                extraction = await analyzePrescriptionDocument({
                    buffer: req.file.buffer,
                    mimetype: req.file.mimetype,
                    originalName: req.file.originalname,
                    userLanguage
                })
            } catch (geminiErr) {
                console.warn('Gemini prescription extraction failed:', geminiErr.message)
            }
        }

        // Fallback extraction if Gemini is unavailable
        if (!extraction) {
            extraction = {
                patientName: '',
                doctorName: '',
                hospitalName: '',
                date: '',
                medicines: [],
                testsRecommended: [],
                advice: 'Document saved. Please review and input medicine details manually, or verify with your pharmacist.',
                unclearItems: ['AI Vision could not parse details automatically. Please confirm with your doctor.'],
                explanation: 'Prescription uploaded. Automatic AI transcription was unavailable; you can review the uploaded document and save it to your records.',
                safetyDisclaimer: 'This transcription is an automated aid. Never alter medications without consulting your doctor.',
                modelUsed: 'offline-fallback'
            }
        }

        res.json({
            success: true,
            message: 'Prescription processed successfully',
            fileUrl: req.fileUrl,
            fileName: req.file.originalname,
            fileType: req.file.mimetype,
            fileSize: req.file.size,
            data: extraction
        })
    } catch (error) {
        console.error('Upload prescription error:', error)
        res.status(500).json({ success: false, message: 'Failed to process prescription document' })
    }
}

// POST /api/assistant/prescriptions/save
// Requires: authUser (authenticated patient)
export const savePatientPrescription = async (req, res) => {
    try {
        const {
            fileName,
            fileType,
            fileUrl,
            fileSize,
            patientName,
            doctorName,
            hospitalName,
            prescriptionDate,
            medicines,
            testsRecommended,
            advice,
            unclearItems,
            rawExtraction
        } = req.body

        if (!fileUrl || !fileName) {
            return res.status(400).json({ success: false, message: 'Prescription file information is required' })
        }

        const prescription = await patientPrescriptionModel.create({
            userId: req.userId,
            fileName,
            fileType: fileType || 'image/jpeg',
            fileUrl,
            fileSize: Number(fileSize) || 0,
            patientName: String(patientName || '').trim(),
            doctorName: String(doctorName || '').trim(),
            hospitalName: String(hospitalName || '').trim(),
            prescriptionDate: String(prescriptionDate || '').trim(),
            medicines: Array.isArray(medicines) ? medicines : [],
            testsRecommended: Array.isArray(testsRecommended) ? testsRecommended : [],
            advice: String(advice || '').trim(),
            unclearItems: Array.isArray(unclearItems) ? unclearItems : [],
            rawExtraction: String(rawExtraction || ''),
            isVerifiedByPatient: Boolean(req.body.isVerifiedByPatient)
        })

        res.json({
            success: true,
            message: 'Prescription saved to My Prescriptions successfully',
            prescription
        })
    } catch (error) {
        console.error('Save prescription error:', error)
        res.status(500).json({ success: false, message: 'Could not save prescription' })
    }
}

// GET /api/assistant/prescriptions
// Requires: authUser
export const getPatientPrescriptions = async (req, res) => {
    try {
        const prescriptions = await patientPrescriptionModel
            .find({ userId: req.userId })
            .sort({ createdAt: -1 })

        res.json({
            success: true,
            prescriptions
        })
    } catch (error) {
        console.error('Get prescriptions error:', error)
        res.status(500).json({ success: false, message: 'Could not fetch prescriptions' })
    }
}

// DELETE /api/assistant/prescriptions/:id
// Requires: authUser (patient isolation)
export const deletePatientPrescription = async (req, res) => {
    try {
        const { id } = req.params

        const prescription = await patientPrescriptionModel.findOne({ _id: id, userId: req.userId })
        if (!prescription) {
            return res.status(404).json({ success: false, message: 'Prescription not found or access denied' })
        }

        // Clean up local disk file if stored locally
        if (prescription.fileUrl && prescription.fileUrl.startsWith('/uploads/prescriptions/')) {
            const fileName = path.basename(prescription.fileUrl)
            const filePath = path.join(process.cwd(), 'backend', 'uploads', 'prescriptions', fileName)
            try {
                if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
            } catch (cleanErr) {
                console.warn('File cleanup warning:', cleanErr.message)
            }
        }

        await patientPrescriptionModel.deleteOne({ _id: id, userId: req.userId })

        res.json({ success: true, message: 'Prescription deleted successfully' })
    } catch (error) {
        console.error('Delete prescription error:', error)
        res.status(500).json({ success: false, message: 'Failed to delete prescription' })
    }
}

// GET /api/assistant/conversations
// Requires: authUser
export const getChatConversations = async (req, res) => {
    try {
        const conversations = await assistantChatModel
            .find({ userId: req.userId })
            .select('title preferredLanguage prescriptionContext updatedAt createdAt messages')
            .sort({ updatedAt: -1 })

        const formatted = conversations.map((c) => ({
            _id: c._id,
            title: c.title,
            preferredLanguage: c.preferredLanguage,
            hasPrescription: Boolean(c.prescriptionContext?.fileName),
            messageCount: c.messages?.length || 0,
            lastMessage: c.messages && c.messages.length > 0 ? c.messages[c.messages.length - 1].content : '',
            updatedAt: c.updatedAt,
            createdAt: c.createdAt
        }))

        res.json({ success: true, conversations: formatted })
    } catch (error) {
        console.error('Get conversations error:', error)
        res.status(500).json({ success: false, message: 'Could not load conversations' })
    }
}

// GET /api/assistant/conversations/:id
// Requires: authUser
export const getChatConversation = async (req, res) => {
    try {
        const { id } = req.params
        const conversation = await assistantChatModel.findOne({ _id: id, userId: req.userId })

        if (!conversation) {
            return res.status(404).json({ success: false, message: 'Conversation not found or access denied' })
        }

        res.json({ success: true, conversation })
    } catch (error) {
        console.error('Get conversation error:', error)
        res.status(500).json({ success: false, message: 'Could not load conversation' })
    }
}

// DELETE /api/assistant/conversations/:id
// Requires: authUser
export const deleteChatConversation = async (req, res) => {
    try {
        const { id } = req.params
        const result = await assistantChatModel.deleteOne({ _id: id, userId: req.userId })

        if (result.deletedCount === 0) {
            return res.status(404).json({ success: false, message: 'Conversation not found or access denied' })
        }

        res.json({ success: true, message: 'Conversation deleted successfully' })
    } catch (error) {
        console.error('Delete conversation error:', error)
        res.status(500).json({ success: false, message: 'Could not delete conversation' })
    }
}

// DELETE /api/assistant/conversations
// Requires: authUser
export const clearAllChats = async (req, res) => {
    try {
        await assistantChatModel.deleteMany({ userId: req.userId })
        res.json({ success: true, message: 'All chat history cleared successfully' })
    } catch (error) {
        console.error('Clear chats error:', error)
        res.status(500).json({ success: false, message: 'Could not clear chat history' })
    }
}

// POST /api/assistant/search
export const searchHealthcare = async (req, res) => {
    try {
        const queryText = String(req.body?.query || '').trim()
        const userLat = req.body?.lat
        const userLng = req.body?.lng

        if (!queryText) {
            return res.status(400).json({ success: false, message: 'Please enter a healthcare search query' })
        }

        if (queryText.length > 300) {
            return res.status(400).json({ success: false, message: 'Search query must be 300 characters or less' })
        }

        const deterministic = extractSearchFiltersDeterministically(queryText)
        let aiFilters = null
        let provider = 'rules'

        if (isGeminiConfigured()) {
            try {
                aiFilters = await extractHealthcareSearchFilters(queryText)
                if (aiFilters) provider = 'gemini'
            } catch (err) {
                console.warn('Gemini NL search extraction fallback to rules:', err.message)
            }
        }

        const filters = {
            intent: ['hospital', 'doctor', 'both'].includes(aiFilters?.intent) ? aiFilters.intent : deterministic.intent,
            state: aiFilters?.state || deterministic.state || '',
            city: aiFilters?.city || deterministic.city || '',
            district: aiFilters?.district || deterministic.district || '',
            pinCode: aiFilters?.pinCode || deterministic.pinCode || '',
            hospitalType: HOSPITAL_TYPES.includes(aiFilters?.hospitalType)
                ? aiFilters.hospitalType
                : deterministic.hospitalType || '',
            speciality: normalizeSpecialtyName(aiFilters?.speciality || deterministic.speciality || ''),
            radiusKm: Number(aiFilters?.radiusKm) > 0 ? Number(aiFilters.radiusKm) : deterministic.radiusKm,
            onlyAcceptingAppointments: Boolean(aiFilters?.onlyAcceptingAppointments || deterministic.onlyAcceptingAppointments),
            keywords: String(aiFilters?.keywords || deterministic.keywords || '').trim()
        }

        const hasDeviceCoords = isValidCoordinates(userLat, userLng)
        const manualCenter = resolveIndiaLocationQuery({
            city: filters.city,
            district: filters.district,
            state: filters.state,
            pinCode: filters.pinCode
        })
        const geoCenter = hasDeviceCoords
            ? { lat: Number(userLat), lng: Number(userLng) }
            : manualCenter
            ? { lat: manualCenter.lat, lng: manualCenter.lng }
            : null

        // --- Query verified hospitals ---
        const hospFilter = { verified: true, verificationStatus: { $ne: 'Inactive' } }
        const hospAnd = []
        if (filters.state) hospFilter.state = new RegExp(`^${escapeRegex(filters.state)}$`, 'i')
        if (filters.city) {
            const cityRx = buildCitySearchRegex(filters.city)
            if (cityRx) {
                hospAnd.push({
                    $or: [{ city: cityRx }, { district: cityRx }, { line1: cityRx }, { address: cityRx }]
                })
            }
        }
        if (filters.district) {
            const distRx = buildCitySearchRegex(filters.district)
            if (distRx) {
                hospAnd.push({ $or: [{ district: distRx }, { city: distRx }] })
            }
        }
        if (filters.pinCode) hospFilter.pinCode = new RegExp(`^${escapeRegex(filters.pinCode)}`, 'i')
        if (filters.hospitalType) {
            if (filters.hospitalType === 'Government Hospital') {
                hospFilter.type = { $in: ['Government Hospital', 'Medical College Hospital', 'Community Health Centre', 'Primary Health Centre'] }
            } else {
                hospFilter.type = new RegExp(escapeRegex(filters.hospitalType), 'i')
            }
        }
        if (filters.keywords) {
            const kwRegex = new RegExp(escapeRegex(filters.keywords), 'i')
            hospAnd.push({ $or: [{ name: kwRegex }, { about: kwRegex }, { address: kwRegex }] })
        }
        if (hospAnd.length > 0) {
            hospFilter.$and = hospAnd
        }

        let matchedHospitals = await hospitalModel.find(hospFilter).limit(50)

        const hospDoctorStats = await doctorModel.aggregate([
            { $match: { available: true, ...approvedDoctorFilter, hospitalId: { $ne: null } } },
            { $group: { _id: '$hospitalId', count: { $sum: 1 }, specialities: { $addToSet: '$speciality' } } }
        ])

        matchedHospitals = matchedHospitals.map((h) => {
            const obj = h.toObject()
            const stat = hospDoctorStats.find(s => String(s._id) === String(h._id))
            const specs = [
                ...new Set([
                    ...(obj.availableSpecialties || []),
                    ...(stat ? stat.specialities : [])
                ].map(normalizeSpecialtyName))
            ].filter(Boolean)

            const distanceKm = geoCenter ? haversineDistanceKm(geoCenter.lat, geoCenter.lng, obj.latitude, obj.longitude) : null
            const doctorCount = stat ? stat.count : 0
            const consultationAvailability = doctorCount > 0 ? 'accepting' : obj.consultationAvailability || 'not_accepting_online'

            return {
                ...obj,
                availableSpecialties: specs,
                doctorCount,
                consultationAvailability,
                consultationAvailabilityLabel:
                    BOOKING_AVAILABILITY_LABELS[consultationAvailability] ||
                    BOOKING_AVAILABILITY_LABELS.unconfirmed,
                distanceKm
            }
        })

        if (filters.speciality) {
            const targetNorm = filters.speciality.toLowerCase()
            matchedHospitals = matchedHospitals.filter(h =>
                h.availableSpecialties.some(s => s.toLowerCase() === targetNorm || s.toLowerCase().includes(targetNorm))
            )
        }

        if (filters.radiusKm && geoCenter) {
            matchedHospitals = matchedHospitals.filter(h => h.distanceKm !== null && h.distanceKm <= filters.radiusKm)
        }

        if (filters.onlyAcceptingAppointments) {
            matchedHospitals = matchedHospitals.filter(h => h.doctorCount > 0 || h.appointmentBookingAvailable)
        }

        // --- Query verified doctors ---
        const docFilter = { available: true, ...approvedDoctorFilter }
        if (filters.speciality) {
            const stem = filters.speciality.replace(/s$/i, '')
            docFilter.speciality = new RegExp(`^${escapeRegex(stem)}s?$`, 'i')
        }

        if (filters.state || filters.city || filters.pinCode) {
            const hospLocFilter = { verified: true }
            if (filters.state) hospLocFilter.state = new RegExp(`^${escapeRegex(filters.state)}$`, 'i')
            const cityRx = filters.city ? buildCitySearchRegex(filters.city) : null
            if (cityRx) {
                hospLocFilter.$or = [{ city: cityRx }, { district: cityRx }, { line1: cityRx }, { address: cityRx }]
            }
            if (filters.pinCode) hospLocFilter.pinCode = new RegExp(`^${escapeRegex(filters.pinCode)}`, 'i')
            const locHospIds = await hospitalModel.find(hospLocFilter).distinct('_id')

            const orBranches = [{ hospitalId: { $in: locHospIds } }]
            if (cityRx) {
                orBranches.push({ city: cityRx }, { district: cityRx }, { clinicAddress: cityRx })
            } else if (filters.state) {
                orBranches.push({ state: new RegExp(`^${escapeRegex(filters.state)}$`, 'i') })
            }
            if (filters.pinCode) orBranches.push({ pinCode: new RegExp(`^${escapeRegex(filters.pinCode)}`, 'i') })
            docFilter.$or = orBranches
        }

        let matchedDoctors = await doctorModel
            .find(docFilter)
            .populate('hospitalId', hospitalFields)
            .limit(40)

        const reliabilityMap = await getReliabilityMap(matchedDoctors.map(d => d._id))
        let formattedDoctors = matchedDoctors.map((doc) => {
            const formatted = toDoctorResponse(doc, reliabilityMap)
            if (geoCenter && isValidCoordinates(formatted.latitude, formatted.longitude)) {
                formatted.distanceKm = haversineDistanceKm(geoCenter.lat, geoCenter.lng, formatted.latitude, formatted.longitude)
            }
            return formatted
        })

        if (filters.radiusKm && geoCenter) {
            formattedDoctors = formattedDoctors.filter(d => d.distanceKm !== null && d.distanceKm <= filters.radiusKm)
            formattedDoctors.sort((a, b) => a.distanceKm - b.distanceKm)
        }

        if (filters.onlyAcceptingAppointments) {
            formattedDoctors = formattedDoctors.filter(d => d.bookingStatus === 'accepting')
        }

        res.json({
            success: true,
            query: queryText,
            provider,
            filters,
            hospitals: matchedHospitals.slice(0, 20),
            doctors: formattedDoctors.slice(0, 20),
            message:
                matchedHospitals.length === 0 && formattedDoctors.length === 0
                    ? 'No verified matching hospitals or doctors were found in our current database for these exact filters. Try broadening the city, state, or radius.'
                    : `Found ${matchedHospitals.length} hospital(s) and ${formattedDoctors.length} verified doctor(s).`
        })
    } catch (error) {
        console.error('Unified AI search error:', error)
        res.status(500).json({ success: false, message: 'Unable to run healthcare search right now' })
    }
}

// =============================================================
// AI HEALTH CONSULTATION SESSIONS & LIFECYCLE
// =============================================================

// POST /api/assistant/consultation/start
const startAiConsultation = async (req, res) => {
    try {
        const userId = req.userId
        if (!userId) {
            return res.status(401).json({ success: false, message: 'Authentication required' })
        }

        const { chiefComplaint, category, preferredLanguage = 'en', scheduledDate, scheduledTime } = req.body || {}

        const isScheduled = Boolean(scheduledDate && scheduledTime)
        const initialStatus = isScheduled ? 'Confirmed' : 'In Progress'

        const initialAiMessage = {
            role: 'assistant',
            content:
                'Hello! I am your Prescripto AI Health Assistant. I am an artificial intelligence healthcare guide, not a human doctor. I cannot issue official doctor prescriptions or binding clinical diagnoses, but I can help you evaluate symptoms in your language, discuss self-care, and suggest verified specialists. How can I assist you today?',
            type: 'intro',
            suggestions: [],
            languageDetected: preferredLanguage !== 'auto' ? preferredLanguage : 'en',
            timestamp: new Date()
        }

        const consultation = await aiConsultationModel.create({
            userId,
            sessionTitle: chiefComplaint ? `AI Consultation: ${String(chiefComplaint).slice(0, 35)}` : 'AI Health Consultation',
            status: initialStatus,
            consultationType: 'ai',
            preferredLanguage,
            category: category || 'General Health Guidance',
            chiefComplaint: chiefComplaint ? String(chiefComplaint).trim() : '',
            scheduledDate: scheduledDate || '',
            scheduledTime: scheduledTime || '',
            messages: [initialAiMessage],
            startedAt: new Date()
        })

        res.status(201).json({
            success: true,
            message: isScheduled ? 'AI consultation scheduled successfully' : 'AI consultation session started',
            consultation
        })
    } catch (error) {
        console.error('startAiConsultation error:', error)
        res.status(500).json({ success: false, message: 'Unable to start AI consultation' })
    }
}

// POST /api/assistant/consultation/:id/message
const sendAiConsultationMessage = async (req, res) => {
    try {
        const userId = req.userId
        const { id } = req.params
        const { message, preferredLanguage = 'auto' } = req.body || {}

        if (!message || !String(message).trim()) {
            return res.status(400).json({ success: false, message: 'Please provide a message' })
        }

        const consultation = await aiConsultationModel.findOne({ _id: id, userId })
        if (!consultation) {
            return res.status(404).json({ success: false, message: 'Consultation session not found' })
        }

        if (['Completed', 'Cancelled', 'Failed'].includes(consultation.status)) {
            return res.status(400).json({ success: false, message: `This consultation session is already ${consultation.status.toLowerCase()}` })
        }

        if (consultation.status !== 'In Progress') {
            consultation.status = 'In Progress'
        }

        const detectedLang = preferredLanguage !== 'auto' ? preferredLanguage : detectLanguage(message)
        const userMsg = {
            role: 'user',
            content: String(message).trim(),
            type: 'chat',
            languageDetected: detectedLang,
            timestamp: new Date()
        }
        consultation.messages.push(userMsg)

        // Build history for Gemini
        const history = consultation.messages.slice(-8).map(m => ({
            role: m.role,
            content: m.content
        }))

        const ruleResult = getAssistantReply(message, preferredLanguage)
        let reply = ruleResult.reply

        if (ruleResult.type !== 'emergency' && isGeminiConfigured()) {
            try {
                const aiResponse = await generateHealthcareGuidance({
                    message,
                    suggestedSpecialities: ruleResult.specialities,
                    preferredLanguage: detectedLang,
                    conversationHistory: history
                })
                reply = aiResponse.text
            } catch (err) {
                console.warn('AI chat error during consultation:', err.message)
                reply = ruleResult.reply
            }
        }

        const assistantMsg = {
            role: 'assistant',
            content: reply,
            type: ruleResult.type || 'chat',
            suggestions: (ruleResult.specialities || []).map(s => ({ speciality: s, doctorCount: 1 })),
            languageDetected: detectedLang,
            timestamp: new Date()
        }
        consultation.messages.push(assistantMsg)
        await consultation.save()

        res.json({
            success: true,
            message: assistantMsg,
            consultation
        })
    } catch (error) {
        console.error('sendAiConsultationMessage error:', error)
        res.status(500).json({ success: false, message: 'Unable to send message' })
    }
}

// POST /api/assistant/consultation/:id/end
const endAiConsultation = async (req, res) => {
    try {
        const userId = req.userId
        const { id } = req.params

        const consultation = await aiConsultationModel.findOne({ _id: id, userId })
        if (!consultation) {
            return res.status(404).json({ success: false, message: 'Consultation session not found' })
        }

        if (consultation.status === 'Completed' && consultation.sessionSummary?.summaryText) {
            return res.json({
                success: true,
                message: 'Consultation is already completed',
                consultation,
                summary: consultation.sessionSummary
            })
        }

        const endedAt = new Date()
        consultation.endedAt = endedAt
        consultation.status = 'Completed'

        const startTime = new Date(consultation.startedAt || consultation.createdAt).getTime()
        const durationMin = Math.max(1, Math.round((endedAt.getTime() - startTime) / (1000 * 60)))
        consultation.durationMinutes = durationMin

        // Generate Structured Educational Session Summary
        const summary = await generateEducationalSessionSummary({
            chiefComplaint: consultation.chiefComplaint,
            messages: consultation.messages,
            preferredLanguage: consultation.preferredLanguage
        })

        consultation.sessionSummary = {
            summaryText: summary.summaryText || 'Consultation concluded.',
            possibleTopics: Array.isArray(summary.possibleTopics) ? summary.possibleTopics : ['Symptom Review'],
            recommendedSpecialties: Array.isArray(summary.recommendedSpecialties) ? summary.recommendedSpecialties : ['General Physician'],
            selfCareGuidance: Array.isArray(summary.selfCareGuidance) ? summary.selfCareGuidance : ['Adequate rest and hydration'],
            redFlags: Array.isArray(summary.redFlags) ? summary.redFlags : ['Persistent or worsening symptoms'],
            educationalDisclaimer: summary.educationalDisclaimer || 'This summary is AI-generated for educational and informational purposes only. It is NOT an official medical prescription or clinical diagnosis. Please consult a registered human medical practitioner for clinical evaluation and prescription.',
            generatedAt: new Date()
        }

        await consultation.save()

        res.json({
            success: true,
            message: 'Consultation completed and educational summary generated successfully',
            consultation,
            summary: consultation.sessionSummary
        })
    } catch (error) {
        console.error('endAiConsultation error:', error)
        res.status(500).json({ success: false, message: 'Unable to end consultation' })
    }
}

// GET /api/assistant/consultations/my
const getPatientAiConsultations = async (req, res) => {
    try {
        const userId = req.userId
        const consultations = await aiConsultationModel
            .find({ userId })
            .sort({ createdAt: -1 })
            .limit(50)

        res.json({
            success: true,
            consultations
        })
    } catch (error) {
        console.error('getPatientAiConsultations error:', error)
        res.status(500).json({ success: false, message: 'Unable to load consultations' })
    }
}

// GET /api/assistant/consultation/:id
const getAiConsultationDetails = async (req, res) => {
    try {
        const userId = req.userId
        const { id } = req.params

        const consultation = await aiConsultationModel.findOne({ _id: id, userId })
        if (!consultation) {
            return res.status(404).json({ success: false, message: 'Consultation session not found' })
        }

        res.json({
            success: true,
            consultation
        })
    } catch (error) {
        console.error('getAiConsultationDetails error:', error)
        res.status(500).json({ success: false, message: 'Unable to load consultation details' })
    }
}

// PUT /api/assistant/consultation/:id/cancel
const cancelAiConsultation = async (req, res) => {
    try {
        const userId = req.userId
        const { id } = req.params

        const consultation = await aiConsultationModel.findOne({ _id: id, userId })
        if (!consultation) {
            return res.status(404).json({ success: false, message: 'Consultation not found' })
        }

        if (consultation.status === 'Completed') {
            return res.status(400).json({ success: false, message: 'Completed consultations cannot be cancelled' })
        }

        consultation.status = 'Cancelled'
        await consultation.save()

        res.json({
            success: true,
            message: 'AI Consultation cancelled successfully',
            consultation
        })
    } catch (error) {
        console.error('cancelAiConsultation error:', error)
        res.status(500).json({ success: false, message: 'Unable to cancel consultation' })
    }
}

export {
    startAiConsultation,
    sendAiConsultationMessage,
    endAiConsultation,
    getPatientAiConsultations,
    getAiConsultationDetails,
    cancelAiConsultation
}
