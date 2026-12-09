import React, { useContext, useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { AppContext } from '../context/AppContext'
import { resolveImageUrl } from '../utils/imageHelper'
import DoctorSlotCalendar from '../components/DoctorSlotCalendar'
import PaymentReceiptModal from '../components/PaymentReceiptModal'
import PaymentConfigModal from '../components/PaymentConfigModal'
import { toast } from 'react-toastify'
import {
    notifyRescheduleConfirmed,
    notifyRescheduleError,
    notifyPaymentConfirmed,
    notifyPaymentError,
    extractApiError
} from '../utils/toastHelper'
import {
    Calendar,
    Building2,
    Clock3,
    RefreshCw,
    CreditCard,
    Users,
    X,
    FileText,
    Check,
    AlertCircle,
    AlertTriangle,
    HelpCircle,
    Video
} from 'lucide-react'

const Myappointments = () => {
    const navigate = useNavigate()
    const {
        backendUrl,
        currencySymbol,
        token,
        isPaymentEnabled,
        paymentConfig,
        getPaymentConfig,
        doctors,
        getNotificationsData
    } = useContext(AppContext)

    const [appointments, setAppointments] = useState([])
    const [filterTab, setFilterTab] = useState('all') // 'all' | 'online' | 'offline'
    const [loading, setLoading] = useState(true)

    // Payment Receipt & Configuration Modals
    const [receiptAppointmentId, setReceiptAppointmentId] = useState(null)
    const [showConfigModal, setShowConfigModal] = useState(false)
    const [configMessage, setConfigMessage] = useState('')

    // Queue tracking map by appointmentId
    const [queueData, setQueueData] = useState({})

    // Cancel confirmation modal state
    const [cancelConfirmItem, setCancelConfirmItem] = useState(null)
    const [isCancelling, setIsCancelling] = useState(false)

    // Reschedule modal state
    const [rescheduleItem, setRescheduleItem] = useState(null)
    const [selectedRescheduleDate, setSelectedRescheduleDate] = useState('')
    const [selectedRescheduleTime, setSelectedRescheduleTime] = useState('')
    const [isRescheduling, setIsRescheduling] = useState(false)
    const [rescheduleRefreshKey, setRescheduleRefreshKey] = useState(0)

    // Report Issue Modal State
    const [reportModalAppt, setReportModalAppt] = useState(null)
    const [issueType, setIssueType] = useState('attended_consultation')
    const [issueComment, setIssueComment] = useState('')
    const [isSubmittingReport, setIsSubmittingReport] = useState(false)

    const handleReportIssueSubmit = async (e) => {
        e.preventDefault()
        if (!reportModalAppt) return

        setIsSubmittingReport(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/appointment/report-issue`,
                {
                    appointmentId: reportModalAppt._id,
                    issueType,
                    comment: issueComment.trim()
                },
                { headers: { token } }
            )

            if (data.success) {
                toast.success('Your report has been submitted to administration for review.')
                setReportModalAppt(null)
                setIssueComment('')
                getAppointments()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Report issue error:', error)
            toast.error(error.response?.data?.message || 'Failed to submit report')
        } finally {
            setIsSubmittingReport(false)
        }
    }

    // Format helper for 24h time to 12h display
    const formatTimeDisplay = (time24) => {
        if (!time24 || !time24.includes(':')) return time24
        const [h, m] = time24.split(':').map(Number)
        const hour12 = h % 12 || 12
        const ampm = h >= 12 ? 'PM' : 'AM'
        return `${hour12}:${String(m).padStart(2, '0')} ${ampm}`
    }

    // 1. Fetch Queue Information for an Appointment
    const fetchQueueStatus = useCallback(async (appointmentId) => {
        try {
            const { data } = await axios.get(
                `${backendUrl}/api/appointment/queue/${appointmentId}`,
                { headers: { token } }
            )

            if (data.success && data.inQueue && data.queue) {
                setQueueData((prev) => ({
                    ...prev,
                    [appointmentId]: data.queue
                }))
            }
        } catch (error) {
            console.error('Error fetching queue status:', error)
        }
    }, [backendUrl, token])

    // 2. Fetch User Appointments
    const getAppointments = useCallback(async () => {
        if (!token) {
            setLoading(false)
            return
        }

        try {
            const { data } = await axios.get(`${backendUrl}/api/appointment/my-appointments`, {
                headers: { token }
            })

            if (data.success) {
                setAppointments(data.appointments || [])
                // For confirmed appointments today, fetch queue status
                data.appointments.forEach((appt) => {
                    if (appt.status === 'Confirmed') {
                        fetchQueueStatus(appt._id)
                    }
                })
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Error fetching appointments:', error)
            toast.error(error.response?.data?.message || 'Failed to load appointments')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, token, fetchQueueStatus])

    useEffect(() => {
        getAppointments()
        getPaymentConfig()
    }, [getAppointments, getPaymentConfig])

    // 3. Cancel Appointment Handler
    const cancelAppointmentHandler = async (appointmentId) => {
        setIsCancelling(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/appointment/cancel`,
                { appointmentId },
                { headers: { token } }
            )

            if (data.success) {
                toast.success(data.message || 'Appointment cancelled successfully')
                setCancelConfirmItem(null)
                getAppointments()
                getNotificationsData?.()
            } else {
                toast.error(data.message || 'Failed to cancel appointment')
            }
        } catch (error) {
            console.error('Cancel appointment error:', error)
            toast.error(extractApiError(error, 'Failed to cancel appointment'))
        } finally {
            setIsCancelling(false)
        }
    }

    // 4. Open Reschedule Modal
    const openRescheduleModal = (appointment) => {
        setRescheduleItem(appointment)
        setSelectedRescheduleDate('')
        setSelectedRescheduleTime('')
    }

    // 6. Submit Reschedule
    const submitRescheduleHandler = async () => {
        if (!selectedRescheduleDate || !selectedRescheduleTime) {
            toast.warn('Please select a new date and time slot')
            return
        }

        setIsRescheduling(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/appointment/reschedule`,
                {
                    appointmentId: rescheduleItem._id,
                    date: selectedRescheduleDate,
                    time: selectedRescheduleTime
                },
                { headers: { token } }
            )

            if (data.success) {
                notifyRescheduleConfirmed({
                    doctorName: rescheduleItem.doctorId?.name,
                    date: selectedRescheduleDate,
                    time: selectedRescheduleTime,
                    message: data.message
                })
                setRescheduleItem(null)
                getAppointments()
                getNotificationsData?.()
            } else {
                notifyRescheduleError(data.message || 'Failed to reschedule appointment')
            }
        } catch (error) {
            console.error('Reschedule error:', error)
            notifyRescheduleError(error, 'Failed to reschedule appointment')
            if (error.response?.status === 409) {
                setSelectedRescheduleTime('')
                setRescheduleRefreshKey((prev) => prev + 1)
            }
        } finally {
            setIsRescheduling(false)
        }
    }

    // 7. Razorpay Payment Handler (Genuine Gateway Checkout with UPI, QR, GPay, Cards, Net Banking)
    const handleOnlinePayment = async (appointment) => {
        if (!isPaymentEnabled) {
            setShowConfigModal(true)
            setConfigMessage(paymentConfig?.message || 'Razorpay API credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured in backend/.env.')
            return
        }

        try {
            // Step 1: Create Order on backend
            const { data: orderData } = await axios.post(
                `${backendUrl}/api/payment/create-order`,
                { appointmentId: appointment._id },
                { headers: { token } }
            )

            if (!orderData.success) {
                if (orderData.configured === false) {
                    setShowConfigModal(true)
                    setConfigMessage(orderData.message)
                    return
                }
                notifyPaymentError(orderData.message || 'Unable to initiate online payment')
                return
            }

            // Step 2: Initialize Razorpay Checkout
            const options = {
                key: orderData.keyId,
                amount: orderData.amount,
                currency: orderData.currency || 'INR',
                name: 'Prescripto Healthcare',
                description: `Consultation fee for Dr. ${appointment.doctorId?.name || 'Specialist'}`,
                order_id: orderData.orderId,
                handler: async function (response) {
                    try {
                        // Step 3: Cryptographic Signature Verification on backend
                        const { data: verifyData } = await axios.post(
                            `${backendUrl}/api/payment/verify`,
                            {
                                appointmentId: appointment._id,
                                razorpay_order_id: response.razorpay_order_id,
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_signature: response.razorpay_signature
                            },
                            { headers: { token } }
                        )

                        if (verifyData.success) {
                            notifyPaymentConfirmed({
                                doctorName: appointment.doctorId?.name,
                                amount: appointment.amount,
                                currencySymbol
                            })
                            getAppointments()
                            getNotificationsData?.()
                            // Automatically open printable receipt modal
                            setReceiptAppointmentId(appointment._id)
                        } else {
                            notifyPaymentError(verifyData.message || 'Payment verification failed')
                            await axios.post(
                                `${backendUrl}/api/payment/fail`,
                                { appointmentId: appointment._id, reason: verifyData.message || 'Signature verification failed' },
                                { headers: { token } }
                            ).catch(() => { })
                            getAppointments()
                        }
                    } catch (err) {
                        console.error('Verification call error:', err)
                        notifyPaymentError(err, 'Payment verification failed on server')
                        await axios.post(
                            `${backendUrl}/api/payment/fail`,
                            { appointmentId: appointment._id, reason: 'Server verification error' },
                            { headers: { token } }
                        ).catch(() => { })
                        getAppointments()
                    }
                },
                prefill: {
                    name: appointment.userId?.name || '',
                    email: appointment.userId?.email || '',
                    contact: appointment.userId?.phone || ''
                },
                modal: {
                    ondismiss: async () => {
                        toast.info('Payment window closed before completion. You can retry payment anytime.')
                        await axios.post(
                            `${backendUrl}/api/payment/fail`,
                            { appointmentId: appointment._id, reason: 'Payment window closed before completion' },
                            { headers: { token } }
                        ).catch(() => { })
                        getAppointments()
                    }
                },
                theme: {
                    color: '#5f6FFF'
                }
            }

            const launchCheckout = () => {
                const rzp = new window.Razorpay(options)
                rzp.on('payment.failed', async (resp) => {
                    const reason = resp?.error?.description || resp?.error?.reason || 'Payment failed or declined.'
                    notifyPaymentError(reason)
                    await axios.post(
                        `${backendUrl}/api/payment/fail`,
                        { appointmentId: appointment._id, reason },
                        { headers: { token } }
                    ).catch(() => { })
                    getAppointments()
                })
                rzp.open()
            }

            if (window.Razorpay) {
                launchCheckout()
            } else {
                // Dynamically load razorpay script
                const script = document.createElement('script')
                script.src = 'https://checkout.razorpay.com/v1/checkout.js'
                script.onload = launchCheckout
                script.onerror = () => {
                    notifyPaymentError('Failed to load Razorpay SDK. Please check your internet connection.')
                }
                document.body.appendChild(script)
            }
        } catch (error) {
            console.error('Payment initiation error:', error)
            notifyPaymentError(error, 'Failed to start payment process')
        }
    }

    if (!token) {
        return (
            <div className='mt-10 max-w-xl mx-auto text-center py-20 px-6 bg-white rounded-3xl border border-gray-200 shadow-xs'>
                <Calendar className='w-12 h-12 text-gray-300 mx-auto mb-3' />
                <h1 className='text-xl font-bold text-gray-900'>Sign in to view your appointments</h1>
                <p className='text-xs text-gray-500 mt-2'>
                    Please log in with your patient account to track bookings, reschedule visits, or check your clinic queue.
                </p>
                <button
                    type='button'
                    onClick={() => navigate('/login')}
                    className='mt-5 px-6 py-2.5 rounded-full bg-primary hover:bg-indigo-700 text-white text-xs font-semibold transition'
                >
                    Sign In
                </button>
            </div>
        )
    }

    if (loading) {
        return (
            <div className='py-28 text-center text-gray-500 text-sm'>
                <div className='w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                Loading your appointments and clinic queue position...
            </div>
        )
    }

    return (
        <div className='mt-8 max-w-5xl mx-auto'>
            {/* Header */}
            <div className='flex items-center justify-between pb-4 border-b border-gray-200'>
                <div>
                    <h1 className='text-2xl font-bold text-gray-900'>My Appointments</h1>
                    <p className='text-xs text-gray-500 mt-1'>
                        Review upcoming appointments, monitor real-time queue wait times, or reschedule.
                    </p>
                </div>

                <button
                    onClick={getAppointments}
                    className='inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-primary bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-lg transition'
                >
                    <RefreshCw className='w-3.5 h-3.5' />
                    Refresh
                </button>
            </div>

            {/* Consultation Mode Filter Tabs */}
            <div className='flex items-center gap-2 p-1 bg-gray-100 rounded-2xl w-fit shadow-2xs mt-4 mb-2'>
                <button
                    type='button'
                    onClick={() => setFilterTab('all')}
                    className={`px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${filterTab === 'all'
                            ? 'bg-primary text-white shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                >
                    All Appointments ({appointments.length})
                </button>
                <button
                    type='button'
                    onClick={() => setFilterTab('online')}
                    className={`px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition inline-flex items-center gap-1.5 ${filterTab === 'online'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                >
                    <Video className='w-3.5 h-3.5' />
                    <span>Online Consultations ({appointments.filter(a => a.consultationType === 'online').length})</span>
                </button>
                <button
                    type='button'
                    onClick={() => setFilterTab('offline')}
                    className={`px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition inline-flex items-center gap-1.5 ${filterTab === 'offline'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                >
                    <Building2 className='w-3.5 h-3.5' />
                    <span>In-Clinic &amp; Hospital Visits ({appointments.filter(a => a.consultationType !== 'online').length})</span>
                </button>
            </div>

            {/* Appointments List */}
            <div className='mt-6 flex flex-col gap-5'>
                {(() => {
                    const filteredAppointments = appointments.filter((appt) => {
                        if (filterTab === 'online') return appt.consultationType === 'online'
                        if (filterTab === 'offline') return appt.consultationType !== 'online'
                        return true
                    })

                    if (filteredAppointments.length === 0) {
                        return (
                            <div className='text-center py-20 bg-white rounded-3xl border border-dashed border-gray-200'>
                                <Calendar className='w-12 h-12 text-gray-300 mx-auto mb-3' />
                                <h3 className='text-base font-semibold text-gray-800'>No appointments found</h3>
                                <p className='text-xs text-gray-500 mt-1'>
                                    {filterTab === 'online'
                                        ? 'You do not have any online video consultations scheduled.'
                                        : filterTab === 'offline'
                                            ? 'You do not have any in-clinic visits scheduled.'
                                            : 'You do not have any upcoming or past medical consultations.'}
                                </p>
                            </div>
                        )
                    }

                    return filteredAppointments.map((appointment) => {
                        const doctor = appointment.doctorId
                        if (!doctor) return null

                        const hospital = doctor.hospitalId
                        const queueInfo = queueData[appointment._id]

                        // Status Color Mapping
                        const statusColors = {
                            Upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
                            Confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                            'Awaiting Attendance Confirmation': 'bg-amber-50 text-amber-800 border-amber-300',
                            'Checked In': 'bg-indigo-50 text-indigo-700 border-indigo-200',
                            'In Progress': 'bg-purple-50 text-purple-700 border-purple-200',
                            Completed: 'bg-emerald-50 text-emerald-800 border-emerald-300',
                            'Patient No-Show': 'bg-rose-50 text-rose-700 border-rose-200',
                            'Doctor/Clinic No-Show': 'bg-orange-50 text-orange-700 border-orange-200',
                            Cancelled: 'bg-gray-100 text-gray-700 border-gray-300',
                            Rejected: 'bg-gray-100 text-gray-700 border-gray-300',
                            'No-Show': 'bg-rose-50 text-rose-700 border-rose-200',
                            Disputed: 'bg-amber-100 text-amber-900 border-amber-400',
                            Pending: 'bg-amber-50 text-amber-700 border-amber-200'
                        }

                        const getStatusDisplayLabel = (status) => {
                            switch (status) {
                                case 'Patient No-Show':
                                case 'No-Show':
                                    return 'PATIENT DID NOT ATTEND'
                                case 'Doctor/Clinic No-Show':
                                    return 'DOCTOR/CLINIC UNAVAILABLE'
                                case 'Awaiting Attendance Confirmation':
                                    return 'AWAITING CONFIRMATION'
                                case 'Checked In':
                                    return 'CHECKED IN'
                                case 'In Progress':
                                    return 'IN PROGRESS'
                                case 'Disputed':
                                    return 'DISPUTE UNDER REVIEW'
                                default:
                                    return String(status || 'PENDING').toUpperCase()
                            }
                        }

                        const isPastOrInactive =
                            appointment.status === 'Cancelled' ||
                            appointment.status === 'Rejected' ||
                            appointment.status === 'Completed' ||
                            appointment.status === 'Patient No-Show' ||
                            appointment.status === 'Doctor/Clinic No-Show' ||
                            appointment.status === 'No-Show' ||
                            appointment.status === 'Awaiting Attendance Confirmation' ||
                            appointment.status === 'Disputed'

                        return (
                            <div
                                key={appointment._id}
                                className='bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-md transition-all flex flex-col md:flex-row gap-6 items-start justify-between'
                            >
                                {/* Left Section: Doctor Photo & Info */}
                                <div className='flex gap-4 sm:gap-5 items-start'>
                                    <img
                                        src={resolveImageUrl(doctor.image, backendUrl)}
                                        alt={doctor.name}
                                        className='w-20 h-20 sm:w-24 sm:h-24 object-cover rounded-xl bg-blue-50 shrink-0'
                                    />

                                    <div>
                                        <div className='flex items-center gap-2 flex-wrap'>
                                            <span
                                                className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${statusColors[appointment.status] || 'bg-gray-100 text-gray-700'
                                                    }`}
                                            >
                                                {getStatusDisplayLabel(appointment.status)}
                                            </span>

                                            {/* Payment Status Pill */}
                                            {appointment.paymentStatus === 'Paid' || appointment.isPaid ? (
                                                <span className='inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md'>
                                                    <Check className='w-3 h-3' />
                                                    Paid ({currencySymbol}{appointment.amount})
                                                </span>
                                            ) : appointment.paymentStatus === 'Refund pending' ? (
                                                <span className='text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md'>
                                                    Refund Pending ({currencySymbol}{appointment.amount})
                                                </span>
                                            ) : appointment.paymentStatus === 'Refunded' ? (
                                                <span className='text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md'>
                                                    Refunded
                                                </span>
                                            ) : appointment.paymentStatus === 'Failed' ? (
                                                <span className='text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md'>
                                                    Payment Failed ({currencySymbol}{appointment.amount})
                                                </span>
                                            ) : (
                                                <span className='text-[11px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md'>
                                                    Unpaid ({currencySymbol}{appointment.amount})
                                                </span>
                                            )}
                                        </div>

                                        <h3 className='text-base sm:text-lg font-bold text-gray-900 mt-2'>
                                            {doctor.name}
                                        </h3>

                                        <p className='text-xs text-primary font-medium'>
                                            {doctor.speciality} • {doctor.degree || 'MBBS'}
                                        </p>

                                        {hospital && (
                                            <div className='flex items-center gap-1.5 text-xs text-gray-500 mt-1.5'>
                                                <Building2 className='w-3.5 h-3.5 text-gray-400 shrink-0' />
                                                <span>
                                                    {hospital.name} ({hospital.city || 'Clinic'})
                                                </span>
                                            </div>
                                        )}

                                        {/* Attendance Explanatory Banners */}
                                        {appointment.status === 'Awaiting Attendance Confirmation' && (
                                            <div className='mt-2.5 p-3 rounded-xl bg-amber-50/90 border border-amber-200 text-xs text-amber-900 flex items-start gap-2'>
                                                <AlertCircle className='w-4 h-4 text-amber-600 shrink-0 mt-0.5' />
                                                <div>
                                                    <p className='font-semibold'>Attendance Awaiting Confirmation</p>
                                                    <p className='mt-0.5 text-amber-800 text-[11px] leading-relaxed'>
                                                        Your appointment time has passed. We are waiting for the clinic to confirm whether your consultation took place.
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                        {(appointment.status === 'Patient No-Show' || appointment.status === 'No-Show') && (
                                            <div className='mt-2.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2'>
                                                <AlertCircle className='w-4 h-4 text-rose-600 shrink-0 mt-0.5' />
                                                <p className='text-[11px] leading-relaxed'>
                                                    The clinic marked that the patient did not attend this scheduled appointment.
                                                </p>
                                            </div>
                                        )}

                                        {appointment.status === 'Doctor/Clinic No-Show' && (
                                            <div className='mt-2.5 p-2.5 rounded-xl bg-orange-50 border border-orange-200 text-xs text-orange-900 flex items-start gap-2'>
                                                <AlertCircle className='w-4 h-4 text-orange-600 shrink-0 mt-0.5' />
                                                <p className='text-[11px] leading-relaxed'>
                                                    The doctor/clinic was unavailable for this consultation. If you paid online, a full refund has been initiated or you may reschedule.
                                                </p>
                                            </div>
                                        )}

                                        {appointment.status === 'Disputed' && (
                                            <div className='mt-2.5 p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-start gap-2'>
                                                <AlertTriangle className='w-4 h-4 text-amber-600 shrink-0 mt-0.5' />
                                                <div>
                                                    <p className='font-semibold'>Attendance Dispute Under Administrative Review</p>
                                                    <p className='mt-0.5 text-amber-800 text-[11px] leading-relaxed'>
                                                        You reported an issue for this appointment. Our administration team is investigating and will update your record.
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                        {/* Status Note if provided by Doctor or Admin */}
                                        {appointment.statusNote && (
                                            <div className='mt-2.5 p-2 rounded-lg bg-gray-50 border border-gray-100 text-xs text-gray-600 flex items-start gap-1.5'>
                                                <FileText className='w-3.5 h-3.5 text-primary shrink-0 mt-0.5' />
                                                <span>
                                                    <strong>Note:</strong> {appointment.statusNote}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Center: Appointment Date & Time + Queue Box */}
                                <div className='w-full md:w-auto flex-1 flex flex-col justify-between border-t md:border-t-0 md:border-l border-gray-100 md:pl-6 pt-4 md:pt-0'>
                                    <div className='grid grid-cols-2 gap-3 text-xs'>
                                        <div>
                                            <span className='text-gray-400 block'>Appointment Date</span>
                                            <span className='font-bold text-gray-800 text-sm'>
                                                {appointment.date}
                                            </span>
                                        </div>
                                        <div>
                                            <span className='text-gray-400 block'>Time Slot</span>
                                            <span className='font-bold text-gray-800 text-sm'>
                                                {formatTimeDisplay(appointment.time)}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Real-Time Live Clinic Queue Box */}
                                    {queueInfo ? (
                                        <div className='mt-4 p-3 rounded-xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100'>
                                            <div className='flex items-center justify-between text-xs font-bold text-primary'>
                                                <span className='flex items-center gap-1.5'>
                                                    <Users className='w-3.5 h-3.5' />
                                                    Clinic Queue Position: #{queueInfo.position}
                                                </span>
                                                <span className='bg-white px-2 py-0.5 rounded-full text-[10px] text-gray-700 shadow-2xs'>
                                                    Status: {queueInfo.queueStatus}
                                                </span>
                                            </div>

                                            <div className='mt-2 flex items-center justify-between text-xs text-gray-600'>
                                                <span>Patients Ahead: <strong>{queueInfo.patientsAhead}</strong></span>
                                                <span>
                                                    Est. Wait: <strong>~{queueInfo.estimatedWaitMinutes} mins</strong>
                                                </span>
                                            </div>
                                        </div>
                                    ) : appointment.status === 'Confirmed' ? (
                                        <div className='mt-3 text-[11px] text-gray-400 flex items-center gap-1'>
                                            <Clock3 className='w-3.5 h-3.5' />
                                            Queue activates on the day of appointment
                                        </div>
                                    ) : null}
                                </div>

                                {/* Right: Action Buttons */}
                                <div className='w-full md:w-44 shrink-0 flex flex-col gap-2'>
                                    {/* Video Consultation: Join Video Room Button (Enabled when paid/free and active) */}
                                    {appointment.consultationType === 'online' && (appointment.paymentStatus === 'Paid' || appointment.isPaid || (!appointment.amount && !appointment.consultationFee)) && !['Cancelled', 'Rejected', 'Completed'].includes(appointment.status) && (
                                        <button
                                            type='button'
                                            onClick={() => navigate(`/consultation/video/${appointment._id}`)}
                                            className='w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5'
                                        >
                                            <Video className='w-4 h-4' />
                                            <span>Join Video Room</span>
                                        </button>
                                    )}

                                    {/* Online Payment / Retry Button */}
                                    {(appointment.paymentStatus === 'Unpaid' || appointment.paymentStatus === 'Failed') && !appointment.isPaid && !isPastOrInactive && (
                                        <button
                                            onClick={() => handleOnlinePayment(appointment)}
                                            className={`w-full text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 ${appointment.paymentStatus === 'Failed'
                                                ? 'bg-amber-600 hover:bg-amber-700'
                                                : 'bg-primary hover:bg-indigo-700'
                                                }`}
                                        >
                                            {appointment.paymentStatus === 'Failed' ? (
                                                <>
                                                    <RefreshCw className='w-3.5 h-3.5' />
                                                    Retry Payment ({currencySymbol}{appointment.amount})
                                                </>
                                            ) : (
                                                <>
                                                    <CreditCard className='w-3.5 h-3.5' />
                                                    Pay Online ({currencySymbol}{appointment.amount})
                                                </>
                                            )}
                                        </button>
                                    )}

                                    {/* View Receipt Button for Paid and Pay at Clinic Appointments */}
                                    {(appointment.paymentStatus === 'Paid' || appointment.isPaid || appointment.isPayAtClinic) && (
                                        <button
                                            type='button'
                                            onClick={() => setReceiptAppointmentId(appointment._id)}
                                            className='w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold py-2 px-4 rounded-xl transition flex items-center justify-center gap-1.5'
                                        >
                                            <FileText className='w-3.5 h-3.5 text-emerald-600' />
                                            View Receipt
                                        </button>
                                    )}

                                    {/* Reschedule Button */}
                                    {(!isPastOrInactive || appointment.status === 'Doctor/Clinic No-Show') && appointment.status !== 'Completed' && (
                                        <button
                                            onClick={() => openRescheduleModal(appointment)}
                                            className='w-full border border-gray-300 text-gray-700 hover:border-primary hover:text-primary text-xs font-semibold py-2 px-4 rounded-xl transition'
                                        >
                                            Reschedule
                                        </button>
                                    )}

                                    {/* Report an Issue / Request Refund Button */}
                                    {(appointment.status === 'Doctor/Clinic No-Show' || (appointment.status !== 'Cancelled' && appointment.status !== 'Rejected' && appointment.status !== 'Pending')) && !appointment.dispute?.isDisputed && (
                                        <button
                                            type='button'
                                            onClick={() => {
                                                setReportModalAppt(appointment)
                                                setIssueType(appointment.status === 'Doctor/Clinic No-Show' ? 'doctor_unavailable' : 'attended_consultation')
                                                setIssueComment(appointment.status === 'Doctor/Clinic No-Show' ? 'Doctor did not join scheduled consultation within grace period.' : '')
                                            }}
                                            className='w-full border border-amber-200 bg-amber-50/40 hover:bg-amber-100/60 text-amber-900 text-xs font-semibold py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5'
                                        >
                                            <HelpCircle className='w-3.5 h-3.5 text-amber-600' />
                                            {appointment.status === 'Doctor/Clinic No-Show' ? 'Request Refund' : 'Report an Issue'}
                                        </button>
                                    )}

                                    {/* Cancel Appointment Button */}
                                    {!isPastOrInactive && (
                                        <button
                                            onClick={() => setCancelConfirmItem(appointment)}
                                            className='w-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold py-2 px-4 rounded-xl transition'
                                        >
                                            Cancel
                                        </button>
                                    )}
                                </div>
                            </div>
                        )
                    })
                })()}
            </div>

            {/* Reschedule Modal */}
            {rescheduleItem && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-200'>
                        <div className='flex items-center justify-between pb-4 border-b border-gray-100'>
                            <div>
                                <h3 className='text-lg font-bold text-gray-900'>Reschedule Appointment</h3>
                                <p className='text-xs text-gray-500'>
                                    With {rescheduleItem.doctorId?.name || 'Doctor'}
                                </p>
                            </div>
                            <button
                                onClick={() => setRescheduleItem(null)}
                                className='p-1.5 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4'>
                            <DoctorSlotCalendar
                                key={rescheduleItem._id}
                                doctor={
                                    doctors.find((d) => d._id === rescheduleItem.doctorId?._id) ||
                                    rescheduleItem.doctorId
                                }
                                doctorId={rescheduleItem.doctorId?._id}
                                backendUrl={backendUrl}
                                selectedDate={selectedRescheduleDate}
                                onSelectDate={setSelectedRescheduleDate}
                                selectedTime={selectedRescheduleTime}
                                onSelectTime={setSelectedRescheduleTime}
                                compact
                                refreshKey={rescheduleRefreshKey}
                            />
                        </div>

                        {/* Modal Action Buttons */}
                        <div className='mt-6 pt-4 border-t border-gray-100 flex items-center justify-end gap-3'>
                            <button
                                onClick={() => setRescheduleItem(null)}
                                className='px-5 py-2.5 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                onClick={submitRescheduleHandler}
                                disabled={isRescheduling || !selectedRescheduleTime}
                                className='px-6 py-2.5 rounded-full text-xs font-semibold bg-primary hover:bg-indigo-700 text-white shadow-md disabled:opacity-50'
                            >
                                {isRescheduling ? 'Rescheduling...' : 'Confirm Reschedule'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Cancel Confirmation Modal */}
            {cancelConfirmItem && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200'>
                        <h3 className='text-base font-bold text-gray-900'>Cancel Appointment?</h3>
                        <p className='text-xs text-gray-600 mt-2 leading-relaxed'>
                            Are you sure you want to cancel your appointment with{' '}
                            <strong>{cancelConfirmItem.doctorId?.name || 'this doctor'}</strong> on{' '}
                            <strong>{cancelConfirmItem.date}</strong> at{' '}
                            <strong>{formatTimeDisplay(cancelConfirmItem.time)}</strong>? The doctor will be notified and the slot will open for other patients.
                        </p>
                        <div className='mt-6 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setCancelConfirmItem(null)}
                                disabled={isCancelling}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Keep Appointment
                            </button>
                            <button
                                type='button'
                                onClick={() => cancelAppointmentHandler(cancelConfirmItem._id)}
                                disabled={isCancelling}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50'
                            >
                                {isCancelling ? 'Cancelling...' : 'Confirm Cancel'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Report an Issue Modal */}
            {reportModalAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-200'>
                        <div className='flex items-center justify-between pb-4 border-b border-gray-100'>
                            <div>
                                <h3 className='text-lg font-bold text-gray-900 flex items-center gap-2'>
                                    <HelpCircle className='w-5 h-5 text-amber-600' />
                                    Report Appointment Issue
                                </h3>
                                <p className='text-xs text-gray-500 mt-0.5'>
                                    Scheduled with {reportModalAppt.doctorId?.name} on {reportModalAppt.date} at {formatTimeDisplay(reportModalAppt.time)}
                                </p>
                            </div>
                            <button
                                onClick={() => setReportModalAppt(null)}
                                className='p-1.5 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <form onSubmit={handleReportIssueSubmit} className='mt-4 space-y-4'>
                            <p className='text-xs text-gray-600'>
                                Please select what occurred regarding your scheduled appointment. This will be sent directly to Prescripto administrators for verification:
                            </p>

                            <div className='space-y-2 text-xs text-gray-700'>
                                {[
                                    { id: 'attended_consultation', label: 'I attended the appointment' },
                                    { id: 'did_not_attend', label: 'I did not attend' },
                                    { id: 'doctor_unavailable', label: 'The doctor was unavailable' },
                                    { id: 'clinic_closed', label: 'The clinic was closed' },
                                    { id: 'online_not_connected', label: 'My online consultation did not connect' },
                                    { id: 'other', label: 'Other issue' }
                                ].map((opt) => (
                                    <label
                                        key={opt.id}
                                        className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition ${issueType === opt.id
                                                ? 'bg-amber-50/80 border-amber-300 text-amber-950 font-semibold'
                                                : 'border-gray-200 hover:bg-gray-50'
                                            }`}
                                    >
                                        <input
                                            type='radio'
                                            name='issueType'
                                            value={opt.id}
                                            checked={issueType === opt.id}
                                            onChange={(e) => setIssueType(e.target.value)}
                                            className='w-4 h-4 text-amber-600 accent-amber-600'
                                        />
                                        <span>{opt.label}</span>
                                    </label>
                                ))}
                            </div>

                            <div>
                                <label className='block text-xs font-semibold text-gray-700 mb-1'>
                                    Additional Details (Optional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={issueComment}
                                    onChange={(e) => setIssueComment(e.target.value)}
                                    placeholder='Explain what happened so our support team can verify clinic records...'
                                    className='w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-amber-500 focus:bg-white resize-none'
                                    maxLength={500}
                                />
                            </div>

                            <div className='p-3 bg-blue-50 border border-blue-100 rounded-xl text-[11px] text-blue-800 leading-relaxed'>
                                <strong>Note:</strong> Submitting a report initiates an administrative dispute review. It does not automatically complete the appointment or alter verified billing records until investigated.
                            </div>

                            <div className='pt-3 border-t border-gray-100 flex items-center justify-end gap-3'>
                                <button
                                    type='button'
                                    onClick={() => setReportModalAppt(null)}
                                    className='px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100'
                                >
                                    Cancel
                                </button>
                                <button
                                    type='submit'
                                    disabled={isSubmittingReport}
                                    className='px-5 py-2 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs disabled:opacity-50'
                                >
                                    {isSubmittingReport ? 'Submitting...' : 'Submit Report'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Payment Receipt Modal */}
            {receiptAppointmentId && (
                <PaymentReceiptModal
                    appointmentId={receiptAppointmentId}
                    backendUrl={backendUrl}
                    token={token}
                    currencySymbol={currencySymbol}
                    onClose={() => setReceiptAppointmentId(null)}
                />
            )}

            {/* Payment Gateway Configuration Modal */}
            {showConfigModal && (
                <PaymentConfigModal
                    message={configMessage}
                    onClose={() => setShowConfigModal(false)}
                />
            )}
        </div>
    )
}

export default Myappointments
