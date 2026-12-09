import mongoose from 'mongoose'
import appointmentModel from '../models/appointmentModel.js'
import { ACTIVE_STATUSES } from '../utils/constants.js'
import {
    getNow,
    addDays,
    isValidDate,
    isValidTime,
    timeToMinutes
} from '../utils/clinicTime.js'
import { notifyPatient, formatSlot } from '../utils/notify.js'

export const REMINDER_WINDOW_MINUTES = 24 * 60
export const DEFAULT_REMINDER_INTERVAL_MS = 5 * 60 * 1000
const MIN_INTERVAL_MS = 10 * 1000
const MS_PER_DAY = 24 * 60 * 60 * 1000

let isRunning = false
let activeInterval = null
let initialTimer = null
let lastRunAt = null
let lastSummary = null

/**
 * Returns minutes from `now` until the appointment (in clinic timezone).
 * Positive = upcoming, 0 = starting right now, negative = already passed.
 */
export const getMinutesUntilAppointment = (date, time, now = new Date()) => {
    if (!isValidDate(date) || !isValidTime(time)) {
        return null
    }

    const clinicNow = getNow(now)
    const todayUtcMs = Date.parse(`${clinicNow.date}T00:00:00Z`)
    const apptUtcMs = Date.parse(`${date}T00:00:00Z`)
    const dayDiff = Math.round((apptUtcMs - todayUtcMs) / MS_PER_DAY)

    return dayDiff * 1440 + (timeToMinutes(time) - clinicNow.minutes)
}

/**
 * True when the appointment starts within the next `windowMinutes` (default 24h)
 * and has not already started.
 */
export const isWithinReminderWindow = (
    date,
    time,
    now = new Date(),
    windowMinutes = REMINDER_WINDOW_MINUTES
) => {
    const minutesUntil = getMinutesUntilAppointment(date, time, now)
    return minutesUntil !== null && minutesUntil > 0 && minutesUntil <= windowMinutes
}

export const buildReminderContent = (appointment) => {
    const doctor = appointment?.doctorId
    const doctorName = doctor?.name || 'your doctor'
    const hospitalName = doctor?.hospitalId?.name
    const when = formatSlot(appointment.date, appointment.time)

    const locationPart = hospitalName ? ` at ${hospitalName}` : ''
    const statusPart =
        appointment.status === 'Pending'
            ? ' (currently awaiting doctor confirmation)'
            : ''

    return {
        title: 'Appointment Reminder (24h)',
        message: `Reminder: You have an upcoming appointment with ${doctorName}${locationPart} on ${when}${statusPart}. Please arrive 10–15 minutes early.`
    }
}

/**
 * Finds active upcoming appointments starting within 24 hours that have not yet
 * received a 24h reminder, atomically marks them, and dispatches in-app + email
 * notifications via `notifyPatient`.
 */
export const runAppointmentReminderJob = async ({
    now = new Date(),
    notifyFn = notifyPatient
} = {}) => {
    if (isRunning) {
        return { skipped: true, reason: 'already_running', checked: 0, sent: 0 }
    }

    if (mongoose.connection.readyState !== 1) {
        return { skipped: true, reason: 'db_not_connected', checked: 0, sent: 0 }
    }

    isRunning = true

    try {
        const clinicToday = getNow(now).date
        const clinicTomorrow = addDays(clinicToday, 1)

        const candidates = await appointmentModel
            .find({
                status: { $in: ACTIVE_STATUSES },
                reminder24hSentAt: null,
                date: { $in: [clinicToday, clinicTomorrow] }
            })
            .populate({
                path: 'doctorId',
                select: 'name speciality hospitalId',
                populate: { path: 'hospitalId', select: 'name' }
            })

        let sent = 0

        for (const appointment of candidates) {
            if (!isWithinReminderWindow(appointment.date, appointment.time, now)) {
                continue
            }

            // Atomically claim so overlapping workers/ticks never double-notify
            const claimed = await appointmentModel.findOneAndUpdate(
                {
                    _id: appointment._id,
                    status: { $in: ACTIVE_STATUSES },
                    reminder24hSentAt: null
                },
                {
                    $set: { reminder24hSentAt: now }
                },
                { new: true }
            )

            if (!claimed) {
                continue
            }

            const { title, message } = buildReminderContent(appointment)
            await notifyFn(appointment.userId, title, message, appointment._id)
            sent += 1
        }

        const summary = {
            skipped: false,
            checked: candidates.length,
            sent,
            ranAt: now.toISOString()
        }

        lastRunAt = summary.ranAt
        lastSummary = summary

        if (sent > 0) {
            console.log(`[ReminderJob] Sent ${sent} 24h appointment reminder(s)`)
        }

        return summary
    } catch (error) {
        console.error('[ReminderJob] Error running appointment reminders:', error.message)
        return { skipped: false, error: error.message, checked: 0, sent: 0 }
    } finally {
        isRunning = false
    }
}

export const startAppointmentReminderJob = ({
    intervalMs = Number(process.env.REMINDER_JOB_INTERVAL_MS) || DEFAULT_REMINDER_INTERVAL_MS,
    initialDelayMs = 15 * 1000
} = {}) => {
    stopAppointmentReminderJob()

    const safeIntervalMs = Math.max(MIN_INTERVAL_MS, Number(intervalMs) || DEFAULT_REMINDER_INTERVAL_MS)

    initialTimer = setTimeout(() => {
        runAppointmentReminderJob()
    }, Math.max(0, initialDelayMs))
    if (typeof initialTimer.unref === 'function') initialTimer.unref()

    activeInterval = setInterval(() => {
        runAppointmentReminderJob()
    }, safeIntervalMs)
    if (typeof activeInterval.unref === 'function') activeInterval.unref()

    console.log(
        `[ReminderJob] Scheduled 24h patient appointment reminder job (every ${Math.round(safeIntervalMs / 1000)}s)`
    )

    return {
        intervalMs: safeIntervalMs,
        stop: stopAppointmentReminderJob
    }
}

export const stopAppointmentReminderJob = () => {
    if (initialTimer) {
        clearTimeout(initialTimer)
        initialTimer = null
    }
    if (activeInterval) {
        clearInterval(activeInterval)
        activeInterval = null
    }
}

export const getReminderJobStatus = () => ({
    scheduled: Boolean(activeInterval),
    running: isRunning,
    lastRunAt,
    lastSummary
})
