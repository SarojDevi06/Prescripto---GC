import React from 'react'
import { toast } from 'react-toastify'

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const formatToastDate = (dateStr) => {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || ''
    const d = new Date(`${dateStr}T00:00:00Z`)
    return `${WEEKDAYS_SHORT[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

export const formatToastTime = (time24) => {
    if (!time24 || !time24.includes(':')) return time24 || ''
    const [h, m] = time24.split(':').map(Number)
    const hour12 = h % 12 || 12
    const ampm = h >= 12 ? 'PM' : 'AM'
    return `${hour12}:${String(m).padStart(2, '0')} ${ampm}`
}

export const extractApiError = (errorOrMessage, fallback = 'Something went wrong. Please try again.') => {
    if (!errorOrMessage) return fallback
    if (typeof errorOrMessage === 'string') return errorOrMessage.trim() || fallback

    const serverMessage = errorOrMessage.response?.data?.message
    if (serverMessage) return serverMessage

    if (errorOrMessage.code === 'ECONNABORTED') {
        return 'Request timed out. Please check your connection and try again.'
    }

    if (errorOrMessage.request && !errorOrMessage.response) {
        return 'Network error. Unable to reach the server — please check your connection.'
    }

    return errorOrMessage.message || fallback
}

const renderToastBody = (title, detail) => (
    <div className='leading-snug'>
        <p className='font-semibold text-[13px] text-gray-900'>{title}</p>
        {detail && <p className='text-xs text-gray-600 mt-0.5'>{detail}</p>}
    </div>
)

export const notifyBookingConfirmed = ({ doctorName, date, time, message, isConfirmed = false }) => {
    const slotParts = [
        doctorName ? `With ${doctorName}` : '',
        date ? formatToastDate(date) : '',
        time ? `at ${formatToastTime(time)}` : ''
    ].filter(Boolean)

    const summary = slotParts.join(' • ')
    const detail = [summary, message].filter(Boolean).join(' — ')

    return toast.success(
        renderToastBody(
            isConfirmed ? 'Booking Confirmed!' : 'Appointment Booked Successfully!',
            detail || 'Your appointment has been recorded.'
        ),
        {
            toastId: `booking-success-${date}-${time}`,
            autoClose: 5000
        }
    )
}

export const notifyBookingError = (errorOrMessage, fallback = 'Failed to book appointment. Please try again.') => {
    const detail = extractApiError(errorOrMessage, fallback)
    return toast.error(
        renderToastBody('Booking Failed', detail),
        {
            toastId: `booking-error-${detail}`,
            autoClose: 5000
        }
    )
}

export const notifyRescheduleConfirmed = ({ doctorName, date, time, message }) => {
    const slotParts = [
        doctorName ? `With ${doctorName}` : '',
        date ? formatToastDate(date) : '',
        time ? `at ${formatToastTime(time)}` : ''
    ].filter(Boolean)

    const detail = [slotParts.join(' • '), message].filter(Boolean).join(' — ')

    return toast.success(
        renderToastBody('Appointment Rescheduled!', detail || 'Your new consultation slot is confirmed.'),
        {
            toastId: `reschedule-success-${date}-${time}`,
            autoClose: 4500
        }
    )
}

export const notifyRescheduleError = (errorOrMessage, fallback = 'Failed to reschedule appointment.') => {
    const detail = extractApiError(errorOrMessage, fallback)
    return toast.error(
        renderToastBody('Reschedule Failed', detail),
        {
            toastId: `reschedule-error-${detail}`,
            autoClose: 5000
        }
    )
}

export const notifyPaymentConfirmed = ({ doctorName, amount, currencySymbol = '₹' }) => {
    const parts = [
        amount !== undefined ? `${currencySymbol}${amount} paid` : 'Payment completed',
        doctorName ? `for ${doctorName}` : ''
    ].filter(Boolean)

    return toast.success(
        renderToastBody('Payment Confirmed!', parts.join(' ')),
        {
            toastId: 'payment-verified',
            autoClose: 4500
        }
    )
}

export const notifyPaymentError = (errorOrMessage, fallback = 'Payment could not be completed.') => {
    const detail = extractApiError(errorOrMessage, fallback)
    return toast.error(
        renderToastBody('Payment Error', detail),
        {
            toastId: `payment-error-${detail}`,
            autoClose: 5000
        }
    )
}

export const notifySuccess = (message, title) => {
    if (title) {
        return toast.success(renderToastBody(title, message))
    }
    return toast.success(message)
}

export const notifyError = (errorOrMessage, fallback) => {
    const detail = extractApiError(errorOrMessage, fallback)
    return toast.error(detail)
}

export const notifyWarn = (message) => toast.warn(message)

export const notifyInfo = (message) => toast.info(message)
