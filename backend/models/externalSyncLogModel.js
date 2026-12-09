import mongoose from 'mongoose'

const externalSyncLogSchema = new mongoose.Schema(
    {
        source: {
            type: String,
            enum: ['abdm_hpr', 'nmc_nmr', 'osm', 'all'],
            required: true
        },
        queryParams: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },
        status: {
            type: String,
            enum: ['success', 'partial', 'credentials_required', 'error'],
            default: 'success'
        },
        fetchedCount: { type: Number, default: 0 },
        createdCount: { type: Number, default: 0 },
        updatedCount: { type: Number, default: 0 },
        duplicateSkippedCount: { type: Number, default: 0 },
        conflictCount: { type: Number, default: 0 },
        errorCode: { type: String, default: '' },
        errorMessage: { type: String, default: '' },
        durationMs: { type: Number, default: 0 },
        triggeredByAdminId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            default: null
        }
    },
    { timestamps: true }
)

externalSyncLogSchema.index({ createdAt: -1 })
externalSyncLogSchema.index({ source: 1, createdAt: -1 })

const externalSyncLogModel =
    mongoose.models.externalSyncLog ||
    mongoose.model('externalSyncLog', externalSyncLogSchema)

export default externalSyncLogModel
