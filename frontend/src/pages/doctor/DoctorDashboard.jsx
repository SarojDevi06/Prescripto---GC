import React, { useContext, useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { toast } from 'react-toastify'
import { notifySuccess, notifyError } from '../../utils/toastHelper'
import {
    Calendar,
    Users,
    Clock,
    Star,
    CheckCircle,
    AlertCircle,
    TrendingUp,
    Check,
    X,
    Video,
    PhoneCall,
    DollarSign
} from 'lucide-react'

const DoctorDashboard = () => {
    const navigate = useNavigate()
    const { backendUrl, dToken, doctorProfile, currencySymbol, loadDoctorProfileData } = useContext(AppContext)

    const [dashboardData, setDashboardData] = useState(null)
    const [loading, setLoading] = useState(true)
    const [actionLoading, setActionLoading] = useState(false)
    const [liveStatus, setLiveStatus] = useState(doctorProfile?.liveAvailabilityStatus || 'offline')
    const [statusUpdating, setStatusUpdating] = useState(false)
    const [incomingInstantRequest, setIncomingInstantRequest] = useState(null)
    const [respondingInstant, setRespondingInstant] = useState(false)

    // Online activation modal
    const [showActivationModal, setShowActivationModal] = useState(false)
    const [activationFee, setActivationFee] = useState(doctorProfile?.fees || 500)
    const [activationConsent, setActivationConsent] = useState(true)
    const [activationLanguages, setActivationLanguages] = useState('English, Hindi')
    const [submittingActivation, setSubmittingActivation] = useState(false)

    const isPending = doctorProfile?.approvalStatus === 'pending'

    const fetchDoctorDashboard = useCallback(async () => {
        if (!dToken || isPending) {
            setLoading(false)
            return
        }

        try {
            const { data } = await axios.get(`${backendUrl}/api/doctor/dashboard`, {
                headers: { token: dToken }
            })

            if (data.success) {
                setDashboardData(data)
                if (data.liveAvailabilityStatus) {
                    setLiveStatus(data.liveAvailabilityStatus)
                }
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Doctor dashboard error:', error)
            toast.error(error.response?.data?.message || 'Failed to load dashboard')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, dToken, isPending])

    useEffect(() => {
        if (doctorProfile?.approvalStatus === 'pending') {
            setLoading(false)
            return
        }
        fetchDoctorDashboard()
    }, [doctorProfile, fetchDoctorDashboard])

    // Background poll for incoming instant video consultation requests
    useEffect(() => {
        if (!dToken || isPending) return

        const pollInstant = async () => {
            try {
                const { data } = await axios.get(`${backendUrl}/api/doctor/instant-requests`, {
                    headers: { token: dToken }
                })
                if (data.success && data.requests && data.requests.length > 0) {
                    setIncomingInstantRequest(data.requests[0])
                } else {
                    setIncomingInstantRequest(null)
                }
            } catch (err) {
                // background poll failure - ignore
            }
        }

        pollInstant()
        const interval = setInterval(pollInstant, 3000)
        return () => clearInterval(interval)
    }, [backendUrl, dToken, isPending])

    const handleUpdateLiveStatus = async (newStatus) => {
        setStatusUpdating(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/live-status`,
                { liveAvailabilityStatus: newStatus },
                { headers: { token: dToken } }
            )
            if (data.success) {
                setLiveStatus(data.liveAvailabilityStatus)
                toast.success(`Availability status updated: ${newStatus.replace(/_/g, ' ')}`)
            } else {
                toast.error(data.message)
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update live status')
        } finally {
            setStatusUpdating(false)
        }
    }

    const handleRespondInstant = async (action, rejectionReason = '') => {
        if (!incomingInstantRequest) return
        setRespondingInstant(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/instant-respond/${incomingInstantRequest._id}`,
                { action, rejectionReason },
                { headers: { token: dToken } }
            )
            if (data.success) {
                if (action === 'accept') {
                    toast.success('Consultation accepted! Connecting to video room...')
                    const appId = incomingInstantRequest._id
                    setIncomingInstantRequest(null)
                    navigate(`/consultation/video/${appId}`)
                } else {
                    toast.info('Consultation request declined')
                    setIncomingInstantRequest(null)
                }
            } else {
                toast.error(data.message)
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to respond to consultation request')
        } finally {
            setRespondingInstant(false)
        }
    }

    const handleRequestOnlineActivation = async (e) => {
        e.preventDefault()
        if (!activationConsent) {
            toast.error('You must consent to the NMC Telemedicine Practice Guidelines.')
            return
        }
        setSubmittingActivation(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/doctor/video-consultation/request`,
                {
                    fee: Number(activationFee) || 500,
                    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
                    availableSlots: ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'],
                    slotDuration: 30,
                    languages: activationLanguages.split(',').map(s => s.trim()).filter(Boolean),
                    instructions: 'Please connect 5 minutes prior to the scheduled consultation with any previous medical records.'
                },
                { headers: { token: dToken } }
            )
            if (data.success) {
                toast.success('Online Consultation activation request submitted for Admin review!')
                setShowActivationModal(false)
                fetchDoctorDashboard()
                if (typeof loadDoctorProfileData === 'function') loadDoctorProfileData()
            } else {
                toast.error(data.message || 'Failed to submit activation request')
            }
        } catch (err) {
            console.error('Activation request error:', err)
            toast.error(err.response?.data?.message || 'Unable to submit activation request')
        } finally {
            setSubmittingActivation(false)
        }
    }

    // Quick Action on Pending Request (Accept/Reject)
    const handleQuickAction = async (appointmentId, status) => {
        setActionLoading(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/appointments/${appointmentId}/status`,
                { status, note: status === 'Confirmed' ? 'Accepted by doctor' : 'Doctor unavailable' },
                { headers: { token: dToken } }
            )

            if (data.success) {
                if (status === 'Confirmed') {
                    notifySuccess('The patient has been notified and added to the schedule.', 'Booking Confirmed!')
                } else {
                    notifySuccess('Appointment request declined.')
                }
                fetchDoctorDashboard()
            } else {
                notifyError(data.message, 'Failed to update appointment status')
            }
        } catch (error) {
            console.error('Status change error:', error)
            notifyError(error, 'Failed to update appointment status')
        } finally {
            setActionLoading(false)
        }
    }

    if (loading) {
        return (
            <div className='py-28 text-center text-gray-500 text-sm'>
                <div className='w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                Loading clinical dashboard metrics...
            </div>
        )
    }

    if (isPending) {
        return (
            <div className='bg-white border border-gray-200/90 rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto shadow-xs'>
                <Clock className='w-12 h-12 text-amber-500 mx-auto mb-3 animate-pulse' />
                <h2 className='text-lg font-bold text-gray-800'>Account Awaiting Approval</h2>
                <p className='text-xs text-gray-500 mt-2 leading-relaxed'>
                    Your doctor profile is currently undergoing verification by our clinic administration. Once approved, your consultation schedule, active patient requests, and live clinic queue will automatically activate here.
                </p>
                <div className='mt-6 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold'>
                    Status: Pending Verification
                </div>
            </div>
        )
    }

    if (!dashboardData) {
        return (
            <div className='py-20 text-center text-gray-500 text-sm'>
                Unable to load doctor dashboard data.
            </div>
        )
    }

    const { stats, chart, pendingRequests, upcomingOnlineConsultations = [], reliability } = dashboardData

    // Check if there's any active or imminent online video consultation today
    const now = new Date()
    const currentHours = now.getHours()
    const currentMins = now.getMinutes()
    const currentTimeInMinutes = currentHours * 60 + currentMins

    const activeOrImminentOnline = upcomingOnlineConsultations.find((appt) => {
        if (!appt.time || !appt.time.includes(':')) return false
        const [h, m] = appt.time.split(':').map(Number)
        const apptMinutes = h * 60 + m
        // Imminent if within 15 minutes before or up to 45 mins after slot start
        const diff = apptMinutes - currentTimeInMinutes
        return diff <= 15 && diff >= -45
    }) || upcomingOnlineConsultations[0]

    return (
        <div className='flex flex-col gap-6'>
            {/* Page Header */}
            <div>
                <h1 className='text-2xl font-bold text-gray-900'>Clinical Dashboard</h1>
                <p className='text-xs text-gray-500 mt-1'>
                    Daily overview of patient consultations, schedule capacity and practice earnings.
                </p>
            </div>

            {/* Online Video Consultation Activation Callout if not yet approved */}
            {doctorProfile && !doctorProfile.consultationModes?.online?.enabled && (
                <div className='bg-gradient-to-r from-purple-800 to-indigo-900 text-white rounded-3xl p-5 sm:p-6 shadow-md border border-purple-700/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-4'>
                    <div className='flex items-center gap-3.5'>
                        <div className='w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center text-white shrink-0 shadow-inner'>
                            <Video className='w-6 h-6' />
                        </div>
                        <div>
                            <div className='inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-white/20 text-purple-200 border border-white/20'>
                                <span>Prescripto Telemedicine Marketplace</span>
                            </div>
                            <h3 className='text-base sm:text-lg font-bold text-white mt-1'>
                                {doctorProfile?.consultationModes?.online?.approvalStatus === 'pending_approval'
                                    ? 'Online Consultation Activation Request Under Review'
                                    : 'Expand Your Reach: Enable Online Video Consultations'}
                            </h3>
                            <p className='text-xs text-purple-200/90 mt-0.5'>
                                {doctorProfile?.consultationModes?.online?.approvalStatus === 'pending_approval'
                                    ? 'Your request to offer verified online video consultations has been submitted to the admin panel for credential review.'
                                    : 'Consult with patients nationwide via encrypted HD video calls, set your consultation fee, and manage your teleconsultation slots.'}
                            </p>
                        </div>
                    </div>

                    {doctorProfile?.consultationModes?.online?.approvalStatus !== 'pending_approval' && (
                        <button
                            type='button'
                            onClick={() => setShowActivationModal(true)}
                            className='bg-white text-purple-900 hover:bg-purple-50 font-extrabold text-xs px-6 py-3 rounded-2xl shadow-lg transition inline-flex items-center gap-2 shrink-0 cursor-pointer w-full md:w-auto justify-center'
                        >
                            <Video className='w-4 h-4 text-purple-700' />
                            <span>Enable Online Consultation</span>
                        </button>
                    )}
                </div>
            )}

            {/* Urgent Live Consultation Callout Banner if an online appointment is starting now or upcoming today */}
            {activeOrImminentOnline && (
                <div className='bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-950 text-white rounded-3xl p-5 sm:p-6 shadow-md border border-blue-600 flex flex-col md:flex-row items-start md:items-center justify-between gap-4'>
                    <div className='flex items-center gap-3.5'>
                        <div className='w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center text-white shrink-0 shadow-inner'>
                            <Video className='w-6 h-6 animate-pulse' />
                        </div>
                        <div>
                            <div className='inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-white/20 text-blue-100 border border-white/20'>
                                <span>Confirmed Online Telehealth Consultation</span>
                            </div>
                            <h3 className='text-base sm:text-lg font-bold text-white mt-1'>
                                Scheduled with {activeOrImminentOnline.userId?.name || 'Patient'} at {activeOrImminentOnline.time}
                            </h3>
                            <p className='text-xs text-blue-100/90 mt-0.5'>
                                Date: {activeOrImminentOnline.date} • Fee: {currencySymbol}{activeOrImminentOnline.amount || activeOrImminentOnline.consultationFee} • Status: {activeOrImminentOnline.status}
                            </p>
                        </div>
                    </div>

                    <button
                        type='button'
                        onClick={() => navigate(`/consultation/video/${activeOrImminentOnline._id}`)}
                        className='bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs px-6 py-3 rounded-2xl shadow-lg transition inline-flex items-center gap-2 shrink-0 cursor-pointer w-full md:w-auto justify-center'
                    >
                        <Video className='w-4 h-4' />
                        <span>Join Video Room Now</span>
                    </button>
                </div>
            )}

            {/* Live Availability Status Control Bar */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4'>
                <div className='flex items-center gap-3.5'>
                    <div className={`p-3 rounded-2xl ${liveStatus === 'online_now' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-gray-100 text-gray-600'}`}>
                        <Video className='w-6 h-6' />
                    </div>
                    <div>
                        <div className='flex items-center gap-2'>
                            <span className='text-[11px] font-bold text-gray-500 uppercase tracking-wider'>
                                Live Telehealth Availability
                            </span>
                            <span className={`w-2.5 h-2.5 rounded-full ${
                                liveStatus === 'online_now' ? 'bg-emerald-500 animate-ping' :
                                liveStatus === 'busy' ? 'bg-amber-500' :
                                liveStatus === 'available_today' ? 'bg-blue-500' : 'bg-gray-400'
                            }`}></span>
                        </div>
                        <h2 className='text-base sm:text-lg font-bold text-gray-900 mt-0.5'>
                            {liveStatus === 'online_now'
                                ? 'Online Now – Accepting Instant Patient Video Consultations'
                                : liveStatus === 'available_today'
                                ? 'Available Today for Scheduled Video & Clinic Appointments'
                                : liveStatus === 'busy'
                                ? 'Busy – Currently Conducting Consultation'
                                : liveStatus === 'next_available_slot'
                                ? 'Next Available Slot Mode'
                                : 'Offline – Not Accepting Instant Consultations'}
                        </h2>
                    </div>
                </div>

                <div className='flex items-center gap-2 w-full md:w-auto'>
                    <select
                        value={liveStatus}
                        disabled={statusUpdating}
                        onChange={(e) => handleUpdateLiveStatus(e.target.value)}
                        className='bg-slate-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold text-gray-800 outline-none focus:border-emerald-600 transition w-full md:w-auto cursor-pointer shadow-2xs'
                    >
                        <option value='online_now'>🟢 Online Now (Accept Instant Calls)</option>
                        <option value='available_today'>🔵 Available Today</option>
                        <option value='next_available_slot'>🟣 Next Available Slot</option>
                        <option value='busy'>🟡 Busy – In Consultation</option>
                        <option value='offline'>⚪ Offline</option>
                        <option value='temporarily_unavailable'>⚪ Temporarily Unavailable</option>
                    </select>
                </div>
            </div>

            {/* Incoming Instant Consultation Request Modal / Alert */}
            {incomingInstantRequest && (
                <div className='fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200'>
                    <div className='bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border-2 border-emerald-500 text-center relative'>
                        <div className='w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-4 animate-bounce'>
                            <PhoneCall className='w-8 h-8' />
                        </div>
                        <span className='px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800'>
                            Incoming Instant Video Consultation
                        </span>
                        <h3 className='text-xl font-bold text-gray-900 mt-2'>
                            {incomingInstantRequest.userId?.name || 'Patient'}
                        </h3>
                        <p className='text-xs text-gray-500 mt-0.5 font-medium'>
                            Preferred Language: {incomingInstantRequest.preferredLanguage || 'English'}
                        </p>

                        <div className='bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200 text-xs text-left mt-4 text-emerald-950'>
                            <span className='font-bold text-[11px] uppercase tracking-wider block text-emerald-800 mb-1'>Patient Chief Complaint:</span>
                            <p className='italic leading-relaxed font-medium'>"{incomingInstantRequest.reason || 'Immediate consultation requested'}"</p>
                            <div className='mt-2.5 pt-2 border-t border-emerald-200/80 flex items-center justify-between font-bold'>
                                <span>Doctor Earnings:</span>
                                <span className='text-emerald-950 text-sm'>{currencySymbol}{incomingInstantRequest.doctorEarningsAmount || Math.round((incomingInstantRequest.consultationFee || 500) * 0.9)}</span>
                            </div>
                        </div>

                        <div className='flex items-center justify-center gap-3 mt-6'>
                            <button
                                type='button'
                                disabled={respondingInstant}
                                onClick={() => handleRespondInstant('reject', 'Doctor busy in clinic')}
                                className='px-4 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-100 font-semibold text-xs text-gray-700 flex-1 transition'
                            >
                                Decline
                            </button>
                            <button
                                type='button'
                                disabled={respondingInstant}
                                onClick={() => handleRespondInstant('accept')}
                                className='px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md flex items-center justify-center gap-1.5 flex-1 transition'
                            >
                                <Video className='w-4 h-4' />
                                <span>Accept &amp; Connect</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Stat Cards Grid */}
            <div className='grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4'>
                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-500 mb-2'>
                        <span className='text-xs font-semibold'>Total Bookings</span>
                        <Calendar className='w-4 h-4 text-emerald-600' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900'>{stats.total}</p>
                    <span className='text-[10px] text-gray-400 mt-1 block'>All-time consultations</span>
                </div>

                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-amber-600 mb-2'>
                        <span className='text-xs font-semibold'>Pending Requests</span>
                        <Clock className='w-4 h-4' />
                    </div>
                    <p className='text-2xl font-bold text-amber-700'>{stats.pending}</p>
                    <span className='text-[10px] text-amber-500 mt-1 block'>Awaiting confirmation</span>
                </div>

                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-emerald-600 mb-2'>
                        <span className='text-xs font-semibold'>Today's Visits</span>
                        <Users className='w-4 h-4' />
                    </div>
                    <p className='text-2xl font-bold text-emerald-700'>{stats.today}</p>
                    <span className='text-[10px] text-emerald-500 mt-1 block'>Scheduled for today</span>
                </div>

                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-blue-600 mb-2'>
                        <span className='text-xs font-semibold'>Completed Visits</span>
                        <CheckCircle className='w-4 h-4' />
                    </div>
                    <p className='text-2xl font-bold text-blue-700'>{stats.completed}</p>
                    <span className='text-[10px] text-blue-500 mt-1 block'>Treated patients</span>
                </div>

                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-cyan-700 mb-2'>
                        <span className='text-xs font-semibold'>Online Earnings</span>
                        <Video className='w-4 h-4 text-cyan-600' />
                    </div>
                    <p className='text-2xl font-bold text-cyan-800'>
                        {currencySymbol}{stats.onlineEarnings || 0}
                    </p>
                    <span className='text-[10px] text-cyan-600 mt-1 block'>Video visits</span>
                </div>

                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-emerald-700 mb-2'>
                        <span className='text-xs font-semibold'>Total Revenue</span>
                        <span className='text-xs font-bold'>{currencySymbol}</span>
                    </div>
                    <p className='text-2xl font-bold text-emerald-800'>
                        {currencySymbol}{stats.earnings}
                    </p>
                    <span className='text-[10px] text-emerald-600 mt-1 block'>Net earned revenue</span>
                </div>
            </div>

            {/* Upcoming Online Video Consultations Widget */}
            <div className='bg-white border border-gray-200/90 rounded-3xl p-6 shadow-xs'>
                <div className='flex items-center justify-between pb-4 border-b border-gray-100'>
                    <div className='flex items-center gap-2.5'>
                        <div className='p-2 bg-blue-50 text-blue-600 rounded-xl'>
                            <Video className='w-5 h-5' />
                        </div>
                        <div>
                            <h3 className='text-base font-bold text-gray-900'>Scheduled Online Video Consultations</h3>
                            <p className='text-xs text-gray-500'>
                                Confirmed patient teleconsultations. Click Join Video Room when your session is scheduled.
                            </p>
                        </div>
                    </div>
                    <span className='px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200'>
                        {upcomingOnlineConsultations.length} Active
                    </span>
                </div>

                {upcomingOnlineConsultations.length === 0 ? (
                    <div className='py-8 text-center text-xs text-gray-400'>
                        No online video consultations scheduled for today. Patients who book online will appear here.
                    </div>
                ) : (
                    <div className='mt-4 divide-y divide-gray-100'>
                        {upcomingOnlineConsultations.map((appt) => {
                            const isPaid = appt.paymentStatus === 'Paid' || appt.isPaid
                            return (
                                <div key={appt._id} className='py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-50/60 p-2 rounded-2xl transition'>
                                    <div className='flex items-center gap-3.5'>
                                        <div className='w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-base shrink-0'>
                                            {appt.userId?.name?.charAt(0) || 'P'}
                                        </div>
                                        <div>
                                            <div className='flex items-center gap-2 flex-wrap'>
                                                <h4 className='text-sm font-bold text-gray-900'>{appt.userId?.name || 'Patient'}</h4>
                                                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                                    isPaid ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                                                }`}>
                                                    {isPaid ? `Paid • ${currencySymbol}${appt.amount || appt.consultationFee}` : 'Unpaid'}
                                                </span>
                                                <span className='text-[10px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200'>
                                                    {appt.status}
                                                </span>
                                            </div>
                                            <p className='text-xs text-gray-600 mt-1 flex items-center gap-3'>
                                                <span>📅 <strong>{appt.date}</strong> at <strong className='text-primary'>{appt.time}</strong></span>
                                                {appt.preferredLanguage && <span>• Language: <strong>{appt.preferredLanguage}</strong></span>}
                                            </p>
                                        </div>
                                    </div>

                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <button
                                            type='button'
                                            onClick={() => navigate(`/consultation/video/${appt._id}`)}
                                            className='w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer'
                                        >
                                            <Video className='w-4 h-4' />
                                            <span>Join Video Room</span>
                                        </button>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* Middle Row: 7-Day Chart & Doctor Reliability Card */}
            <div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
                {/* 7-Day Appointments Chart */}
                <div className='lg:col-span-2 bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs'>
                    <div className='flex items-center justify-between mb-6'>
                        <div>
                            <h3 className='text-sm font-bold text-gray-900 flex items-center gap-2'>
                                <TrendingUp className='w-4 h-4 text-emerald-600' />
                                7-Day Appointment Activity
                            </h3>
                            <p className='text-[11px] text-gray-400 mt-0.5'>
                                Daily scheduled patient volume over the last week
                            </p>
                        </div>
                    </div>

                    {/* Visual Bar Chart */}
                    <div className='flex items-end justify-between gap-3 h-44 pt-6 pb-2 border-b border-gray-100'>
                        {chart.map((day) => {
                            const maxCount = Math.max(...chart.map((c) => c.count), 5)
                            const heightPercent = Math.max(Math.round((day.count / maxCount) * 100), 10)

                            return (
                                <div key={day.date} className='flex-1 flex flex-col items-center gap-2 h-full justify-end group'>
                                    <span className='text-[11px] font-bold text-gray-700 group-hover:text-emerald-600 transition'>
                                        {day.count}
                                    </span>
                                    <div
                                        style={{ height: `${heightPercent}%` }}
                                        className='w-full max-w-10 bg-emerald-500/80 group-hover:bg-emerald-600 rounded-t-lg transition-all duration-300'
                                    ></div>
                                    <span className='text-[10px] font-medium text-gray-400 mt-1'>
                                        {day.date.slice(5)}
                                    </span>
                                </div>
                            )
                        })}
                    </div>
                </div>

                {/* Doctor Reliability Card */}
                <div className='bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs flex flex-col justify-between'>
                    <div>
                        <div className='flex items-center justify-between mb-4'>
                            <h3 className='text-sm font-bold text-gray-900 flex items-center gap-2'>
                                <Star className='w-4 h-4 text-amber-500 fill-current' />
                                Doctor Reliability
                            </h3>
                            <span className='text-[10px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full'>
                                System Metrics
                            </span>
                        </div>

                        {reliability && reliability.percent !== null ? (
                            <div className='text-center py-6'>
                                <div className='inline-flex items-center justify-center w-24 h-24 rounded-full bg-emerald-50 border-4 border-emerald-500 text-2xl font-extrabold text-emerald-700 mb-2'>
                                    {reliability.percent}%
                                </div>
                                <p className='text-xs font-semibold text-gray-800'>High Reliability Score</p>
                                <p className='text-[11px] text-gray-500 mt-1 max-w-xs mx-auto'>
                                    Calculated from {reliability.completed} completed visits vs {reliability.cancelledByDoctor} doctor cancellations.
                                </p>
                            </div>
                        ) : (
                            <div className='text-center py-8 text-xs text-gray-400'>
                                <AlertCircle className='w-8 h-8 text-gray-300 mx-auto mb-2' />
                                <p className='font-medium text-gray-600'>Calculating Score</p>
                                <p className='mt-1 text-[11px] leading-relaxed'>
                                    Reliability percentage activates automatically after your first 5 finished consultations.
                                </p>
                            </div>
                        )}
                    </div>

                    <div className='border-t border-gray-100 pt-3 text-[11px] text-gray-500 flex items-center justify-between'>
                        <span>Confirmed: {stats.confirmed}</span>
                        <span>Missed: {stats.noShow}</span>
                        <span>Cancelled: {stats.cancelled}</span>
                    </div>
                </div>
            </div>

            {/* Pending Requests Section */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs'>
                <div className='flex items-center justify-between mb-4'>
                    <div>
                        <h3 className='text-sm font-bold text-gray-900'>Pending Appointment Requests</h3>
                        <p className='text-[11px] text-gray-500 mt-0.5'>
                            New consultation requests awaiting your clinical approval.
                        </p>
                    </div>
                    {stats.pending > 5 && (
                        <span className='text-xs text-primary font-semibold'>
                            +{stats.pending - 5} more in Appointments tab
                        </span>
                    )}
                </div>

                {pendingRequests.length === 0 ? (
                    <div className='py-12 text-center text-xs text-gray-400'>
                        No pending appointment requests right now. All caught up!
                    </div>
                ) : (
                    <div className='divide-y divide-gray-100'>
                        {pendingRequests.map((req) => (
                            <div key={req._id} className='py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                <div>
                                    <h4 className='text-sm font-bold text-gray-900'>
                                        {req.userId?.name || 'Patient'}
                                    </h4>
                                    <div className='flex items-center gap-3 text-xs text-gray-500 mt-1'>
                                        <span>Date: <strong className='text-gray-700'>{req.date}</strong></span>
                                        <span>Time: <strong className='text-gray-700'>{req.time}</strong></span>
                                        {req.userId?.phone && <span>Phone: {req.userId.phone}</span>}
                                    </div>
                                    {req.reason && (
                                        <p className='text-xs text-gray-600 mt-1 italic'>
                                            "{req.reason}"
                                        </p>
                                    )}
                                </div>

                                <div className='flex items-center gap-2'>
                                    <button
                                        onClick={() => handleQuickAction(req._id, 'Confirmed')}
                                        disabled={actionLoading}
                                        className='inline-flex items-center gap-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-lg shadow-2xs transition'
                                    >
                                        <Check className='w-3.5 h-3.5' />
                                        Confirm
                                    </button>

                                    <button
                                        onClick={() => handleQuickAction(req._id, 'Rejected')}
                                        disabled={actionLoading}
                                        className='inline-flex items-center gap-1 text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 px-3 py-1.5 rounded-lg transition'
                                    >
                                        <X className='w-3.5 h-3.5' />
                                        Reject
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Self-Service Online Video Consultation Activation Modal */}
            {showActivationModal && (
                <div className='fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200'>
                    <div className='bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-gray-200 relative my-8'>
                        <button
                            type='button'
                            onClick={() => setShowActivationModal(false)}
                            className='absolute top-5 right-5 text-gray-400 hover:text-gray-600 p-1.5 rounded-full hover:bg-gray-100 transition'
                        >
                            <X className='w-5 h-5' />
                        </button>

                        <div className='flex items-center gap-3 mb-5'>
                            <div className='w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center'>
                                <Video className='w-5 h-5' />
                            </div>
                            <div>
                                <h3 className='text-lg font-bold text-gray-900'>Enable Online Video Consultation</h3>
                                <p className='text-xs text-gray-500'>Offer teleconsultations to patients nationwide</p>
                            </div>
                        </div>

                        <form onSubmit={handleRequestOnlineActivation} className='flex flex-col gap-4'>
                            <div>
                                <label className='block text-xs font-bold text-gray-700 mb-1'>
                                    Consultation Fee ({currencySymbol})
                                </label>
                                <input
                                    type='number'
                                    required
                                    min='0'
                                    step='50'
                                    value={activationFee}
                                    onChange={(e) => setActivationFee(e.target.value)}
                                    className='w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-gray-800 outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition'
                                />
                            </div>

                            <div>
                                <label className='block text-xs font-bold text-gray-700 mb-1'>
                                    Languages Spoken
                                </label>
                                <input
                                    type='text'
                                    required
                                    value={activationLanguages}
                                    onChange={(e) => setActivationLanguages(e.target.value)}
                                    placeholder='English, Hindi, etc.'
                                    className='w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-gray-800 outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition'
                                />
                                <span className='text-[10px] text-gray-400 mt-0.5 block'>Comma-separated languages</span>
                            </div>

                            <div className='p-3 bg-purple-50/70 border border-purple-200/60 rounded-2xl'>
                                <span className='text-xs font-bold text-purple-900 block mb-1'>Standard Online Telehealth Schedule</span>
                                <p className='text-[11px] text-purple-800 leading-relaxed'>
                                    Your profile will be configured with standard 30-minute teleconsultation slots (09:00 - 21:00) with instant consultation enabled. You can adjust slots at any time.
                                </p>
                            </div>

                            <div className='p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3'>
                                <input
                                    type='checkbox'
                                    id='consentCheck'
                                    required
                                    checked={activationConsent}
                                    onChange={(e) => setActivationConsent(e.target.checked)}
                                    className='mt-1 w-4 h-4 text-purple-600 rounded border-gray-300 focus:ring-purple-500'
                                />
                                <label htmlFor='consentCheck' className='text-xs text-amber-900 leading-relaxed cursor-pointer font-medium'>
                                    <strong>Doctor Consent:</strong> I hereby explicitly consent to conduct verified online telemedicine consultations on Prescripto adhering to the National Medical Commission (NMC) Telemedicine Practice Guidelines.
                                </label>
                            </div>

                            <div className='flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100'>
                                <button
                                    type='button'
                                    onClick={() => setShowActivationModal(false)}
                                    className='px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 transition'
                                >
                                    Cancel
                                </button>
                                <button
                                    type='submit'
                                    disabled={submittingActivation || !activationConsent}
                                    className='px-5 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold shadow-md transition disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer'
                                >
                                    {submittingActivation ? 'Submitting...' : 'Submit Activation Request'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default DoctorDashboard
