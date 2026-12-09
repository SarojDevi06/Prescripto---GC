import mongoose from 'mongoose'
import dotenv from 'dotenv'
dotenv.config()

import doctorModel from '../models/doctorModel.js'
import { defaultAvailability } from '../utils/slots.js'

async function migrateDoctors() {
    try {
        console.log('Connecting to MongoDB...')
        await mongoose.connect(process.env.MONGODB_URI)
        console.log('Connected to MongoDB successfully.')

        const doctors = await doctorModel.find({})
        const rawUpdate = await doctorModel.updateMany(
            { $or: [{ consultationModes: { $exists: false } }, { 'consultationModes.offline': { $exists: false } }] },
            {
                $set: {
                    consultationModes: {
                        offline: { enabled: true, fee: 500, allowPayAtClinic: true },
                        online: { enabled: false, fee: 500, instructions: '' }
                    }
                }
            }
        )
        console.log(`Explicitly updated consultationModes for ${rawUpdate.modifiedCount} legacy records.`)

        let updatedApprovedCount = 0
        let updatedModesCount = 0
        let updatedScheduleCount = 0

        for (const doctor of doctors) {
            let modified = false
            const isApproved = doctor.approvalStatus === 'approved' || doctor.verificationStatus === 'Verified'
            const isPending = doctor.approvalStatus === 'pending' || doctor.verificationStatus === 'Pending Verification'
            const isRejected = doctor.approvalStatus === 'rejected' || doctor.verificationStatus === 'Inactive'

            // 1. Approval and bookingStatus fix
            if (isApproved) {
                if (doctor.approvalStatus !== 'approved') {
                    doctor.approvalStatus = 'approved'
                    modified = true
                }
                if (doctor.verificationStatus !== 'Verified') {
                    doctor.verificationStatus = 'Verified'
                    modified = true
                }
                if (doctor.bookingStatus === 'unconfirmed' || !doctor.bookingStatus) {
                    doctor.bookingStatus = 'accepting'
                    modified = true
                    updatedApprovedCount++
                    console.log(`  -> Fixed bookingStatus to 'accepting' for: ${doctor.name} (${doctor.email})`)
                }
                if (doctor.available === undefined || doctor.available === null) {
                    doctor.available = true
                    modified = true
                }
            } else if (isRejected) {
                if (doctor.bookingStatus !== 'not_accepting_online') {
                    doctor.bookingStatus = 'not_accepting_online'
                    modified = true
                }
                if (doctor.available !== false) {
                    doctor.available = false
                    modified = true
                }
            }

            // 2. Consultation modes fix for ALL doctors
            const defaultFee = typeof doctor.fees === 'number' && doctor.fees > 0 ? doctor.fees : 500
            if (!doctor.consultationModes || !doctor.consultationModes.offline) {
                doctor.consultationModes = {
                    offline: {
                        enabled: true,
                        fee: defaultFee,
                        allowPayAtClinic: true
                    },
                    online: {
                        enabled: false,
                        fee: defaultFee,
                        instructions: ''
                    }
                }
                modified = true
                updatedModesCount++
                console.log(`  -> Initialized consultationModes for: ${doctor.name}`)
            }

            // 3. Availability working hours fix
            if (!Array.isArray(doctor.availability) || doctor.availability.length === 0) {
                doctor.availability = defaultAvailability
                modified = true
                updatedScheduleCount++
            }

            // 4. Slot duration
            if (!doctor.slotDuration) {
                doctor.slotDuration = 30
                modified = true
            }

            if (modified) {
                await doctor.save()
            }
        }

        console.log('\nMigration complete!')
        console.log(`- Approved doctors with unconfirmed status fixed to accepting: ${updatedApprovedCount}`)
        console.log(`- Doctors with missing consultationModes initialized: ${updatedModesCount}`)
        console.log(`- Doctors with schedule initialized: ${updatedScheduleCount}`)

        await mongoose.disconnect()
        console.log('Disconnected from MongoDB.')
    } catch (err) {
        console.error('Migration error:', err)
        process.exit(1)
    }
}

migrateDoctors()
