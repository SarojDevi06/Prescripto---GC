import mongoose from 'mongoose'

const aiConsultationSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            required: true,
            index: true
        },
        sessionTitle: {
            type: String,
            default: 'AI Health Consultation'
        },
        status: {
            type: String,
            enum: ['Scheduled', 'Confirmed', 'In Progress', 'Completed', 'Cancelled', 'Failed'],
            default: 'Confirmed'
        },
        consultationType: {
            type: String,
            default: 'ai'
        },
        preferredLanguage: {
            type: String,
            default: 'en'
        },
        category: {
            type: String,
            default: 'General Health Guidance'
        },
        chiefComplaint: {
            type: String,
            default: ''
        },
        scheduledDate: {
            type: String,
            default: ''
        },
        scheduledTime: {
            type: String,
            default: ''
        },
        messages: [
            {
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
                    default: 'chat'
                },
                suggestions: [
                    {
                        speciality: String,
                        doctorCount: Number
                    }
                ],
                languageDetected: {
                    type: String,
                    default: ''
                },
                timestamp: {
                    type: Date,
                    default: Date.now
                }
            }
        ],
        sessionSummary: {
            summaryText: { type: String, default: '' },
            possibleTopics: [{ type: String }],
            recommendedSpecialties: [{ type: String }],
            selfCareGuidance: [{ type: String }],
            redFlags: [{ type: String }],
            educationalDisclaimer: {
                type: String,
                default: 'This summary is AI-generated for educational and informational purposes only. It is NOT an official medical prescription or clinical diagnosis. Please consult a registered human medical practitioner for clinical evaluation and prescription.'
            },
            generatedAt: { type: Date, default: null }
        },
        startedAt: {
            type: Date,
            default: Date.now
        },
        endedAt: {
            type: Date,
            default: null
        },
        durationMinutes: {
            type: Number,
            default: 0
        },
        isEducationalOnly: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
)

aiConsultationSchema.index({ userId: 1, createdAt: -1 })
aiConsultationSchema.index({ status: 1 })

const aiConsultationModel =
    mongoose.models.ai_consultation || mongoose.model('ai_consultation', aiConsultationSchema)

export default aiConsultationModel
