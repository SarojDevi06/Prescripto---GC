import express from 'express'
import {
    registerUser,
    loginUser,
    getProfile,
    updateProfile,
    updateProfileImage,
    removeProfileImage
} from '../controllers/userController.js'

import authUser from '../middleware/authUser.js'
import { uploadImage } from '../middleware/upload.js'
import { loginLimiter } from '../middleware/rateLimiter.js'

const userRouter = express.Router()

const setPatientImageFolder = (req, res, next) => {
    req.cloudinaryFolder = 'prescripto/patients'
    next()
}

userRouter.post('/register', loginLimiter, registerUser)

userRouter.post('/login', loginLimiter, loginUser)

userRouter.get('/profile', authUser, getProfile)

userRouter.put('/update-profile', authUser, updateProfile)

userRouter.put('/image', authUser, setPatientImageFolder, uploadImage, updateProfileImage)

userRouter.post('/image', authUser, setPatientImageFolder, uploadImage, updateProfileImage)

userRouter.delete('/image', authUser, removeProfileImage)

export default userRouter
