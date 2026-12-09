import React, { useContext, useEffect, useState, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../context/AppContext'
import { resolveImageUrl, resolveDoctorImage, getDoctorFallbackImage } from '../utils/imageHelper'
import { notifyBookingConfirmed, notifyBookingError, extractApiError } from '../utils/toastHelper'
import DoctorSlotCalendar from '../components/DoctorSlotCalendar'
import {
    Calendar,
    Building2,
    Star,
    Info,
    ShieldCheck,
    CheckCircle2,
    ArrowLeft,
    Home,
    ChevronRight,
    Stethoscope,
    Video,
    MapPin,
    CreditCard,
    Sparkles
} from 'lucide-react'

const Appointment = () => {
    const { docId } = useParams()
    const navigate = useNavigate()
    const { backendUrl, currencySymbol, token, doctors, getNotificationsData } = useContext(AppContext)

    const [doctor, setDoctor] = useState(null)
    const [loadingDoctor, setLoadingDoctor] = useState(true)

    // Selected date & time (managed via DoctorSlotCalendar)
    const [selectedDate, setSelectedDate] = useState('')
    const [selectedTime, setSelectedTime] = useState('')
    const [onLeave, setOnLeave] = useState(false)
    const [isAccepting, setIsAccepting] = useState(true)
    const [visitReason, setVisitReason] = useState('')
    const [bookingInProgress, setBookingInProgress] = useState(false)
    const [slotRefreshKey, setSlotRefreshKey] = useState(0)

    // Consultation Mode & Payment preference
    const [consultationType, setConsultationType] = useState('offline')
    const [payAtClinic, setPayAtClinic] = useState(false)

    // External Doctor Invite & Claim states
    const [inviteSubmitting, setInviteSubmitting] = useState(false)
    const [showClaimForm, setShowClaimForm] = useState(false)
    const [claimSubmitting, setClaimSubmitting] = useState(false)
    const [claimForm, setClaimForm] = useState({
        name: '',
        email: '',
        password: '',
        phone: '',
        registrationNumber: '',
        medicalCouncil: '',
        degree: '',
        hprId: '',
        serviceType: 'both',
        fees: 500,
        consentDisplayProfile: false,
        consentAcceptAppointments: false,
        consentOnlineConsultations: false,
        termsAccepted: false
    })

    // 1. Fetch Doctor Profile
    const fetchDoctor = useCallback(async () => {
        setLoadingDoctor(true)
        setSelectedDate('')
        setSelectedTime('')
        try {
            const { data } = await axios.get(`${backendUrl}/api/doctor/${docId}`)
            if (data.success) {
                setDoctor(data.doctor)
                // Set default consultation type according to doctor's supported modes
                const modes = data.doctor?.consultationModes
                const onlineActive = Boolean(modes?.online?.enabled && modes?.online?.approvalStatus === 'approved')
                if (modes?.offline?.enabled === false && onlineActive) {
                    setConsultationType('online')
                } else {
                    setConsultationType('offline')
                }
            } else {
                toast.error(data.message || 'Failed to load doctor details')
            }
        } catch (error) {
            console.error('Error fetching doctor details:', error)
            toast.error(extractApiError(error, 'Failed to load doctor details'))
        } finally {
            setLoadingDoctor(false)
        }
    }, [backendUrl, docId])

    useEffect(() => {
        fetchDoctor()
    }, [fetchDoctor])

    const handleSlotsLoaded = useCallback((meta) => {
        setOnLeave(!!meta?.onLeave)
        setIsAccepting(meta?.accepting !== false)
    }, [])

    // 4. Handle Appointment Booking
    const bookAppointmentHandler = async () => {
        if (!token) {
            toast.warn('Please login to book an appointment')
            navigate('/login')
            return
        }

        if (!selectedDate) {
            toast.warn('Please select an appointment date')
            return
        }

        if (!selectedTime) {
            toast.warn('Please select an available time slot')
            return
        }

        if (onLeave || !isAccepting) {
            notifyBookingError('This doctor is unavailable for booking on the selected date.')
            return
        }

        setBookingInProgress(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/appointment/book`,
                {
                    doctorId: docId,
                    date: selectedDate,
                    time: selectedTime,
                    reason: visitReason.trim(),
                    consultationType,
                    payAtClinic: consultationType === 'offline' ? payAtClinic : false
                },
                {
                    headers: { token }
                }
            )

            if (data.success) {
                notifyBookingConfirmed({
                    doctorName: doctor?.name,
                    date: selectedDate,
                    time: selectedTime,
                    message: data.message,
                    isConfirmed: data.appointment?.status === 'Confirmed'
                })
                getNotificationsData?.()
                navigate('/my-appointments')
            } else {
                notifyBookingError(data.message || 'Unable to book appointment')
            }
        } catch (error) {
            console.error('Booking error:', error)
            notifyBookingError(error, 'Failed to book appointment. Please try again.')
            if (error.response?.status === 409) {
                setSelectedTime('')
                setSlotRefreshKey((prev) => prev + 1)
            }
        } finally {
            setBookingInProgress(false)
        }
    }

    if (loadingDoctor) {
        return (
            <div className='py-28 text-center text-gray-500 text-sm'>
                <div className='w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                Loading doctor profile and real-time schedule...
            </div>
        )
    }

    if (!doctor) {
        return (
            <div className='py-24 text-center'>
                <p className='text-gray-800 text-lg font-semibold'>Doctor not found</p>
                <button
                    onClick={() => navigate('/doctors')}
                    className='mt-4 bg-primary text-white text-xs font-semibold px-6 py-2.5 rounded-full'
                >
                    Back to All Doctors
                </button>
            </div>
        )
    }

    const hospital = doctor.hospital || doctor.hospitalId
    const reliability = doctor.reliability?.percent

    // Consultation modes configuration
    const isOfflineEnabled = doctor.consultationModes?.offline?.enabled !== false
    const isOnlineEnabled = Boolean(doctor.consultationModes?.online?.enabled && doctor.consultationModes?.online?.approvalStatus === 'approved')
    const offlineFee = Number(doctor.consultationModes?.offline?.fee ?? doctor.fees ?? 500)
    const onlineFee = Number(doctor.consultationModes?.online?.fee ?? doctor.fees ?? 500)
    const activeFee = consultationType === 'online' ? onlineFee : offlineFee
    const allowPayAtClinic = doctor.consultationModes?.offline?.allowPayAtClinic !== false
    const clinicAddress = doctor.address ? [doctor.address.line1, doctor.address.line2].filter(Boolean).join(', ') : ''

    const isExternalDiscovered = doctor.profileCategory === 'external_discovered' || doctor.isExternalDiscovered || doctor.hasJoinedPrescripto === false

    const handleInviteExternalDoctor = async () => {
        setInviteSubmitting(true)
        try {
            const { data } = await axios.post(`${backendUrl}/api/doctor/${docId}/invite`, {})
            if (data.success) {
                toast.success(data.message)
            } else {
                toast.error(data.message || 'Unable to send invitation')
            }
        } catch (err) {
            toast.error(extractApiError(err, 'Unable to submit invitation request'))
        } finally {
            setInviteSubmitting(false)
        }
    }

    const handleClaimSubmit = async (e) => {
        e.preventDefault()
        setClaimSubmitting(true)
        try {
            const { data } = await axios.post(`${backendUrl}/api/doctor/${docId}/claim`, {
                ...claimForm,
                name: claimForm.name || doctor.name,
                registrationNumber: claimForm.registrationNumber || doctor.registrationNumber,
                medicalCouncil: claimForm.medicalCouncil || doctor.medicalCouncil,
                degree: claimForm.degree || doctor.degree
            })
            if (data.success) {
                toast.success(data.message)
                setShowClaimForm(false)
                fetchDoctor()
            } else {
                toast.error(data.message || 'Unable to submit profile claim')
            }
        } catch (err) {
            toast.error(extractApiError(err, 'Unable to submit profile claim'))
        } finally {
            setClaimSubmitting(false)
        }
    }

    // Related doctors with same speciality
    const relatedDoctors = doctors
        .filter(
            (doc) =>
                doc._id !== docId &&
                (doc.speciality || '').trim().toLowerCase() ===
                    (doctor?.speciality || '').trim().toLowerCase()
        )
        .slice(0, 4)

    return (
        <div className='flex flex-col gap-6 py-2'>
            {/* Global Breadcrumbs & Quick Direct Navigation */}
            <div className='flex items-center justify-between flex-wrap gap-3 py-2.5 px-3 bg-slate-50 border border-gray-200/80 rounded-2xl'>
                <nav className='flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-gray-500 overflow-x-auto py-0.5' aria-label='Breadcrumb'>
                    <Link to='/' className='hover:text-primary transition flex items-center gap-1 shrink-0 font-medium'>
                        <Home className='w-3.5 h-3.5 text-gray-400' />
                        <span>Home</span>
                    </Link>
                    <ChevronRight className='w-3.5 h-3.5 text-gray-400 shrink-0' />
                    <Link to='/doctors' className='hover:text-primary transition shrink-0 font-medium'>
                        All Doctors
                    </Link>
                    <ChevronRight className='w-3.5 h-3.5 text-gray-400 shrink-0' />
                    <span className='font-bold text-gray-900 truncate max-w-[180px] sm:max-w-xs'>
                        {doctor.name}
                    </span>
                </nav>

                <div className='flex items-center gap-2'>
                    <Link
                        to='/doctors'
                        className='text-xs font-semibold text-gray-700 hover:text-primary bg-white hover:bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 transition shadow-2xs'
                    >
                        <Stethoscope className='w-3.5 h-3.5 text-primary' />
                        <span>All Doctors</span>
                    </Link>
                    <Link
                        to='/hospitals'
                        className='text-xs font-semibold text-gray-700 hover:text-primary bg-white hover:bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 transition shadow-2xs'
                    >
                        <Building2 className='w-3.5 h-3.5 text-primary' />
                        <span>Hospitals &amp; Nearby</span>
                    </Link>
                </div>
            </div>

            {/* Doctor Detailed Profile Card */}
            <div className='bg-white border border-gray-200/90 rounded-3xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row gap-8 items-start'>
                {/* Doctor Photo */}
                <div className='w-full md:w-72 shrink-0 rounded-2xl bg-gradient-to-b from-blue-50 to-indigo-50/50 p-2 border border-blue-100 flex items-center justify-center overflow-hidden'>
                    <img
                        src={resolveDoctorImage(doctor, backendUrl)}
                        alt={doctor.name}
                        onError={(e) => {
                            e.currentTarget.onerror = null
                            e.currentTarget.src = getDoctorFallbackImage(doctor.name || doctor._id)
                        }}
                        className='w-full h-72 object-cover rounded-xl'
                    />
                </div>

                {/* Doctor Bio and Credentials */}
                <div className='flex-1 flex flex-col justify-between'>
                    <div>
                        <div className='flex flex-wrap items-center gap-2'>
                            <span className='inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-indigo-50 px-3 py-1 rounded-full'>
                                <CheckCircle2 className='w-3.5 h-3.5' />
                                {doctor.speciality}
                            </span>

                            {reliability !== undefined && reliability !== null && (
                                <span className='inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200'>
                                    <Star className='w-3.5 h-3.5 fill-current text-amber-500' />
                                    {reliability}% Reliability Record
                                </span>
                            )}

                            <span className='inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200'>
                                <ShieldCheck className='w-3.5 h-3.5' />
                                {doctor.verificationStatus || 'Verified'}
                            </span>

                            {doctor.available !== false && doctor.bookingStatus === 'accepting' ? (
                                <span className='inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full'>
                                    <span className='w-2 h-2 rounded-full bg-emerald-500 animate-pulse'></span>
                                    {doctor.bookingStatusLabel || 'Currently accepting appointments'}
                                </span>
                            ) : (
                                <span className='inline-flex items-center gap-1 text-xs font-medium text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full'>
                                    {doctor.bookingStatusLabel || 'Not accepting bookings'}
                                </span>
                            )}
                        </div>

                        <h1 className='text-2xl sm:text-3xl font-bold text-gray-900 mt-2.5'>
                            {doctor.name}
                        </h1>

                        <p className='text-sm text-gray-500 mt-1'>
                            {doctor.degree || 'MBBS'} • {doctor.experience || 'Experienced Specialist'}
                        </p>

                        {(doctor.registrationNumber || doctor.medicalCouncil) && (
                            <p className='text-xs text-gray-600 mt-1.5'>
                                Medical Registration:{' '}
                                <span className='font-semibold text-gray-800'>
                                    {[doctor.registrationNumber, doctor.medicalCouncil].filter(Boolean).join(' • ')}
                                </span>
                            </p>
                        )}

                        {/* Associated Hospital */}
                        {hospital && (
                            <div
                                onClick={() => navigate(`/hospital/${hospital._id}`)}
                                className='flex items-center justify-between gap-2 text-xs text-gray-700 mt-3 bg-gray-50 hover:bg-indigo-50/40 p-2.5 rounded-xl border border-gray-100 cursor-pointer transition'
                            >
                                <div className='flex items-center gap-2'>
                                    <Building2 className='w-4 h-4 text-primary shrink-0' />
                                    <div>
                                        <span className='font-semibold text-gray-900 hover:text-primary'>{hospital.name}</span>
                                        {hospital.city && (
                                            <span className='text-gray-500 ml-1'>
                                                ({[hospital.line1 || hospital.address, hospital.city, hospital.state].filter(Boolean).join(', ')})
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <span className='text-[11px] font-semibold text-primary shrink-0'>View Hospital →</span>
                            </div>
                        )}

                        {/* About */}
                        <div className='mt-4'>
                            <h2 className='text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5'>
                                <Info className='w-3.5 h-3.5 text-primary' />
                                About Doctor
                            </h2>
                            <p className='text-xs sm:text-sm text-gray-600 mt-1.5 leading-relaxed'>
                                {doctor.about || 'A dedicated medical professional providing high quality healthcare and attentive patient consultation.'}
                            </p>
                        </div>
                    </div>

                    {/* Fee & Slot Length */}
                    <div className='mt-6 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4'>
                        <div>
                            <span className='text-xs text-gray-400 block'>Consultation Fee</span>
                            <span className='text-2xl font-bold text-gray-900'>
                                {currencySymbol}{activeFee}
                            </span>
                            <span className='text-[11px] font-semibold text-primary block mt-0.5'>
                                {consultationType === 'online' ? 'Online Video Consultation' : 'In-Person Clinic Visit'}
                            </span>
                        </div>

                        <div className='flex items-center gap-2 flex-wrap'>
                            {isOfflineEnabled && (
                                <span className='inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full'>
                                    <Building2 className='w-3.5 h-3.5 text-emerald-600' />
                                    Clinic Visit: {currencySymbol}{offlineFee}
                                </span>
                            )}
                            {isOnlineEnabled && (
                                <span className='inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-full'>
                                    <Video className='w-3.5 h-3.5 text-blue-600' />
                                    Online Video: {currencySymbol}{onlineFee}
                                </span>
                            )}
                            <span className='text-xs font-semibold text-gray-700 bg-gray-100 px-2.5 py-1.5 rounded-full'>
                                {doctor.slotDuration || 30} mins
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Appointment Booking Slots Section (Prescripto-Registered Only) OR External Registry Invite/Claim */}
            {isExternalDiscovered ? (
                <div className='mt-6 bg-amber-50/50 border-2 border-amber-200 rounded-3xl p-6 sm:p-8 shadow-xs'>
                    <div className='flex flex-col md:flex-row md:items-center justify-between gap-4'>
                        <div>
                            <span className='inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 mb-2'>
                                External Registry Directory Profile • Not Yet Joined Prescripto
                            </span>
                            <h2 className='text-lg sm:text-xl font-bold text-gray-900'>
                                Online &amp; In-Clinic Bookings Not Active Yet
                            </h2>
                            <p className='text-xs sm:text-sm text-gray-600 mt-1 max-w-2xl leading-relaxed'>
                                Source: <strong>{doctor.externalRegistrySource || 'External Medical Registry'}</strong> • Verification Status:{' '}
                                <strong>{doctor.verificationStatus || 'Information Unconfirmed'}</strong>.
                                This practitioner has not yet joined Prescripto or granted consent to accept appointments on this platform.
                            </p>
                        </div>

                        <div className='flex flex-wrap items-center gap-2.5 shrink-0'>
                            <button
                                type='button'
                                disabled={inviteSubmitting}
                                onClick={handleInviteExternalDoctor}
                                className='bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-5 py-3 rounded-xl shadow-xs transition disabled:opacity-50'
                            >
                                {inviteSubmitting ? 'Sending...' : 'Invite Doctor to Join Prescripto'}
                            </button>
                            <button
                                type='button'
                                onClick={() => setShowClaimForm(prev => !prev)}
                                className='bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 text-xs font-bold px-5 py-3 rounded-xl shadow-2xs transition'
                            >
                                {showClaimForm ? 'Hide Claim Form' : 'Claim This Profile'}
                            </button>
                        </div>
                    </div>

                    {showClaimForm && (
                        <form onSubmit={handleClaimSubmit} className='mt-6 pt-6 border-t border-amber-200 bg-white p-6 rounded-2xl border flex flex-col gap-4 text-xs'>
                            <h3 className='text-base font-bold text-gray-900'>Claim &amp; Verify Doctor Profile</h3>
                            <p className='text-gray-500 -mt-2'>
                                Confirm your medical registration and grant explicit consent to accept appointments on Prescripto. Admin will verify your credentials before activating your account.
                            </p>

                            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                                <input
                                    type='text'
                                    placeholder={`Full Name (${doctor.name})`}
                                    value={claimForm.name}
                                    onChange={(e) => setClaimForm({ ...claimForm, name: e.target.value })}
                                    className='border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary'
                                />
                                <input
                                    type='email'
                                    required
                                    placeholder='Your Official Email Address *'
                                    value={claimForm.email}
                                    onChange={(e) => setClaimForm({ ...claimForm, email: e.target.value })}
                                    className='border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary'
                                />
                                <input
                                    type='password'
                                    required
                                    minLength={8}
                                    placeholder='Create Account Password (min 8 chars) *'
                                    value={claimForm.password}
                                    onChange={(e) => setClaimForm({ ...claimForm, password: e.target.value })}
                                    className='border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary'
                                />
                                <input
                                    type='tel'
                                    placeholder='Contact Phone'
                                    value={claimForm.phone}
                                    onChange={(e) => setClaimForm({ ...claimForm, phone: e.target.value })}
                                    className='border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary'
                                />
                                <input
                                    type='text'
                                    required
                                    placeholder='NMC / State Medical Council Reg. Number *'
                                    value={claimForm.registrationNumber}
                                    onChange={(e) => setClaimForm({ ...claimForm, registrationNumber: e.target.value })}
                                    className='border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary'
                                />
                                <input
                                    type='text'
                                    placeholder='State Medical Council'
                                    value={claimForm.medicalCouncil}
                                    onChange={(e) => setClaimForm({ ...claimForm, medicalCouncil: e.target.value })}
                                    className='border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary'
                                />
                                <input
                                    type='text'
                                    placeholder='Qualifications (e.g. MBBS, MD)'
                                    value={claimForm.degree}
                                    onChange={(e) => setClaimForm({ ...claimForm, degree: e.target.value })}
                                    className='border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary'
                                />
                                <input
                                    type='number'
                                    min='0'
                                    placeholder='Consultation Fee (₹)'
                                    value={claimForm.fees}
                                    onChange={(e) => setClaimForm({ ...claimForm, fees: Number(e.target.value) })}
                                    className='border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary'
                                />
                            </div>

                            <div className='flex flex-col gap-2 bg-slate-50 p-4 rounded-xl border border-gray-200'>
                                <label className='flex items-start gap-2 cursor-pointer'>
                                    <input
                                        type='checkbox'
                                        required
                                        checked={claimForm.consentDisplayProfile}
                                        onChange={(e) => setClaimForm({ ...claimForm, consentDisplayProfile: e.target.checked })}
                                        className='mt-0.5'
                                    />
                                    <span>I confirm these credentials are mine and grant explicit consent to display my profile on Prescripto.</span>
                                </label>
                                <label className='flex items-start gap-2 cursor-pointer'>
                                    <input
                                        type='checkbox'
                                        required
                                        checked={claimForm.consentAcceptAppointments}
                                        onChange={(e) => setClaimForm({ ...claimForm, consentAcceptAppointments: e.target.checked })}
                                        className='mt-0.5'
                                    />
                                    <span>I consent to receive and manage patient appointments through Prescripto.</span>
                                </label>
                                <label className='flex items-start gap-2 cursor-pointer'>
                                    <input
                                        type='checkbox'
                                        checked={claimForm.consentOnlineConsultations}
                                        onChange={(e) => setClaimForm({ ...claimForm, consentOnlineConsultations: e.target.checked })}
                                        className='mt-0.5'
                                    />
                                    <span>I also consent to conduct Online Video Consultations (under NMC Telemedicine Guidelines).</span>
                                </label>
                                <label className='flex items-start gap-2 cursor-pointer'>
                                    <input
                                        type='checkbox'
                                        required
                                        checked={claimForm.termsAccepted}
                                        onChange={(e) => setClaimForm({ ...claimForm, termsAccepted: e.target.checked })}
                                        className='mt-0.5'
                                    />
                                    <span>I accept Prescripto&apos;s platform terms and verification policy.</span>
                                </label>
                            </div>

                            <div className='flex justify-end'>
                                <button
                                    type='submit'
                                    disabled={claimSubmitting}
                                    className='bg-primary hover:bg-indigo-700 text-white font-bold px-6 py-2.5 rounded-xl shadow-xs transition disabled:opacity-50'
                                >
                                    {claimSubmitting ? 'Submitting Claim...' : 'Submit Claim for Admin Verification'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            ) : (
            <div className='mt-6 bg-white border border-gray-200/90 rounded-3xl p-6 sm:p-8 shadow-xs'>
                {/* Step 1: Select Consultation Mode */}
                <div className='mb-8 pb-6 border-b border-gray-100'>
                    <div className='flex items-center gap-2 mb-1'>
                        <span className='w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center'>1</span>
                        <h2 className='text-lg font-bold text-gray-900'>Choose Consultation Mode</h2>
                    </div>
                    <p className='text-xs text-gray-500 mb-4 ml-8'>
                        Select how you would like to consult with Dr. {doctor.name}.
                    </p>

                    <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                        {/* Option A: Offline Clinic Visit */}
                        <div
                            onClick={() => {
                                if (isOfflineEnabled) setConsultationType('offline')
                            }}
                            className={`p-5 rounded-2xl border-2 transition text-left cursor-pointer relative ${
                                !isOfflineEnabled
                                    ? 'opacity-50 cursor-not-allowed border-gray-200 bg-gray-50'
                                    : consultationType === 'offline'
                                    ? 'border-emerald-600 bg-emerald-50/50 shadow-xs'
                                    : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                        >
                            <div className='flex items-start justify-between gap-3'>
                                <div className='flex items-center gap-2.5'>
                                    <div className={`p-2.5 rounded-xl ${consultationType === 'offline' ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
                                        <Building2 className='w-5 h-5' />
                                    </div>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Offline Consultation</h3>
                                        <p className='text-xs text-gray-500'>Physical Visit to Clinic / Hospital</p>
                                    </div>
                                </div>
                                <span className='text-base font-bold text-gray-900'>
                                    {currencySymbol}{offlineFee}
                                </span>
                            </div>

                            {clinicAddress && (
                                <div className='mt-3.5 pt-3 border-t border-gray-100 flex items-start gap-1.5 text-xs text-gray-600'>
                                    <MapPin className='w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5' />
                                    <span>{clinicAddress}</span>
                                </div>
                            )}

                            {isOfflineEnabled && consultationType === 'offline' && allowPayAtClinic && (
                                <div
                                    onClick={(e) => e.stopPropagation()}
                                    className='mt-3.5 pt-3 border-t border-emerald-200/60 flex items-center gap-2'
                                >
                                    <input
                                        type='checkbox'
                                        id='payAtClinicCheckbox'
                                        checked={payAtClinic}
                                        onChange={(e) => setPayAtClinic(e.target.checked)}
                                        className='w-4 h-4 accent-emerald-600 cursor-pointer'
                                    />
                                    <label htmlFor='payAtClinicCheckbox' className='text-xs font-medium text-emerald-950 cursor-pointer'>
                                        Pay at Clinic (Counter payment upon arrival)
                                    </label>
                                </div>
                            )}

                            {!isOfflineEnabled && (
                                <span className='inline-block text-[11px] font-semibold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-md mt-3'>
                                    Doctor currently only offers online video consultations
                                </span>
                            )}
                        </div>

                        {/* Option B: Online Video Consultation */}
                        <div
                            onClick={() => {
                                if (isOnlineEnabled) setConsultationType('online')
                            }}
                            className={`p-5 rounded-2xl border-2 transition text-left cursor-pointer relative ${
                                !isOnlineEnabled
                                    ? 'opacity-50 cursor-not-allowed border-gray-200 bg-gray-50'
                                    : consultationType === 'online'
                                    ? 'border-blue-600 bg-blue-50/50 shadow-xs'
                                    : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                        >
                            <div className='flex items-start justify-between gap-3'>
                                <div className='flex items-center gap-2.5'>
                                    <div className={`p-2.5 rounded-xl ${consultationType === 'online' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
                                        <Video className='w-5 h-5' />
                                    </div>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Online Video Consultation</h3>
                                        <p className='text-xs text-gray-500'>Encrypted WebRTC Call from Home</p>
                                    </div>
                                </div>
                                <span className='text-base font-bold text-gray-900'>
                                    {currencySymbol}{onlineFee}
                                </span>
                            </div>

                            <div className='mt-3.5 pt-3 border-t border-gray-100 text-xs text-gray-600 leading-relaxed'>
                                {doctor.consultationModes?.online?.instructions ? (
                                    <p className='text-blue-900'>
                                        <strong>Doctor Note:</strong> {doctor.consultationModes.online.instructions}
                                    </p>
                                ) : (
                                    <p className='text-gray-500'>
                                        Direct one-on-one video room access with camera/mic controls. No extra download needed.
                                    </p>
                                )}
                            </div>

                            {!isOnlineEnabled && (
                                <div className='mt-3.5 p-3 bg-purple-50/80 rounded-xl border border-purple-200/80 text-xs text-purple-900 flex items-center justify-between flex-wrap gap-2'>
                                    <span>
                                        Online video consultation is not active for this doctor.
                                    </span>
                                    <button
                                        type='button'
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            window.dispatchEvent(new CustomEvent('prescripto:open-assistant', { detail: { mode: 'consultation' } }))
                                        }}
                                        className='bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1 shadow-2xs'
                                    >
                                        <Sparkles className='w-3 h-3' />
                                        <span>Consult AI Assistant</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Step 2: Date & Time Slot Selection */}
                <div className='flex items-center gap-2'>
                    <span className='w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center'>2</span>
                    <h2 className='text-lg font-bold text-gray-900'>
                        Select Appointment Date & Time
                    </h2>
                </div>
                <p className='text-xs text-gray-500 mt-1 mb-6 ml-8'>
                    Live calendar and working hours loaded from the doctor's schedule. Bookings permitted up to 30 days ahead.
                </p>

                <DoctorSlotCalendar
                    key={docId}
                    doctor={doctor}
                    doctorId={docId}
                    backendUrl={backendUrl}
                    selectedDate={selectedDate}
                    onSelectDate={setSelectedDate}
                    selectedTime={selectedTime}
                    onSelectTime={setSelectedTime}
                    onSlotsLoaded={handleSlotsLoaded}
                    refreshKey={slotRefreshKey}
                />

                {/* Reason for Visit */}
                <div className='mt-8 pt-6 border-t border-gray-100'>
                    <label className='block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2'>
                        Reason for Consultation (Optional)
                    </label>
                    <textarea
                        value={visitReason}
                        onChange={(e) => setVisitReason(e.target.value)}
                        placeholder='Briefly explain your symptoms or purpose of appointment (e.g. routine checkup, skin rash, fever since yesterday)...'
                        maxLength={300}
                        rows={2}
                        className='w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm outline-none focus:border-primary focus:bg-white resize-none transition'
                    ></textarea>
                    <span className='text-[10px] text-gray-400 block text-right mt-1'>
                        {visitReason.length}/300 characters
                    </span>
                </div>

                {/* Booking Confirmation CTA */}
                <div className='mt-6 pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4'>
                    <div className='text-xs text-gray-600 flex flex-col gap-0.5'>
                        <div className='flex items-center gap-2'>
                            <ShieldCheck className='w-4 h-4 text-emerald-600' />
                            <span className='font-medium text-gray-800'>
                                {consultationType === 'online' ? 'Encrypted Video Consultation' : 'Verified Clinic Appointment'}
                            </span>
                        </div>
                        {consultationType === 'offline' && payAtClinic && (
                            <span className='text-[11px] text-emerald-700 font-semibold ml-6'>
                                • Pay at Clinic selected: Payment to be made at reception counter
                            </span>
                        )}
                    </div>

                    <button
                        onClick={bookAppointmentHandler}
                        disabled={bookingInProgress || !selectedTime || onLeave || !isAccepting}
                        className={`w-full sm:w-auto text-white font-semibold text-sm px-10 py-3.5 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 ${
                            consultationType === 'online'
                                ? 'bg-blue-600 hover:bg-blue-700'
                                : 'bg-primary hover:bg-indigo-700'
                        }`}
                    >
                        {bookingInProgress ? (
                            <span>Reserving Slot...</span>
                        ) : (
                            <>
                                {consultationType === 'online' ? <Video className='w-4 h-4' /> : <Calendar className='w-4 h-4' />}
                                Book {consultationType === 'online' ? 'Online Video Call' : 'Clinic Visit'} ({currencySymbol}{activeFee})
                            </>
                        )}
                    </button>
                </div>
            </div>
            )}

            {/* Related Doctors */}
            {relatedDoctors.length > 0 && (
                <div className='mt-16'>
                    <h2 className='text-xl font-bold text-gray-900 mb-6'>
                        Other {doctor.speciality} Specialists
                    </h2>

                    <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6'>
                        {relatedDoctors.map((relDoc) => (
                            <div
                                key={relDoc._id}
                                onClick={() => {
                                    navigate(`/appointment/${relDoc._id}`)
                                    window.scrollTo(0, 0)
                                }}
                                className='bg-white border border-gray-200 rounded-2xl p-4 cursor-pointer hover:-translate-y-1 hover:shadow-md transition'
                            >
                                <img
                                    src={resolveDoctorImage(relDoc, backendUrl)}
                                    alt={relDoc.name}
                                    onError={(e) => {
                                        e.currentTarget.onerror = null
                                        e.currentTarget.src = getDoctorFallbackImage(relDoc.name || relDoc._id)
                                    }}
                                    className='w-full h-36 object-cover rounded-xl bg-blue-50'
                                />
                                <h3 className='font-semibold text-gray-900 text-sm mt-3'>
                                    {relDoc.name}
                                </h3>
                                <p className='text-xs text-gray-500'>
                                    {relDoc.degree || 'MBBS'} • {relDoc.experience}
                                </p>
                                <p className='text-xs font-bold text-primary mt-2'>
                                    Fee: {currencySymbol}{relDoc.fees}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}

export default Appointment
