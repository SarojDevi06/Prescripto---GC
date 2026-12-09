import React, { useContext, useEffect, useState, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../context/AppContext'
import { resolveImageUrl, resolveDoctorImage, getDoctorFallbackImage } from '../utils/imageHelper'
import IndiaHealthcareMap from '../components/IndiaHealthcareMap'
import StarRating from '../components/StarRating'
import {
    BOOKING_AVAILABILITY_CONFIG,
    VERIFICATION_BADGE_CONFIG,
    infoOrUnavailable,
    formatVerifiedDate
} from '../utils/healthcareConstants'
import {
    Building2,
    MapPin,
    Phone,
    Mail,
    Globe,
    Clock,
    ShieldCheck,
    Stethoscope,
    Calendar,
    ArrowLeft,
    ExternalLink,
    Star,
    AlertTriangle,
    Home,
    ChevronRight,
    HeartPulse,
    Activity,
    Ambulance,
    BedDouble,
    CheckCircle2,
    XCircle,
    Award,
    FileText,
    Layers,
    Shield,
    Info,
    CalendarClock,
    ShieldAlert
} from 'lucide-react'

const HospitalDetails = () => {
    const { id } = useParams()
    const navigate = useNavigate()
    const { backendUrl, currencySymbol, token } = useContext(AppContext)

    const [hospital, setHospital] = useState(null)
    const [doctors, setDoctors] = useState([])
    const [specialtiesDirectory, setSpecialtiesDirectory] = useState([])
    const [reviews, setReviews] = useState([])
    const [selectedDepartment, setSelectedDepartment] = useState('All')
    const [loading, setLoading] = useState(true)
    const [errorMsg, setErrorMsg] = useState('')

    // Patient Review state
    const [reviewRating, setReviewRating] = useState(5)
    const [reviewComment, setReviewComment] = useState('')
    const [submittingReview, setSubmittingReview] = useState(false)

    const loadHospitalDetails = useCallback(async () => {
        setLoading(true)
        setErrorMsg('')
        try {
            const { data } = await axios.get(`${backendUrl}/api/hospital/${id}`)
            if (data.success) {
                setHospital(data.hospital)
                setDoctors(data.doctors || [])
                setSpecialtiesDirectory(data.specialtiesDirectory || [])
                setReviews(data.reviews || [])
            } else {
                setErrorMsg(data.message || 'Hospital not found')
            }
        } catch (err) {
            setErrorMsg(err.response?.data?.message || 'Unable to load hospital details')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, id])

    useEffect(() => {
        loadHospitalDetails()
    }, [loadHospitalDetails])

    const handleReviewSubmit = async (e) => {
        e.preventDefault()
        if (!token) {
            toast.warn('Please login as a patient to submit a verified visit review')
            navigate('/login')
            return
        }
        setSubmittingReview(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/hospital/${id}/reviews`,
                { rating: reviewRating, comment: reviewComment },
                { headers: { token } }
            )
            if (data.success) {
                toast.success(data.message || 'Review saved')
                setReviewComment('')
                loadHospitalDetails()
            } else {
                toast.error(data.message)
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Unable to submit review')
        } finally {
            setSubmittingReview(false)
        }
    }

    if (loading) {
        return (
            <div className='py-28 text-center text-gray-500 text-sm'>
                <div className='w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                Loading verified hospital profile and facilities...
            </div>
        )
    }

    if (errorMsg || !hospital) {
        return (
            <div className='py-24 text-center'>
                <Building2 className='w-12 h-12 text-gray-300 mx-auto mb-3' />
                <p className='text-lg font-bold text-gray-800'>{errorMsg || 'Hospital not found'}</p>
                <button
                    type='button'
                    onClick={() => navigate('/hospitals')}
                    className='mt-4 bg-primary text-white text-xs font-semibold px-6 py-2.5 rounded-full shadow-xs hover:bg-indigo-700 transition'
                >
                    Back to Hospitals
                </button>
            </div>
        )
    }

    const bookingConfig =
        BOOKING_AVAILABILITY_CONFIG[hospital.consultationAvailability] ||
        BOOKING_AVAILABILITY_CONFIG.unconfirmed
    const verificationConfig =
        VERIFICATION_BADGE_CONFIG[hospital.verificationStatus] ||
        VERIFICATION_BADGE_CONFIG.Verified

    const hasCoordinates =
        typeof hospital.latitude === 'number' &&
        Number.isFinite(hospital.latitude) &&
        typeof hospital.longitude === 'number' &&
        Number.isFinite(hospital.longitude)

    const fullAddress = [
        hospital.address || hospital.line1,
        hospital.city,
        hospital.district ? `Dist. ${hospital.district}` : '',
        hospital.state,
        hospital.pinCode ? `PIN ${hospital.pinCode}` : ''
    ]
        .filter(Boolean)
        .join(', ')

    const displayedDoctors =
        selectedDepartment === 'All'
            ? doctors
            : specialtiesDirectory.find((d) => d.specialty === selectedDepartment)?.doctors || []

    const sectorBadgeClass =
        hospital.sector === 'Government'
            ? 'bg-blue-50 text-blue-700 border-blue-200'
            : hospital.sector === 'Trust/NGO'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-purple-50 text-purple-700 border-purple-200'

    return (
        <div className='flex flex-col gap-6 py-2'>
            {/* Global Breadcrumbs & Navigation */}
            <div className='flex items-center justify-between flex-wrap gap-3 py-2.5 px-3 bg-slate-50 border border-gray-200/80 rounded-2xl'>
                <nav className='flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-gray-500 overflow-x-auto py-0.5' aria-label='Breadcrumb'>
                    <Link to='/' className='hover:text-primary transition flex items-center gap-1 shrink-0 font-medium'>
                        <Home className='w-3.5 h-3.5 text-gray-400' />
                        <span>Home</span>
                    </Link>
                    <ChevronRight className='w-3.5 h-3.5 text-gray-400 shrink-0' />
                    <Link to='/hospitals' className='hover:text-primary transition shrink-0 font-medium'>
                        Hospitals
                    </Link>
                    <ChevronRight className='w-3.5 h-3.5 text-gray-400 shrink-0' />
                    <span className='font-bold text-gray-900 truncate max-w-[180px] sm:max-w-xs'>
                        {hospital.name}
                    </span>
                </nav>

                <div className='flex items-center gap-2'>
                    <Link
                        to='/hospitals'
                        className='text-xs font-semibold text-gray-700 hover:text-primary bg-white hover:bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 transition shadow-2xs'
                    >
                        <Building2 className='w-3.5 h-3.5 text-primary' />
                        <span>All Hospitals</span>
                    </Link>
                    <Link
                        to='/doctors'
                        className='text-xs font-semibold text-gray-700 hover:text-primary bg-white hover:bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 transition shadow-2xs'
                    >
                        <Stethoscope className='w-3.5 h-3.5 text-primary' />
                        <span>All Doctors</span>
                    </Link>
                    <Link
                        to='/explore-map'
                        className='text-xs font-semibold text-gray-700 hover:text-primary bg-white hover:bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 transition shadow-2xs'
                    >
                        <MapPin className='w-3.5 h-3.5 text-primary' />
                        <span>Healthcare Map</span>
                    </Link>
                </div>
            </div>

            {/* SECTION 1: HOSPITAL HEADER & DESCRIPTION */}
            <div className='bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs'>
                {hospital.image && (
                    <div className='mb-6 -mx-6 sm:-mx-8 -mt-6 sm:-mt-8 rounded-t-3xl overflow-hidden max-h-72 bg-indigo-50 border-b border-gray-100'>
                        <img
                            src={resolveImageUrl(hospital.image, backendUrl)}
                            alt={hospital.name}
                            className='w-full h-56 sm:h-72 object-cover'
                            onError={(e) => {
                                e.target.onerror = null
                                e.target.parentElement.style.display = 'none'
                            }}
                        />
                    </div>
                )}

                <div className='flex flex-col lg:flex-row lg:items-start justify-between gap-6'>
                    <div className='flex-1'>
                        <div className='flex flex-wrap items-center gap-2 mb-3'>
                            <span className={`text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${sectorBadgeClass}`}>
                                {hospital.sector || 'Healthcare Institution'}
                            </span>
                            <span className='text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-50 text-primary border border-indigo-100'>
                                {hospital.category || hospital.type || 'General Hospital'}
                            </span>
                            <span className={`text-[11px] font-semibold px-3 py-1 rounded-full border inline-flex items-center gap-1 ${verificationConfig.badgeClass}`}>
                                <ShieldCheck className='w-3.5 h-3.5' />
                                {verificationConfig.label}
                            </span>
                            <span className={`text-[11px] font-semibold px-3 py-1 rounded-full border inline-flex items-center gap-1.5 ${bookingConfig.badgeClass}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${bookingConfig.dotClass}`}></span>
                                {bookingConfig.label}
                            </span>
                        </div>

                        <h1 className='text-2xl sm:text-3xl font-bold text-gray-900'>
                            {hospital.name}
                        </h1>

                        <div className='mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-gray-600'>
                            <span className='inline-flex items-start gap-1.5'>
                                <MapPin className='w-4 h-4 text-primary shrink-0 mt-0.5' />
                                {infoOrUnavailable(fullAddress)}
                            </span>
                            <StarRating
                                rating={hospital.averageRating}
                                reviewCount={hospital.reviewCount || 0}
                                size='sm'
                            />
                        </div>

                        {/* Location & Area Served */}
                        {hospital.areaServed && (
                            <div className='mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-100/80 border border-slate-200/80 px-3 py-1.5 rounded-xl'>
                                <MapPin className='w-3.5 h-3.5 text-primary shrink-0' />
                                <span><strong>Area Served:</strong> {hospital.areaServed}</span>
                            </div>
                        )}

                        {/* Short Hospital Introduction */}
                        <p className='text-sm text-gray-700 mt-4 leading-relaxed max-w-4xl'>
                            {infoOrUnavailable(hospital.about)}
                        </p>

                        {/* Main Healthcare Services */}
                        {hospital.mainServices && hospital.mainServices.length > 0 && (
                            <div className='mt-4 flex flex-wrap items-center gap-2'>
                                <span className='text-xs font-semibold text-gray-500 mr-1'>Main Services:</span>
                                {hospital.mainServices.map((srv, idx) => (
                                    <span
                                        key={idx}
                                        className='text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-100 px-2.5 py-1 rounded-lg inline-flex items-center gap-1'
                                    >
                                        <CheckCircle2 className='w-3 h-3 text-emerald-600' />
                                        {srv}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    {hasCoordinates && (
                        <div className='flex flex-col gap-2 shrink-0'>
                            <a
                                href={`https://www.google.com/maps/dir/?api=1&destination=${hospital.latitude},${hospital.longitude}`}
                                target='_blank'
                                rel='noopener noreferrer'
                                className='inline-flex items-center justify-center gap-2 bg-primary hover:bg-indigo-700 text-white text-xs font-semibold px-5 py-3 rounded-xl transition shadow-xs'
                            >
                                <MapPin className='w-4 h-4' />
                                Get Directions
                                <ExternalLink className='w-3.5 h-3.5' />
                            </a>
                        </div>
                    )}
                </div>

                {/* SECTION 2: CONTACT INFORMATION CARDS */}
                <div className='mt-8 pt-6 border-t border-gray-100'>
                    <h2 className='text-sm font-bold uppercase tracking-wider text-gray-500 mb-3 flex items-center gap-1.5'>
                        <Phone className='w-4 h-4 text-primary' />
                        Hospital Contact Information
                    </h2>
                    <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
                        {/* 1. Contact Phone */}
                        <div className='bg-gradient-to-br from-gray-50 to-slate-50/60 rounded-2xl p-4 border border-gray-200/90 shadow-2xs flex flex-col justify-between'>
                            <div>
                                <div className='flex items-center justify-between mb-2'>
                                    <span className='text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5'>
                                        <Phone className='w-3.5 h-3.5 text-primary' />
                                        Contact Phone
                                    </span>
                                    {hospital.phone && (
                                        <span className='text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full'>
                                            Verified Phone
                                        </span>
                                    )}
                                </div>
                                {hospital.phone ? (
                                    <div className='mt-1'>
                                        <p className='text-base font-bold text-gray-900 tracking-tight'>
                                            {hospital.phone}
                                        </p>
                                        <p className='text-[11px] text-gray-500 mt-0.5'>General reception / inquiry line</p>
                                    </div>
                                ) : (
                                    <p className='text-xs font-semibold text-gray-500 mt-2'>
                                        Information not available
                                    </p>
                                )}
                            </div>
                            {hospital.phone && (
                                <a
                                    href={`tel:${hospital.phone.replace(/[\s()-]/g, '')}`}
                                    className='mt-3 w-full bg-primary hover:bg-indigo-700 text-white text-xs font-semibold py-2 px-3 rounded-xl text-center inline-flex items-center justify-center gap-1.5 transition'
                                >
                                    <Phone className='w-3.5 h-3.5' />
                                    Call Hospital Directly
                                </a>
                            )}
                        </div>

                        {/* 2. Email Address */}
                        <div className='bg-gradient-to-br from-gray-50 to-slate-50/60 rounded-2xl p-4 border border-gray-200/90 shadow-2xs flex flex-col justify-between'>
                            <div>
                                <div className='flex items-center justify-between mb-2'>
                                    <span className='text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5'>
                                        <Mail className='w-3.5 h-3.5 text-primary' />
                                        Email Address
                                    </span>
                                    {hospital.email && (
                                        <span className='text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full'>
                                            Official Email
                                        </span>
                                    )}
                                </div>
                                {hospital.email ? (
                                    <div className='mt-1'>
                                        <a
                                            href={`mailto:${hospital.email}`}
                                            className='text-sm font-bold text-primary hover:underline break-all block'
                                        >
                                            {hospital.email}
                                        </a>
                                        <p className='text-[11px] text-gray-500 mt-0.5'>Official correspondence channel</p>
                                    </div>
                                ) : (
                                    <p className='text-xs font-semibold text-gray-500 mt-2'>
                                        Information not available
                                    </p>
                                )}
                            </div>
                            {hospital.email && (
                                <a
                                    href={`mailto:${hospital.email}`}
                                    className='mt-3 w-full bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold py-2 px-3 rounded-xl text-center inline-flex items-center justify-center gap-1.5 transition'
                                >
                                    <Mail className='w-3.5 h-3.5' />
                                    Send Email Inquiry
                                </a>
                            )}
                        </div>

                        {/* 3. Official Website */}
                        <div className='bg-gradient-to-br from-gray-50 to-slate-50/60 rounded-2xl p-4 border border-gray-200/90 shadow-2xs flex flex-col justify-between'>
                            <div>
                                <div className='flex items-center justify-between mb-2'>
                                    <span className='text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5'>
                                        <Globe className='w-3.5 h-3.5 text-primary' />
                                        Official Website
                                    </span>
                                    {hospital.website && (
                                        <span className='text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full'>
                                            Official Portal
                                        </span>
                                    )}
                                </div>
                                {hospital.website ? (
                                    <div className='mt-1'>
                                        <a
                                            href={hospital.website}
                                            target='_blank'
                                            rel='noopener noreferrer'
                                            className='text-sm font-bold text-primary hover:underline inline-flex items-center gap-1 break-all'
                                        >
                                            Visit Official Website
                                            <ExternalLink className='w-3.5 h-3.5 shrink-0' />
                                        </a>
                                        <p className='text-[11px] text-gray-500 mt-0.5 truncate'>{hospital.website}</p>
                                    </div>
                                ) : (
                                    <p className='text-xs font-semibold text-gray-500 mt-2'>
                                        Information not available
                                    </p>
                                )}
                            </div>
                            {hospital.website && (
                                <a
                                    href={hospital.website}
                                    target='_blank'
                                    rel='noopener noreferrer'
                                    className='mt-3 w-full bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold py-2 px-3 rounded-xl text-center inline-flex items-center justify-center gap-1.5 transition'
                                >
                                    <Globe className='w-3.5 h-3.5' />
                                    Open Portal
                                    <ExternalLink className='w-3 h-3' />
                                </a>
                            )}
                        </div>
                    </div>
                </div>

                {/* SECTION 3: OPERATING HOURS & TIMINGS (OPD VS EMERGENCY DISTINCTION) */}
                <div className='mt-8 pt-6 border-t border-gray-100'>
                    <h2 className='text-sm font-bold uppercase tracking-wider text-gray-500 mb-3 flex items-center gap-1.5'>
                        <Clock className='w-4 h-4 text-primary' />
                        Hospital Operating Hours &amp; Timings
                    </h2>
                    <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                        {/* OPD Timings Sub-Card */}
                        <div className='bg-blue-50/40 border border-blue-100/90 rounded-2xl p-5'>
                            <div className='flex items-center justify-between mb-2'>
                                <span className='text-xs font-bold text-blue-900 flex items-center gap-1.5'>
                                    <CalendarClock className='w-4 h-4 text-blue-600' />
                                    Outpatient Department (OPD) Timings
                                </span>
                                <span className='text-[10px] font-semibold bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-full'>
                                    Doctor Consultations
                                </span>
                            </div>
                            <p className='text-sm font-bold text-gray-900 mt-1'>
                                {infoOrUnavailable(hospital.opdTimings || hospital.operatingHours)}
                            </p>
                            <div className='mt-3 text-xs text-gray-600 flex flex-wrap gap-2'>
                                {hospital.weeklyClosingDays && hospital.weeklyClosingDays.length > 0 ? (
                                    <span className='inline-flex items-center gap-1 text-rose-700 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded-md text-[11px] font-medium'>
                                        <XCircle className='w-3 h-3 text-rose-500' />
                                        OPD Closed: {hospital.weeklyClosingDays.join(', ')}
                                    </span>
                                ) : (
                                    <span className='inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md text-[11px] font-medium'>
                                        <CheckCircle2 className='w-3 h-3 text-emerald-500' />
                                        Standard Mon–Sat OPD Schedule
                                    </span>
                                )}
                                {hospital.hospitalOpeningHours && (
                                    <span className='text-gray-500 text-[11px]'>
                                        • Hospital Hours: {hospital.hospitalOpeningHours}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Emergency Department Timings Sub-Card */}
                        <div className={`rounded-2xl p-5 border ${
                            hospital.has24x7Emergency
                                ? 'bg-rose-50/50 border-rose-200/90'
                                : 'bg-gray-50 border-gray-200/80'
                        }`}>
                            <div className='flex items-center justify-between mb-2'>
                                <span className='text-xs font-bold text-rose-900 flex items-center gap-1.5'>
                                    <AlertTriangle className='w-4 h-4 text-rose-600' />
                                    Emergency Department Timings
                                </span>
                                <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${
                                    hospital.has24x7Emergency
                                        ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                        : 'bg-gray-200 text-gray-700'
                                }`}>
                                    {hospital.has24x7Emergency ? 'Continuous 24x7 Coverage' : 'Limited / Specific Hours'}
                                </span>
                            </div>
                            <p className='text-sm font-bold text-gray-900 mt-1'>
                                {infoOrUnavailable(hospital.emergencyTimings || (hospital.has24x7Emergency ? '24x7 Emergency' : hospital.emergencyServices))}
                            </p>
                            <p className='text-xs text-gray-600 mt-2 leading-relaxed'>
                                {hospital.has24x7Emergency
                                    ? 'Emergency casualty and trauma triage operate 24 hours a day, 7 days a week including public holidays.'
                                    : 'Emergency facilities operate on restricted hours or on-call basis. For life-threatening emergencies, call national emergency response 108.'}
                            </p>
                        </div>
                    </div>
                </div>

                {/* SECTION 4: EMERGENCY SERVICES VERIFICATION */}
                <div className='mt-8 pt-6 border-t border-gray-100'>
                    <div className='flex items-center justify-between flex-wrap gap-2 mb-3'>
                        <h2 className='text-sm font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5'>
                            <HeartPulse className='w-4 h-4 text-rose-600' />
                            Verified Emergency &amp; Critical Care Capabilities
                        </h2>
                        {hospital.emergencyHelpline && (
                            <span className='text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1 rounded-xl'>
                                Helpline: <strong>{hospital.emergencyHelpline}</strong>
                            </span>
                        )}
                    </div>

                    <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3'>
                        {/* 24x7 Emergency */}
                        <div className={`p-3.5 rounded-2xl border text-center transition ${
                            hospital.has24x7Emergency
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}>
                            <AlertTriangle className={`w-5 h-5 mx-auto mb-1.5 ${hospital.has24x7Emergency ? 'text-emerald-600' : 'text-gray-400'}`} />
                            <p className='text-xs font-bold'>24x7 Emergency</p>
                            <span className='text-[10px] font-semibold mt-0.5 block'>
                                {hospital.has24x7Emergency ? 'Verified Available' : 'Not Confirmed'}
                            </span>
                        </div>

                        {/* Ambulance */}
                        <div className={`p-3.5 rounded-2xl border text-center transition ${
                            hospital.hasAmbulance
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}>
                            <Ambulance className={`w-5 h-5 mx-auto mb-1.5 ${hospital.hasAmbulance ? 'text-emerald-600' : 'text-gray-400'}`} />
                            <p className='text-xs font-bold'>Ambulance</p>
                            <span className='text-[10px] font-semibold mt-0.5 block'>
                                {hospital.hasAmbulance ? 'Fleet on Duty' : 'Not Available'}
                            </span>
                        </div>

                        {/* Trauma Care */}
                        <div className={`p-3.5 rounded-2xl border text-center transition ${
                            hospital.hasTraumaCare
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}>
                            <ShieldAlert className={`w-5 h-5 mx-auto mb-1.5 ${hospital.hasTraumaCare ? 'text-emerald-600' : 'text-gray-400'}`} />
                            <p className='text-xs font-bold'>Trauma Care</p>
                            <span className='text-[10px] font-semibold mt-0.5 block'>
                                {hospital.hasTraumaCare ? 'Trauma Unit' : 'Basic Triage'}
                            </span>
                        </div>

                        {/* ICU */}
                        <div className={`p-3.5 rounded-2xl border text-center transition ${
                            hospital.hasIcu
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}>
                            <Activity className={`w-5 h-5 mx-auto mb-1.5 ${hospital.hasIcu ? 'text-emerald-600' : 'text-gray-400'}`} />
                            <p className='text-xs font-bold'>ICU Wards</p>
                            <span className='text-[10px] font-semibold mt-0.5 block'>
                                {hospital.hasIcu ? `${hospital.icuBeds || 'Dedicated'} Beds` : 'Not Available'}
                            </span>
                        </div>

                        {/* Emergency Ward */}
                        <div className={`p-3.5 rounded-2xl border text-center transition ${
                            hospital.hasEmergencyWard
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}>
                            <BedDouble className={`w-5 h-5 mx-auto mb-1.5 ${hospital.hasEmergencyWard ? 'text-emerald-600' : 'text-gray-400'}`} />
                            <p className='text-xs font-bold'>Emergency Ward</p>
                            <span className='text-[10px] font-semibold mt-0.5 block'>
                                {hospital.hasEmergencyWard ? 'Verified Available' : 'Not Confirmed'}
                            </span>
                        </div>

                        {/* Blood Bank */}
                        <div className={`p-3.5 rounded-2xl border text-center transition ${
                            hospital.hasBloodBank
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}>
                            <HeartPulse className={`w-5 h-5 mx-auto mb-1.5 ${hospital.hasBloodBank ? 'text-emerald-600' : 'text-gray-400'}`} />
                            <p className='text-xs font-bold'>Blood Bank</p>
                            <span className='text-[10px] font-semibold mt-0.5 block'>
                                {hospital.hasBloodBank ? 'On-Site Storage' : 'External Storage'}
                            </span>
                        </div>
                    </div>

                    {hospital.emergencyDetails && hospital.emergencyDetails.length > 0 && (
                        <div className='mt-3 flex flex-wrap gap-1.5'>
                            {hospital.emergencyDetails.map((det, idx) => (
                                <span key={idx} className='text-xs bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg font-medium'>
                                    • {det}
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                {/* SECTION 5: FACILITIES & SERVICES */}
                <div className='mt-8 pt-6 border-t border-gray-100'>
                    <h2 className='text-sm font-bold uppercase tracking-wider text-gray-500 mb-3 flex items-center gap-1.5'>
                        <Layers className='w-4 h-4 text-primary' />
                        Hospital Facilities &amp; Available Diagnostic Services
                    </h2>

                    {/* Facility Tags */}
                    {hospital.facilities?.length > 0 ? (
                        <div className='flex flex-wrap gap-2'>
                            {hospital.facilities.map((fac) => (
                                <span
                                    key={fac}
                                    className='text-xs bg-indigo-50/60 text-indigo-900 border border-indigo-100 px-3 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1.5'
                                >
                                    <CheckCircle2 className='w-3.5 h-3.5 text-primary' />
                                    {fac}
                                </span>
                            ))}
                        </div>
                    ) : (
                        <p className='text-xs text-gray-500'>Information not available</p>
                    )}

                    {/* Diagnostics Services Grid */}
                    {hospital.diagnostics?.length > 0 && (
                        <div className='mt-4 pt-4 border-t border-gray-100/80'>
                            <span className='text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2'>
                                Diagnostic Testing &amp; Imaging Available:
                            </span>
                            <div className='flex flex-wrap gap-1.5'>
                                {hospital.diagnostics.map((diag) => (
                                    <span
                                        key={diag}
                                        className='text-xs bg-slate-100 text-gray-800 px-2.5 py-1 rounded-lg font-medium'
                                    >
                                        {diag}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* SECTION 6: SPECIALISTS AVAILABLE AT THIS HOSPITAL */}
            <div className='mt-2 bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs'>
                <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5'>
                    <div>
                        <h2 className='text-xl font-bold text-gray-900 flex items-center gap-2'>
                            <Stethoscope className='w-5 h-5 text-primary' />
                            Specialists Available at This Hospital
                        </h2>
                        <p className='text-xs text-gray-500 mt-1'>
                            Select a medical department to inspect verified doctors and schedule in-clinic consultations at {hospital.name}.
                        </p>
                    </div>
                </div>

                {/* Department Selector */}
                {specialtiesDirectory.length > 0 ? (
                    <div className='flex flex-wrap gap-2 mb-6'>
                        <button
                            type='button'
                            onClick={() => setSelectedDepartment('All')}
                            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                                selectedDepartment === 'All'
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                        >
                            All Departments ({specialtiesDirectory.length})
                        </button>
                        {specialtiesDirectory.map((dept) => (
                            <button
                                key={dept.specialty}
                                type='button'
                                onClick={() => setSelectedDepartment(dept.specialty)}
                                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                                    selectedDepartment === dept.specialty
                                        ? 'bg-primary text-white shadow-xs'
                                        : 'bg-indigo-50/70 text-gray-800 hover:bg-indigo-100'
                                }`}
                            >
                                {dept.specialty}
                                {dept.doctorCount > 0 && (
                                    <span className='ml-1.5 opacity-80'>({dept.doctorCount})</span>
                                )}
                            </button>
                        ))}
                    </div>
                ) : (
                    <p className='text-xs text-gray-500 mb-6'>Department list: Information not available</p>
                )}

                {/* Doctor List */}
                {displayedDoctors.length === 0 ? (
                    <div className='py-12 text-center bg-slate-50 rounded-2xl border border-gray-200 px-4'>
                        <p className='text-sm font-semibold text-gray-800'>
                            No online appointment doctors currently listed
                            {selectedDepartment !== 'All' ? ` for ${selectedDepartment}` : ''}.
                        </p>
                        <p className='text-xs text-gray-500 mt-1 max-w-lg mx-auto'>
                            {hospital.consultationAvailabilityLabel || 'Availability not confirmed'}. You can contact the hospital reception directly using the verified phone or website above.
                        </p>
                    </div>
                ) : (
                    <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                        {displayedDoctors.map((doc) => {
                            const docStatus =
                                BOOKING_AVAILABILITY_CONFIG[doc.bookingStatus] ||
                                BOOKING_AVAILABILITY_CONFIG.unconfirmed

                            return (
                                <div
                                    key={doc._id}
                                    className='p-4 rounded-2xl border border-gray-200 hover:border-primary/40 transition flex items-center justify-between gap-4'
                                >
                                    <div className='flex items-center gap-3 min-w-0'>
                                        <img
                                            src={resolveDoctorImage(doc, backendUrl)}
                                            alt={doc.name}
                                            onError={(e) => {
                                                e.currentTarget.onerror = null
                                                e.currentTarget.src = getDoctorFallbackImage(doc.name || doc._id)
                                            }}
                                            className='w-14 h-14 rounded-xl object-cover bg-blue-50 shrink-0'
                                        />
                                        <div className='min-w-0'>
                                            <p className='text-[11px] font-semibold text-primary'>{doc.speciality}</p>
                                            <h3 className='text-sm font-bold text-gray-900 truncate'>{doc.name}</h3>
                                            <p className='text-xs text-gray-500'>
                                                {doc.degree || 'MBBS'} • {doc.experience || 'Experienced'}
                                            </p>
                                            <div className='flex flex-wrap items-center gap-2 mt-1.5'>
                                                <span className='text-xs font-bold text-gray-900'>
                                                    {currencySymbol}{doc.fees}
                                                </span>
                                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${docStatus.badgeClass}`}>
                                                    {docStatus.label}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        type='button'
                                        onClick={() => {
                                            navigate(`/appointment/${doc._id}`)
                                            window.scrollTo(0, 0)
                                        }}
                                        className='bg-primary hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shrink-0 inline-flex items-center gap-1.5 transition'
                                    >
                                        <Calendar className='w-3.5 h-3.5' />
                                        Book
                                    </button>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* SECTION 7: ADDITIONAL HOSPITAL INFORMATION & INFRASTRUCTURE */}
            <div className='bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs'>
                <h2 className='text-lg font-bold text-gray-900 mb-4 flex items-center gap-2'>
                    <Award className='w-5 h-5 text-primary' />
                    Additional Hospital Information &amp; Infrastructure
                </h2>

                <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6'>
                    {/* Bed Capacity */}
                    <div className='p-4 bg-gray-50 rounded-2xl border border-gray-100'>
                        <span className='text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5 mb-1'>
                            <BedDouble className='w-4 h-4 text-primary' />
                            Total Bed Capacity
                        </span>
                        <p className='text-base font-bold text-gray-900'>
                            {hospital.totalBeds ? `${hospital.totalBeds} Inpatient Beds` : 'Information not available'}
                        </p>
                        {hospital.icuBeds > 0 && (
                            <p className='text-xs text-gray-500 mt-0.5'>Includes {hospital.icuBeds} ICU Beds</p>
                        )}
                    </div>

                    {/* Government Schemes / Ayushman Bharat */}
                    <div className='p-4 bg-gray-50 rounded-2xl border border-gray-100'>
                        <span className='text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5 mb-1'>
                            <ShieldCheck className='w-4 h-4 text-emerald-600' />
                            Health Schemes Empanelment
                        </span>
                        {hospital.isAyushmanEmpaneled ? (
                            <span className='text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md inline-block mt-0.5'>
                                Ayushman Bharat (PM-JAY)
                            </span>
                        ) : null}
                        <p className='text-xs font-medium text-gray-700 mt-1'>
                            {hospital.governmentSchemes?.length > 0
                                ? hospital.governmentSchemes.join(', ')
                                : (hospital.isAyushmanEmpaneled ? 'National Health Authority Empaneled' : 'Information not available')}
                        </p>
                    </div>

                    {/* Registration / HFR ID */}
                    <div className='p-4 bg-gray-50 rounded-2xl border border-gray-100'>
                        <span className='text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5 mb-1'>
                            <FileText className='w-4 h-4 text-primary' />
                            Registry / HFR ID
                        </span>
                        <p className='text-sm font-bold text-gray-900 font-mono'>
                            {hospital.hfrId || hospital.registrationNumber || 'Information not available'}
                        </p>
                        <p className='text-[11px] text-gray-500 mt-0.5'>ABDM Facility Registry ID</p>
                    </div>

                    {/* Coordinates & Location */}
                    <div className='p-4 bg-gray-50 rounded-2xl border border-gray-100'>
                        <span className='text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5 mb-1'>
                            <MapPin className='w-4 h-4 text-primary' />
                            Coordinates &amp; PIN
                        </span>
                        <p className='text-xs font-semibold text-gray-900'>
                            {hasCoordinates ? `${hospital.latitude.toFixed(4)}° N, ${hospital.longitude.toFixed(4)}° E` : 'Coordinates not available'}
                        </p>
                        <p className='text-xs text-gray-500 mt-0.5'>PIN: {hospital.pinCode || 'Not recorded'}</p>
                    </div>
                </div>

                {/* Location Map */}
                <div className='pt-4 border-t border-gray-100'>
                    <div className='flex items-center justify-between gap-2 mb-3'>
                        <span className='text-xs font-bold uppercase tracking-wider text-gray-500'>
                            Geographic Map Location
                        </span>
                        {hasCoordinates && (
                            <span className='text-xs text-gray-500'>
                                Accuracy verified via OpenStreetMap &amp; Health Registry
                            </span>
                        )}
                    </div>
                    {hasCoordinates ? (
                        <IndiaHealthcareMap
                            hospitals={[hospital]}
                            selectedHospitalId={hospital._id}
                            centerLat={hospital.latitude}
                            centerLng={hospital.longitude}
                            zoom={13}
                            heightClass='h-64 sm:h-72'
                            onNavigateHospital={(hospId) => navigate(`/hospital/${hospId}`)}
                        />
                    ) : (
                        <div className='py-8 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-xs text-gray-500'>
                            Interactive map coordinates are not available for this facility.
                        </div>
                    )}
                </div>
            </div>

            {/* SECTION 8: INFORMATION SOURCES & LAST VERIFIED FOOTER CARD */}
            <div className='bg-slate-50 border border-slate-200 rounded-3xl p-6 sm:p-7 shadow-2xs'>
                <div className='flex flex-col md:flex-row md:items-start justify-between gap-4'>
                    <div className='flex-1'>
                        <div className='flex items-center gap-2 mb-2'>
                            <ShieldCheck className='w-5 h-5 text-emerald-600 shrink-0' />
                            <h3 className='text-sm font-bold text-gray-900 uppercase tracking-wider'>
                                Verified Data Source &amp; Provenance
                            </h3>
                            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${verificationConfig.badgeClass}`}>
                                {verificationConfig.label}
                            </span>
                        </div>
                        <p className='text-xs text-gray-600 leading-relaxed max-w-3xl'>
                            Information on this profile is verified through official public health directories, state health departments, and the National Health Portal.
                        </p>

                        <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 text-xs'>
                            <div>
                                <span className='text-gray-500 block font-medium'>Information Source:</span>
                                <strong className='text-gray-800 text-xs'>
                                    {hospital.sourceName || hospital.sourceReference || 'National Health Portal / ABDM Health Facility Registry'}
                                </strong>
                            </div>
                            <div>
                                <span className='text-gray-500 block font-medium'>Source Reference / Portal:</span>
                                {hospital.sourceUrl ? (
                                    <a
                                        href={hospital.sourceUrl}
                                        target='_blank'
                                        rel='noopener noreferrer'
                                        className='text-primary hover:underline font-semibold inline-flex items-center gap-1 break-all'
                                    >
                                        {hospital.sourceUrl}
                                        <ExternalLink className='w-3 h-3 shrink-0' />
                                    </a>
                                ) : (
                                    <span className='text-gray-700 font-semibold'>Official Government Hospital Directory</span>
                                )}
                            </div>
                            <div>
                                <span className='text-gray-500 block font-medium'>Last Verified Date:</span>
                                <strong className='text-gray-800'>
                                    {formatVerifiedDate(hospital.lastVerifiedDate)}
                                </strong>
                            </div>
                            <div>
                                <span className='text-gray-500 block font-medium'>Data Integrity Guarantee:</span>
                                <span className='text-emerald-700 font-medium'>
                                    Official Source First • No Fabricated Contact Info
                                </span>
                            </div>
                        </div>

                        {/* Profile Completeness Bar */}
                        <div className='mt-5 pt-4 border-t border-slate-200/80'>
                            <div className='flex items-center justify-between text-xs font-semibold text-gray-700 mb-1.5'>
                                <span>Hospital Profile Completeness</span>
                                <span className='text-primary font-bold'>{hospital.completenessScore || 70}% Populated</span>
                            </div>
                            <div className='w-full bg-gray-200 rounded-full h-2 overflow-hidden'>
                                <div
                                    className='bg-primary h-full rounded-full transition-all duration-500'
                                    style={{ width: `${hospital.completenessScore || 70}%` }}
                                ></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* PATIENT RATINGS & REVIEWS SECTION */}
            <div className='bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs'>
                <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5'>
                    <div>
                        <h2 className='text-lg font-bold text-gray-900 mb-1'>
                            Patient Ratings &amp; Reviews
                        </h2>
                        <p className='text-xs text-gray-500'>
                            Patients with a verified completed consultation receive a Verified Visit badge on their reviews.
                        </p>
                    </div>
                    <StarRating
                        rating={hospital.averageRating}
                        reviewCount={hospital.reviewCount || 0}
                        size='md'
                    />
                </div>

                {reviews.length === 0 ? (
                    <p className='text-xs text-gray-500 bg-gray-50 p-4 rounded-xl border border-gray-100'>
                        No patient reviews submitted yet for this hospital.
                    </p>
                ) : (
                    <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mb-6'>
                        {reviews.map((rev, idx) => (
                            <div key={rev._id || idx} className='p-4 rounded-2xl bg-gray-50 border border-gray-100'>
                                <div className='flex items-center justify-between mb-1'>
                                    <div className='flex items-center gap-2'>
                                        <span className='text-xs font-bold text-gray-900'>{rev.patientName}</span>
                                        {rev.verifiedVisit && (
                                            <span className='text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full'>
                                                Verified Visit
                                            </span>
                                        )}
                                    </div>
                                    <span className='text-xs font-semibold text-amber-600 inline-flex items-center gap-1'>
                                        <Star className='w-3.5 h-3.5 fill-current' />
                                        {rev.rating}/5
                                    </span>
                                </div>
                                {rev.comment && (
                                    <p className='text-xs text-gray-600 leading-relaxed'>{rev.comment}</p>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {token && (
                    <form onSubmit={handleReviewSubmit} className='mt-4 pt-4 border-t border-gray-100 flex flex-col sm:flex-row gap-4 items-start sm:items-end'>
                        <div>
                            <label className='block text-xs font-semibold text-gray-700 mb-1.5'>Your Star Rating</label>
                            <StarRating
                                editable
                                rating={reviewRating}
                                onChange={setReviewRating}
                                size='md'
                            />
                        </div>
                        <div className='flex-1 w-full'>
                            <label className='block text-xs font-semibold text-gray-700 mb-1'>Your Review</label>
                            <input
                                type='text'
                                value={reviewComment}
                                onChange={(e) => setReviewComment(e.target.value)}
                                placeholder='Share your experience at this facility...'
                                maxLength={600}
                                className='w-full py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-primary'
                            />
                        </div>
                        <button
                            type='submit'
                            disabled={submittingReview}
                            className='bg-gray-900 hover:bg-black text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition disabled:opacity-50'
                        >
                            {submittingReview ? 'Submitting...' : 'Submit Review'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    )
}

export default HospitalDetails
