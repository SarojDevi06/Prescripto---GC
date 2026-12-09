import 'dotenv/config'
import mongoose from 'mongoose'
import doctorModel from '../models/doctorModel.js'

async function check() {
    await mongoose.connect(process.env.MONGODB_URI)
    const distinct = await doctorModel.distinct('speciality')
    console.log('Distinct specialities in DB:', distinct)

    for (const spec of distinct) {
        const count = await doctorModel.countDocuments({ speciality: spec, available: true })
        console.log(`- "${spec}": ${count} doctors`)
    }

    await mongoose.disconnect()
}

check().catch(console.error)
