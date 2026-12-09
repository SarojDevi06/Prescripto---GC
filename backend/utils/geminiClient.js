import { GoogleGenAI, Type } from '@google/genai'
import { detectLanguage } from './assistantRules.js'

export const DEFAULT_ASSISTANT_MODEL = 'gemini-4-hydrogen'
export const FALLBACK_ASSISTANT_MODELS = ['gemini-4-hydrogen', 'gemini-2.5-flash', 'gemini-3.1-flash-lite']

const PROHIBITED_OR_LEGACY_MODELS = new Set([
    'gemini-1.5-flash',
    'gemini-1.5-pro',
    'gemini-pro',
    'gemini-2.0-flash',
    'gemini-2.0-pro',
    'gemini-2.0-flash-thinking'
])

let cachedClient = null
let cachedKey = ''

const SUPPORTED_ASSISTANT_MODELS = new Set([
    'gemini-4-hydrogen',
    'gemini-3.1-flash-lite',
    'gemini-4-neon',
    'gemini-4-carbon',
    'gemini-4-argon'
])

export const isGeminiConfigured = () => Boolean(process.env.GEMINI_API_KEY?.trim())

export const resolveAssistantModel = () => {
    const configured = process.env.ASSISTANT_MODEL?.trim()
    if (!configured) return DEFAULT_ASSISTANT_MODEL

    const lower = configured.toLowerCase()
    if (lower.startsWith('claude') || PROHIBITED_OR_LEGACY_MODELS.has(lower)) {
        return DEFAULT_ASSISTANT_MODEL
    }

    if (SUPPORTED_ASSISTANT_MODELS.has(lower)) {
        return configured
    }

    // Allow explicit Gemini 2.5+ / 3.1+ / 4+ text preview models, rejecting unsupported variants like gemini-3.8-flash
    if (/^gemini-(2\.5|3\.1|4)-(flash|pro|hydrogen|neon|argon|carbon)(-[a-z0-9-]+)?$/i.test(lower) && !/(tts|live|image)/i.test(lower)) {
        return configured
    }

    return DEFAULT_ASSISTANT_MODEL
}

export const getGeminiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY?.trim()
    if (!apiKey) return null

    if (!cachedClient || cachedKey !== apiKey) {
        cachedClient = new GoogleGenAI({
            apiKey,
            apiVersion: 'v1beta',
            httpOptions: {
                headers: {
                    'User-Agent': 'aistudio-build'
                }
            }
        })
        cachedKey = apiKey
    }

    return cachedClient
}

const SYSTEM_INSTRUCTION =
    'You are the intelligent, empathetic Multilingual AI Health Assistant of Prescripto, India’s trusted healthcare and doctor appointment platform.\n\n' +
    '1. MULTILINGUAL FLUENCY:\n' +
    '- You understand and fluently converse in English, Hindi (हिन्दी), Hinglish (Hindi written in Roman/English alphabet, e.g. "Mujhe 2 din se headache ho raha hai"), Punjabi (ਪੰਜਾਬੀ / Roman Punjabi), Urdu (اردو), Bengali (বাংলা), Tamil (தமிழ்), Telugu (తెలుగు), Marathi (मराठी), Gujarati (ગુજરાતી), Malayalam (മലയാളം), Kannada (ಕನ್ನಡ), and Odia (ଓଡ଼ਿਆ).\n' +
    '- You automatically detect the patient\'s language or respect their selected language preference.\n' +
    '- When the user writes in Hinglish, respond in natural, friendly, and respectful Hinglish using Latin letters.\n' +
    '- When the user writes in Hindi or Punjabi, respond in their respective scripts or transliteration matching the user\'s style.\n' +
    '- Maintain warm, clear, and reassuring Indian healthcare communication.\n\n' +
    '2. MEDICAL SAFETY & RESPONSIBILITY:\n' +
    '- You are an educational triage assistant, NEVER a replacement for a certified medical doctor.\n' +
    '- NEVER provide a definitive diagnosis or claim certainty on a disease.\n' +
    '- NEVER independently prescribe medicines, recommend taking unprescribed drugs, or alter prescription dosages.\n' +
    '- If emergency symptoms are detected (severe chest pain, breathing difficulty, sudden paralysis, poisoning, self-harm), instruct the patient to immediately call 112 (National Emergency), 102 (Ambulance), or Tele-MANAS (14416 for mental health).\n' +
    '- Always advise consulting a qualified doctor or pharmacist.\n\n' +
    '3. PRESCRIPTION CONTEXT:\n' +
    '- When a patient has an uploaded prescription in context, you may explain only what is legibly written (medicine names, dosages, durations, before/after food notes).\n' +
    '- NEVER guess or invent illegible handwriting. If any word is unclear, explicitly state: "Unable to read clearly – please verify with your doctor or pharmacist."\n' +
    '- Keep explanations concise, structured, and easy to read.'

