import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema({
    role: {
        type: String,
        enum: ['user', 'assistant', 'system'],
        required: true
    },
    content: {
        type: String,
        required: true
    },
    type: {
        type: String,
        default: 'chat' // 'chat', 'emergency', 'speciality', 'help', 'prescription_analysis', 'error'
    },
    suggestions: [
        {
            speciality: String,
            doctorCount: Number
        }
    ],
    prescriptionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'patient_prescription',
        default: null
    },
    disclaimer: {
        type: String,
        default: ''
    },
    notice: {
        type: String,
        default: ''
    },
    languageDetected: {
        type: String,
        default: ''
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
})

const assistantChatSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            required: true,
            index: true
        },
        title: {
            type: String,
            default: 'Health Consultation'
        },
        preferredLanguage: {
            type: String,
            default: 'auto'
        },
        messages: [messageSchema],
        prescriptionContext: {
            prescriptionId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'patient_prescription',
                default: null
            },
            fileName: { type: String, default: '' },
            summary: { type: String, default: '' },
            medicines: { type: Array, default: [] }
        }
    },
    {
        timestamps: true
    }
)

assistantChatSchema.index({ userId: 1, updatedAt: -1 })

const assistantChatModel =
    mongoose.models.assistant_chat || mongoose.model('assistant_chat', assistantChatSchema)

export default assistantChatModel
