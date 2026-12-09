// Seed script for Prescripto Development & Viva Demonstration.
// Creates verified sample hospitals and doctors. Safe and repeatable.
// Run with:  npm run seed:data (or node scripts/seed-data.js from backend)

import 'dotenv/config'
import mongoose from 'mongoose'
import { seedSampleCatalog } from '../utils/seedSampleData.js'

async function seedData() {
    if (!process.env.MONGODB_URI) {
        console.error('MONGODB_URI is not set. In embedded local dev mode, sample data is seeded automatically on server startup.')
        process.exit(1)
    }

    console.log('Connecting to MongoDB...')
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('Connected!')

    console.log('\n--- SEEDING HOSPITALS & DOCTORS ---')
    const result = await seedSampleCatalog({ onlyIfEmpty: false, log: true })

    console.log('\nSeed completed successfully!')
    console.log(`Total Hospitals: ${result.hospitals}`)
    console.log(`Total Doctors: ${result.doctors}`)
    await mongoose.disconnect()
}

seedData().catch((err) => {
    console.error('Seed error:', err)
    process.exit(1)
})
