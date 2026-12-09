import multer from 'multer'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

// Local fallback folder when Cloudinary is not configured
export const uploadFolder = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'uploads')

fs.mkdirSync(uploadFolder, { recursive: true })

// Only these image types are accepted. The file extension comes from this list,
// never from the name the user gave the file.
const allowedTypes = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp'
}

export const getCloudinaryConfig = () => {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() || ''
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || ''
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || ''
    const setCount = [cloudName, apiKey, apiSecret].filter(Boolean).length

    return {
        cloudName,
        apiKey,
        apiSecret,
        configured: setCount === 3,
        partiallyConfigured: setCount > 0 && setCount < 3
    }
}

export const createCloudinarySignature = ({ folder = 'prescripto', timestamp, apiSecret }) => {
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`
    return crypto.createHash('sha1').update(paramsToSign).digest('hex')
}

export const deleteLocalUpload = (imagePath) => {
    if (!imagePath || typeof imagePath !== 'string' || !imagePath.startsWith('/uploads/')) {
        return
    }
    const filename = path.basename(imagePath)
    const fullPath = path.join(uploadFolder, filename)
    try {
        if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath)
        }
    } catch (error) {
        console.warn('Local upload cleanup error:', error.message)
    }
}

const uploadBuffer = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },   // 2 MB
    fileFilter: (req, file, callback) => {
        if (allowedTypes[file.mimetype]) {
            callback(null, true)
        } else {
            callback(new Error('Only JPG, PNG or WEBP images are allowed'))
        }
    }
})

const uploadToCloudinary = async (file, { cloudName, apiKey, apiSecret }, folder = 'prescripto') => {
    const timestamp = Math.floor(Date.now() / 1000)
    const signature = createCloudinarySignature({ folder, timestamp, apiSecret })

    const form = new FormData()
    form.append('file', `data:${file.mimetype};base64,${file.buffer.toString('base64')}`)
    form.append('api_key', apiKey)
    form.append('timestamp', String(timestamp))
    form.append('folder', folder)
    form.append('signature', signature)

    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
        method: 'POST',
        body: form
    })

    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.secure_url) {
        const reason = data?.error?.message || `Cloudinary responded with status ${response.status}`
        throw new Error(reason)
    }

    return data.secure_url
}

// Use in a route:  router.put('/image', authUser, uploadImage, controller)
// The image field name in the form must be "image". The saved path/URL is in req.imagePath.
export const uploadImage = (req, res, next) => {
    const cloudinaryConfig = getCloudinaryConfig()

    if (cloudinaryConfig.partiallyConfigured) {
        return res.status(503).json({
            success: false,
            message: 'Cloudinary image upload is partially configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET, or leave all three unset to use local storage.'
        })
    }

    uploadBuffer.single('image')(req, res, async (error) => {
        if (error) {
            const message = error.code === 'LIMIT_FILE_SIZE'
                ? 'Image must be smaller than 2 MB'
                : error.message

            return res.status(400).json({ success: false, message })
        }

        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Please choose an image' })
        }

        if (cloudinaryConfig.configured) {
            try {
                const folder = req.cloudinaryFolder || 'prescripto'
                req.imagePath = await uploadToCloudinary(req.file, cloudinaryConfig, folder)
                req.uploadProvider = 'cloudinary'
                return next()
            } catch (cloudError) {
                console.warn('[Upload] Cloudinary image upload failed, falling back to local disk storage:', cloudError.message)
                // Fall through to local storage fallback below so user experience is never blocked
            }
        }

        // Local disk storage fallback when Cloudinary is not configured or cloud upload fails
        try {
            const filename = crypto.randomUUID() + allowedTypes[req.file.mimetype]
            fs.writeFileSync(path.join(uploadFolder, filename), req.file.buffer)
            req.imagePath = `/uploads/${filename}`
            req.uploadProvider = 'local'
            return next()
        } catch (fsError) {
            console.error('Local image write error:', fsError)
            return res.status(500).json({ success: false, message: 'Failed to save uploaded image' })
        }
    })
}
