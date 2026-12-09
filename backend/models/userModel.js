import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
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

    image: {
        type: String,
        default: ''
    },

    address: {
        type: Object,
        default: {
            line1: '',
            line2: ''
        }
    },

    gender: {
        type: String,
        default: 'Not Selected'
    },

    dob: {
        type: String,
        default: ''
    },

    phone: {
        type: String,
        default: '0000000000'
    },

    // The admin can block a patient. Blocked patients cannot login or book.
    isBlocked: {
        type: Boolean,
        default: false
    },

    // 'patient' for normal users, 'admin' for the admin account
    role: {
        type: String,
        enum: ['patient', 'admin'],
        default: 'patient'
    }
})

const userModel = mongoose.models.user || mongoose.model('user', userSchema)

export default userModel