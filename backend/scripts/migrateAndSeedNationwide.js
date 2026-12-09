import 'dotenv/config'
import mongoose from 'mongoose'
import hospitalModel from '../models/hospitalModel.js'
import doctorModel from '../models/doctorModel.js'
import { syncIndiaHealthcareCatalog, seedSampleCatalog } from '../utils/seedSampleData.js'

async function run() {
    try {
        console.log('[Migration] Connecting to MongoDB Atlas...')
        await mongoose.connect(process.env.MONGODB_URI)
        console.log('[Migration] Connected successfully.')

        console.log('[Migration] Running seedSampleCatalog and syncIndiaHealthcareCatalog...')
        const result = await seedSampleCatalog({ onlyIfEmpty: false, log: true })
        console.log('[Migration] Seed complete:', result)

        // Ensure all indexes
        console.log('[Migration] Rebuilding indexes...')
        await hospitalModel.syncIndexes()
        await doctorModel.syncIndexes()

        // Print city-by-city doctor and hospital distribution
        const targetCities = [
            'Sonipat', 'Gurugram', 'Gurgaon', 'Faridabad', 'Delhi', 'New Delhi',
            'Chandigarh', 'Shimla', 'Solan', 'Anandpur Sahib', 'Rupnagar',
            'Mumbai', 'Pune', 'Jaipur', 'Lucknow', 'Bengaluru', 'Chennai', 'Hyderabad', 'Kolkata'
        ]

        console.log('\n--- TARGET CITIES COVERAGE AUDIT ---')
        for (const city of targetCities) {
            const rx = new RegExp(`^${city}$`, 'i')
            const hospCount = await hospitalModel.countDocuments({
                $or: [{ city: rx }, { district: rx }]
            })
            const docCount = await doctorModel.countDocuments({
                $or: [{ city: rx }, { district: rx }]
            })
            console.log(`- ${city.padEnd(16)}: ${docCount} Verified Doctors | ${hospCount} Hospitals`)
        }

        const totalHospitals = await hospitalModel.countDocuments()
        const totalDoctors = await doctorModel.countDocuments()
        console.log(`\nTOTAL IN DATABASE: ${totalDoctors} Doctors, ${totalHospitals} Hospitals.`)

        await mongoose.disconnect()
        console.log('[Migration] Finished and disconnected.')
        process.exit(0)
    } catch (err) {
        console.error('[Migration] Error:', err)
        process.exit(1)
    }
}

run()
