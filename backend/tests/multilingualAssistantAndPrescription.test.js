import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import 'dotenv/config'

import { detectLanguage, getAssistantReply, DISCLAIMERS } from '../utils/assistantRules.js'
import {
    getAssistantStatus,
    chat,
    savePatientPrescription,
    getPatientPrescriptions,
    deletePatientPrescription,
    getChatConversations,
    getChatConversation,
    deleteChatConversation
} from '../controllers/assistantController.js'
import patientPrescriptionModel from '../models/patientPrescriptionModel.js'
import assistantChatModel from '../models/assistantChatModel.js'
import userModel from '../models/userModel.js'

let isDbConnected = false

before(async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 2500 })
        isDbConnected = mongoose.connection.readyState === 1
    } catch {
        isDbConnected = false
    }
})

after(async () => {
    if (isDbConnected) {
        await mongoose.disconnect()
    }
})

const createMockReqRes = ({ body = {}, params = {}, query = {}, headers = {}, userId = null } = {}) => {
    let statusCode = 200
    let jsonResponse = null

    const req = {
        body,
        params,
        query,
        headers,
        userId
    }

    const res = {
        status(code) {
            statusCode = code
            return this
        },
        json(data) {
            jsonResponse = data
            return this
        }
    }

    return { req, res, getStatus: () => statusCode, getJson: () => jsonResponse }
}

test('1. MULTILINGUAL: Language auto-detection engine', () => {
    assert.equal(detectLanguage('I have had severe headache for two days'), 'en')
    assert.equal(detectLanguage('मुझे दो दिन से सिरदर्द और तेज बुखार है'), 'hi')
    assert.equal(detectLanguage('Mujhe pichle do din se headache aur sar dard ho raha hai'), 'hinglish')
    assert.equal(detectLanguage('ਮੈਨੂੰ ਦੋ ਦਿਨਾਂ ਤੋਂ ਸਿਰ ਦਰਦ ਅਤੇ ਬੁਖਾਰ ਹੈ'), 'pa')
    assert.equal(detectLanguage('আমার তীব্র মাথা ব্যথা এবং জ্বর হচ্ছে'), 'bn')
    assert.equal(detectLanguage('எனக்கு தலைவலி மற்றும் காய்ச்சல் உள்ளது'), 'ta')
    assert.equal(detectLanguage('నాకు తలనొప్పి మరియు జ్వరం ఉంది'), 'te')
    assert.equal(detectLanguage('मला दोन दिवसांपासून डोकेदुखी आणि ताप आहे'), 'hi') // Devanagari script mapped cleanly
})

test('2. MULTILINGUAL & EMERGENCY: Emergency triage across English, Hindi, Hinglish, Punjabi', () => {
    // English Emergency
    const engEmergency = getAssistantReply('I have severe chest pain and difficulty breathing')
    assert.equal(engEmergency.type, 'emergency')
    assert.ok(engEmergency.reply.includes('112') || engEmergency.reply.includes('emergency'))

    // Hinglish Emergency
    const hingEmergency = getAssistantReply('Mere seene me bahut tez dard ho raha hai aur saans nahi aa rahi')
    assert.equal(hingEmergency.type, 'emergency')
    assert.ok(hingEmergency.reply.includes('112') || hingEmergency.reply.includes('Emergency'))

    // Hindi Emergency
    const hiEmergency = getAssistantReply('मेरी छाती में बहुत तेज दर्द है और सांस लेने में तकलीफ हो रही है')
    assert.equal(hiEmergency.type, 'emergency')
    assert.ok(hiEmergency.reply.includes('112') || hiEmergency.reply.includes('इमरजेंसी'))

    // Punjabi Emergency
    const paEmergency = getAssistantReply('ਮੇਰੀ ਛਾਤੀ ਵਿੱਚ ਦਰਦ ਹੈ ਅਤੇ ਸਾਹ ਲੈਣ ਚ ਤਕਲੀਫ ਹੈ')
    assert.equal(paEmergency.type, 'emergency')
    assert.ok(paEmergency.reply.includes('112') || paEmergency.reply.includes('ਐਮਰਜੈਂਸੀ'))
})

test('3. MULTILINGUAL SYMPTOMS: Correct clinic specialist triage in Hinglish and Hindi', () => {
    // Hinglish skin itch -> Dermatologist
    const skinRes = getAssistantReply('Mujhe chamdi me khujli aur daane ho gaye hain')
    assert.equal(skinRes.type, 'speciality')
    assert.ok(skinRes.specialities.includes('Dermatologist'))

    // Hindi stomach pain -> Gastroenterologist
    const stomachRes = getAssistantReply('मुझे पेट दर्द, गैस और उल्टी की समस्या है')
    assert.equal(stomachRes.type, 'speciality')
    assert.ok(stomachRes.specialities.includes('Gastroenterologist'))

    // Hinglish joint pain -> Orthopedic
    const boneRes = getAssistantReply('Mere ghutne aur haddi me dard ho raha hai')
    assert.equal(boneRes.type, 'speciality')
    assert.ok(boneRes.specialities.includes('Orthopedic'))
})

