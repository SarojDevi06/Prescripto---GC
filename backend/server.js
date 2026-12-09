import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import connectDB, { waitForDB, getDbMode } from './config/mongodb.js'
import userRouter from './routes/userRoute.js'
import doctorRouter from './routes/doctorRoute.js'
import appointmentRouter from './routes/appointmentRoute.js'
import contactRouter from './routes/contactRoute.js'
import adminRouter from './routes/adminRoute.js'
import hospitalRouter from './routes/hospitalRoute.js'
import notificationRouter from './routes/notificationRoute.js'
import paymentRouter from './routes/paymentRoute.js'
import assistantRouter from './routes/assistantRoute.js'
import publicRouter from './routes/publicRoute.js'
import staffRouter from './routes/staffRoute.js'
import queryRouter from './routes/queryRoute.js'
import { uploadFolder } from './middleware/upload.js'
import { startAppointmentReminderJob, getReminderJobStatus } from './jobs/appointmentReminderJob.js'
import { startAppointmentAttendanceJob, getAttendanceJobStatus } from './jobs/appointmentAttendanceJob.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config()
dotenv.config({ path: path.join(__dirname, '.env') })
dotenv.config({ path: path.join(__dirname, '../.env') })

if (!process.env.JWT_SECRET?.trim()) {
    process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex')
    console.warn('[Security] JWT_SECRET is not configured — generated a temporary per-process secret. Set JWT_SECRET in .env for persistent login sessions.')
}

const app = express()
app.set('trust proxy', 1)

// Connect MongoDB (non-blocking; fails fast if offline)
connectDB()

// Middleware
// Allow embedding inside AI Studio preview iframe and loading frontend assets
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: false,
    contentSecurityPolicy: false,
    frameguard: false
}))

// CORS configuration
const allowedOrigins = [
    process.env.CLIENT_URL,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5174',
    'http://localhost:3000',
    'http://127.0.0.1:3000'
].filter(Boolean)

const isTrustedOrigin = (origin) => {
    if (!origin) return true
    if (allowedOrigins.includes(origin)) return true
    if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true
    if (/^https:\/\/[a-z0-9.-]+\.run\.app$/i.test(origin)) return true
    return false
}

app.use(cors({
    origin: (origin, callback) => {
        if (isTrustedOrigin(origin)) {
            return callback(null, true)
        }
        return callback(new Error('Origin not allowed by CORS'))
    },
    credentials: true
}))

app.use(express.json({ limit: '1mb' }))

// Health check endpoint (reports server and database connection state)
app.get('/api/health', async (req, res) => {
    await waitForDB()
    const dbConnected = mongoose.connection.readyState === 1
    res.status(dbConnected ? 200 : 503).json({
        success: dbConnected,
        server: 'running',
        database: dbConnected ? 'connected' : 'disconnected',
        mode: getDbMode(),
        reminderJob: getReminderJobStatus(),
        attendanceJob: getAttendanceJobStatus(),
        timestamp: new Date().toISOString()
    })
})

// Fail fast with an honest 503 error on database-backed routes when MongoDB is unavailable
app.use('/api', async (req, res, next) => {
    if (
        req.path === '/health' ||
        req.path === '/payment/status' ||
        req.path === '/assistant/chat' ||
        req.path === '/assistant/status'
    ) {
        return next()
    }

    await waitForDB()

    if (mongoose.connection.readyState === 1) {
        return next()
    }

    return res.status(503).json({
        success: false,
        code: 'DB_OFFLINE',
        message: 'Database is currently unavailable. Please configure MONGODB_URI and ensure MongoDB is running.'
    })
})

// Routes
app.use('/api/user', userRouter)
app.use('/api/doctor', doctorRouter)
app.use('/api/appointment', appointmentRouter)
app.use('/api/contact', contactRouter)
app.use('/api/admin', adminRouter)
app.use('/api/hospital', hospitalRouter)
app.use('/api/notification', notificationRouter)
app.use('/api/payment', paymentRouter)
app.use('/api/assistant', assistantRouter)
app.use('/api/public', publicRouter)
app.use('/api/staff', staffRouter)
app.use('/api/query', queryRouter)
app.use('/api/queries', queryRouter)

// Uploaded photos (doctor and patient images)
app.use('/uploads', express.static(uploadFolder))

// Serve built React frontend
const frontendDist = path.resolve(__dirname, '../frontend/dist')

if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist))

    app.use((req, res, next) => {
        if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/uploads')) {
            return res.sendFile(path.join(frontendDist, 'index.html'))
        }
        next()
    })
} else {
    app.get('/', (req, res) => {
        res.send('Doctor Appointment Backend is running')
    })
}

// Unknown API route
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found'
    })
})

// Database offline error fallback + unhandled error handler
app.use((error, req, res, next) => {
    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({
            success: false,
            message: 'Invalid JSON in request body'
        })
    }

    if (
        error.name === 'MongooseError' ||
        error.name === 'MongoNetworkError' ||
        (error.message && error.message.includes('buffering timed out'))
    ) {
        return res.status(503).json({
            success: false,
            code: 'DB_OFFLINE',
            message: 'Database service is temporarily unavailable'
        })
    }

    console.log(error)

    res.status(500).json({
        success: false,
        message: 'Something went wrong on the server'
    })
})

const PORT = Number(process.env.PORT) || 3000

const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`)
    startAppointmentReminderJob()
    startAppointmentAttendanceJob()
})

// Keep upstream sockets open longer than reverse proxy keep-alive timeouts (nginx/Cloud Run/Vite)
// to avoid transient ECONNRESET / 502 Bad Gateway responses under concurrent requests.
server.keepAliveTimeout = 65000
server.headersTimeout = 66000

server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
        console.error(`[Server] Port ${PORT} is already in use. Stop the existing process or set PORT in .env.`)
    } else {
        console.error('[Server] Startup error:', error.message)
    }
    process.exit(1)
})
