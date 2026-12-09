import mongoose from 'mongoose'

const medicineSchema = new mongoose.Schema({
    name: { type: String, default: '' },
    strength: { type: String, default: '' },
    dosage: { type: String, default: '' },
    frequency: { type: String, default: '' },
    duration: { type: String, default: '' },
    instructions: { type: String, default: '' }, // e.g. 'Before food', 'After food'
    confidence: { type: String, default: 'high' }, // 'high', 'moderate', 'unclear'
    isUnclear: { type: Boolean, default: false }
})

const patientPrescriptionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            required: true,
            index: true
        },
        doctorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'doctor',
            default: null,
            index: true
        },
        appointmentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'appointment',
            default: null
        },
        fileName: {
            type: String,
            default: 'digital_prescription.txt'
        },
        fileType: {
            type: String,
            default: 'application/json'
        },
        fileUrl: {
            type: String,
            default: ''
        },
        fileSize: {
            type: Number,
            default: 0
        },
        patientName: {
            type: String,
            default: ''
        },
        doctorName: {
            type: String,
            default: ''
        },
        doctorSpeciality: {
            type: String,
            default: ''
        },
        hospitalName: {
            type: String,
            default: ''
        },
        prescriptionDate: {
            type: String,
            default: ''
        },
        diagnosis: {
            type: String,
            default: ''
        },
        medicines: [medicineSchema],
        testsRecommended: [
            {
                type: String
            }
        ],
        advice: {
            type: String,
            default: ''
        },
        unclearItems: [
            {
                type: String
            }
        ],
        rawExtraction: {
            type: String,
            default: ''
        },
        safetyNotes: {
            type: String,
            default: 'Verified clinical prescription issued by authorized doctor.'
        },
        isVerifiedByPatient: {
            type: Boolean,
            default: false
        },
        source: {
            type: String,
            enum: ['doctor_issued', 'patient_upload', 'ai_assisted'],
            default: 'patient_upload'
        }
    },
    {
        timestamps: true
    }
)

patientPrescriptionSchema.index({ userId: 1, createdAt: -1 })
patientPrescriptionSchema.index({ appointmentId: 1 })

const patientPrescriptionModel =
    mongoose.models.patient_prescription ||
    mongoose.model('patient_prescription', patientPrescriptionSchema)

export default patientPrescriptionModel