test('4. ASSISTANT STATUS API: Reports features and supported Indian languages', () => {
    const { req, res, getStatus, getJson } = createMockReqRes()
    getAssistantStatus(req, res)

    assert.equal(getStatus(), 200)
    const json = getJson()
    assert.equal(json.success, true)
    assert.ok(Array.isArray(json.supportedLanguages))
    assert.ok(json.supportedLanguages.some((l) => l.code === 'hi'))
    assert.ok(json.supportedLanguages.some((l) => l.code === 'hinglish'))
    assert.ok(json.supportedLanguages.some((l) => l.code === 'pa'))
    assert.equal(json.features.multilingual, true)
    assert.equal(json.features.prescriptionUpload, true)
    assert.equal(json.features.speechToText, true)
    assert.equal(json.features.textToSpeech, true)
    assert.equal(json.features.voiceConversation, true)
})

test('5. CHAT CONTROLLER: Multi-turn and prescription context support', async () => {
    // Basic chat with Hinglish input
    const { req, res, getStatus, getJson } = createMockReqRes({
        body: {
            message: 'Mujhe pichle do din se sar dard ho raha hai',
            language: 'hinglish',
            prescriptionContext: {
                fileName: 'sample_rx.jpg',
                summary: 'Prescription for Fever and Headache with Paracetamol 500mg',
                medicines: [{ name: 'Paracetamol', strength: '500mg', instructions: 'After food' }]
            }
        }
    })

    await chat(req, res)
    assert.equal(getStatus(), 200)
    const json = getJson()
    assert.equal(json.success, true)
    assert.ok(json.reply)
    assert.ok(json.disclaimer)
})

test('6. PATIENT ISOLATION & RBAC: Prescription and Chat security across patients', async () => {
    if (!isDbConnected) {
        console.log('# [Sandbox] DB offline, skipping live DB isolation test')
        return
    }

    const patientAId = new mongoose.Types.ObjectId()
    const patientBId = new mongoose.Types.ObjectId()

    // 1. Patient A saves a prescription
    const { req: saveReq, res: saveRes, getStatus: saveStatus, getJson: saveJson } = createMockReqRes({
        userId: patientAId.toString(),
        body: {
            fileName: 'rx_patient_a.jpg',
            fileType: 'image/jpeg',
            fileUrl: '/uploads/prescriptions/rx_test_123.jpg',
            fileSize: 102400,
            patientName: 'Test Patient A',
            doctorName: 'Dr. Neha Sen',
            hospitalName: 'Civil Hospital',
            prescriptionDate: '2026-11-27',
            medicines: [{ name: 'Amoxicillin', strength: '500mg', dosage: '1 cap', frequency: 'TDS', duration: '5 days' }],
            testsRecommended: ['CBC'],
            advice: 'Drink warm water'
        }
    })

    await savePatientPrescription(saveReq, saveRes)
    assert.equal(saveStatus(), 200)
    const savedRx = saveJson().prescription
    assert.ok(savedRx._id)
    assert.equal(savedRx.patientName, 'Test Patient A')

    // 2. Patient B tries to get prescriptions -> should NOT include Patient A's prescription
    const { req: getBReq, res: getBRes, getJson: getBJson } = createMockReqRes({
        userId: patientBId.toString()
    })
    await getPatientPrescriptions(getBReq, getBRes)
    const bList = getBJson().prescriptions
    assert.ok(!bList.some((p) => p._id.toString() === savedRx._id.toString()), 'Data leak: Patient B saw Patient A prescription!')

    // 3. Patient B tries to delete Patient A's prescription -> should return 404 / access denied
    const { req: delBReq, res: delBRes, getStatus: delBStatus } = createMockReqRes({
        userId: patientBId.toString(),
        params: { id: savedRx._id.toString() }
    })
    await deletePatientPrescription(delBReq, delBRes)
    assert.equal(delBStatus(), 404, 'Security failure: Patient B deleted Patient A prescription!')

    // 4. Patient A deletes their own prescription -> succeeds
    const { req: delAReq, res: delARes, getStatus: delAStatus } = createMockReqRes({
        userId: patientAId.toString(),
        params: { id: savedRx._id.toString() }
    })
    await deletePatientPrescription(delAReq, delARes)
    assert.equal(delAStatus(), 200)

    // Cleanup any test documents
    await patientPrescriptionModel.deleteMany({ userId: { $in: [patientAId, patientBId] } })
    await assistantChatModel.deleteMany({ userId: { $in: [patientAId, patientBId] } })
})
