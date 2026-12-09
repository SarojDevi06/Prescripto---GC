import mongoose from 'mongoose'

const auditLogSchema = new mongoose.Schema(
    {
        actorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            default: null
        },
        actorEmail: {
            type: String,
            default: ''
        },
        action: {
            type: String,
            required: true,
            trim: true
        },
        targetType: {
            type: String,
            enum: ['hospital', 'doctor', 'specialty', 'import', 'system', 'query', 'staff', 'appointment', 'consultation'],
            required: true
        },
        targetId: {
            type: String,
            default: ''
        },
        targetName: {
            type: String,
            default: ''
        },
        summary: {
            type: String,
            required: true
        },
        details: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        }
    },
    {
        timestamps: true
    }
)

auditLogSchema.index({ createdAt: -1 })
auditLogSchema.index({ targetType: 1, createdAt: -1 })

const auditLogModel =
    mongoose.models.auditLog ||
    mongoose.model('auditLog', auditLogSchema)

export default auditLogModel
