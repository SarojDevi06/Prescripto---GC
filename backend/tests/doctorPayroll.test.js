import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.join(__dirname, '../.env') })

import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'
import doctorSalaryPayoutModel from '../models/doctorSalaryPayoutModel.js'
import { bookAppointment } from '../controllers/appointmentController.js'
import {
    getDoctorPayrollSummaryAdmin,
    updateDoctorPayrollConfigAdmin,
    markDoctorSalaryPaidAdmin
} from '../controllers/adminManageController.js'
import { getNow, addDays } from '../utils/clinicTime.js'

let memoryServer = null

const mockRes = () => {
    const res = {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code
            return this
        },
        json(data) {
            this.body = data
            return this
        }
    }
    return res
}

before(async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 })
    } catch {
        const { MongoMemoryServer } = await import('mongodb-memory-server')
        memoryServer = await MongoMemoryServer.create()
        await mongoose.connect(memoryServer.getUri())
    }
})

after(async () => {
    await mongoose.disconnect()
    if (memoryServer) {
        await memoryServer.stop()
    }
})

test('Patient payment split, Admin commission %, and monthly doctor salary Paid/Pending ledger', async () => {
    assert.equal(mongoose.connection.readyState, 1, 'MongoDB should be connected')

    const uniqueSuffix = Date.now()
    const patient = await userModel.create({
        name: 'Payroll Test Patient',
        email: `payroll_patient_${uniqueSuffix}@test.in`,
        password: 'hashed_password_placeholder'
    })

    const dateStr = addDays(getNow().date, 1)
    const monthStr = dateStr.slice(0, 7)

    const doctor = await doctorModel.create({
        name: `Dr. Payroll Test ${uniqueSuffix}`,
        email: `payroll_doc_${uniqueSuffix}@test.in`,
        password: 'hashed_password_placeholder',
        speciality: 'General Physician',
        degree: 'MBBS',
        experience: '5 Years',
        about: 'Test doctor for payroll',
        fees: 1000,
        monthlySalary: 60000,
        platformCommissionPercent: 15,
        profileCategory: 'prescripto_registered',
        hasJoinedPrescripto: true,
        approvalStatus: 'approved',
        verificationStatus: 'Verified',
        bookingConsentGiven: true,
        termsAccepted: true,
        available: true,
        bookingStatus: 'accepting',
        consultationModes: {
            offline: { enabled: true, fee: 1000, allowPayAtClinic: false },
            online: { enabled: false, fee: 1000 }
        },
        availability: [
            { day: new Date(`${dateStr}T00:00:00Z`).getUTCDay(), startTime: '09:00', endTime: '17:00' }
        ]
    })

    let createdApptId = null
    try {
        // 1. Book appointment and verify commission split (15% of 1000 = 150 Admin, 850 Doctor share)
        const reqBook = {
            userId: String(patient._id),
            body: {
                doctorId: String(doctor._id),
                date: dateStr,
                time: '10:00',
                reason: 'Checkup',
                consultationType: 'offline'
            }
        }
        const resBook = mockRes()
        await bookAppointment(reqBook, resBook)
        assert.equal(resBook.statusCode, 201)
        assert.equal(resBook.body.success, true)
        createdApptId = resBook.body.appointment._id
        assert.equal(resBook.body.appointment.consultationFee, 1000)
        assert.equal(resBook.body.appointment.convenienceFee, 50)
        assert.equal(resBook.body.appointment.amount, 1050)
        assert.equal(resBook.body.appointment.platformCommissionAmount, 150)
        assert.equal(resBook.body.appointment.doctorEarningsAmount, 850)

        // Mark appointment Paid (simulating Razorpay verification to Admin account)
        await appointmentModel.findByIdAndUpdate(createdApptId, { paymentStatus: 'Paid' })

        // 2. Update doctor salary & commission config via Admin endpoint
        const resConfig = mockRes()
        await updateDoctorPayrollConfigAdmin(
            {
                params: { doctorId: String(doctor._id) },
                adminId: 'admin_tester',
                body: { monthlySalary: 75000, platformCommissionPercent: 20 }
            },
            resConfig
        )
        assert.equal(resConfig.statusCode, 200)
        assert.equal(resConfig.body.doctor.monthlySalary, 75000)
        assert.equal(resConfig.body.doctor.platformCommissionPercent, 20)

        // 3. Check payroll summary before paying salary -> should be Pending
        const resSummaryBefore = mockRes()
        await getDoctorPayrollSummaryAdmin({ query: { month: monthStr } }, resSummaryBefore)
        assert.equal(resSummaryBefore.statusCode, 200)
        const docRowBefore = resSummaryBefore.body.doctors.find(
            (d) => String(d.doctorId) === String(doctor._id)
        )
        assert.ok(docRowBefore, 'Doctor should appear in payroll summary')
        assert.equal(docRowBefore.grossFeeCollected, 1000)
        assert.equal(docRowBefore.adminCommissionAmount, 150)
        assert.equal(docRowBefore.monthlySalary, 75000)
        assert.equal(docRowBefore.payoutStatus, 'Pending')

        // 4. Mark salary Paid by Admin
        const resPay = mockRes()
        await markDoctorSalaryPaidAdmin(
            {
                params: { doctorId: String(doctor._id) },
                adminId: 'admin_tester',
                body: {
                    month: monthStr,
                    paidAmount: 75000,
                    paymentMethod: 'Bank Transfer / NEFT',
                    transactionRef: 'UTR99887766',
                    notes: 'December salary settled'
                }
            },
            resPay
        )
        assert.equal(resPay.statusCode, 200)
        assert.equal(resPay.body.payout.status, 'Paid')
        assert.equal(resPay.body.payout.paidAmount, 75000)

        // 5. Check payroll summary after paying -> should be Paid
        const resSummaryAfter = mockRes()
        await getDoctorPayrollSummaryAdmin({ query: { month: monthStr } }, resSummaryAfter)
        assert.equal(resSummaryAfter.statusCode, 200)
        const docRowAfter = resSummaryAfter.body.doctors.find(
            (d) => String(d.doctorId) === String(doctor._id)
        )
        assert.equal(docRowAfter.payoutStatus, 'Paid')
        assert.equal(docRowAfter.paidAmount, 75000)
        assert.equal(docRowAfter.transactionRef, 'UTR99887766')
    } finally {
        if (createdApptId) await appointmentModel.findByIdAndDelete(createdApptId)
        await doctorSalaryPayoutModel.deleteMany({ doctorId: doctor._id })
        await doctorModel.findByIdAndDelete(doctor._id)
        await userModel.findByIdAndDelete(patient._id)
    }
})
