import userModel from '../models/userModel.js'
import bcrypt from 'bcryptjs'
import generateToken from '../utils/generateToken.js'
import {
    cleanEmail,
    isValidEmail,
    isValidPassword,
    isValidPhone
} from '../utils/validators.js'
import { deleteLocalUpload } from '../middleware/upload.js'

const registerUser = async (req, res) => {

    try {

        const { name, password } = req.body || {}
        const email = cleanEmail(req.body?.email)

        // Check all fields
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please enter all required fields'
            })
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid email address'
            })
        }

        if (!isValidPassword(password)) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 8 characters'
            })
        }

        // Check if user already exists
        const existingUser = await userModel.findOne({ email })

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'User already exists'
            })
        }

        // Hash password
        const salt = await bcrypt.genSalt(10)
        const hashedPassword = await bcrypt.hash(password, salt)

        // Create new user (role is 'patient' by default)
        const user = await userModel.create({
            name: name.trim(),
            email,
            password: hashedPassword
        })

        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            userId: user._id
        })

    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'User already exists'
            })
        }

        console.error('Register user error:', error.message)

        res.status(500).json({
            success: false,
            message: 'Unable to register. Please try again'
        })
    }
}

const loginUser = async (req, res) => {

    try {

        const { password } = req.body || {}
        const email = cleanEmail(req.body?.email)

        // Check all fields
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please enter email and password'
            })
        }

        // Find user
        const user = await userModel.findOne({ email })

        // Same message for "no user" and "wrong password" so that
        // nobody can find out which emails are registered
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            })
        }

        // Compare password
        const isMatch = await bcrypt.compare(password, user.password)

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            })
        }

        if (user.role === 'admin') {
            return res.status(403).json({
                success: false,
                message: 'This is an administrator account. Please select the Admin tab above to sign in.'
            })
        }

        if (user.isBlocked) {
            return res.status(403).json({
                success: false,
                message: 'Your account is blocked. Please contact support'
            })
        }

        const token = generateToken(user._id, 'patient')

        res.json({
            success: true,
            message: 'Login successful',
            token
        })

    } catch (error) {

        console.log(error)

        res.status(500).json({
            success: false,
            message: 'Unable to login. Please try again'
        })
    }
}

const getProfile = async (req, res) => {

    try {

        const user = await userModel.findById(req.userId).select('-password')

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            })
        }

        if (user.isBlocked) {
            return res.status(403).json({
                success: false,
                message: 'Your account is blocked. Please contact support'
            })
        }

        res.json({
            success: true,
            user
        })

    } catch (error) {

        console.log(error)

        res.status(500).json({
            success: false,
            message: 'Unable to load profile'
        })
    }
}

const updateProfile = async (req, res) => {

    try {

        const { name, phone, address, gender, dob } = req.body || {}

        if (name !== undefined && !String(name).trim()) {
            return res.status(400).json({
                success: false,
                message: 'Name cannot be empty'
            })
        }

        if (phone && !isValidPhone(phone)) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid phone number (10 to 15 digits)'
            })
        }

        // Only these fields can be changed. Role and email cannot.
        const updates = {}

        if (name !== undefined) updates.name = String(name).trim()
        if (phone !== undefined) updates.phone = phone
        if (address !== undefined) updates.address = address
        if (gender !== undefined) updates.gender = gender
        if (dob !== undefined) updates.dob = dob

        await userModel.findByIdAndUpdate(req.userId, updates)

        res.json({
            success: true,
            message: 'Profile updated successfully'
        })

    } catch (error) {

        console.log(error)

        res.status(500).json({
            success: false,
            message: 'Unable to update profile'
        })
    }
}

// PUT /api/user/image  (multipart form, field name "image")
const updateProfileImage = async (req, res) => {

    try {

        const existingUser = await userModel.findById(req.userId).select('image')
        await userModel.findByIdAndUpdate(req.userId, { image: req.imagePath })

        if (existingUser?.image && existingUser.image !== req.imagePath) {
            deleteLocalUpload(existingUser.image)
        }

        res.json({
            success: true,
            message: 'Photo updated',
            image: req.imagePath,
            provider: req.uploadProvider || 'local'
        })

    } catch (error) {

        console.log(error)

        res.status(500).json({
            success: false,
            message: 'Unable to save the photo'
        })
    }
}

// DELETE /api/user/image
const removeProfileImage = async (req, res) => {

    try {

        const existingUser = await userModel.findById(req.userId).select('image')
        await userModel.findByIdAndUpdate(req.userId, { image: '' })

        if (existingUser?.image) {
            deleteLocalUpload(existingUser.image)
        }

        res.json({
            success: true,
            message: 'Profile photo removed',
            image: ''
        })

    } catch (error) {

        console.log(error)

        res.status(500).json({
            success: false,
            message: 'Unable to remove profile photo'
        })
    }
}

export { registerUser, loginUser, getProfile, updateProfile, updateProfileImage, removeProfileImage }
