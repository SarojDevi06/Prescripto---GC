import React, { useContext, useEffect, useState, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../context/AppContext'
import { resolveImageUrl } from '../utils/imageHelper'
import { assets } from '../assets/assets_frontend/assets'
import DoctorSlotCalendar from '../components/DoctorSlotCalendar'
import PaymentReceiptModal from '../components/PaymentReceiptModal'
import PaymentConfigModal from '../components/PaymentConfigModal'
import {
    notifyRescheduleConfirmed,
    notifyRescheduleError,
    notifyPaymentConfirmed,
    notifyPaymentError,
    extractApiError,
    formatToastDate,
    formatToastTime
} from '../utils/toastHelper'
import {
    Calendar,
    CalendarCheck,
    CalendarX,
    CheckCircle2,
    Clock3,
    Building2,
    RefreshCw,
    CreditCard,
    Users,
    X,
    FileText,
    Check,
    Search,
    RotateCcw,
    ArrowRight,
    Stethoscope,
    Receipt,
    Video,
    MapPin,
    Download,
    Bot,
    Sparkles,
    AlertCircle
} from 'lucide-react'

const UPCOMING_STATUSES = new Set(['Pending', 'Upcoming', 'Confirmed', 'Checked In', 'In Progress'])
const COMPLETED_STATUSES = new Set(['Completed'])
const CANCELLED_STATUSES = new Set(['Cancelled', 'Rejected', 'No-Show', 'Patient No-Show', 'Doctor/Clinic No-Show', 'Awaiting Attendance Confirmation', 'Disputed'])

const STATUS_BADGE_CLASSES = {
    Upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    Confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Awaiting Attendance Confirmation': 'bg-amber-50 text-amber-800 border-amber-300',
    'Checked In': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'In Progress': 'bg-purple-50 text-purple-700 border-purple-200',
    Completed: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    Cancelled: 'bg-gray-100 text-gray-700 border-gray-300',
    Rejected: 'bg-gray-100 text-gray-700 border-gray-300',
    'Patient No-Show': 'bg-rose-50 text-rose-700 border-rose-200',
    'Doctor/Clinic No-Show': 'bg-orange-50 text-orange-700 border-orange-200',
    'No-Show': 'bg-rose-50 text-rose-700 border-rose-200',
    Disputed: 'bg-amber-100 text-amber-900 border-amber-400'
}

const formatActorLabel = (appointment) => {
    if (appointment.status === 'Rejected') return 'Declined by Doctor'
    if (appointment.status === 'Patient No-Show' || appointment.status === 'No-Show') return 'Patient Did Not Attend'
    if (appointment.status === 'Doctor/Clinic No-Show') return 'Doctor/Clinic Unavailable'
    if (appointment.status === 'Awaiting Attendance Confirmation') return 'Awaiting Confirmation'
    if (appointment.status === 'Disputed') return 'Dispute Under Review'
    if (appointment.status === 'Cancelled') {
        if (appointment.cancelledBy === 'patient') return 'Cancelled by You'
        if (appointment.cancelledBy === 'doctor') return 'Cancelled by Doctor'
        if (appointment.cancelledBy === 'admin') return 'Cancelled by Clinic Admin'
        return 'Cancelled'
    }
    return appointment.status
}

const PatientDashboard = () => {
    const navigate = useNavigate()
    const {
        backendUrl,
        currencySymbol,
        token,
        userData,
        isPaymentEnabled,
        paymentConfig,
        getPaymentConfig,
        doctors,
        getNotificationsData
    } = useContext(AppContext)

    const [appointments, setAppointments] = useState([])
    const [loading, setLoading] = useState(true)
    const [queueData, setQueueData] = useState({})

    // Payment Receipt & Configuration Modals
    const [receiptAppointmentId, setReceiptAppointmentId] = useState(null)
    const [showConfigModal, setShowConfigModal] = useState(false)
    const [configMessage, setConfigMessage] = useState('')

    // Dashboard filter & search state
    const [activeTab, setActiveTab] = useState('upcoming')
    const [searchQuery, setSearchQuery] = useState('')

    // Cancel confirmation modal state
    const [cancelConfirmItem, setCancelConfirmItem] = useState(null)
    const [isCancelling, setIsCancelling] = useState(false)

    // Reschedule modal state
    const [rescheduleItem, setRescheduleItem] = useState(null)
    const [selectedRescheduleDate, setSelectedRescheduleDate] = useState('')
    const [selectedRescheduleTime, setSelectedRescheduleTime] = useState('')
    const [isRescheduling, setIsRescheduling] = useState(false)
    const [rescheduleRefreshKey, setRescheduleRefreshKey] = useState(0)

    // Completed / paid receipt summary modal
    const [summaryItem, setSummaryItem] = useState(null)

    // Digital prescription view modal state
    const [viewPrescription, setViewPrescription] = useState(null)

    // AI Consultation state
    const [aiConsultations, setAiConsultations] = useState([])
    const [loadingAi, setLoadingAi] = useState(false)
    const [viewAiSummary, setViewAiSummary] = useState(null)

    const fetchQueueStatus = useCallback(
        async (appointmentId) => {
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
        },
        [backendUrl, token]
    )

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
                const list = data.appointments || []
                setAppointments(list)
                list.forEach((appt) => {
                    if (appt.status === 'Confirmed') {
                        fetchQueueStatus(appt._id)
                    }
                })
            } else {
                toast.error(data.message || 'Failed to load appointments')
            }
        } catch (error) {
            console.error('Error fetching appointments:', error)
            toast.error(extractApiError(error, 'Failed to load appointments'))
        } finally {
            setLoading(false)
        }
    }, [backendUrl, token, fetchQueueStatus])

    const fetchAiConsultations = useCallback(async () => {
        if (!token) return
        try {
            setLoadingAi(true)
            const { data } = await axios.get(`${backendUrl}/api/assistant/consultations/my`, {
                headers: { token }
            })
            if (data.success) {
                setAiConsultations(data.consultations || [])
            }
        } catch (error) {
            console.error('Error fetching AI consultations:', error)
        } finally {
            setLoadingAi(false)
        }
    }, [backendUrl, token])

    useEffect(() => {
        getAppointments()
        getPaymentConfig()
        fetchAiConsultations()
    }, [getAppointments, getPaymentConfig, fetchAiConsultations])

    // Categorized & sorted appointment buckets
    const categorized = useMemo(() => {
        const upcoming = []
        const completed = []
        const cancelled = []
        const online = []
        const offline = []

        appointments.forEach((appt) => {
            if (!appt?.doctorId) return
            if (UPCOMING_STATUSES.has(appt.status)) {
                upcoming.push(appt)
            } else if (COMPLETED_STATUSES.has(appt.status)) {
                completed.push(appt)
            } else if (CANCELLED_STATUSES.has(appt.status)) {
                cancelled.push(appt)
            }

            if (appt.consultationType === 'online') {
                online.push(appt)
            } else {
                offline.push(appt)
            }
        })

        // Soonest upcoming visits first
        upcoming.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
        // Most recent completed / cancelled first
        completed.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
        cancelled.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
        online.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
        offline.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))

        const all = [...upcoming, ...completed, ...cancelled]
        return { upcoming, completed, cancelled, online, offline, all }
    }, [appointments])

    const visibleAppointments = useMemo(() => {
        const bucket = categorized[activeTab] || categorized.upcoming
        const q = searchQuery.trim().toLowerCase()
        if (!q) return bucket

        return bucket.filter((appt) => {
            const docName = (appt.doctorId?.name || '').toLowerCase()
            const spec = (appt.doctorId?.speciality || '').toLowerCase()
            const hosp = (appt.doctorId?.hospitalId?.name || '').toLowerCase()
            const date = (appt.date || '').toLowerCase()
            const status = (appt.status || '').toLowerCase()
            return (
                docName.includes(q) ||
                spec.includes(q) ||
                hosp.includes(q) ||
                date.includes(q) ||
                status.includes(q)
            )
        })
    }, [categorized, activeTab, searchQuery])

    const visibleAiConsultations = useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        if (!q) return aiConsultations
        return aiConsultations.filter((c) => {
            const title = (c.sessionTitle || '').toLowerCase()
            const complaint = (c.chiefComplaint || '').toLowerCase()
            const lang = (c.preferredLanguage || '').toLowerCase()
            const status = (c.status || '').toLowerCase()
            return title.includes(q) || complaint.includes(q) || lang.includes(q) || status.includes(q)
        })
    }, [aiConsultations, searchQuery])

    const confirmedCount = categorized.upcoming.filter((a) => a.status === 'Confirmed').length
    const pendingCount = categorized.upcoming.filter((a) => a.status === 'Pending').length
    const nextAppointment = categorized.upcoming[0] || null

    // Cancel handler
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

    // Reschedule handlers
    const openRescheduleModal = (appointment) => {
        setRescheduleItem(appointment)
        setSelectedRescheduleDate('')
        setSelectedRescheduleTime('')
    }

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

    // Razorpay payment handler (Genuine Gateway Checkout with UPI, QR, GPay, Cards, Net Banking)
    const handleOnlinePayment = async (appointment) => {
        if (!isPaymentEnabled) {
            setShowConfigModal(true)
            setConfigMessage(paymentConfig?.message || 'Razorpay API credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured in backend/.env.')
            return
        }

        try {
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

            const options = {
                key: orderData.keyId,
                amount: orderData.amount,
                currency: orderData.currency || 'INR',
                name: 'Prescripto Healthcare',
                description: `Consultation fee for Dr. ${appointment.doctorId?.name || 'Specialist'}`,
                order_id: orderData.orderId,
                handler: async function (response) {
                    try {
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
                    name: userData?.name || '',
                    email: userData?.email || '',
                    contact: userData?.phone || ''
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
                <h1 className='text-xl font-bold text-gray-900'>Sign in to access your Patient Dashboard</h1>
                <p className='text-xs text-gray-500 mt-2'>
                    Log in with your patient account to track upcoming consultations, completed visits, and cancelled bookings.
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
                Loading your patient dashboard...
            </div>
        )
    }

    const tabs = [
        { key: 'upcoming', label: 'Upcoming', count: categorized.upcoming.length },
        { key: 'ai_consultations', label: 'AI Consultations', count: aiConsultations.length },
        { key: 'online', label: 'Online Video', count: categorized.online.length },
        { key: 'offline', label: 'Clinic Visit', count: categorized.offline.length },
        { key: 'completed', label: 'Completed', count: categorized.completed.length },
        { key: 'cancelled', label: 'Cancelled', count: categorized.cancelled.length },
        { key: 'all', label: 'All History', count: categorized.all.length }
    ]

    return (
        <div className='mt-8 max-w-6xl mx-auto'>
            {/* Dashboard Header */}
            <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-gray-200'>
                <div className='flex items-center gap-4'>
                    <img
                        src={
                            userData?.image
                                ? resolveImageUrl(userData.image, backendUrl)
                                : assets.profile_pic
                        }
                        onError={(e) => {
                            e.currentTarget.src = assets.profile_pic
                        }}
                        alt={userData?.name || 'Patient'}
                        onClick={() => navigate('/my-profile')}
                        title='View or update profile photo'
                        className='w-14 h-14 rounded-2xl object-cover bg-blue-50 border-2 border-primary/20 cursor-pointer shrink-0 hover:opacity-90 transition'
                    />
                    <div>
                        <span className='text-[11px] font-bold uppercase tracking-wider text-primary'>
                            Patient Portal
                        </span>
                        <h1 className='text-2xl sm:text-3xl font-bold text-gray-900 mt-0.5'>
                            Welcome, {userData?.name ? userData.name.split(' ')[0] : 'Patient'}
                        </h1>
                        <p className='text-xs text-gray-500 mt-1'>
                            Manage your upcoming consultations, review completed visit summaries, and rebook cancelled appointments.
                        </p>
                    </div>
                </div>

                <div className='flex flex-wrap items-center gap-2.5'>
                    <button
                        type='button'
                        onClick={() => {
                            getAppointments()
                            fetchAiConsultations()
                        }}
                        className='inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 hover:text-primary bg-white border border-gray-200 hover:bg-gray-50 px-3.5 py-2 rounded-xl transition'
                    >
                        <RefreshCw className='w-3.5 h-3.5' />
                        Refresh
                    </button>
                    <button
                        type='button'
                        onClick={() => navigate('/doctors')}
                        className='inline-flex items-center gap-1.5 text-xs font-semibold bg-primary hover:bg-indigo-700 text-white px-4 py-2 rounded-xl shadow-xs transition'
                    >
                        <Stethoscope className='w-3.5 h-3.5' />
                        Book New Appointment
                    </button>
                </div>
            </div>

            {/* Summary KPI Cards */}
            <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mt-6'>
                <button
                    type='button'
                    onClick={() => setActiveTab('upcoming')}
                    className={`text-left rounded-2xl p-4 border transition-all ${activeTab === 'upcoming'
                            ? 'bg-indigo-50/70 border-primary/40 shadow-xs'
                            : 'bg-white border-gray-200 hover:border-primary/30'
                        }`}
                >
                    <div className='flex items-center justify-between'>
                        <span className='text-xs font-semibold text-gray-500'>Upcoming Visits</span>
                        <CalendarCheck className='w-4 h-4 text-primary' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900 mt-2'>{categorized.upcoming.length}</p>
                    <p className='text-[11px] text-gray-500 mt-1'>
                        {confirmedCount} confirmed • {pendingCount} awaiting approval
                    </p>
                </button>

                <button
                    type='button'
                    onClick={() => setActiveTab('ai_consultations')}
                    className={`text-left rounded-2xl p-4 border transition-all ${activeTab === 'ai_consultations'
                            ? 'bg-purple-50/70 border-purple-300 shadow-xs'
                            : 'bg-white border-gray-200 hover:border-purple-200'
                        }`}
                >
                    <div className='flex items-center justify-between'>
                        <span className='text-xs font-semibold text-gray-500'>AI Consultations</span>
                        <Bot className='w-4 h-4 text-purple-600' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900 mt-2'>{aiConsultations.length}</p>
                    <p className='text-[11px] text-gray-500 mt-1'>
                        24/7 AI Health Assistant
                    </p>
                </button>

                <button
                    type='button'
                    onClick={() => setActiveTab('completed')}
                    className={`text-left rounded-2xl p-4 border transition-all ${activeTab === 'completed'
                            ? 'bg-blue-50/70 border-blue-300 shadow-xs'
                            : 'bg-white border-gray-200 hover:border-blue-200'
                        }`}
                >
                    <div className='flex items-center justify-between'>
                        <span className='text-xs font-semibold text-gray-500'>Completed Visits</span>
                        <CheckCircle2 className='w-4 h-4 text-blue-600' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900 mt-2'>{categorized.completed.length}</p>
                    <p className='text-[11px] text-gray-500 mt-1'>
                        Past consultations & receipts
                    </p>
                </button>

                <button
                    type='button'
                    onClick={() => setActiveTab('cancelled')}
                    className={`text-left rounded-2xl p-4 border transition-all ${activeTab === 'cancelled'
                            ? 'bg-rose-50/70 border-rose-300 shadow-xs'
                            : 'bg-white border-gray-200 hover:border-rose-200'
                        }`}
                >
                    <div className='flex items-center justify-between'>
                        <span className='text-xs font-semibold text-gray-500'>Cancelled / Declined</span>
                        <CalendarX className='w-4 h-4 text-rose-600' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900 mt-2'>{categorized.cancelled.length}</p>
                    <p className='text-[11px] text-gray-500 mt-1'>
                        Quick rebooking available
                    </p>
                </button>

                <div className='rounded-2xl p-4 border border-gray-200 bg-white'>
                    <div className='flex items-center justify-between'>
                        <span className='text-xs font-semibold text-gray-500'>Next Scheduled</span>
                        <Clock3 className='w-4 h-4 text-emerald-600' />
                    </div>
                    {nextAppointment ? (
                        <>
                            <p className='text-sm font-bold text-gray-900 mt-2 truncate'>
                                {formatToastDate(nextAppointment.date)}
                            </p>
                            <p className='text-[11px] text-emerald-700 font-semibold mt-1 truncate'>
                                {formatToastTime(nextAppointment.time)} • {nextAppointment.doctorId?.name}
                            </p>
                        </>
                    ) : (
                        <>
                            <p className='text-sm font-bold text-gray-700 mt-2'>None scheduled</p>
                            <button
                                type='button'
                                onClick={() => navigate('/doctors')}
                                className='text-[11px] text-primary font-semibold mt-1 inline-flex items-center gap-1 hover:underline'
                            >
                                Find a doctor <ArrowRight className='w-3 h-3' />
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Category Tabs & Search Toolbar */}
            <div className='mt-7 flex flex-col md:flex-row md:items-center justify-between gap-3'>
                <div className='flex flex-wrap items-center gap-2'>
                    {tabs.map((tab) => {
                        const isActive = activeTab === tab.key
                        return (
                            <button
                                key={tab.key}
                                type='button'
                                onClick={() => setActiveTab(tab.key)}
                                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold border transition ${isActive
                                        ? 'bg-primary text-white border-primary shadow-xs'
                                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                    }`}
                            >
                                <span>{tab.label}</span>
                                <span
                                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${isActive
                                            ? 'bg-white/20 text-white'
                                            : 'bg-gray-100 text-gray-700'
                                        }`}
                                >
                                    {tab.count}
                                </span>
                            </button>
                        )
                    })}
                </div>

                <div className='relative w-full md:w-72'>
                    <Search className='w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2' />
                    <input
                        type='text'
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder='Filter by doctor, speciality, date...'
                        className='w-full pl-9 pr-3 py-2 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-primary transition'
                    />
                </div>
            </div>

            {/* Appointments / AI Consultations List */}
            {activeTab === 'ai_consultations' ? (
                <div className='mt-5 flex flex-col gap-4'>
                    <div className='p-4 rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50 to-blue-50 border border-indigo-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3'>
                        <div className='flex items-center gap-3'>
                            <div className='w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs'>
                                <Bot className='w-5 h-5' />
                            </div>
                            <div>
                                <h4 className='text-sm font-bold text-gray-900 flex items-center gap-2'>
                                    AI Health Assistant Consultations
                                    <span className='px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700'>24/7 Available</span>
                                </h4>
                                <p className='text-xs text-gray-600 mt-0.5'>
                                    Multilingual AI guidance & preliminary symptom evaluation. Sessions generate educational summaries, not official doctor prescriptions.
                                </p>
                            </div>
                        </div>
                        <button
                            type='button'
                            onClick={() => window.dispatchEvent(new CustomEvent('prescripto:open-assistant', { detail: { mode: 'consultation' } }))}
                            className='shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition'
                        >
                            <Sparkles className='w-3.5 h-3.5' />
                            Start New AI Consultation
                        </button>
                    </div>

                    {visibleAiConsultations.length === 0 ? (
                        <div className='text-center py-16 px-6 bg-white rounded-3xl border border-dashed border-gray-200'>
                            <Bot className='w-11 h-11 text-gray-300 mx-auto mb-3' />
                            <h3 className='text-base font-semibold text-gray-800'>
                                No AI Health Consultations Found
                            </h3>
                            <p className='text-xs text-gray-500 mt-1 max-w-md mx-auto'>
                                {searchQuery.trim()
                                    ? 'No AI consultations matched your search filter.'
                                    : 'You have not started any AI Health Assistant consultations yet. Get instant medical guidance, symptom triaging, and health education in multiple languages anytime.'}
                            </p>
                            <button
                                type='button'
                                onClick={() => window.dispatchEvent(new CustomEvent('prescripto:open-assistant', { detail: { mode: 'consultation' } }))}
                                className='mt-4 px-5 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition inline-flex items-center gap-1.5'
                            >
                                <Bot className='w-4 h-4' /> Consult AI Assistant
                            </button>
                        </div>
                    ) : (
                        visibleAiConsultations.map((session) => {
                            const isCompleted = session.status === 'Completed'
                            return (
                                <div
                                    key={session._id}
                                    className='bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-md transition-all flex flex-col md:flex-row gap-6 items-start justify-between'
                                >
                                    {/* Left: AI Info & Badges */}
                                    <div className='flex gap-4 sm:gap-5 items-start'>
                                        <div className='w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white shrink-0 shadow-xs'>
                                            <Bot className='w-8 h-8 sm:w-10 sm:h-10' />
                                        </div>
                                        <div>
                                            <div className='flex flex-wrap items-center gap-2'>
                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full'>
                                                    <Sparkles className='w-3 h-3 text-indigo-600' />
                                                    AI Health Assistant
                                                </span>
                                                <span
                                                    className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                                                        session.status === 'Completed'
                                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                                            : session.status === 'In Progress'
                                                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                                                            : session.status === 'Cancelled'
                                                            ? 'bg-gray-100 text-gray-700 border-gray-300'
                                                            : 'bg-blue-50 text-blue-700 border-blue-200'
                                                    }`}
                                                >
                                                    {session.status}
                                                </span>
                                                {session.preferredLanguage && (
                                                    <span className='text-[11px] font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md'>
                                                        Lang: {session.preferredLanguage.toUpperCase()}
                                                    </span>
                                                )}
                                                <span className='text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md'>
                                                    Educational • Free
                                                </span>
                                            </div>

                                            <h3 className='text-base sm:text-lg font-bold text-gray-900 mt-2'>
                                                {session.sessionTitle || 'AI Health Consultation'}
                                            </h3>

                                            {session.chiefComplaint && (
                                                <p className='text-xs text-gray-600 mt-1'>
                                                    <strong className='text-gray-800'>Topic / Complaint:</strong> {session.chiefComplaint}
                                                </p>
                                            )}

                                            {session.sessionSummary?.possibleTopics?.length > 0 && (
                                                <div className='flex flex-wrap items-center gap-1.5 mt-2'>
                                                    {session.sessionSummary.possibleTopics.map((topic, i) => (
                                                        <span key={i} className='text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium'>
                                                            {topic}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}

                                            <div className='mt-2.5 p-2 rounded-lg bg-indigo-50/50 border border-indigo-100 text-[11px] text-indigo-900 flex items-start gap-1.5'>
                                                <AlertCircle className='w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5' />
                                                <span>
                                                    AI guidance only. Does not replace a registered doctor or provide official prescriptions.
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Center: Session Timing */}
                                    <div className='w-full md:w-auto flex-1 flex flex-col justify-between border-t md:border-t-0 md:border-l border-gray-100 md:pl-6 pt-4 md:pt-0'>
                                        <div className='grid grid-cols-2 gap-3 text-xs'>
                                            <div>
                                                <span className='text-gray-400 block'>Session Date</span>
                                                <span className='font-bold text-gray-800 text-sm'>
                                                    {formatToastDate(session.startedAt || session.createdAt)}
                                                </span>
                                            </div>
                                            <div>
                                                <span className='text-gray-400 block'>Duration</span>
                                                <span className='font-bold text-gray-800 text-sm'>
                                                    {session.durationMinutes ? `${session.durationMinutes} mins` : isCompleted ? 'Completed' : 'Active'}
                                                </span>
                                            </div>
                                        </div>

                                        <div className='mt-3 text-[11px] text-gray-500'>
                                            Messages Exchanged: <strong>{session.messages?.length || 0}</strong>
                                        </div>
                                    </div>

                                    {/* Right: Actions */}
                                    <div className='w-full md:w-48 shrink-0 flex flex-col gap-2'>
                                        {session.sessionSummary && (
                                            <button
                                                type='button'
                                                onClick={() => setViewAiSummary(session)}
                                                className='w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5'
                                            >
                                                <FileText className='w-3.5 h-3.5' />
                                                Educational Summary
                                            </button>
                                        )}
                                        <button
                                            type='button'
                                            onClick={() => window.dispatchEvent(new CustomEvent('prescripto:open-assistant', { detail: { mode: 'consultation' } }))}
                                            className='w-full border border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-semibold py-2 px-4 rounded-xl transition flex items-center justify-center gap-1.5'
                                        >
                                            <Bot className='w-3.5 h-3.5 text-indigo-600' />
                                            Open Assistant
                                        </button>
                                        <button
                                            type='button'
                                            onClick={() => navigate('/doctors')}
                                            className='w-full border border-gray-200 text-gray-600 hover:bg-gray-50 text-xs font-semibold py-2 px-4 rounded-xl transition flex items-center justify-center gap-1.5'
                                        >
                                            <Stethoscope className='w-3.5 h-3.5' />
                                            Consult Real Doctor
                                        </button>
                                    </div>
                                </div>
                            )
                        })
                    )}
                </div>
            ) : (
                /* Regular Doctor Appointments List */
                <div className='mt-5 flex flex-col gap-4'>
                {visibleAppointments.length === 0 ? (
                    <div className='text-center py-16 px-6 bg-white rounded-3xl border border-dashed border-gray-200'>
                        <Calendar className='w-11 h-11 text-gray-300 mx-auto mb-3' />
                        <h3 className='text-base font-semibold text-gray-800'>
                            No {activeTab === 'all' ? '' : `${activeTab} `}appointments found
                        </h3>
                        <p className='text-xs text-gray-500 mt-1 max-w-md mx-auto'>
                            {searchQuery.trim()
                                ? 'No appointments matched your search filter. Try clearing the search box.'
                                : activeTab === 'upcoming'
                                    ? 'You have no upcoming consultations scheduled right now.'
                                    : activeTab === 'completed'
                                        ? 'Completed consultations and visit summaries will appear here after your visit.'
                                        : 'You have no cancelled or declined appointments.'}
                        </p>
                        {activeTab === 'upcoming' && !searchQuery.trim() && (
                            <button
                                type='button'
                                onClick={() => navigate('/doctors')}
                                className='mt-4 px-5 py-2 rounded-full bg-primary hover:bg-indigo-700 text-white text-xs font-semibold transition'
                            >
                                Browse Specialists
                            </button>
                        )}
                    </div>
                ) : (
                    visibleAppointments.map((appointment) => {
                        const doctor = appointment.doctorId
                        const hospital = doctor.hospitalId
                        const queueInfo = queueData[appointment._id]
                        const isUpcoming = UPCOMING_STATUSES.has(appointment.status)
                        const isCompleted = COMPLETED_STATUSES.has(appointment.status)
                        const isCancelled = CANCELLED_STATUSES.has(appointment.status)

                        return (
                            <div
                                key={appointment._id}
                                className='bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-md transition-all flex flex-col md:flex-row gap-6 items-start justify-between'
                            >
                                {/* Left: Doctor Info & Badges */}
                                <div className='flex gap-4 sm:gap-5 items-start'>
                                    <img
                                        src={resolveImageUrl(doctor.image, backendUrl)}
                                        alt={doctor.name}
                                        className='w-20 h-20 sm:w-24 sm:h-24 object-cover rounded-xl bg-blue-50 shrink-0'
                                    />

                                    <div>
                                        <div className='flex flex-wrap items-center gap-2'>
                                            <span
                                                className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${STATUS_BADGE_CLASSES[appointment.status] ||
                                                    'bg-gray-100 text-gray-700 border-gray-200'
                                                    }`}
                                            >
                                                {isCancelled ? formatActorLabel(appointment) : appointment.status}
                                            </span>

                                            {appointment.consultationType === 'online' ? (
                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full'>
                                                    <Video className='w-3 h-3 text-blue-600' />
                                                    Online Video
                                                </span>
                                            ) : (
                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full'>
                                                    <Building2 className='w-3 h-3 text-emerald-600' />
                                                    Clinic Visit
                                                </span>
                                            )}

                                            {appointment.payAtClinic ? (
                                                <span className='inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-100/70 border border-emerald-300 px-2 py-0.5 rounded-md'>
                                                    Pay at Clinic ({currencySymbol}{appointment.amount})
                                                </span>
                                            ) : appointment.paymentStatus === 'Paid' || appointment.isPaid ? (
                                                <span className='inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md'>
                                                    <Check className='w-3 h-3' />
                                                    Paid ({currencySymbol}{appointment.amount})
                                                </span>
                                            ) : appointment.paymentStatus === 'Refunded' ? (
                                                <span className='text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md'>
                                                    Refunded ({currencySymbol}{appointment.amount})
                                                </span>
                                            ) : appointment.paymentStatus === 'Refund pending' ? (
                                                <span className='text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md'>
                                                    Refund Pending
                                                </span>
                                            ) : appointment.paymentStatus === 'Failed' ? (
                                                <span className='text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md'>
                                                    Payment Failed ({currencySymbol}{appointment.amount})
                                                </span>
                                            ) : (
                                                <span className='text-[11px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md'>
                                                    Fee: {currencySymbol}{appointment.amount} (Unpaid)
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
                                                    {hospital.name}
                                                    {hospital.city ? ` (${hospital.city})` : ''}
                                                </span>
                                            </div>
                                        )}

                                        {appointment.consultationType !== 'online' && (appointment.clinicAddress || doctor.address) && (
                                            <div className='flex items-start gap-1.5 text-xs text-gray-600 mt-1.5'>
                                                <MapPin className='w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5' />
                                                <span>
                                                    <strong>Clinic:</strong> {appointment.clinicAddress || [doctor.address?.line1, doctor.address?.line2].filter(Boolean).join(', ')}
                                                </span>
                                            </div>
                                        )}

                                        {appointment.reason && (
                                            <p className='text-xs text-gray-500 mt-1.5'>
                                                <strong className='text-gray-700'>Reason:</strong> {appointment.reason}
                                            </p>
                                        )}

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

                                {/* Center: Date, Time & Queue */}
                                <div className='w-full md:w-auto flex-1 flex flex-col justify-between border-t md:border-t-0 md:border-l border-gray-100 md:pl-6 pt-4 md:pt-0'>
                                    <div className='grid grid-cols-2 gap-3 text-xs'>
                                        <div>
                                            <span className='text-gray-400 block'>Appointment Date</span>
                                            <span className='font-bold text-gray-800 text-sm'>
                                                {formatToastDate(appointment.date)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className='text-gray-400 block'>Time Slot</span>
                                            <span className='font-bold text-gray-800 text-sm'>
                                                {formatToastTime(appointment.time)}
                                            </span>
                                        </div>
                                    </div>

                                    {isUpcoming && queueInfo ? (
                                        <div className='mt-4 p-3 rounded-xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100'>
                                            <div className='flex items-center justify-between text-xs font-bold text-primary'>
                                                <span className='flex items-center gap-1.5'>
                                                    <Users className='w-3.5 h-3.5' />
                                                    Queue Position: #{queueInfo.position}
                                                </span>
                                                <span className='bg-white px-2 py-0.5 rounded-full text-[10px] text-gray-700 shadow-2xs'>
                                                    {queueInfo.queueStatus}
                                                </span>
                                            </div>
                                            <div className='mt-2 flex items-center justify-between text-xs text-gray-600'>
                                                <span>
                                                    Patients Ahead: <strong>{queueInfo.patientsAhead}</strong>
                                                </span>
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
                                    ) : appointment.status === 'Pending' ? (
                                        <div className='mt-3 text-[11px] text-amber-700 flex items-center gap-1'>
                                            <Clock3 className='w-3.5 h-3.5' />
                                            Awaiting confirmation from {doctor.name}
                                        </div>
                                    ) : null}
                                </div>

                                {/* Right: Category-Specific Action Buttons */}
                                <div className='w-full md:w-48 shrink-0 flex flex-col gap-2'>
                                    {isUpcoming && (
                                        <>
                                            {appointment.consultationType === 'online' && appointment.status !== 'Cancelled' && appointment.status !== 'Rejected' && (
                                                <button
                                                    type='button'
                                                    onClick={() => navigate(`/consultation/video/${appointment._id}`)}
                                                    className='w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5'
                                                >
                                                    <Video className='w-3.5 h-3.5' />
                                                    Join Video Call
                                                </button>
                                            )}

                                            {(appointment.paymentStatus === 'Unpaid' || appointment.paymentStatus === 'Failed') && !appointment.isPaid && (
                                                <button
                                                    type='button'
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

                                            {appointment.prescriptionId && (
                                                <button
                                                    type='button'
                                                    onClick={() => setViewPrescription(appointment.prescriptionId)}
                                                    className='w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-semibold py-2 px-4 rounded-xl transition flex items-center justify-center gap-1.5'
                                                >
                                                    <FileText className='w-3.5 h-3.5 text-emerald-600' />
                                                    View Prescription
                                                </button>
                                            )}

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

                                            <button
                                                type='button'
                                                onClick={() => openRescheduleModal(appointment)}
                                                className='w-full border border-gray-300 text-gray-700 hover:border-primary hover:text-primary text-xs font-semibold py-2 px-4 rounded-xl transition'
                                            >
                                                Reschedule
                                            </button>

                                            <button
                                                type='button'
                                                onClick={() => setCancelConfirmItem(appointment)}
                                                className='w-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold py-2 px-4 rounded-xl transition'
                                            >
                                                Cancel Appointment
                                            </button>
                                        </>
                                    )}

                                    {isCompleted && (
                                        <>
                                            {appointment.prescriptionId && (
                                                <button
                                                    type='button'
                                                    onClick={() => setViewPrescription(appointment.prescriptionId)}
                                                    className='w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5'
                                                >
                                                    <FileText className='w-3.5 h-3.5' />
                                                    View Prescription
                                                </button>
                                            )}
                                            <button
                                                type='button'
                                                onClick={() => navigate(`/appointment/${doctor._id}`)}
                                                className='w-full bg-primary hover:bg-indigo-700 text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5'
                                            >
                                                <RotateCcw className='w-3.5 h-3.5' />
                                                Book Follow-up
                                            </button>
                                            <button
                                                type='button'
                                                onClick={() => setSummaryItem(appointment)}
                                                className='w-full border border-gray-300 text-gray-700 hover:border-primary hover:text-primary text-xs font-semibold py-2 px-4 rounded-xl transition flex items-center justify-center gap-1.5'
                                            >
                                                <Receipt className='w-3.5 h-3.5' />
                                                Visit Summary
                                            </button>
                                            {(appointment.paymentStatus === 'Paid' || appointment.isPaid) && (
                                                <button
                                                    type='button'
                                                    onClick={() => setReceiptAppointmentId(appointment._id)}
                                                    className='w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold py-2 px-4 rounded-xl transition flex items-center justify-center gap-1.5'
                                                >
                                                    <FileText className='w-3.5 h-3.5 text-emerald-600' />
                                                    Payment Receipt
                                                </button>
                                            )}
                                        </>
                                    )}

                                    {isCancelled && (
                                        <>
                                            <button
                                                type='button'
                                                onClick={() => navigate(`/appointment/${doctor._id}`)}
                                                className='w-full bg-primary hover:bg-indigo-700 text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5'
                                            >
                                                <RotateCcw className='w-3.5 h-3.5' />
                                                Rebook Appointment
                                            </button>
                                            <button
                                                type='button'
                                                onClick={() => setSummaryItem(appointment)}
                                                className='w-full border border-gray-200 text-gray-600 hover:bg-gray-50 text-xs font-semibold py-2 px-4 rounded-xl transition'
                                            >
                                                View Details
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        )
                    })
                )}
            </div>
            )}

            {/* Reschedule Modal (with DoctorSlotCalendar) */}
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
                                type='button'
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

                        <div className='mt-6 pt-4 border-t border-gray-100 flex items-center justify-end gap-3'>
                            <button
                                type='button'
                                onClick={() => setRescheduleItem(null)}
                                className='px-5 py-2.5 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='button'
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
                            <strong>{formatToastDate(cancelConfirmItem.date)}</strong> at{' '}
                            <strong>{formatToastTime(cancelConfirmItem.time)}</strong>? The doctor will be notified and the slot will open for other patients.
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
                                {isCancelling ? 'Cancelling...' : 'Yes, Cancel'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Visit Summary & Receipt Modal */}
            {summaryItem && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-gray-200'>
                        <div className='flex items-center justify-between pb-4 border-b border-gray-100'>
                            <div>
                                <h3 className='text-lg font-bold text-gray-900'>Consultation Summary</h3>
                                <p className='text-[11px] text-gray-400 mt-0.5'>
                                    Booking Ref: {summaryItem._id}
                                </p>
                            </div>
                            <button
                                type='button'
                                onClick={() => setSummaryItem(null)}
                                className='p-1.5 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 space-y-3 text-xs'>
                            <div className='flex justify-between py-2 border-b border-gray-100'>
                                <span className='text-gray-500'>Doctor</span>
                                <span className='font-semibold text-gray-900'>
                                    {summaryItem.doctorId?.name} ({summaryItem.doctorId?.speciality})
                                </span>
                            </div>
                            {summaryItem.doctorId?.hospitalId?.name && (
                                <div className='flex justify-between py-2 border-b border-gray-100'>
                                    <span className='text-gray-500'>Clinic / Hospital</span>
                                    <span className='font-semibold text-gray-900'>
                                        {summaryItem.doctorId.hospitalId.name}
                                    </span>
                                </div>
                            )}
                            <div className='flex justify-between py-2 border-b border-gray-100'>
                                <span className='text-gray-500'>Date & Time</span>
                                <span className='font-semibold text-gray-900'>
                                    {formatToastDate(summaryItem.date)} • {formatToastTime(summaryItem.time)}
                                </span>
                            </div>
                            <div className='flex justify-between py-2 border-b border-gray-100'>
                                <span className='text-gray-500'>Appointment Status</span>
                                <span className='font-semibold text-gray-900'>
                                    {formatActorLabel(summaryItem)}
                                </span>
                            </div>
                            <div className='flex justify-between py-2 border-b border-gray-100'>
                                <span className='text-gray-500'>Consultation Fee</span>
                                <span className='font-semibold text-gray-900'>
                                    {currencySymbol}{summaryItem.amount} ({summaryItem.paymentStatus})
                                </span>
                            </div>
                            {summaryItem.paymentId && (
                                <div className='flex justify-between py-2 border-b border-gray-100'>
                                    <span className='text-gray-500'>Payment ID</span>
                                    <span className='font-mono text-[11px] text-gray-700'>
                                        {summaryItem.paymentId}
                                    </span>
                                </div>
                            )}
                            {summaryItem.reason && (
                                <div className='py-2'>
                                    <span className='text-gray-500 block mb-1'>Reason for Visit</span>
                                    <p className='text-gray-800 bg-gray-50 p-2.5 rounded-xl border border-gray-100'>
                                        {summaryItem.reason}
                                    </p>
                                </div>
                            )}
                            {summaryItem.statusNote && (
                                <div className='py-1'>
                                    <span className='text-gray-500 block mb-1'>Doctor / Clinic Note</span>
                                    <p className='text-gray-800 bg-blue-50/50 p-2.5 rounded-xl border border-blue-100'>
                                        {summaryItem.statusNote}
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className='mt-6 pt-4 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setSummaryItem(null)}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Close
                            </button>
                            <button
                                type='button'
                                onClick={() => {
                                    const docId = summaryItem.doctorId?._id
                                    setSummaryItem(null)
                                    if (docId) navigate(`/appointment/${docId}`)
                                }}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-primary hover:bg-indigo-700 text-white'
                            >
                                Book with {summaryItem.doctorId?.name || 'Doctor'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Digital Prescription Modal */}
            {viewPrescription && (
                <div className='fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto'>
                    <div className='bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl my-8 max-h-[90vh] overflow-y-auto'>
                        <div className='flex items-center justify-between pb-4 border-b border-gray-100'>
                            <div className='flex items-center gap-2.5'>
                                <div className='p-2 bg-emerald-50 text-emerald-700 rounded-xl'>
                                    <FileText className='w-5 h-5' />
                                </div>
                                <div>
                                    <h3 className='text-base font-bold text-gray-900'>Prescripto Digital Rx</h3>
                                    <p className='text-xs text-gray-500'>
                                        Clinical prescription issued by {viewPrescription.doctorName || 'Doctor'}
                                    </p>
                                </div>
                            </div>
                            <button
                                type='button'
                                onClick={() => setViewPrescription(null)}
                                className='text-gray-400 hover:text-gray-600 p-1'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 space-y-4 text-xs'>
                            <div className='grid grid-cols-2 gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100'>
                                <div>
                                    <span className='text-gray-400 block'>Consulting Doctor</span>
                                    <span className='font-bold text-gray-900'>{viewPrescription.doctorName || 'Authorized Doctor'}</span>
                                    <span className='text-[11px] text-primary block'>{viewPrescription.doctorSpeciality}</span>
                                </div>
                                <div>
                                    <span className='text-gray-400 block'>Date Issued</span>
                                    <span className='font-bold text-gray-900'>{viewPrescription.prescriptionDate || new Date().toISOString().split('T')[0]}</span>
                                </div>
                            </div>

                            {viewPrescription.diagnosis && (
                                <div>
                                    <span className='font-bold text-gray-700 uppercase tracking-wider block mb-1'>Clinical Diagnosis</span>
                                    <p className='text-sm font-semibold text-gray-900 bg-emerald-50/60 p-2.5 rounded-xl border border-emerald-100'>
                                        {viewPrescription.diagnosis}
                                    </p>
                                </div>
                            )}

                            {viewPrescription.medicines && viewPrescription.medicines.length > 0 && (
                                <div>
                                    <span className='font-bold text-gray-700 uppercase tracking-wider block mb-2'>Prescribed Medicines</span>
                                    <div className='space-y-2'>
                                        {viewPrescription.medicines.map((med, idx) => (
                                            <div key={idx} className='p-2.5 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-between flex-wrap gap-2'>
                                                <div>
                                                    <span className='font-bold text-gray-900'>{med.name}</span>
                                                    {med.dosage && <span className='text-gray-500 ml-1.5'>({med.dosage})</span>}
                                                </div>
                                                <div className='flex items-center gap-2 text-[11px] text-gray-600 font-medium'>
                                                    {med.frequency && <span className='bg-white px-2 py-0.5 rounded border border-gray-200'>{med.frequency}</span>}
                                                    {med.duration && <span className='bg-white px-2 py-0.5 rounded border border-gray-200'>{med.duration}</span>}
                                                    {med.instructions && <span className='text-emerald-700'>{med.instructions}</span>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {viewPrescription.testsRecommended && viewPrescription.testsRecommended.length > 0 && (
                                <div>
                                    <span className='font-bold text-gray-700 uppercase tracking-wider block mb-1'>Recommended Clinical Tests</span>
                                    <ul className='list-disc list-inside bg-gray-50 p-2.5 rounded-xl border border-gray-100 text-gray-800 space-y-1'>
                                        {viewPrescription.testsRecommended.map((t, i) => (
                                            <li key={i}>{t}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {viewPrescription.advice && (
                                <div>
                                    <span className='font-bold text-gray-700 uppercase tracking-wider block mb-1'>Doctor's Advice & Lifestyle</span>
                                    <p className='text-gray-700 bg-blue-50/50 p-2.5 rounded-xl border border-blue-100 leading-relaxed'>
                                        {viewPrescription.advice}
                                    </p>
                                </div>
                            )}

                            <div className='p-2.5 rounded-xl bg-gray-50 border border-gray-200 text-[11px] text-gray-500'>
                                🛡️ Verified electronic prescription issued by an authorized doctor on Prescripto.
                            </div>
                        </div>

                        <div className='mt-6 pt-4 border-t border-gray-100 flex items-center justify-end gap-3'>
                            <button
                                type='button'
                                onClick={() => window.print()}
                                className='px-4 py-2 rounded-full border border-gray-300 text-gray-700 hover:bg-gray-100 text-xs font-semibold inline-flex items-center gap-1.5'
                            >
                                <Download className='w-3.5 h-3.5' /> Print / Save
                            </button>
                            <button
                                type='button'
                                onClick={() => setViewPrescription(null)}
                                className='px-5 py-2 rounded-full bg-primary hover:bg-indigo-700 text-white text-xs font-semibold'
                            >
                                Close
                            </button>
                        </div>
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

            {/* AI Educational Consultation Summary Modal */}
            {viewAiSummary && (
                <div className='fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto'>
                    <div className='bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl my-8 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200'>
                        <div className='flex items-center justify-between pb-4 border-b border-gray-100'>
                            <div className='flex items-center gap-2.5'>
                                <div className='p-2.5 bg-indigo-50 text-indigo-700 rounded-xl'>
                                    <Bot className='w-6 h-6' />
                                </div>
                                <div>
                                    <h3 className='text-base font-bold text-gray-900'>
                                        AI Health Assistant Educational Summary
                                    </h3>
                                    <p className='text-xs text-gray-500'>
                                        Session: {viewAiSummary.sessionTitle || 'Health Guidance'} • {formatToastDate(viewAiSummary.startedAt || viewAiSummary.createdAt)}
                                    </p>
                                </div>
                            </div>
                            <button
                                type='button'
                                onClick={() => setViewAiSummary(null)}
                                className='text-gray-400 hover:text-gray-600 p-1'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 space-y-4 text-xs'>
                            {/* Mandatory Educational Disclaimer */}
                            <div className='p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3'>
                                <AlertCircle className='w-5 h-5 text-amber-600 shrink-0 mt-0.5' />
                                <div>
                                    <span className='font-bold block uppercase tracking-wider text-[11px] text-amber-800'>
                                        Important Medical Disclaimer
                                    </span>
                                    <p className='mt-1 leading-relaxed text-[11px]'>
                                        {viewAiSummary.sessionSummary?.educationalDisclaimer ||
                                            'This summary is AI-generated for educational and informational purposes only. It is NOT an official medical prescription or clinical diagnosis. Please consult a registered human medical practitioner for clinical evaluation and prescription.'}
                                    </p>
                                </div>
                            </div>

                            {/* Summary Overview */}
                            <div className='p-4 bg-gray-50 rounded-2xl border border-gray-100'>
                                <span className='font-bold text-gray-700 uppercase tracking-wider block mb-1.5'>
                                    Consultation Overview
                                </span>
                                <p className='text-gray-800 leading-relaxed whitespace-pre-line'>
                                    {viewAiSummary.sessionSummary?.summaryText || 'No summary text available.'}
                                </p>
                            </div>

                            {/* Topics & Specialties */}
                            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                                {viewAiSummary.sessionSummary?.possibleTopics?.length > 0 && (
                                    <div className='p-3.5 bg-slate-50 rounded-2xl border border-slate-100'>
                                        <span className='font-bold text-gray-700 uppercase tracking-wider block mb-2'>
                                            Topics Covered
                                        </span>
                                        <ul className='space-y-1'>
                                            {viewAiSummary.sessionSummary.possibleTopics.map((topic, i) => (
                                                <li key={i} className='text-gray-700 flex items-center gap-1.5'>
                                                    <span className='w-1.5 h-1.5 rounded-full bg-indigo-500'></span>
                                                    {topic}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {viewAiSummary.sessionSummary?.recommendedSpecialties?.length > 0 && (
                                    <div className='p-3.5 bg-blue-50/60 rounded-2xl border border-blue-100'>
                                        <span className='font-bold text-blue-900 uppercase tracking-wider block mb-2'>
                                            Recommended Doctor Specialties
                                        </span>
                                        <div className='flex flex-wrap gap-1.5'>
                                            {viewAiSummary.sessionSummary.recommendedSpecialties.map((spec, i) => (
                                                <button
                                                    key={i}
                                                    type='button'
                                                    onClick={() => {
                                                        setViewAiSummary(null)
                                                        navigate(`/doctors/${spec}`)
                                                    }}
                                                    className='text-[11px] font-semibold bg-white text-blue-700 border border-blue-200 hover:border-blue-400 px-2.5 py-1 rounded-lg transition inline-flex items-center gap-1 shadow-2xs'
                                                >
                                                    <Stethoscope className='w-3 h-3' />
                                                    {spec}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Self Care Guidance */}
                            {viewAiSummary.sessionSummary?.selfCareGuidance?.length > 0 && (
                                <div className='p-3.5 bg-emerald-50/60 rounded-2xl border border-emerald-100'>
                                    <span className='font-bold text-emerald-900 uppercase tracking-wider block mb-2'>
                                        Self-Care & Supportive Measures
                                    </span>
                                    <ul className='space-y-1.5'>
                                        {viewAiSummary.sessionSummary.selfCareGuidance.map((item, i) => (
                                            <li key={i} className='text-emerald-800 flex items-start gap-1.5'>
                                                <CheckCircle2 className='w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5' />
                                                <span>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {/* Red Flags / Emergency Warnings */}
                            {viewAiSummary.sessionSummary?.redFlags?.length > 0 && (
                                <div className='p-3.5 bg-rose-50/60 rounded-2xl border border-rose-100'>
                                    <span className='font-bold text-rose-900 uppercase tracking-wider block mb-2'>
                                        Red Flag Symptoms (Seek Immediate Medical Care)
                                    </span>
                                    <ul className='space-y-1.5'>
                                        {viewAiSummary.sessionSummary.redFlags.map((item, i) => (
                                            <li key={i} className='text-rose-800 flex items-start gap-1.5'>
                                                <AlertCircle className='w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5' />
                                                <span>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>

                        <div className='mt-6 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3'>
                            <button
                                type='button'
                                onClick={() => window.print()}
                                className='px-4 py-2 rounded-full border border-gray-300 text-gray-700 hover:bg-gray-100 text-xs font-semibold inline-flex items-center gap-1.5'
                            >
                                <Download className='w-3.5 h-3.5' /> Print / Save
                            </button>
                            <div className='flex items-center gap-2'>
                                <button
                                    type='button'
                                    onClick={() => setViewAiSummary(null)}
                                    className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                                >
                                    Close
                                </button>
                                <button
                                    type='button'
                                    onClick={() => {
                                        setViewAiSummary(null)
                                        navigate('/doctors')
                                    }}
                                    className='px-5 py-2 rounded-full bg-primary hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5'
                                >
                                    <Stethoscope className='w-3.5 h-3.5' />
                                    Book Real Doctor
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default PatientDashboard