const callWithModelFallback = async (ai, preferredModel, contents, config) => {
    const candidateModels = [preferredModel, ...FALLBACK_ASSISTANT_MODELS.filter((m) => m !== preferredModel)]

    let lastError = null

    for (const model of candidateModels) {
        try {
            const generatePromise = ai.models.generateContent({ model, contents, config })
            const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => {
                    const timeoutErr = new Error(`Gemini API call timed out on model ${model}`)
                    timeoutErr.status = 504
                    reject(timeoutErr)
                }, 15000) // 15 second timeout
            })

            const response = await Promise.race([generatePromise, timeoutPromise])
            return { response, model }
        } catch (error) {
            lastError = error
            const raw = String(error?.message || '')
            const status = error?.status || error?.code

            // If 503 high demand, 504 timeout, 404 not found, or 429 quota, try next fallback model
            const canRetry =
                status === 503 ||
                status === 504 ||
                status === 404 ||
                status === 429 ||
                /UNAVAILABLE|timeout|NOT_FOUND|not found|overloaded|RESOURCE_EXHAUSTED/i.test(raw)

            if (!canRetry) {
                throw error
            }
            console.warn(`[Gemini Fallback] Model ${model} encountered error: ${raw}. Trying next model...`)
        }
    }

    throw lastError
}

/**
 * Multilingual Healthcare Guidance Chat with Multi-Turn & Prescription Context
 */
export const generateHealthcareGuidance = async ({
    message,
    suggestedSpecialities = [],
    preferredLanguage = 'auto',
    prescriptionContext = null,
    conversationHistory = []
}) => {
    const ai = getGeminiClient()
    if (!ai) {
        const err = new Error('Google Gemini AI is not configured. GEMINI_API_KEY is missing.')
        err.status = 503
        throw err
    }

    const preferredModel = resolveAssistantModel()

    // Build context
    let promptContext = ''

    if (preferredLanguage && preferredLanguage !== 'auto') {
        promptContext += `\n[User Language Preference: Respond in ${preferredLanguage}. If user requested Hinglish, write natural Latin script Hindi/English mix].`
    }

    if (suggestedSpecialities.length > 0) {
        promptContext += `\n[Clinic Specialities Available on Prescripto: ${suggestedSpecialities.join(', ')}].`
    }

    if (prescriptionContext && prescriptionContext.summary) {
        promptContext += `\n[Active Prescription in Context:\n${prescriptionContext.summary}\nMedicines: ${JSON.stringify(
            prescriptionContext.medicines || []
        )}]`
    }

    // Build contents array including prior turns if provided
    const contents = []

    if (Array.isArray(conversationHistory) && conversationHistory.length > 0) {
        // Take up to last 6 messages to stay lightweight
        const recent = conversationHistory.slice(-6)
        for (const msg of recent) {
            contents.push({
                role: msg.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: String(msg.content || msg.reply || '') }]
            })
        }
    }

    const userText = `${message}${promptContext ? `\n\n${promptContext}` : ''}`
    contents.push({
        role: 'user',
        parts: [{ text: userText }]
    })

    const { response, model } = await callWithModelFallback(ai, preferredModel, contents, {
        systemInstruction: SYSTEM_INSTRUCTION
    })

    const text = (response.text || '').trim()
    if (!text) {
        throw new Error('Gemini returned an empty response. Please try rephrasing.')
    }

    return { text, model }
}

/**
 * Multimodal Prescription Document & Image Analyzer
 */
