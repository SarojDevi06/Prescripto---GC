import mongoose from 'mongoose'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { seedSampleCatalog, ensureDevAdmin } from '../utils/seedSampleData.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const embeddedDataDir = path.resolve(__dirname, '../.mongodb-data')

let memoryServer = null
let dbReadyPromise = null
let dbMode = 'uninitialized'

const stopMemoryServer = async () => {
    if (!memoryServer) return
    const instance = memoryServer
    memoryServer = null
    try {
        await mongoose.disconnect().catch(() => {})
        await instance.stop()
    } catch {
        // ignore shutdown errors
    }
}

let shutdownHooksRegistered = false
const registerShutdownHooks = () => {
    if (shutdownHooksRegistered) return
    shutdownHooksRegistered = true

    const handleSignal = async (signal) => {
        await stopMemoryServer()
        process.exit(signal === 'SIGINT' ? 130 : 0)
    }

    process.once('SIGINT', () => handleSignal('SIGINT'))
    process.once('SIGTERM', () => handleSignal('SIGTERM'))
}

const startEmbeddedMongo = async () => {
    const { MongoMemoryServer } = await import('mongodb-memory-server')
    fs.mkdirSync(embeddedDataDir, { recursive: true })

    // Remove stale lock file if a prior dev process was terminated abruptly
    const lockFile = path.join(embeddedDataDir, 'mongod.lock')
    if (fs.existsSync(lockFile)) {
        try {
            fs.rmSync(lockFile, { force: true })
        } catch {
            // ignore
        }
    }

    try {
        memoryServer = await MongoMemoryServer.create({
            instance: {
                dbPath: embeddedDataDir,
                storageEngine: 'wiredTiger'
            }
        })
    } catch (persistError) {
        console.warn('[MongoDB] Persistent embedded instance failed, falling back to ephemeral instance:', persistError.message)
        memoryServer = await MongoMemoryServer.create()
    }

    registerShutdownHooks()
    return memoryServer.getUri()
}

let listenersRegistered = false
const registerConnectionListeners = () => {
    if (listenersRegistered) return
    listenersRegistered = true

    mongoose.connection.on('error', (err) => {
        console.warn('[MongoDB] Connection error:', err.message)
    })

    mongoose.connection.on('disconnected', () => {
        if (dbMode !== 'uninitialized') {
            console.warn('[MongoDB] Connection lost')
        }
    })
}

const connectDB = () => {
    if (dbReadyPromise && dbMode !== 'offline') return dbReadyPromise

    registerConnectionListeners()

    dbReadyPromise = (async () => {
        mongoose.set('bufferCommands', false)

        const externalUri = process.env.MONGODB_URI?.trim()
        if (externalUri) {
            try {
                await mongoose.connect(externalUri, { serverSelectionTimeoutMS: 5000 })
                dbMode = 'external'
                console.log('MongoDB connected successfully')

                const seedResult = await seedSampleCatalog({ onlyIfEmpty: true, log: false })
                if (seedResult.seeded) {
                    console.log(`[MongoDB] Seeded ${seedResult.hospitals} hospitals and ${seedResult.doctors} doctors`)
                }
                if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
                    await ensureDevAdmin()
                }
                return
            } catch (error) {
                console.warn('[MongoDB] Configured MONGODB_URI is unreachable:', error.message)
                await mongoose.disconnect().catch(() => {})
            }
        }

        // Fallback when MONGODB_URI is unset or unreachable: boot embedded local MongoDB
        try {
            const localUri = await startEmbeddedMongo()
            await mongoose.connect(localUri, {
                dbName: 'prescripto',
                serverSelectionTimeoutMS: 10000
            })
            dbMode = 'embedded-local'
            console.log('[MongoDB] Connected to embedded local MongoDB instance (prescripto)')

            const seedResult = await seedSampleCatalog({ onlyIfEmpty: true, log: false })
            if (seedResult.seeded) {
                console.log(`[MongoDB] Seeded ${seedResult.hospitals} hospitals and ${seedResult.doctors} doctors`)
            }
            await ensureDevAdmin()
        } catch (error) {
            dbMode = 'offline'
            console.warn('[MongoDB] Embedded local MongoDB failed to start:', error.message)
        }
    })()

    return dbReadyPromise
}

export const waitForDB = async () => {
    if (mongoose.connection.readyState === 1) return
    if (!dbReadyPromise) {
        connectDB()
    }
    if (dbReadyPromise) {
        await Promise.race([
            dbReadyPromise,
            new Promise((resolve) => setTimeout(resolve, 25000))
        ])
    }
}

export const getDbMode = () => dbMode

export default connectDB