import mongoose from 'mongoose'

const doctorSalaryPayoutSchema = new mongoose.Schema(
    {
        doctorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'doctor',
            required: true
        },
        // Format: "YYYY-MM", e.g. "2026-12"
        month: {
            type: String,
            required: true,
            match: /^\d{4}-\d{2}$/
        },
        fixedMonthlySalary: {
            type: Number,
            default: 0,
            min: 0
        },
        totalConsultations: {
            type: Number,
            default: 0,
            min: 0
        },
        grossFeeCollected: {
            type: Number,
            default: 0,
            min: 0
        },
        adminCommissionPercent: {
            type: Number,
            default: 10,
            min: 0,
            max: 100
        },
        adminCommissionAmount: {
            type: Number,
            default: 0,
            min: 0
        },
        doctorFeeShare: {
            type: Number,
            default: 0,
            min: 0
        },
        // Amount actually paid to the doctor for this month (typically fixedMonthlySalary or doctorFeeShare)
        paidAmount: {
            type: Number,
            default: 0,
            min: 0
        },
        status: {
            type: String,
            enum: ['Pending', 'Paid'],
            default: 'Pending'
        },
        paidAt: {
            type: Date,
            default: null
        },
        paidBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            default: null
        },
        paymentMethod: {
            type: String,
            enum: ['Bank Transfer / NEFT', 'UPI', 'IMPS', 'Cheque', 'Cash', 'Other'],
            default: 'Bank Transfer / NEFT'
        },
        transactionRef: {
            type: String,
            default: '',
            trim: true,
            maxlength: 120
        },
        notes: {
            type: String,
            default: '',
            trim: true,
            maxlength: 500
        }
    },
    { timestamps: true }
)

doctorSalaryPayoutSchema.index({ doctorId: 1, month: 1 }, { unique: true })
doctorSalaryPayoutSchema.index({ month: 1, status: 1 })

const doctorSalaryPayoutModel =
    mongoose.models.doctorSalaryPayout ||
    mongoose.model('doctorSalaryPayout', doctorSalaryPayoutSchema)

export default doctorSalaryPayoutModel