export const analyzePrescriptionDocument = async ({
    buffer,
    mimetype,
    originalName = 'prescription',
    userLanguage = 'auto'
}) => {
    const ai = getGeminiClient()
    if (!ai) {
        const err = new Error('Google Gemini AI is not configured. GEMINI_API_KEY is missing.')
        err.status = 503
        throw err
    }

    const base64Data = buffer.toString('base64')

    const extractionInstruction =
        'You are an expert clinical document reader for Prescripto India. ' +
        'Examine this uploaded doctor prescription carefully. ' +
        'CRITICAL SAFETY INSTRUCTIONS:\n' +
        '1. Transcribe strictly what is legibly printed or written. Do NOT hallucinate, guess, or invent medicine names, dosages, or advice.\n' +
        '2. If handwriting is messy, faded, or ambiguous, mark the medicine with isUnclear: true and instructions: "Unable to read clearly – please confirm with your doctor or pharmacist".\n' +
        '3. Extract patient name, doctor name, clinic/hospital name, prescription date, medicines list, test recommendations, doctor advice, and unclear items.\n' +
        '4. Provide an empathetic, clear explanation of the prescription in the patient\'s requested language (' +
        (userLanguage || 'auto') +
        '). If Hinglish or Hindi, write an accessible explanation.\n' +
        '5. Always attach a clear safety disclaimer.'

    const promptText =
        'Extract all available medical details from this prescription document. Return strictly valid JSON conforming to the requested schema.'

    const contents = [
        {
            role: 'user',
            parts: [
                { text: promptText },
                {
                    inlineData: {
                        mimeType: mimetype,
                        data: base64Data
                    }
                }
            ]
        }
    ]

    const config = {
        systemInstruction: extractionInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
            type: Type.OBJECT,
            properties: {
                patientName: { type: Type.STRING, description: 'Patient name if visible, else empty' },
                doctorName: { type: Type.STRING, description: 'Doctor name if visible, else empty' },
                hospitalName: { type: Type.STRING, description: 'Clinic or hospital name if visible, else empty' },
                date: { type: Type.STRING, description: 'Prescription date if visible, else empty' },
                medicines: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            name: { type: Type.STRING, description: 'Brand or generic medicine name' },
                            strength: { type: Type.STRING, description: 'e.g. 500mg, 10mg, 5ml' },
                            dosage: { type: Type.STRING, description: 'e.g. 1 tablet, 1 puff, 2 drops' },
                            frequency: { type: Type.STRING, description: 'e.g. Once daily, Twice daily, 1-0-1, TDS' },
                            duration: { type: Type.STRING, description: 'e.g. 5 days, 1 week, 1 month' },
                            instructions: { type: Type.STRING, description: 'e.g. After food, Before breakfast, At bedtime' },
                            confidence: { type: Type.STRING, description: 'high, moderate, or unclear' },
                            isUnclear: { type: Type.BOOLEAN, description: 'True if handwriting is ambiguous or unreadable' }
                        },
                        required: ['name']
                    }
                },
                testsRecommended: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                },
                advice: { type: Type.STRING, description: 'Dietary or lifestyle advice written by doctor' },
                unclearItems: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Parts of the handwriting that could not be deciphered safely'
                },
                explanation: {
                    type: Type.STRING,
                    description: 'Clear, patient-friendly summary of the prescription in the patient language'
                },
                safetyDisclaimer: { type: Type.STRING }
            },
            required: ['medicines', 'explanation']
        }
    }

    const { response, model } = await callWithModelFallback(ai, 'gemini-2.5-flash', contents, config)

    const raw = (response.text || '').trim()
    if (!raw) {
        throw new Error('Gemini could not read details from this prescription.')
    }

    try {
        const parsed = JSON.parse(raw)
        return { ...parsed, modelUsed: model }
    } catch {
        // If JSON parsing has trailing markdown, clean it
        const clean = raw.replace(/^```json/i, '').replace(/```$/i, '').trim()
        const parsed = JSON.parse(clean)
        return { ...parsed, modelUsed: model }
    }
}

/**
 * Natural Language Healthcare Search Filters
 */
export const extractHealthcareSearchFilters = async (queryText) => {
    const ai = getGeminiClient()
    if (!ai) return null

    const model = resolveAssistantModel()
    const response = await ai.models.generateContent({
        model,
        contents: `Extract structured healthcare search filters from this Indian patient search query: "${queryText}"`,
        config: {
            systemInstruction:
                'Convert natural language hospital/doctor search queries in India into structured database search filters. ' +
                'Never invent names or locations not mentioned. Return empty strings for unmentioned fields and 0 when no distance radius is specified.',
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    intent: { type: Type.STRING, description: 'hospital, doctor, or both' },
                    state: { type: Type.STRING, description: 'Indian state or UT name if mentioned' },
                    city: { type: Type.STRING, description: 'Indian city or town if mentioned' },
                    district: { type: Type.STRING, description: 'District name if mentioned' },
                    pinCode: { type: Type.STRING, description: '6-digit Indian PIN code if mentioned' },
                    hospitalType: {
                        type: Type.STRING,
                        description:
                            'Government Hospital, Private Hospital, Multi-Specialty Hospital, Super-Specialty Hospital, Medical College Hospital, Clinic, etc.'
                    },
                    speciality: {
                        type: Type.STRING,
                        description:
                            'Normalized medical specialist e.g. Cardiologist, Dermatologist, Neurologist, Orthopedic Surgeon, Gynecologist, Pediatrician, ENT Specialist, General Physician'
                    },
                    radiusKm: { type: Type.NUMBER, description: 'Distance radius in km if specified, otherwise 0' },
                    onlyAcceptingAppointments: {
                        type: Type.BOOLEAN,
                        description: 'True if query mentions available now / accepting appointments / open today'
                    },
                    keywords: { type: Type.STRING, description: 'Specific hospital or doctor name if mentioned' }
                }
            }
        }
    })

    const raw = (response.text || '').trim()
    if (!raw) return null
    return JSON.parse(raw)
}

