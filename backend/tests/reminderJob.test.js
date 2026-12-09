import test from 'node:test'
import assert from 'node:assert/strict'
import {
    getMinutesUntilAppointment,
    isWithinReminderWindow,
    buildReminderContent,
    runAppointmentReminderJob,
    startAppointmentReminderJob,
    stopAppointmentReminderJob,
    getReminderJobStatus
} from '../jobs/appointmentReminderJob.js'

test('reminder job: calculates exact minutes until appointment in clinic timezone', () => {
    // 2026-11-21T04:30:00Z = 2026-11-21 10:00 in Asia/Kolkata (UTC+5:30)
    const now = new Date('2026-11-21T04:30:00Z')

    assert.equal(getMinutesUntilAppointment('2026-11-22', '10:00', now), 1440)
    assert.equal(getMinutesUntilAppointment('2026-11-22', '10:01', now), 1441)
    assert.equal(getMinutesUntilAppointment('2026-11-21', '10:00', now), 0)
    assert.equal(getMinutesUntilAppointment('2026-11-21', '09:30', now), -30)
    assert.equal(getMinutesUntilAppointment('bad-date', '10:00', now), null)
})

test('reminder job: 24-hour window matches (0, 1440] minutes only', () => {
    const now = new Date('2026-11-21T04:30:00Z') // 2026-11-21 10:00 IST

    assert.equal(isWithinReminderWindow('2026-11-22', '10:00', now), true)
    assert.equal(isWithinReminderWindow('2026-11-21', '22:00', now), true)
    assert.equal(isWithinReminderWindow('2026-11-21', '10:01', now), true)

    assert.equal(isWithinReminderWindow('2026-11-22', '10:01', now), false)
    assert.equal(isWithinReminderWindow('2026-11-21', '10:00', now), false)
    assert.equal(isWithinReminderWindow('2026-11-21', '09:45', now), false)
})

test('reminder job: builds informative reminder message with doctor, hospital, and status', () => {
    const confirmed = buildReminderContent({
        date: '2026-11-22',
        time: '14:30',
        status: 'Confirmed',
        doctorId: {
            name: 'Dr. Richard James',
            hospitalId: { name: 'City Care Hospital' }
        }
    })

    assert.equal(confirmed.title, 'Appointment Reminder (24h)')
    assert.match(confirmed.message, /Dr\. Richard James/)
    assert.match(confirmed.message, /City Care Hospital/)
    assert.match(confirmed.message, /22 Nov 2026 at 2:30 PM/)
    assert.doesNotMatch(confirmed.message, /awaiting doctor confirmation/)

    const pending = buildReminderContent({
        date: '2026-11-22',
        time: '09:00',
        status: 'Pending',
        doctorId: { name: 'Dr. Emily Larson' }
    })

    assert.match(pending.message, /Dr\. Emily Larson/)
    assert.match(pending.message, /awaiting doctor confirmation/)
})

test('reminder job: skips cleanly when database is disconnected and manages timer lifecycle', async () => {
    const result = await runAppointmentReminderJob()
    assert.equal(result.skipped, true)
    assert.equal(result.reason, 'db_not_connected')

    const handle = startAppointmentReminderJob({ intervalMs: 60000, initialDelayMs: 60000 })
    assert.equal(getReminderJobStatus().scheduled, true)
    handle.stop()
    stopAppointmentReminderJob()
    assert.equal(getReminderJobStatus().scheduled, false)
})
