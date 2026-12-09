import mongoose from 'mongoose'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../.env') })

import doctorModel from '../models/doctorModel.js'

async function updateOnlineDoctorAvailability() {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('Connected to MongoDB Atlas')

    // Find all doctors with consultationModes.online.enabled === true
    const onlineDocs = await doctorModel.find({
        'consultationModes.online.enabled': true,
        'consultationModes.online.approvalStatus': 'approved'
    })
    console.log(`Found ${onlineDocs.length} approved online doctors`)

    // Comprehensive weekly schedule: Mon-Sat 09:00 - 22:00 (covers morning, afternoon, evening slots)
    const extendedAvailability = [1, 2, 3, 4, 5, 6].map(day => ({
        day,
        startTime: '09:00',
        endTime: '22:00'
    }))

    // We want a realistic mix:
    // ~7 doctors "online_now" (ready for instant video calls right now across diverse specialties)
    // ~9 doctors "available_today" (available for scheduled appointments today and this evening)
    const onlineNowSpecialties = new Set()

    for (let i = 0; i < onlineDocs.length; i++) {
        const doc = onlineDocs[i]
        
        // Pick 1 doctor per specialty to be online_now
        let targetLiveStatus = 'available_today'
        if (!onlineNowSpecialties.has(doc.speciality)) {
            targetLiveStatus = 'online_now'
            onlineNowSpecialties.add(doc.speciality)
        }

        const onlineFee = doc.consultationModes?.online?.fee || doc.fees || 500

        await doctorModel.findByIdAndUpdate(doc._id, {
            $set: {
                availability: extendedAvailability,
                liveAvailabilityStatus: targetLiveStatus,
                available: true,
                bookingStatus: 'accepting',
                verificationStatus: 'Verified',
                approvalStatus: 'approved',
                'consultationModes.online.enabled': true,
                'consultationModes.online.approvalStatus': 'approved',
                'consultationModes.online.fee': onlineFee,
                'consultationModes.online.availableDays': ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
                'consultationModes.online.availableSlots': ['09:00 - 13:00', '14:00 - 18:00', '18:00 - 22:00'],
                'consultationModes.online.slotDuration': 30,
                'consultationModes.online.instantConsultationEnabled': true,
                'consultationModes.online.instructions': 'Please join the video room with a working camera and microphone in a quiet room.',
                languages: doc.languages && doc.languages.length ? doc.languages : ['English', 'Hindi']
            }
        })
        console.log(`Updated ${doc.name} (${doc.speciality}): liveStatus=${targetLiveStatus}, fee=₹${onlineFee}`)
    }

    // Check counts
    const onlineNowCount = await doctorModel.countDocuments({
        'consultationModes.online.enabled': true,
        'consultationModes.online.approvalStatus': 'approved',
        liveAvailabilityStatus: 'online_now'
    })
    const availableTodayCount = await doctorModel.countDocuments({
        'consultationModes.online.enabled': true,
        'consultationModes.online.approvalStatus': 'approved',
        liveAvailabilityStatus: { $in: ['online_now', 'available_today'] }
    })
    console.log(`\nResults: ${onlineNowCount} online_now, ${availableTodayCount} available_today (out of ${onlineDocs.length})`)

    await mongoose.disconnect()
}

updateOnlineDoctorAvailability()
