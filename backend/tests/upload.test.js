import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { Readable } from 'node:stream'
import {
    getCloudinaryConfig,
    createCloudinarySignature,
    uploadImage
} from '../middleware/upload.js'

const makeMockRes = () => {
    const res = {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code
            return this
        },
        json(payload) {
            this.body = payload
            return this
        }
    }
    return res
}

const makeMultipartRequest = ({ buffer, filename, mimetype, fieldName = 'image', folder }) => {
    const boundary = '----PrescriptoTestBoundary12345'
    const header = Buffer.from(
        `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\n` +
        `Content-Type: ${mimetype}\r\n\r\n`
    )
    const footer = Buffer.from(`\r\n--${boundary}--\r\n`)
    const payload = Buffer.concat([header, buffer, footer])

    const req = Readable.from([payload])
    req.headers = {
        'content-type': `multipart/form-data; boundary=${boundary}`,
        'content-length': String(payload.length)
    }
    if (folder) {
        req.cloudinaryFolder = folder
    }
    return req
}

test('upload: getCloudinaryConfig detects unconfigured, partial, and complete settings', () => {
    const saved = {
        CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
        CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
        CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET
    }

    try {
        delete process.env.CLOUDINARY_CLOUD_NAME
        delete process.env.CLOUDINARY_API_KEY
        delete process.env.CLOUDINARY_API_SECRET
        let cfg = getCloudinaryConfig()
        assert.equal(cfg.configured, false)
        assert.equal(cfg.partiallyConfigured, false)

        process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud'
        cfg = getCloudinaryConfig()
        assert.equal(cfg.configured, false)
        assert.equal(cfg.partiallyConfigured, true)

        process.env.CLOUDINARY_API_KEY = 'key123'
        process.env.CLOUDINARY_API_SECRET = 'sec456'
        cfg = getCloudinaryConfig()
        assert.equal(cfg.configured, true)
        assert.equal(cfg.partiallyConfigured, false)
    } finally {
        Object.entries(saved).forEach(([k, v]) => {
            if (v === undefined) delete process.env[k]
            else process.env[k] = v
        })
    }
})

test('upload: createCloudinarySignature matches Cloudinary SHA-1 signing spec', () => {
    const sig = createCloudinarySignature({
        folder: 'prescripto/patients',
        timestamp: 1700000000,
        apiSecret: 'my_secret'
    })
    const expected = crypto
        .createHash('sha1')
        .update('folder=prescripto/patients&timestamp=1700000000my_secret')
        .digest('hex')

    assert.equal(sig, expected)
})

test('upload: uploadImage rejects partially configured Cloudinary with 503', () => {
    const saved = {
        CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
        CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
        CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET
    }

    try {
        process.env.CLOUDINARY_CLOUD_NAME = 'partial-only'
        delete process.env.CLOUDINARY_API_KEY
        delete process.env.CLOUDINARY_API_SECRET

        const req = {}
        const res = makeMockRes()
        let nextCalled = false
        uploadImage(req, res, () => { nextCalled = true })

        assert.equal(nextCalled, false)
        assert.equal(res.statusCode, 503)
        assert.equal(res.body.success, false)
        assert.match(res.body.message, /partially configured/i)
    } finally {
        Object.entries(saved).forEach(([k, v]) => {
            if (v === undefined) delete process.env[k]
            else process.env[k] = v
        })
    }
})

test('upload: uploadImage uploads patient image to Cloudinary when configured', async () => {
    const saved = {
        CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
        CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
        CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET
    }
    const originalFetch = globalThis.fetch

    try {
        process.env.CLOUDINARY_CLOUD_NAME = 'clinic-cloud'
        process.env.CLOUDINARY_API_KEY = 'key-abc'
        process.env.CLOUDINARY_API_SECRET = 'secret-xyz'

        let capturedUrl = ''
        let capturedFolder = ''
        globalThis.fetch = async (url, init) => {
            capturedUrl = url
            capturedFolder = init.body.get('folder')
            return new Response(
                JSON.stringify({
                    secure_url: 'https://res.cloudinary.com/clinic-cloud/image/upload/v1/prescripto/patients/avatar.png'
                }),
                { status: 200, headers: { 'Content-Type': 'application/json' } }
            )
        }

        const pngBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
        const req = makeMultipartRequest({
            buffer: pngBytes,
            filename: 'avatar.png',
            mimetype: 'image/png',
            folder: 'prescripto/patients'
        })
        const res = makeMockRes()

        await new Promise((resolve, reject) => {
            uploadImage(req, res, (err) => {
                if (err) reject(err)
                else resolve()
            })
        })

        assert.equal(
            capturedUrl,
            'https://api.cloudinary.com/v1_1/clinic-cloud/image/upload'
        )
        assert.equal(capturedFolder, 'prescripto/patients')
        assert.equal(
            req.imagePath,
            'https://res.cloudinary.com/clinic-cloud/image/upload/v1/prescripto/patients/avatar.png'
        )
        assert.equal(req.uploadProvider, 'cloudinary')
    } finally {
        globalThis.fetch = originalFetch
        Object.entries(saved).forEach(([k, v]) => {
            if (v === undefined) delete process.env[k]
            else process.env[k] = v
        })
    }
})
