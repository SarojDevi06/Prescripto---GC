import mongoose from 'mongoose'
import { STAFF_ROLES, QUERY_DEPARTMENTS } from '../utils/queryHelpers.js'

const staffSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        password: {
            type: String,
            required: true
        },
        phone: {
            type: String,
            default: ''
        },
        role: {
            type: String,
            enum: STAFF_ROLES,
            required: true
        },
        department: {
            type: String,
            enum: QUERY_DEPARTMENTS,
            required: true
        },
        isActive: {
            type: Boolean,
            default: true
        },
        mustChangePassword: {
            type: Boolean,
            default: false
        },
        permissions: {
            type: [String],
            default: [
                'view_queries',
                'reply_queries',
                'update_status',
                'add_notes',
                'escalate_queries'
            ]
        },
        assignedQueriesCount: {
            type: Number,
            default: 0
        },
        resolvedQueriesCount: {
            type: Number,
            default: 0
        },
        lastLogin: {
            type: Date,
            default: null
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            default: null
        }
    },
    {
        timestamps: true
    }
)

staffSchema.index({ email: 1 }, { unique: true })
staffSchema.index({ department: 1, isActive: 1 })
staffSchema.index({ role: 1, isActive: 1 })

const staffModel = mongoose.models.staff || mongoose.model('staff', staffSchema)

export default staffModel
