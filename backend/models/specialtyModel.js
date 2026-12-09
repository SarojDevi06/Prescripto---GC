import mongoose from 'mongoose'

const specialtySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },
        category: {
            type: String,
            default: 'Clinical Specialty',
            trim: true
        },
        description: {
            type: String,
            default: ''
        },
        active: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
)

const specialtyModel =
    mongoose.models.specialty ||
    mongoose.model('specialty', specialtySchema)

export default specialtyModel