/**
 * Structured Educational Session Summary for AI Health Consultation
 */
export const generateEducationalSessionSummary = async ({
    chiefComplaint,
    messages,
    preferredLanguage = 'en'
}) => {
    const ai = getGeminiClient()
    const educationalDisclaimer =
        'This summary is AI-generated for educational and informational purposes only. It is NOT an official medical prescription or clinical diagnosis. Please consult a registered human medical practitioner for clinical evaluation and prescription.'

    const conversationTranscript = (messages || [])
        .map(m => `${m.role === 'user' ? 'Patient' : 'AI Assistant'}: ${m.content}`)
        .join('\n')

    if (!ai) {
        return {
            summaryText: `Patient reported: ${chiefComplaint || 'General health inquiry'}. Educational health discussion completed.`,
            possibleTopics: ['Health guidance', 'Symptom overview'],
            recommendedSpecialties: ['General Physician'],
            selfCareGuidance: ['Stay adequately hydrated', 'Get appropriate rest', 'Track symptom changes'],
            redFlags: ['High persistent fever', 'Difficulty breathing', 'Severe pain'],
            educationalDisclaimer,
            modelUsed: 'deterministic-fallback'
        }
    }

    try {
        const model = resolveAssistantModel()
        const prompt = `Based on the following AI health consultation conversation, generate a structured educational health summary.
Chief Complaint: ${chiefComplaint || 'Not specified'}
Language: ${preferredLanguage}
Transcript:
${conversationTranscript}

Provide a patient-friendly summary, topics discussed, recommended medical specialist types to consult in person, general self-care advice, and red flag warning signs that require emergency medical attention.`

        const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
                systemInstruction:
                    'You are an educational medical triage assistant summarizing an AI health discussion. ' +
                    'You must NEVER provide an official prescription, diagnose specific diseases, or pretend to be a human doctor. ' +
                    'Keep language empathetic, clear, and reassuring.',
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        summaryText: { type: Type.STRING, description: '2-4 sentence objective summary of symptoms and discussion' },
                        possibleTopics: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                            description: '2-5 topics or symptom categories discussed'
                        },
                        recommendedSpecialties: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                            description: '1-3 verified medical specialties the patient should consider seeing in person'
                        },
                        selfCareGuidance: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                            description: '2-5 safe, non-medicinal self-care and lifestyle tips (rest, hydration, warm salt water, etc.)'
                        },
                        redFlags: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                            description: '2-4 warning symptoms that require immediate emergency or in-person evaluation'
                        }
                    },
                    required: ['summaryText', 'possibleTopics', 'recommendedSpecialties', 'selfCareGuidance', 'redFlags']
                }
            }
        })

        const raw = (response.text || '').trim()
        if (!raw) throw new Error('Empty summary from Gemini')
        const parsed = JSON.parse(raw)
        return {
            ...parsed,
            educationalDisclaimer,
            modelUsed: model
        }
    } catch (err) {
        console.warn('generateEducationalSessionSummary error, using deterministic fallback:', err.message)
        return {
            summaryText: `Patient reported: ${chiefComplaint || 'Health inquiry'}. The AI Health Assistant provided educational guidance and specialist referral advice.`,
            possibleTopics: ['Health guidance', 'Symptom overview'],
            recommendedSpecialties: ['General Physician'],
            selfCareGuidance: ['Stay adequately hydrated', 'Get appropriate rest', 'Track symptom changes'],
            redFlags: ['Persistent fever', 'Difficulty breathing', 'Severe pain'],
            educationalDisclaimer,
            modelUsed: 'fallback'
        }
    }
}
