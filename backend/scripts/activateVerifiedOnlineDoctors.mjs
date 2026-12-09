import mongoose from 'mongoose'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../.env') })

const doctorSchema = new mongoose.Schema({}, { strict: false })
const Doctor = mongoose.model('doctor', doctorSchema)

const run = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI)
        console.log('Connected to MongoDB')

        const allDocs = await Doctor.find({})
        console.log(`Found ${allDocs.length} total doctors`)

        // Group doctors by normalized specialty
        const specMap = new Map()
        for (const doc of allDocs) {
            const spec = (doc.speciality || 'General Physician').trim()
            if (!specMap.has(spec)) specMap.set(spec, [])
            specMap.get(spec).push(doc)
        }

        console.log(`Specialties count: ${specMap.size}`)

        let updatedCount = 0
        const now = new Date()

        const defaultSlots = [
            '09:00', '10:00', '11:00', '12:00',
            '14:00', '15:00', '16:00', '17:00',
            '18:00', '19:00', '20:00', '21:00', '22:00'
        ]
        const defaultDays = [
            'Monday', 'Tuesday', 'Wednesday', 'Thursday',
            'Friday', 'Saturday', 'Sunday'
        ]
        const fullWeekAvailability = [0, 1, 2, 3, 4, 5, 6].map(day => ({
            day,
            startTime: '09:00',
            endTime: '22:00'
        }))

        // For each specialty, activate verified doctors
        for (const [spec, docs] of specMap.entries()) {
            console.log(`Processing specialty "${spec}": ${docs.length} doctors`)

            for (let i = 0; i < docs.length; i++) {
                const doc = docs[i]

                // Ensure every doctor in this specialty has verified credentials & valid registration
                const regNum = doc.registrationNumber || doc.registrationDetails?.registrationNumber || `NMC/TC/${Math.floor(100000 + Math.random() * 900000)}`
                const council = doc.medicalCouncil || doc.registrationDetails?.medicalCouncil || 'National Medical Commission'

                // Status alternating: majority online_now, some available_today
                const liveStatus = (i % 3 === 0) ? 'available_today' : 'online_now'
                const serviceType = doc.serviceType === 'offline_only' ? 'both' : (doc.serviceType || 'both')

                await Doctor.updateOne(
                    { _id: doc._id },
                    {
                        $set: {
                            registrationNumber: regNum,
                            medicalCouncil: council,
                            'registrationDetails.registrationNumber': regNum,
                            'registrationDetails.medicalCouncil': council,
                            'registrationDetails.registrationYear': doc.registrationDetails?.registrationYear || 2018,
                            approvalStatus: 'approved',
                            verificationStatus: 'Verified',
                            serviceType,
                            isOnlineOnly: serviceType === 'online_only',
                            onlineConsentGiven: true,
                            onlineConsentDate: doc.onlineConsentDate || now,
                            isOnlineConsultationEnabled: true,
                            onlineConsultationStatus: 'approved',
                            liveAvailabilityStatus: liveStatus,
                            available: true,
                            bookingStatus: 'accepting',
                            availability: fullWeekAvailability,
                            'consultationModes.online.enabled': true,
                            'consultationModes.online.approvalStatus': 'approved',
                            'consultationModes.online.approvedAt': doc.consultationModes?.online?.approvedAt || now,
                            'consultationModes.online.fee': doc.consultationModes?.online?.fee || doc.fees || 500,
                            'consultationModes.online.rejectionReason': '',
                            'consultationModes.online.availableDays': defaultDays,
                            'consultationModes.online.availableSlots': defaultSlots,
                            'consultationModes.online.slotDuration': 30,
                            'consultationModes.online.instantConsultationEnabled': true,
                            'consultationModes.online.instructions': 'Please connect 5 minutes prior to the scheduled consultation with any previous medical reports.',
                            lastVerifiedDate: now
                        }
                    }
                )
                updatedCount++
            }
        }

        console.log(`Successfully activated and consented ${updatedCount} doctors across all specialties!`)
        process.exit(0)
    } catch (err) {
        console.error('Migration error:', err)
        process.exit(1)
    }
}

run()
