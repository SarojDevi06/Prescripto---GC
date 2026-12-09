import mongoose from 'mongoose'

const doctorClaimSchema = new mongoose.Schema(
    {
        type: {
            type: String,
            enum: ['invitation', 'claim'],
            required: true
        },
        doctorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'doctor',
            required: true
        },
        requestedByUserId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            default: null
        },
        requestedByRole: {
            type: String,
            enum: ['patient', 'admin', 'doctor', 'visitor'],
            default: 'patient'
        },
        requesterNote: {
            type: String,
            default: '',
            maxlength: 500
        },

        // Identity & credential confirmation submitted by claiming doctor
        submittedName: { type: String, default: '', trim: true },
        submittedEmail: { type: String, default: '', lowercase: true, trim: true },
        submittedPhone: { type: String, default: '', trim: true },
        passwordHash: { type: String, default: '' },
        submittedRegistrationNumber: { type: String, default: '', trim: true },
        submittedMedicalCouncil: { type: String, default: '', trim: true },
        submittedDegree: { type: String, default: '', trim: true },
        submittedHprId: { type: String, default: '', trim: true },
        submittedSpeciality: { type: String, default: '', trim: true },
        serviceType: {
            type: String,
            enum: ['online_only', 'offline_only', 'both'],
            default: 'both'
        },
        fees: { type: Number, default: 500 },
        languages: { type: [String], default: ['English', 'Hindi'] },

        // Explicit consents required before profile activation
        consentDisplayProfile: { type: Boolean, default: false },
        consentAcceptAppointments: { type: Boolean, default: false },
        consentOnlineConsultations: { type: Boolean, default: false },
        termsAccepted: { type: Boolean, default: false },
        consentTimestamp: { type: Date, default: null },

        status: {
            type: String,
            enum: ['pending', 'approved', 'rejected'],
            default: 'pending'
        },
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            default: null
        },
        reviewedAt: {
            type: Date,
            default: null
        },
        reviewNote: {
            type: String,
            default: '',
            maxlength: 500
        }
    },
    { timestamps: true }
)

doctorClaimSchema.index({ doctorId: 1, type: 1, status: 1 })
doctorClaimSchema.index({ status: 1, createdAt: -1 })

const doctorClaimModel =
    mongoose.models.doctorClaim ||
    mongoose.model('doctorClaim', doctorClaimSchema)

export default doctorClaimModel
