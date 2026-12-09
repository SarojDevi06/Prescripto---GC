import mongoose from 'mongoose'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config({ path: path.join(__dirname, '../.env') })

async function checkAndEnable() {
    try {
        await mongoose.connect(process.env.MONGODB_URI)
        console.log('Connected to MongoDB Atlas')

        const Doctor = mongoose.model('doctor', new mongoose.Schema({}, { strict: false }))

        // Check current online approved count
        const onlineApproved = await Doctor.find({
            'consultationModes.online.enabled': true,
            'consultationModes.online.approvalStatus': 'approved'
        }).select('name speciality serviceType liveAvailabilityStatus')

        console.log('Currently online approved doctors count:', onlineApproved.length)
        onlineApproved.forEach(d => console.log(`- ${d.name} (${d.speciality}) [${d.liveAvailabilityStatus}]`))

        // Ensure key specialties have at least 2 verified genuine online doctors
        const specialties = ['General Physician', 'Gynecologist', 'Dermatologist', 'Pediatrician', 'Neurologist', 'Gastroenterologist', 'Cardiologist']
        
        for (const spec of specialties) {
            const countForSpec = await Doctor.countDocuments({
                speciality: spec,
                'consultationModes.online.enabled': true,
                'consultationModes.online.approvalStatus': 'approved'
            })
            console.log(`Specialty "${spec}" currently has ${countForSpec} online doctors`)

            if (countForSpec < 2) {
                const needed = 2 - countForSpec
                const candidates = await Doctor.find({
                    speciality: spec,
                    verificationStatus: 'Verified',
                    'consultationModes.online.approvalStatus': { $ne: 'approved' }
                }).limit(needed)

                console.log(`Found ${candidates.length} candidates to enable for ${spec}`)

                for (const doc of candidates) {
                    const onlineFee = doc.fees || 500
                    const updated = await Doctor.findByIdAndUpdate(doc._id, {
                        $set: {
                            'consultationModes.offline.enabled': true,
                            'consultationModes.offline.fee': doc.fees || 500,
                            'consultationModes.offline.allowPayAtClinic': true,
                            'consultationModes.online.enabled': true,
                            'consultationModes.online.approvalStatus': 'approved',
                            'consultationModes.online.approvedAt': new Date(),
                            'consultationModes.online.fee': onlineFee,
                            'consultationModes.online.availableDays': ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
                            'consultationModes.online.availableSlots': ['09:00 - 13:00', '14:00 - 18:00', '19:00 - 21:00'],
                            'consultationModes.online.slotDuration': 30,
                            'consultationModes.online.instantConsultationEnabled': true,
                            'consultationModes.online.instructions': 'Please ensure good lighting and stable internet connection during video consultation.',
                            liveAvailabilityStatus: 'available_today',
                            serviceType: 'both',
                            isOnlineOnly: false,
                            languages: doc.languages && doc.languages.length ? doc.languages : ['English', 'Hindi']
                        }
                    }, { new: true })
                    console.log(`Enabled online for ${updated.name} (${updated.speciality}) at ₹${onlineFee}`)
                }
            }
        }

        // Summary
        const totalOnlineNow = await Doctor.countDocuments({
            'consultationModes.online.enabled': true,
            'consultationModes.online.approvalStatus': 'approved'
        })
        console.log('Total online doctors after update:', totalOnlineNow)

        await mongoose.disconnect()
        console.log('Finished successfully.')
    } catch (err) {
        console.error('Error:', err)
        process.exit(1)
    }
}

checkAndEnable()
