import mongoose from 'mongoose'
import appointmentModel from '../models/appointmentModel.js'
import { changeStatus } from '../utils/appointmentActions.js'
import { getMinutesUntilAppointment } from './appointmentReminderJob.js'
import { getNow } from '../utils/clinicTime.js'

export const DEFAULT_ATTENDANCE_INTERVAL_MS = 2 * 60 * 1000 // Every 2 minutes
export const DEFAULT_GRACE_PERIOD_MINUTES = 15 // 15 mins after slot starts

let isRunning = false
let activeInterval = null
let lastRunAt = null
let lastSummary = null

/**
 * Checks past appointments that are still Pending or Confirmed,
 * and updates them to "Awaiting Attendance Confirmation" idempotently.
 */
export const runAppointmentAttendanceJob = async ({
    now = new Date(),
    gracePeriodMinutes = DEFAULT_GRACE_PERIOD_MINUTES
} = {}) => {
    if (isRunning) {
        return { skipped: true, reason: 'already_running', checked: 0, updated: 0 }
    }

    if (mongoose.connection.readyState !== 1) {
        return { skipped: true, reason: 'db_not_connected', checked: 0, updated: 0 }
    }

    isRunning = true

    try {
        const clinicNow = getNow(now)
        const currentDateStr = clinicNow.date

        // Query active appointments that have not yet had attendance confirmed
        // We look for:
        // 1. Appointments on or before today's date
        // 2. Status is 'Pending', 'Upcoming', or 'Confirmed'
        // 3. Exclude cancelled, rejected, rescheduled, completed, no-show
        const candidates = await appointmentModel.find({
            status: { $in: ['Pending', 'Upcoming', 'Confirmed'] },
            date: { $lte: currentDateStr },
            cancelled: { $ne: true }
        })

        let updatedCount = 0
        const updatedIds = []

        for (const appt of candidates) {
            const minutesUntil = getMinutesUntilAppointment(appt.date, appt.time, now)

            // If minutesUntil is negative, the scheduled appointment time has passed
            // Check if it has passed beyond the grace period: minutesUntil <= -gracePeriodMinutes
            // If date is strictly in the past (< currentDateStr), it has certainly passed
            const isStrictlyPastDate = appt.date < currentDateStr
            const isPastGracePeriodToday = appt.date === currentDateStr && minutesUntil !== null && minutesUntil <= -gracePeriodMinutes

            if (isStrictlyPastDate || isPastGracePeriodToday) {
                await changeStatus(
                    appt,
                    'Awaiting Attendance Confirmation',
                    'system',
                    'Scheduled appointment date and time passed without attendance confirmation from clinic or doctor.',
                    {
                        actorId: null,
                        actorName: 'Prescripto Attendance System',
                        attendanceEvent: 'AUTO_ATTENDANCE_CONFIRMATION_REQUIRED',
                        eventTime: now
                    }
                )
                updatedCount++
                updatedIds.push(appt._id)
            }
        }

        lastRunAt = new Date().toISOString()
        lastSummary = {
            checked: candidates.length,
            updated: updatedCount,
            updatedIds,
            at: lastRunAt
        }

        return lastSummary
    } catch (error) {
        console.error('[AttendanceJob] Error executing appointment attendance job:', error)
        return { error: error.message, checked: 0, updated: 0 }
    } finally {
        isRunning = false
    }
}

/**
 * On-demand lazy synchronization helper.
 * Call before fetching appointments in patient/doctor/admin lists to ensure
 * past appointments immediately show 'Awaiting Attendance Confirmation'.
 */
export const syncPastAppointments = async (filter = {}, now = new Date()) => {
    try {
        if (mongoose.connection.readyState !== 1) return

        const clinicNow = getNow(now)
        const currentDateStr = clinicNow.date

        const searchFilter = {
            ...filter,
            status: { $in: ['Pending', 'Upcoming', 'Confirmed'] },
            date: { $lte: currentDateStr },
            cancelled: { $ne: true }
        }

        const candidates = await appointmentModel.find(searchFilter)

        for (const appt of candidates) {
            const minutesUntil = getMinutesUntilAppointment(appt.date, appt.time, now)
            const isStrictlyPastDate = appt.date < currentDateStr
            const isPastGracePeriodToday = appt.date === currentDateStr && minutesUntil !== null && minutesUntil <= -DEFAULT_GRACE_PERIOD_MINUTES

            if (isStrictlyPastDate || isPastGracePeriodToday) {
                await changeStatus(
                    appt,
                    'Awaiting Attendance Confirmation',
                    'system',
                    'Scheduled appointment date and time passed without attendance confirmation from clinic or doctor.',
                    {
                        actorId: null,
                        actorName: 'Prescripto Attendance System',
                        attendanceEvent: 'AUTO_ATTENDANCE_CONFIRMATION_REQUIRED',
                        eventTime: now
                    }
                )
            }
        }
    } catch (err) {
        console.error('[AttendanceSync] Error during on-demand past appointment sync:', err.message)
    }
}

export const startAppointmentAttendanceJob = (intervalMs = DEFAULT_ATTENDANCE_INTERVAL_MS) => {
    if (activeInterval) {
        return
    }

    // Run first check 10 seconds after server start
    setTimeout(() => {
        runAppointmentAttendanceJob().catch((err) =>
            console.error('[AttendanceJob] Initial check error:', err)
        )
    }, 10000)

    activeInterval = setInterval(() => {
        runAppointmentAttendanceJob().catch((err) =>
            console.error('[AttendanceJob] Periodic check error:', err)
        )
    }, intervalMs)

    console.log(`[AttendanceJob] Background attendance monitor started (interval: ${intervalMs / 1000}s)`)
}

export const stopAppointmentAttendanceJob = () => {
    if (activeInterval) {
        clearInterval(activeInterval)
        activeInterval = null
    }
}

export const getAttendanceJobStatus = () => ({
    running: Boolean(activeInterval),
    lastRunAt,
    lastSummary
})
