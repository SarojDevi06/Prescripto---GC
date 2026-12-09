import multer from 'multer'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { getCloudinaryConfig } from './upload.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Dedicated secure prescriptions upload directory
export const prescriptionFolder = path.join(__dirname, '..', 'uploads', 'prescriptions')
fs.mkdirSync(prescriptionFolder, { recursive: true })

const allowedMimeTypes = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'application/pdf': '.pdf'
}

const memoryStorage = multer.memoryStorage()

const prescriptionMulter = multer({
    storage: memoryStorage,
    limits: {
        fileSize: 10 * 1024 * 1024 // 10 MB maximum
    },
    fileFilter: (req, file, callback) => {
        if (allowedMimeTypes[file.mimetype]) {
            callback(null, true)
        } else {
            callback(
                new Error(
                    'Invalid file type. Only JPG, PNG, WEBP images and PDF documents are allowed for prescriptions.'
                )
            )
        }
    }
})

export const uploadPrescriptionFile = (req, res, next) => {
    prescriptionMulter.single('prescription')(req, res, async (err) => {
        if (err) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({
                    success: false,
                    message: 'Prescription file is too large. Maximum file size allowed is 10 MB.'
                })
            }
            return res.status(400).json({
                success: false,
                message: err.message || 'Error uploading prescription file.'
            })
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No prescription file provided. Please select an image or PDF.'
            })
        }

        try {
            const ext = allowedMimeTypes[req.file.mimetype] || '.bin'
            const randomHex = crypto.randomBytes(12).toString('hex')
            const uniqueFilename = `rx_${Date.now()}_${randomHex}${ext}`

            // Try Cloudinary if configured and image
            const cloudinaryConfig = getCloudinaryConfig()
            if (cloudinaryConfig.configured && req.file.mimetype.startsWith('image/')) {
                try {
                    const timestamp = Math.floor(Date.now() / 1000)
                    const signature = crypto
                        .createHash('sha1')
                        .update(`folder=prescripto/prescriptions&timestamp=${timestamp}${cloudinaryConfig.apiSecret}`)
                        .digest('hex')

                    const form = new FormData()
                    form.append('file', `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`)
                    form.append('api_key', cloudinaryConfig.apiKey)
                    form.append('timestamp', String(timestamp))
                    form.append('folder', 'prescripto/prescriptions')
                    form.append('signature', signature)

                    const cloudRes = await fetch(
                        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryConfig.cloudName)}/image/upload`,
                        { method: 'POST', body: form }
                    )
                    const cloudData = await cloudRes.json().catch(() => ({}))
                    if (cloudRes.ok && cloudData.secure_url) {
                        req.fileUrl = cloudData.secure_url
                        req.savedFileName = uniqueFilename
                        req.savedFilePath = null
                        return next()
                    }
                } catch (cloudErr) {
                    console.warn('Prescription Cloudinary upload fallback to local storage:', cloudErr.message)
                }
            }

            // Local filesystem storage fallback
            const localFilePath = path.join(prescriptionFolder, uniqueFilename)
            fs.writeFileSync(localFilePath, req.file.buffer)

            req.fileUrl = `/uploads/prescriptions/${uniqueFilename}`
            req.savedFileName = uniqueFilename
            req.savedFilePath = localFilePath

            next()
        } catch (storageError) {
            console.error('Prescription file save error:', storageError)
            return res.status(500).json({
                success: false,
                message: 'Failed to securely store the uploaded prescription.'
            })
        }
    })
}
