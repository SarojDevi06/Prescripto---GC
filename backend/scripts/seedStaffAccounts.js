import 'dotenv/config'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import staffModel from '../models/staffModel.js'

// High-entropy secure temporary password generator
const generateSecureTempPassword = (deptCode) => {
    const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase()
    const specialChars = ['!', '@', '#', '$', '%']
    const special = specialChars[Math.floor(Math.random() * specialChars.length)]
    const digits = Math.floor(100 + Math.random() * 900)
    return `Prescripto@${deptCode}${randomHex}${special}${digits}`
}

const STAFF_ACCOUNTS_TO_SEED = [
    {
        name: 'Pooja Sharma',
        email: 'appointment.support@prescripto.test',
        department: 'Appointment Support',
        role: 'Support Executive',
        phone: '+919876543211',
        deptCode: 'APPT'
    },
    {
        name: 'Kunal Mehra',
        email: 'technical.support@prescripto.test',
        department: 'Technical Support',
        role: 'Technical Support',
        phone: '+919876543212',
        deptCode: 'TECH'
    },
    {
        name: 'Siddharth Roy',
        email: 'payment.support@prescripto.test',
        department: 'Payment Support',
        role: 'Payment Support',
        phone: '+919876543213',
        deptCode: 'PAYM'
    },
    {
        name: 'Vikram Malhotra',
        email: 'doctor.hospital@prescripto.test',
        department: 'Doctor/Hospital Coordinator',
        role: 'Doctor/Hospital Coordinator',
        phone: '+919876543214',
        deptCode: 'DOC'
    },
    {
        name: 'Dr. Neha Sen',
        email: 'clinical.support@prescripto.test',
        department: 'Clinical Support',
        role: 'Clinical Support Coordinator',
        phone: '+919876543215',
        deptCode: 'CLIN'
    }
]

const seedStaffAccounts = async () => {
    const mongoUri = process.env.MONGODB_URI
    if (!mongoUri) {
        console.error('ERROR: MONGODB_URI is not defined in backend/.env')
        process.exit(1)
    }

    console.log('Connecting to MongoDB Atlas...')
    await mongoose.connect(mongoUri)
    console.log('Connected successfully to MongoDB Atlas.')

    const createdAccounts = []

    for (const acc of STAFF_ACCOUNTS_TO_SEED) {
        const tempPassword = generateSecureTempPassword(acc.deptCode)
        const hashedPassword = await bcrypt.hash(tempPassword, 10)

        const permissions = [
            'view_queries',
            'reply_queries',
            'update_status',
            'add_notes',
            'escalate_queries'
        ]

        let staff = await staffModel.findOne({ email: acc.email })

        if (staff) {
            staff.name = acc.name
            staff.password = hashedPassword
            staff.phone = acc.phone
            staff.role = acc.role
            staff.department = acc.department
            staff.isActive = true
            staff.mustChangePassword = true
            staff.permissions = permissions
            await staff.save()
            console.log(`Updated existing staff account: ${acc.email}`)
        } else {
            staff = await staffModel.create({
                name: acc.name,
                email: acc.email,
                password: hashedPassword,
                phone: acc.phone,
                role: acc.role,
                department: acc.department,
                isActive: true,
                mustChangePassword: true,
                permissions
            })
            console.log(`Created new staff account: ${acc.email}`)
        }

        // Verify password hash
        const isMatch = await bcrypt.compare(tempPassword, staff.password)
        if (!isMatch) {
            throw new Error(`Hash verification failed for ${acc.email}`)
        }

        createdAccounts.push({
            id: staff._id.toString(),
            name: staff.name,
            department: staff.department,
            role: staff.role,
            email: staff.email,
            phone: staff.phone,
            temporaryPassword: tempPassword,
            accountStatus: staff.isActive ? 'Active' : 'Inactive',
            mustChangePassword: staff.mustChangePassword,
            verifiedInDb: true
        })
    }

    await mongoose.disconnect()
    console.log('\n======================================================')
    console.log('STAFF SEED RESULTS JSON OUTPUT:')
    console.log(JSON.stringify(createdAccounts, null, 2))
    console.log('======================================================\n')
}

seedStaffAccounts().catch((err) => {
    console.error('Staff account seeding failed:', err)
    process.exit(1)
})
