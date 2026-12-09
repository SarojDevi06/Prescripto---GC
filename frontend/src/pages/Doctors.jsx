import React, { useContext, useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import apiClient from '../utils/apiClient'
import { resolveImageUrl, resolveDoctorImage, getDoctorFallbackImage } from '../utils/imageHelper'
import {
    MEDICAL_SPECIALTIES,
    BOOKING_AVAILABILITY_CONFIG,
    VERIFICATION_BADGE_CONFIG,
    mergeStateOptions,
    getCityOptionsForState
} from '../utils/healthcareConstants'
import { toast } from 'react-toastify'
import {
    Search,
    Filter,
    CheckCircle2,
    Building2,
    Star,
    Calendar,
    X,
    UserCheck,
    MapPin,
    Navigation,
    Compass,
    ChevronLeft,
    ChevronRight,
    SlidersHorizontal,
    Sparkles,
    ShieldCheck,
    Award,
    Stethoscope,
    Video,
    ArrowRight,
    Languages,
    Clock,
    PhoneCall,
    AlertCircle,
    Check
} from 'lucide-react'

const INDIAN_LANGUAGES = [
    'English',
    'Hindi',
    'Hinglish',
    'Punjabi',
    'Urdu',
    'Bengali',
    'Tamil',
    'Telugu',
    'Marathi',
    'Gujarati',
    'Malayalam',
    'Kannada',
    'Odia'
]

const Doctors = () => {
    const navigate = useNavigate()
    const [searchParams, setSearchParams] = useSearchParams()
    const {
        currencySymbol,
        token,
        hospitals,
        hospitalFilters,
        backendUrl,
        userCoords,
        detectedLocation,
        locationMode,
        detectGpsLocation,
        overrideLocationWithCoords,
        clearLocation: clearGlobalLocation
    } = useContext(AppContext)

    // Query parameters
    const specialityParam = searchParams.get('speciality') || ''
    const stateParam = searchParams.get('state') || ''
    const districtParam = searchParams.get('district') || ''
    const cityParam = searchParams.get('city') || ''
    const pinCodeParam = searchParams.get('pinCode') || ''
    const searchParam = searchParams.get('search') || ''
    const sortByParam = searchParams.get('sortBy') || 'nearest'
    const pageParam = parseInt(searchParams.get('page') || '1', 10)
    const modeParam = searchParams.get('mode') || ''

    // Local filter states
    const [searchQuery, setSearchQuery] = useState(searchParam)
    const [selectedSpeciality, setSelectedSpeciality] = useState(specialityParam)
    const [selectedState, setSelectedState] = useState(stateParam)
    const [selectedDistrict, setSelectedDistrict] = useState(districtParam)
    const [selectedCity, setSelectedCity] = useState(cityParam)
    const [selectedPinCode, setSelectedPinCode] = useState(pinCodeParam)
    const [sortBy, setSortBy] = useState(sortByParam)
    const [currentPage, setCurrentPage] = useState(pageParam)
    const [consultationMode, setConsultationMode] = useState(modeParam || '')

    // Online Marketplace specific filter states
    const [selectedLanguage, setSelectedLanguage] = useState(searchParams.get('language') || '')
    const [onlineNowOnly, setOnlineNowOnly] = useState(searchParams.get('onlineNow') === 'true')
    const [availableTodayOnly, setAvailableTodayOnly] = useState(searchParams.get('availableToday') === 'true')
    const [feeRange, setFeeRange] = useState(searchParams.get('feeRange') || '')

    // Instant Consultation ("Consult Now") Modal state
    const [instantModalDoc, setInstantModalDoc] = useState(null)
    const [instantReason, setInstantReason] = useState('')
    const [instantLanguage, setInstantLanguage] = useState('English')
    const [instantSubmitting, setInstantSubmitting] = useState(false)
    const [instantAppointmentId, setInstantAppointmentId] = useState(null)
    const [instantStatus, setInstantStatus] = useState('idle') // 'idle' | 'pending' | 'accepted' | 'rejected' | 'expired'
    const [instantCountdown, setInstantCountdown] = useState(60)
    const [instantRejectionReason, setInstantRejectionReason] = useState('')

    // GPS location state (hydrated from global context if active)
    const [gpsCoords, setGpsCoords] = useState(userCoords || null)
    const [gpsDetecting, setGpsDetecting] = useState(false)
    const [gpsLabel, setGpsLabel] = useState(
        detectedLocation?.displayName || (userCoords ? `${userCoords.lat}, ${userCoords.lng}` : '')
    )

    // Doctors state from dynamic API
    const [doctorsList, setDoctorsList] = useState([])
    const [totalDoctors, setTotalDoctors] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [matchTierCounts, setMatchTierCounts] = useState({ exact: 0, nearby: 0, district: 0, state: 0 })
    const [loading, setLoading] = useState(true)
    const [fetchError, setFetchError] = useState('')

    // Instant request status poller & countdown timer
    useEffect(() => {
        let pollTimer = null
        let countdownTimer = null

        if (instantStatus === 'pending' && instantAppointmentId) {
            countdownTimer = setInterval(() => {
                setInstantCountdown((prev) => {
                    if (prev <= 1) {
                        clearInterval(countdownTimer)
                        clearInterval(pollTimer)
                        setInstantStatus('expired')
                        return 0
                    }
                    return prev - 1
                })
            }, 1000)

            pollTimer = setInterval(async () => {
                try {
                    const { data } = await apiClient.get(`/api/appointment/instant-status/${instantAppointmentId}`)
                    if (data.success) {
                        if (data.instantRequestStatus === 'accepted') {
                            clearInterval(pollTimer)
                            clearInterval(countdownTimer)
                            setInstantStatus('accepted')
                            toast.success('Doctor accepted! Joining video room...')
                            setTimeout(() => {
                                navigate(`/consultation/video/${instantAppointmentId}`)
                            }, 1200)
                        } else if (data.instantRequestStatus === 'rejected') {
                            clearInterval(pollTimer)
                            clearInterval(countdownTimer)
                            setInstantStatus('rejected')
                            setInstantRejectionReason(data.rejectionReason || 'Doctor is currently unavailable')
                        } else if (data.instantRequestStatus === 'expired') {
                            clearInterval(pollTimer)
                            clearInterval(countdownTimer)
                            setInstantStatus('expired')
                        }
                    }
                } catch (err) {
                    console.error('Instant status poll error:', err)
                }
            }, 2000)
        }

        return () => {
            if (pollTimer) clearInterval(pollTimer)
            if (countdownTimer) clearInterval(countdownTimer)
        }
    }, [instantStatus, instantAppointmentId, navigate])

    const handleOpenInstantModal = (doctor) => {
        if (!token) {
            toast.warn('Please log in as a patient to request instant consultation')
            navigate('/login?role=patient')
            return
        }
        setInstantModalDoc(doctor)
        setInstantReason('')
        setInstantLanguage(doctor.languages?.[0] || 'English')
        setInstantAppointmentId(null)
        setInstantStatus('idle')
        setInstantCountdown(60)
        setInstantRejectionReason('')
    }

    const handleCloseInstantModal = () => {
        setInstantModalDoc(null)
        setInstantAppointmentId(null)
        setInstantStatus('idle')
        setInstantCountdown(60)
    }

    const handleStartInstantConsultation = async (e) => {
        e.preventDefault()
        if (!token) {
            toast.warn('Please sign in as a patient to consult with a doctor')
            navigate('/login?role=patient')
            return
        }

        if (!instantModalDoc) return
        setInstantSubmitting(true)
        try {
            const { data } = await apiClient.post('/api/appointment/instant-request', {
                doctorId: instantModalDoc._id,
                reason: instantReason.trim() || 'Instant Online Video Consultation',
                preferredLanguage: instantLanguage
            })

            if (data.success) {
                setInstantAppointmentId(data.appointmentId)
                setInstantCountdown(60)
                setInstantStatus('pending')
            } else {
                toast.error(data.message || 'Unable to request consultation')
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Unable to start instant consultation')
        } finally {
            setInstantSubmitting(false)
        }
    }

    // Keep URL params in sync
    const syncUrlParams = useCallback((updates = {}) => {
        const next = new URLSearchParams(searchParams)
        const merged = {
            speciality: selectedSpeciality,
            state: consultationMode === 'online' ? '' : selectedState,
            district: consultationMode === 'online' ? '' : selectedDistrict,
            city: consultationMode === 'online' ? '' : selectedCity,
            pinCode: consultationMode === 'online' ? '' : selectedPinCode,
            search: searchQuery,
            sortBy,
            mode: consultationMode,
            language: consultationMode === 'online' ? selectedLanguage : '',
            onlineNow: consultationMode === 'online' && onlineNowOnly ? 'true' : '',
            availableToday: consultationMode === 'online' && availableTodayOnly ? 'true' : '',
            feeRange: consultationMode === 'online' ? feeRange : '',
            page: currentPage > 1 ? currentPage : '',
            ...updates
        }

        Object.entries(merged).forEach(([k, v]) => {
            if (v && String(v).trim()) {
                next.set(k, String(v).trim())
            } else {
                next.delete(k)
            }
        })
        setSearchParams(next, { replace: true })
    }, [selectedSpeciality, selectedState, selectedDistrict, selectedCity, selectedPinCode, searchQuery, sortBy, currentPage, consultationMode, selectedLanguage, onlineNowOnly, availableTodayOnly, feeRange, searchParams, setSearchParams])

    // Fetch doctors from backend with active filters
    const fetchDoctors = useCallback(async () => {
        setLoading(true)
        setFetchError('')
        try {
            const params = {
                page: currentPage,
                limit: 18,
                sortBy
            }

            if (selectedSpeciality) params.speciality = selectedSpeciality
            if (searchQuery.trim()) params.search = searchQuery.trim()

            if (consultationMode === 'online') {
                params.mode = 'online'
                if (selectedLanguage) params.language = selectedLanguage
                if (onlineNowOnly) params.onlineNow = 'true'
                if (availableTodayOnly) params.availableToday = 'true'
                if (feeRange === 'under_500') {
                    params.maxFee = 500
                } else if (feeRange === '500_1000') {
                    params.minFee = 500
                    params.maxFee = 1000
                } else if (feeRange === 'above_1000') {
                    params.minFee = 1000
                }
            } else {
                if (selectedState && selectedState !== 'All') params.state = selectedState
                if (selectedDistrict) params.district = selectedDistrict
                if (selectedCity) params.city = selectedCity
                if (selectedPinCode && selectedPinCode.length >= 3) params.pinCode = selectedPinCode
                if (consultationMode) params.mode = consultationMode
                if (gpsCoords?.lat && gpsCoords?.lng) {
                    params.lat = gpsCoords.lat
                    params.lng = gpsCoords.lng
                    params.radiusKm = 50
                }
            }

            const { data } = await apiClient.get('/api/doctor/list', { params })

            if (data.success) {
                setDoctorsList(data.doctors || [])
                setTotalDoctors(data.total || 0)
                setTotalPages(data.totalPages || 1)
                setMatchTierCounts(data.matchTierCounts || { exact: 0, nearby: 0, district: 0, state: 0 })
            } else {
                setFetchError(data.message || 'Unable to load doctors')
            }
        } catch (err) {
            console.error('Fetch doctors error:', err)
            setFetchError('Unable to load doctors. Please try again.')
        } finally {
            setLoading(false)
        }
    }, [currentPage, sortBy, selectedSpeciality, selectedState, selectedDistrict, selectedCity, selectedPinCode, searchQuery, gpsCoords, consultationMode, selectedLanguage, onlineNowOnly, availableTodayOnly, feeRange])

    // Run fetch whenever filters or page change
    useEffect(() => {
        fetchDoctors()
    }, [fetchDoctors])

    // Update URL when filters change
    useEffect(() => {
        syncUrlParams()
    }, [selectedSpeciality, selectedState, selectedDistrict, selectedCity, selectedPinCode, sortBy, currentPage, consultationMode, selectedLanguage, onlineNowOnly, availableTodayOnly, feeRange, syncUrlParams])

    // Trigger GPS Geolocation
    const handleUseCurrentLocation = async () => {
        setGpsDetecting(true)
        const res = await detectGpsLocation()
        setGpsDetecting(false)

        if (res && res.success && res.coords) {
            setGpsCoords(res.coords)
            const label = res.detected?.displayName || `${res.coords.lat}, ${res.coords.lng}`
            setGpsLabel(label)
            if (res.detected?.state) setSelectedState(res.detected.state)
            if (res.detected?.district) setSelectedDistrict(res.detected.district)
            if (res.detected?.city || res.detected?.village) setSelectedCity(res.detected.city || res.detected.village)
            setSelectedPinCode('')
            setCurrentPage(1)
        } else {
            alert(res?.message || 'Could not retrieve GPS location. Please enter your city or PIN code.')
        }
    }

    // Reset filters
    const clearFilters = () => {
        setSearchQuery('')
        setSelectedSpeciality('')
        setSelectedLanguage('')
        setOnlineNowOnly(false)
        setAvailableTodayOnly(false)
        setFeeRange('')
        setCurrentPage(1)
        setSelectedState('')
        setSelectedDistrict('')
        setSelectedCity('')
        setSelectedPinCode('')
        setGpsCoords(null)
        setGpsLabel('')
        if (consultationMode !== 'online') {
            setSortBy('nearest')
            setConsultationMode('')
            clearGlobalLocation()
        }
        try {
            sessionStorage.removeItem('prescripto_healthcare_search_params')
            if (consultationMode !== 'online') {
                sessionStorage.removeItem('prescripto_user_location')
            }
        } catch {
            // ignore
        }
    }

    // Cascading state/district/city suggestions
    const stateOptions = useMemo(() => {
        return mergeStateOptions(hospitalFilters?.states)
    }, [hospitalFilters])

    const citySuggestions = useMemo(() => {
        return getCityOptionsForState(hospitalFilters?.citiesByState, selectedState)
    }, [hospitalFilters, selectedState])

    const districtSuggestions = useMemo(() => {
        if (!selectedState) return []
        const dists = new Set()
        hospitals.forEach((h) => {
            if (h.state?.toLowerCase() === selectedState.toLowerCase() && h.district) {
                dists.add(h.district)
            }
        })
        return Array.from(dists).sort()
    }, [hospitals, selectedState])

    const renderTierBadge = (matchTier, distanceKm) => {
        // "Exact Area Match" badge removed as per requirement - keep proximity ranking without the misleading badge
        if (matchTier === 'nearby') {
            return (
                <span className='inline-flex items-center gap-1 text-[10px] font-bold text-blue-800 bg-blue-100/90 px-2.5 py-0.5 rounded-full border border-blue-300 shadow-2xs'>
                    Nearby Doctor {typeof distanceKm === 'number' ? `(${distanceKm} km)` : ''}
                </span>
            )
        }
        if (matchTier === 'district') {
            return (
                <span className='inline-flex items-center gap-1 text-[10px] font-bold text-purple-800 bg-purple-100/90 px-2.5 py-0.5 rounded-full border border-purple-300 shadow-2xs'>
                    District Level
                </span>
            )
        }
        return null
    }

    const hasActiveFilters = Boolean(
        selectedSpeciality ||
        selectedState ||
        selectedDistrict ||
        selectedCity ||
        selectedPinCode ||
        searchQuery ||
        gpsCoords ||
        selectedLanguage ||
        onlineNowOnly ||
        availableTodayOnly ||
        feeRange
    )

    return (
        <div className='flex flex-col gap-6 py-2'>
            {/* Header Banner */}
            <div className='flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b border-gray-100'>
                <div>
                    <div className='flex items-center gap-2 mb-1.5'>
                        <span className='inline-flex items-center gap-1 text-[11px] font-bold text-primary uppercase tracking-wider bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100'>
                            <ShieldCheck className='w-3.5 h-3.5' />
                            Verified National Medical Registry
                        </span>
                        <span className='text-xs text-gray-400'>•</span>
                        <span className='text-xs text-gray-500 font-medium'>20 Specialties Available</span>
                    </div>
                    <h1 className='text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight'>
                        Find &amp; Book Verified Specialist Doctors
                    </h1>
                    <p className='text-xs sm:text-sm text-gray-600 mt-1 max-w-2xl'>
                        Connect with verified medical doctors across India. Search by clinical specialty, state, district, city, PIN code, or live GPS proximity.
                    </p>
                </div>

                <div className='flex items-center gap-2 shrink-0'>
                    <button
                        type='button'
                        onClick={handleUseCurrentLocation}
                        disabled={gpsDetecting}
                        className={`text-xs font-semibold px-4 py-2.5 rounded-xl border inline-flex items-center gap-2 transition shadow-xs ${gpsCoords
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 ring-2 ring-emerald-100'
                                : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-300'
                            }`}
                    >
                        <Navigation className={`w-3.5 h-3.5 text-primary ${gpsDetecting ? 'animate-spin' : ''}`} />
                        <span>{gpsDetecting ? 'Detecting Location...' : gpsLabel ? `GPS: ${gpsLabel.slice(0, 18)}...` : 'Use My Location'}</span>
                    </button>

                    <button
                        type='button'
                        onClick={() => navigate('/hospitals?tab=doctors')}
                        className='bg-primary hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl inline-flex items-center gap-2 transition shadow-xs'
                    >
                        <Building2 className='w-3.5 h-3.5' />
                        <span>Hospitals &amp; Nearby</span>
                    </button>
                </div>
            </div>

            {/* Consultation Mode Switcher */}
            <div className='flex items-center gap-2 p-1 bg-gray-100 rounded-2xl w-fit shadow-2xs mb-1'>
                <button
                    type='button'
                    onClick={() => {
                        setConsultationMode('')
                        setCurrentPage(1)
                    }}
                    className={`px-4 sm:px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition inline-flex items-center gap-2 ${
                        consultationMode !== 'online'
                            ? 'bg-primary text-white shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                    }`}
                >
                    <Building2 className='w-4 h-4' />
                    <span>All Doctors</span>
                </button>
                <button
                    type='button'
                    onClick={() => {
                        setConsultationMode('online')
                        setSelectedState('')
                        setSelectedDistrict('')
                        setSelectedCity('')
                        setSelectedPinCode('')
                        setGpsCoords(null)
                        setGpsLabel('')
                        setCurrentPage(1)
                    }}
                    className={`px-4 sm:px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition inline-flex items-center gap-2 ${
                        consultationMode === 'online'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                    }`}
                >
                    <Video className='w-4 h-4' />
                    <span>Online Doctors</span>
                </button>
            </div>

            {/* If Online Consultation Mode: Dedicated Online Doctor Marketplace Banner & Toolbar */}
            {consultationMode === 'online' ? (
                <div className='flex flex-col gap-4'>
                    {/* Dedicated Online Marketplace Header */}
                    <div className='bg-gradient-to-r from-blue-900 via-indigo-900 to-blue-950 text-white p-6 sm:p-8 rounded-3xl shadow-md border border-blue-800/60 relative overflow-hidden'>
                        <div className='max-w-3xl relative z-10'>
                            <div className='inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-blue-500/20 text-blue-200 border border-blue-400/30 mb-3'>
                                <ShieldCheck className='w-3.5 h-3.5 text-cyan-300' />
                                <span>Verified Medical Council Registrations • Encrypted WebRTC Video Rooms</span>
                            </div>
                            <h2 className='text-2xl sm:text-3xl font-extrabold tracking-tight'>
                                Consult with Doctors Online
                            </h2>
                            <p className='text-xs sm:text-sm text-blue-100/90 mt-2 leading-relaxed'>
                                Connect with qualified doctors from anywhere in India through secure online video consultations. Choose an available doctor and consult from the comfort of your home.
                            </p>
                        </div>
                    </div>

                    {/* Dedicated Online Marketplace Filter Toolbar */}
                    <div className='bg-slate-50 border border-gray-200/90 rounded-2xl p-4 shadow-2xs'>
                        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center'>
                            {/* Search */}
                            <div className='relative lg:col-span-2'>
                                <Search className='absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400' />
                                <input
                                    type='text'
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            setCurrentPage(1)
                                            fetchDoctors()
                                        }
                                    }}
                                    placeholder='Search online doctor, specialty, qualification...'
                                    className='w-full pl-9 pr-8 py-2.5 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10 transition'
                                />
                                {searchQuery && (
                                    <button
                                        type='button'
                                        onClick={() => { setSearchQuery(''); setCurrentPage(1); }}
                                        className='absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600'
                                    >
                                        <X className='w-3.5 h-3.5' />
                                    </button>
                                )}
                            </div>

                            {/* Languages Filter */}
                            <div>
                                <select
                                    value={selectedLanguage}
                                    onChange={(e) => { setSelectedLanguage(e.target.value); setCurrentPage(1); }}
                                    className='w-full py-2.5 px-3 bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-blue-600 transition'
                                >
                                    <option value=''>All Languages</option>
                                    {INDIAN_LANGUAGES.map((lang) => (
                                        <option key={lang} value={lang}>
                                            {lang}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Online Now Toggle */}
                            <div>
                                <button
                                    type='button'
                                    onClick={() => {
                                        setOnlineNowOnly(!onlineNowOnly)
                                        setCurrentPage(1)
                                    }}
                                    className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border ${
                                        onlineNowOnly
                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                            : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                                    }`}
                                >
                                    <span className={`w-2 h-2 rounded-full ${onlineNowOnly ? 'bg-white animate-ping' : 'bg-emerald-500'}`}></span>
                                    <span>Online Now</span>
                                </button>
                            </div>

                            {/* Available Today Toggle */}
                            <div>
                                <button
                                    type='button'
                                    onClick={() => {
                                        setAvailableTodayOnly(!availableTodayOnly)
                                        setCurrentPage(1)
                                    }}
                                    className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border ${
                                        availableTodayOnly
                                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                            : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                                    }`}
                                >
                                    <Clock className='w-3.5 h-3.5 text-blue-500' />
                                    <span>Available Today</span>
                                </button>
                            </div>

                            {/* Fee Range Filter */}
                            <div>
                                <select
                                    value={feeRange}
                                    onChange={(e) => { setFeeRange(e.target.value); setCurrentPage(1); }}
                                    className='w-full py-2.5 px-3 bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-blue-600 transition'
                                >
                                    <option value=''>All Fees</option>
                                    <option value='under_500'>Under ₹500</option>
                                    <option value='500_1000'>₹500 - ₹1000</option>
                                    <option value='above_1000'>Above ₹1000</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                /* In-Clinic / Physical Visit Location Toolbar */
                <div className='bg-slate-50 border border-gray-200/90 rounded-2xl p-4 shadow-2xs'>
                    <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center'>
                        {/* Free-text Search */}
                        <div className='relative lg:col-span-2'>
                            <Search className='absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400' />
                            <input
                                type='text'
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        setCurrentPage(1)
                                        fetchDoctors()
                                    }
                                }}
                                placeholder='Search by doctor name, qualification, or clinic...'
                                className='w-full pl-9 pr-8 py-2.5 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition'
                            />
                            {searchQuery && (
                                <button
                                    type='button'
                                    onClick={() => { setSearchQuery(''); setCurrentPage(1); }}
                                    className='absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600'
                                >
                                    <X className='w-3.5 h-3.5' />
                                </button>
                            )}
                        </div>

                        {/* State Selector */}
                        <div>
                            <select
                                value={selectedState}
                                onChange={(e) => {
                                    setSelectedState(e.target.value)
                                    setSelectedDistrict('')
                                    setSelectedCity('')
                                    setCurrentPage(1)
                                }}
                                className='w-full py-2.5 px-3 bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition'
                            >
                                <option value=''>All States &amp; UTs</option>
                                {stateOptions.map((st) => (
                                    <option key={st} value={st}>
                                        {st}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* District Selector / Input */}
                        <div>
                            <input
                                type='text'
                                list='doctors-district-list'
                                value={selectedDistrict}
                                onChange={(e) => { setSelectedDistrict(e.target.value); setCurrentPage(1); }}
                                placeholder={selectedState ? `District in ${selectedState}...` : 'District (e.g. Solan)'}
                                className='w-full py-2.5 px-3 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition'
                            />
                            <datalist id='doctors-district-list'>
                                {districtSuggestions.map((dst) => (
                                    <option key={dst} value={dst} />
                                ))}
                            </datalist>
                        </div>

                        {/* City Selector / Input */}
                        <div>
                            <input
                                type='text'
                                list='doctors-city-list'
                                value={selectedCity}
                                onChange={(e) => { setSelectedCity(e.target.value); setCurrentPage(1); }}
                                placeholder={selectedState ? `City in ${selectedState}...` : 'City (e.g. Gurugram)'}
                                className='w-full py-2.5 px-3 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition'
                            />
                            <datalist id='doctors-city-list'>
                                {citySuggestions.map((ct) => (
                                    <option key={ct} value={ct} />
                                ))}
                            </datalist>
                        </div>

                        {/* PIN Code Input */}
                        <div className='relative'>
                            <input
                                type='text'
                                maxLength={6}
                                value={selectedPinCode}
                                onChange={(e) => {
                                    const val = e.target.value.replace(/\D/g, '')
                                    setSelectedPinCode(val)
                                    if (val.length === 6 || val.length === 0) setCurrentPage(1)
                                }}
                                placeholder='PIN Code (6 digits)'
                                className='w-full py-2.5 px-3 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition'
                            />
                            {selectedPinCode && (
                                <button
                                    type='button'
                                    onClick={() => { setSelectedPinCode(''); setCurrentPage(1); }}
                                    className='absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600'
                                >
                                    <X className='w-3.5 h-3.5' />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Active Filter Chips & Clear Action */}
            {hasActiveFilters && (
                <div className='bg-slate-50 border border-gray-200/90 rounded-2xl px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-2'>
                    <div className='flex flex-wrap items-center gap-2'>
                        <span className='text-[11px] font-bold uppercase tracking-wider text-gray-500'>
                            Active Filters:
                        </span>

                        {consultationMode === 'online' && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-100/80 text-blue-800 text-xs font-semibold'>
                                <span>Mode: Online Video Consultation</span>
                            </span>
                        )}

                        {selectedSpeciality && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-100/80 text-primary text-xs font-semibold'>
                                <span>Specialty: {selectedSpeciality}</span>
                                <X
                                    className='w-3 h-3 cursor-pointer hover:text-rose-600'
                                    onClick={() => { setSelectedSpeciality(''); setCurrentPage(1); }}
                                />
                            </span>
                        )}

                        {selectedLanguage && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-100/80 text-purple-800 text-xs font-semibold'>
                                <span>Language: {selectedLanguage}</span>
                                <X
                                    className='w-3 h-3 cursor-pointer hover:text-rose-600'
                                    onClick={() => { setSelectedLanguage(''); setCurrentPage(1); }}
                                />
                            </span>
                        )}

                        {onlineNowOnly && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100/80 text-emerald-800 text-xs font-semibold'>
                                <span>Online Now</span>
                                <X
                                    className='w-3 h-3 cursor-pointer hover:text-rose-600'
                                    onClick={() => { setOnlineNowOnly(false); setCurrentPage(1); }}
                                />
                            </span>
                        )}

                        {availableTodayOnly && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-100/80 text-blue-800 text-xs font-semibold'>
                                <span>Available Today</span>
                                <X
                                    className='w-3 h-3 cursor-pointer hover:text-rose-600'
                                    onClick={() => { setAvailableTodayOnly(false); setCurrentPage(1); }}
                                />
                            </span>
                        )}

                        {feeRange && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100/80 text-amber-800 text-xs font-semibold'>
                                <span>Fee: {feeRange.replace('_', ' ')}</span>
                                <X
                                    className='w-3 h-3 cursor-pointer hover:text-rose-600'
                                    onClick={() => { setFeeRange(''); setCurrentPage(1); }}
                                />
                            </span>
                        )}

                        {selectedState && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-100/80 text-blue-800 text-xs font-semibold'>
                                <span>State: {selectedState}</span>
                                <X
                                    className='w-3 h-3 cursor-pointer hover:text-rose-600'
                                    onClick={() => { setSelectedState(''); setSelectedDistrict(''); setSelectedCity(''); setCurrentPage(1); }}
                                />
                            </span>
                        )}

                        {selectedDistrict && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-100/80 text-blue-800 text-xs font-semibold'>
                                <span>District: {selectedDistrict}</span>
                                <X
                                    className='w-3 h-3 cursor-pointer hover:text-rose-600'
                                    onClick={() => { setSelectedDistrict(''); setCurrentPage(1); }}
                                />
                            </span>
                        )}

                        {selectedCity && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-100/80 text-blue-800 text-xs font-semibold'>
                                <span>City: {selectedCity}</span>
                                <X
                                    className='w-3 h-3 cursor-pointer hover:text-rose-600'
                                    onClick={() => { setSelectedCity(''); setCurrentPage(1); }}
                                />
                            </span>
                        )}

                        {selectedPinCode && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100/80 text-emerald-800 text-xs font-semibold'>
                                <span>PIN: {selectedPinCode}</span>
                                <X
                                    className='w-3 h-3 cursor-pointer hover:text-rose-600'
                                    onClick={() => { setSelectedPinCode(''); setCurrentPage(1); }}
                                />
                            </span>
                        )}

                        {gpsCoords && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100/80 text-emerald-800 text-xs font-semibold'>
                                <span>GPS: {gpsLabel || 'Live Location'}</span>
                                <X
                                    className='w-3 h-3 cursor-pointer hover:text-rose-600'
                                    onClick={() => { setGpsCoords(null); setGpsLabel(''); setCurrentPage(1); }}
                                />
                            </span>
                        )}

                        {searchQuery && (
                            <span className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-200/80 text-gray-800 text-xs font-semibold'>
                                <span>Keyword: "{searchQuery}"</span>
                                <X
                                    className='w-3 h-3 cursor-pointer hover:text-rose-600'
                                    onClick={() => { setSearchQuery(''); setCurrentPage(1); }}
                                />
                            </span>
                        )}
                    </div>

                    <button
                        type='button'
                        onClick={clearFilters}
                        className='text-xs text-rose-600 hover:text-rose-800 font-semibold inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-rose-50 transition'
                    >
                        <X className='w-3.5 h-3.5' />
                        Reset All Filters
                    </button>
                </div>
            )}

            {/* Mobile / Tablet Quick-Scroll Specialty Bar */}
            <div className='lg:hidden bg-white border border-gray-200 rounded-2xl p-3 shadow-2xs'>
                <div className='flex items-center justify-between mb-2 px-1'>
                    <span className='text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5'>
                        <Filter className='w-3.5 h-3.5 text-primary' />
                        Specialties (20 Disciplines)
                    </span>
                    {selectedSpeciality && (
                        <button
                            type='button'
                            onClick={() => { setSelectedSpeciality(''); setCurrentPage(1); }}
                            className='text-[11px] font-semibold text-primary hover:underline'
                        >
                            All
                        </button>
                    )}
                </div>

                <div className='flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-gray-200'>
                    <button
                        type='button'
                        onClick={() => { setSelectedSpeciality(''); setCurrentPage(1); }}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${!selectedSpeciality
                                ? 'bg-primary text-white shadow-xs'
                                : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                            }`}
                    >
                        All Specialties
                    </button>
                    {MEDICAL_SPECIALTIES.map((spec) => {
                        const isSelected = selectedSpeciality.toLowerCase() === spec.toLowerCase()
                        return (
                            <button
                                key={spec}
                                type='button'
                                onClick={() => {
                                    setSelectedSpeciality(isSelected ? '' : spec)
                                    setCurrentPage(1)
                                }}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${isSelected
                                        ? 'bg-primary text-white shadow-xs font-semibold'
                                        : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200'
                                    }`}
                            >
                                {spec}
                            </button>
                        )
                    })}
                </div>
            </div>

            {/* Two-Column Responsive Layout: Left Specialty Sidebar + Right Doctors Grid */}
            <div className='flex flex-col lg:flex-row items-start gap-8'>
                {/* Left Column: Polished 20-Specialty Sidebar (Desktop) */}
                <aside className='hidden lg:block w-72 shrink-0 bg-white border border-gray-200/90 rounded-3xl p-5 shadow-xs sticky top-22 max-h-[calc(100vh-6.5rem)] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200'>
                    <div className='flex items-center justify-between pb-3.5 border-b border-gray-100 mb-3'>
                        <div className='flex items-center gap-2'>
                            <div className='w-7 h-7 rounded-lg bg-indigo-50 text-primary flex items-center justify-center'>
                                <Stethoscope className='w-4 h-4' />
                            </div>
                            <div>
                                <h3 className='text-sm font-bold text-gray-900'>Medical Specialties</h3>
                                <p className='text-[10px] text-gray-400'>20 Clinical Disciplines</p>
                            </div>
                        </div>

                        {selectedSpeciality && (
                            <button
                                type='button'
                                onClick={() => { setSelectedSpeciality(''); setCurrentPage(1); }}
                                className='text-[11px] font-semibold text-primary hover:underline'
                            >
                                Reset
                            </button>
                        )}
                    </div>

                    <div className='flex flex-col gap-1'>
                        {/* All Specialties Button */}
                        <button
                            type='button'
                            onClick={() => { setSelectedSpeciality(''); setCurrentPage(1); }}
                            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold transition flex items-center justify-between ${!selectedSpeciality
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'text-gray-700 hover:bg-gray-50'
                                }`}
                        >
                            <span>All 20 Disciplines</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full ${!selectedSpeciality ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'}`}>
                                {totalDoctors}
                            </span>
                        </button>

                        {/* List of 20 Specialties */}
                        {MEDICAL_SPECIALTIES.map((spec) => {
                            const isSelected = selectedSpeciality.toLowerCase() === spec.toLowerCase()
                            return (
                                <button
                                    key={spec}
                                    type='button'
                                    onClick={() => {
                                        setSelectedSpeciality(isSelected ? '' : spec)
                                        setCurrentPage(1)
                                    }}
                                    className={`w-full text-left px-3.5 py-2 rounded-xl text-xs font-medium transition flex items-center justify-between group ${isSelected
                                            ? 'bg-indigo-50 text-primary font-bold border-l-4 border-primary pl-3'
                                            : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                                        }`}
                                >
                                    <span className='truncate'>{spec}</span>
                                    {isSelected && (
                                        <CheckCircle2 className='w-3.5 h-3.5 text-primary shrink-0' />
                                    )}
                                </button>
                            )
                        })}
                    </div>
                </aside>

                {/* Right Column: Doctor Listing Grid & Controls */}
                <div className='flex-1 w-full flex flex-col gap-5'>
                    {/* Results Control Header */}
                    <div className='bg-white border border-gray-200/90 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs'>
                        <div className='flex flex-wrap items-center gap-2'>
                            <span className='text-xs sm:text-sm font-bold text-gray-900'>
                                {totalDoctors} Verified {totalDoctors === 1 ? 'Doctor' : 'Doctors'}
                            </span>

                            {matchTierCounts.nearby > 0 && (
                                <span className='px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 font-semibold text-[11px] border border-blue-100'>
                                    {matchTierCounts.nearby} Nearby
                                </span>
                            )}
                            {matchTierCounts.district > 0 && (
                                <span className='px-2.5 py-0.5 rounded-md bg-purple-50 text-purple-700 font-semibold text-[11px] border border-purple-100'>
                                    {matchTierCounts.district} in District
                                </span>
                            )}
                        </div>

                        {/* Sort Selector */}
                        <div className='flex items-center gap-2 ml-auto'>
                            <span className='text-xs text-gray-500 font-medium'>Sort By:</span>
                            <select
                                value={sortBy}
                                onChange={(e) => { setSortBy(e.target.value); setCurrentPage(1); }}
                                className='bg-gray-50 border border-gray-200 rounded-xl py-1.5 px-3 text-xs font-semibold text-gray-800 outline-none focus:border-primary transition'
                            >
                                <option value='nearest'>Nearest / Proximity First</option>
                                <option value='experience'>Most Experienced First</option>
                                <option value='fee_low'>Consultation Fee: Low to High</option>
                                <option value='rating'>Highest Patient Reliability</option>
                            </select>
                        </div>
                    </div>

                    {/* Doctors Listing Grid */}
                    {loading ? (
                        <div className='text-center py-24 bg-white rounded-3xl border border-gray-200/80 shadow-xs'>
                            <div className='w-9 h-9 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            <p className='text-gray-800 text-sm font-bold'>Loading accredited doctors...</p>
                            <p className='text-xs text-gray-400 mt-1'>Scanning verified hospitals and clinical specialists across India</p>
                        </div>
                    ) : fetchError ? (
                        <div className='text-center py-16 bg-rose-50 rounded-3xl border border-rose-200 px-4'>
                            <p className='text-rose-800 font-bold text-base'>Failed to load doctors</p>
                            <p className='text-xs text-rose-600 mt-1'>{fetchError}</p>
                            <button
                                type='button'
                                onClick={fetchDoctors}
                                className='mt-4 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition shadow-xs'
                            >
                                Retry Loading Doctors
                            </button>
                        </div>
                    ) : doctorsList.length === 0 ? (
                        consultationMode === 'online' ? (
                            <div className='text-center py-16 bg-blue-50/40 rounded-3xl border border-blue-200 p-8 shadow-xs max-w-xl mx-auto'>
                                <div className='w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto mb-3 shadow-2xs'>
                                    <Video className='w-6 h-6' />
                                </div>
                                <h3 className='text-base font-bold text-gray-900'>No online doctors are currently available</h3>
                                <p className='text-xs text-gray-600 mt-1.5 mb-6 max-w-md mx-auto leading-relaxed'>
                                    Please check upcoming slots or try again later. You can also reset active filters or browse in-person clinic visits.
                                </p>
                                <div className='flex items-center justify-center gap-3 flex-wrap'>
                                    <button
                                        type='button'
                                        onClick={clearFilters}
                                        className='bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-xs'
                                    >
                                        Reset Online Filters
                                    </button>
                                    <button
                                        type='button'
                                        onClick={() => {
                                            setConsultationMode('')
                                            setCurrentPage(1)
                                        }}
                                        className='bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-2xs'
                                    >
                                        Browse In-Person Clinic Visits
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className='text-center py-20 bg-white rounded-3xl border border-dashed border-gray-300 p-8 shadow-xs'>
                                <UserCheck className='w-14 h-14 text-gray-300 mx-auto mb-3' />
                                <h3 className='text-base font-bold text-gray-800'>No doctors found for this criteria</h3>
                                <p className='text-xs text-gray-500 mt-1 max-w-md mx-auto'>
                                    {selectedCity || selectedState || selectedPinCode
                                        ? `We could not find any active doctors matching your search in ${[selectedCity, selectedDistrict, selectedState, selectedPinCode].filter(Boolean).join(', ')}.`
                                        : 'No verified doctors matched your selected filters.'}
                                </p>
                                <div className='mt-5 flex items-center justify-center gap-3'>
                                    <button
                                        type='button'
                                        onClick={clearFilters}
                                        className='px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-indigo-700 transition shadow-xs'
                                    >
                                        Reset All Filters
                                    </button>
                                    {selectedSpeciality && (
                                        <button
                                            type='button'
                                            onClick={() => { setSelectedSpeciality(''); setCurrentPage(1); }}
                                            className='px-4 py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-semibold hover:bg-gray-200 transition'
                                        >
                                            Clear Specialty Filter
                                        </button>
                                    )}
                                </div>
                            </div>
                        )
                    ) : (
                        <>
                            <div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6'>
                                {doctorsList.map((doctor) => {
                                    const hospitalName = doctor.hospital?.name || doctor.hospitalId?.name
                                    const locParts = [
                                        doctor.clinicAddress || doctor.hospital?.address || doctor.hospital?.line1,
                                        doctor.city || doctor.hospital?.city,
                                        doctor.state || doctor.hospital?.state,
                                        doctor.pinCode || doctor.hospital?.pinCode
                                    ].filter(Boolean)
                                    const locLabel = [doctor.city || doctor.hospital?.city, doctor.state || doctor.hospital?.state]
                                        .filter(Boolean)
                                        .join(', ')
                                    const fullAddress = locParts.join(', ')
                                    const reliability = doctor.reliability?.percent

                                    const isOnlineMarket = consultationMode === 'online'
                                    const onlineFee = doctor.consultationModes?.online?.fee || doctor.fees || 500
                                    const isOnlineNow = doctor.liveAvailabilityStatus === 'online_now'
                                    const isOnlineOnly = doctor.serviceType === 'online_only' || doctor.isOnlineOnly
                                    const langs = Array.isArray(doctor.languages) && doctor.languages.length > 0
                                        ? doctor.languages
                                        : ['English', 'Hindi']

                                    // Only show verified badge if doctor actually has Verified status
                                    const isActuallyVerified = doctor.verificationStatus === 'Verified'
                                    const isExternalDiscovered = doctor.profileCategory === 'external_discovered' || doctor.isExternalDiscovered || doctor.hasJoinedPrescripto === false

                                    return (
                                        <div
                                            key={doctor._id}
                                            onClick={() => {
                                                navigate(`/appointment/${doctor._id}${isOnlineMarket ? '?mode=online' : ''}`)
                                                window.scrollTo(0, 0)
                                            }}
                                            className='group bg-white border border-gray-200/90 rounded-3xl overflow-hidden cursor-pointer hover:-translate-y-1.5 hover:shadow-xl hover:border-primary/50 transition-all duration-300 flex flex-col justify-between'
                                        >
                                            {/* Doctor Avatar Card Header */}
                                            <div className='relative w-full h-52 bg-gradient-to-b from-blue-50/80 to-indigo-50/50 flex items-center justify-center overflow-hidden'>
                                                <img
                                                    src={resolveDoctorImage(doctor, backendUrl)}
                                                    alt={doctor.name}
                                                    onError={(e) => {
                                                        e.currentTarget.onerror = null
                                                        e.currentTarget.src = getDoctorFallbackImage(doctor.name || doctor._id)
                                                    }}
                                                    className='w-full h-full object-cover group-hover:scale-105 transition-transform duration-500'
                                                />

                                                {/* Live Availability Status Badge (Only shown in Online Doctors mode) */}
                                                {isOnlineMarket && (
                                                    <div className='absolute top-3 right-3 flex items-center gap-1.5 bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-full text-[10px] font-bold border border-gray-100 shadow-2xs'>
                                                        {doctor.liveAvailabilityStatus === 'online_now' ? (
                                                            <>
                                                                <span className='w-2 h-2 rounded-full bg-emerald-500 animate-ping'></span>
                                                                <span className='text-emerald-700'>Online Now</span>
                                                            </>
                                                        ) : doctor.liveAvailabilityStatus === 'available_today' ? (
                                                            <>
                                                                <span className='w-2 h-2 rounded-full bg-blue-500'></span>
                                                                <span className='text-blue-700'>Available Today</span>
                                                            </>
                                                        ) : doctor.liveAvailabilityStatus === 'busy' ? (
                                                            <>
                                                                <span className='w-2 h-2 rounded-full bg-amber-500'></span>
                                                                <span className='text-amber-700'>Busy</span>
                                                            </>
                                                        ) : doctor.liveAvailabilityStatus === 'next_available_slot' ? (
                                                            <>
                                                                <span className='w-2 h-2 rounded-full bg-purple-500'></span>
                                                                <span className='text-purple-700'>Next Slot</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <span className='w-2 h-2 rounded-full bg-gray-400'></span>
                                                                <span className='text-gray-500'>Offline</span>
                                                            </>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Left Badges: Verified / External Registry + Location Tier */}
                                                <div className='absolute top-3 left-3 flex flex-col gap-1 items-start'>
                                                    {isExternalDiscovered ? (
                                                        <span className='inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-300 shadow-2xs'>
                                                            External Registry • Not Joined
                                                        </span>
                                                    ) : isActuallyVerified ? (
                                                        <span className='inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs'>
                                                            <ShieldCheck className='w-3 h-3 text-emerald-600' />
                                                            Verified Doctor
                                                        </span>
                                                    ) : null}
                                                    {isOnlineMarket && isOnlineOnly && (
                                                        <span className='inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-50 text-cyan-800 border border-cyan-300 shadow-2xs'>
                                                            Online Consultation Only
                                                        </span>
                                                    )}
                                                    {!isOnlineMarket && renderTierBadge(doctor.matchTier, doctor.distanceKm)}
                                                </div>

                                                {/* Reliability Record Badge */}
                                                {reliability !== undefined && reliability !== null && (
                                                    <div className='absolute bottom-3 left-3 flex items-center gap-1 bg-amber-500/95 text-white px-2.5 py-0.5 rounded-md text-xs font-bold shadow-xs'>
                                                        <Star className='w-3 h-3 fill-current' />
                                                        <span>{reliability}% Reliable</span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Doctor Card Details */}
                                            <div className='p-5 flex-1 flex flex-col justify-between'>
                                                <div>
                                                    <div className='flex items-center justify-between gap-2'>
                                                        <div className='flex items-center gap-1.5 text-xs text-primary font-bold uppercase tracking-wider'>
                                                            <CheckCircle2 className='w-3.5 h-3.5 text-primary shrink-0' />
                                                            <span className='truncate'>{doctor.speciality}</span>
                                                        </div>
                                                        {doctor.experience && (
                                                            <span className='text-[11px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md shrink-0'>
                                                                {doctor.experience}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <h3 className='text-lg font-bold text-gray-900 mt-2 group-hover:text-primary transition-colors'>
                                                        {doctor.name ? doctor.name.replace(/^Dr\.\s*Dr\.\s*/i, 'Dr. ') : ''}
                                                    </h3>

                                                    <p className='text-xs text-gray-500 mt-0.5 font-medium'>
                                                        {doctor.degree || 'MBBS'}
                                                        {doctor.registrationNumber ? ` • Reg: ${doctor.registrationNumber}` : ''}
                                                    </p>

                                                    {/* Languages Spoken */}
                                                    <div className='flex items-center gap-1.5 text-xs text-gray-600 mt-2 font-medium'>
                                                        <Languages className='w-3.5 h-3.5 text-indigo-600 shrink-0' />
                                                        <span className='truncate'>{langs.join(', ')}</span>
                                                    </div>

                                                    {/* Next Available Slot (only for Prescripto-registered doctors) */}
                                                    {isExternalDiscovered ? (
                                                        <div className='flex items-center gap-1.5 text-xs text-amber-700 font-semibold mt-1'>
                                                            <AlertCircle className='w-3.5 h-3.5 text-amber-600 shrink-0' />
                                                            <span className='truncate'>
                                                                {doctor.externalRegistrySource || 'External Medical Directory'} • {doctor.verificationStatus || 'Unconfirmed'}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div className='flex items-center gap-1.5 text-xs text-emerald-700 font-semibold mt-1'>
                                                            <Clock className='w-3.5 h-3.5 text-emerald-600 shrink-0' />
                                                            <span>
                                                                Next Slot:{' '}
                                                                {doctor.nextAvailableSlot && typeof doctor.nextAvailableSlot === 'object'
                                                                    ? `${doctor.nextAvailableSlot.date} at ${doctor.nextAvailableSlot.time}`
                                                                    : (typeof doctor.nextAvailableSlot === 'string' && doctor.nextAvailableSlot
                                                                        ? doctor.nextAvailableSlot
                                                                        : 'Available Today')}
                                                            </span>
                                                        </div>
                                                    )}

                                                    {/* Location Details (if in-clinic or affiliated) */}
                                                    {!isOnlineOnly && hospitalName && (
                                                        <div className='flex items-start gap-1.5 text-xs text-gray-700 mt-2 font-medium line-clamp-1'>
                                                            <Building2 className='w-3.5 h-3.5 text-primary shrink-0 mt-0.5' />
                                                            <span className='truncate'>{hospitalName}</span>
                                                        </div>
                                                    )}

                                                    {!isOnlineOnly && locLabel && (
                                                        <div className='flex items-start gap-1.5 text-xs text-gray-500 mt-1'>
                                                            <MapPin className='w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5' />
                                                            <span className='line-clamp-1' title={fullAddress}>
                                                                {doctor.clinicAddress ? `${doctor.clinicAddress}, ` : ''}{locLabel}
                                                                {doctor.pinCode ? ` - ${doctor.pinCode}` : ''}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className='mt-4 pt-3.5 border-t border-gray-100 flex items-center justify-between'>
                                                    <div>
                                                        {isExternalDiscovered ? (
                                                            <>
                                                                <span className='text-[11px] text-amber-600 block font-semibold'>
                                                                    Directory Listing
                                                                </span>
                                                                <span className='text-xs font-bold text-gray-700'>
                                                                    Bookings Not Active
                                                                </span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <span className='text-[11px] text-gray-400 block font-medium'>
                                                                    {isOnlineMarket ? 'Online Video Fee' : 'Fee'}
                                                                </span>
                                                                <span className='text-base font-bold text-gray-900'>
                                                                    {currencySymbol}{isOnlineMarket ? onlineFee : doctor.fees}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>

                                                    {isExternalDiscovered ? (
                                                        <div className='flex items-center gap-1.5'>
                                                            <button
                                                                type='button'
                                                                onClick={async (e) => {
                                                                    e.stopPropagation()
                                                                    try {
                                                                        const { data } = await apiClient.post(`/api/doctor/${doctor._id}/invite`, {})
                                                                        if (data.success) toast.success(data.message)
                                                                        else toast.error(data.message)
                                                                    } catch (err) {
                                                                        toast.error(err.response?.data?.message || 'Unable to submit invitation')
                                                                    }
                                                                }}
                                                                className='inline-flex items-center gap-1 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white px-3 py-2 rounded-xl transition shadow-xs'
                                                            >
                                                                <span>Invite to Join</span>
                                                            </button>
                                                            <button
                                                                type='button'
                                                                onClick={(e) => {
                                                                    e.stopPropagation()
                                                                    navigate(`/appointment/${doctor._id}?action=claim`)
                                                                    window.scrollTo(0, 0)
                                                                }}
                                                                className='text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded-xl transition'
                                                            >
                                                                Claim Profile
                                                            </button>
                                                        </div>
                                                    ) : isOnlineMarket ? (
                                                        <div className='flex items-center gap-1.5'>
                                                            {isOnlineNow && (
                                                                <button
                                                                    type='button'
                                                                    onClick={(e) => {
                                                                        e.stopPropagation()
                                                                        handleOpenInstantModal(doctor)
                                                                    }}
                                                                    className='inline-flex items-center gap-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-xl transition shadow-xs'
                                                                >
                                                                    <PhoneCall className='w-3.5 h-3.5' />
                                                                    <span>Consult Now</span>
                                                                </button>
                                                            )}
                                                            <button
                                                                type='button'
                                                                onClick={(e) => {
                                                                    e.stopPropagation()
                                                                    navigate(`/appointment/${doctor._id}?mode=online`)
                                                                    window.scrollTo(0, 0)
                                                                }}
                                                                className='inline-flex items-center gap-1 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-xl transition shadow-xs'
                                                            >
                                                                <Calendar className='w-3.5 h-3.5' />
                                                                <span>Book Slot</span>
                                                            </button>
                                                            <button
                                                                type='button'
                                                                onClick={(e) => {
                                                                    e.stopPropagation()
                                                                    navigate(`/appointment/${doctor._id}`)
                                                                    window.scrollTo(0, 0)
                                                                }}
                                                                className='text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 px-2 py-2 rounded-xl transition'
                                                            >
                                                                Profile
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            type='button'
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                navigate(`/appointment/${doctor._id}`)
                                                                window.scrollTo(0, 0)
                                                            }}
                                                            className='inline-flex items-center gap-1 text-xs font-bold bg-primary text-white px-4 py-2 rounded-xl group-hover:bg-indigo-700 transition shadow-xs'
                                                        >
                                                            <Calendar className='w-3.5 h-3.5' />
                                                            <span>Book Visit</span>
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>

                            {/* Pagination Controls */}
                            {totalPages > 1 && (
                                <div className='mt-8 flex flex-col sm:flex-row items-center justify-between border-t border-gray-200 pt-5 gap-4 text-xs text-gray-600'>
                                    <span>
                                        Showing page {currentPage} of {totalPages} ({totalDoctors} verified doctors)
                                    </span>

                                    <div className='flex items-center gap-1.5'>
                                        <button
                                            type='button'
                                            disabled={currentPage <= 1}
                                            onClick={() => {
                                                setCurrentPage(prev => Math.max(1, prev - 1))
                                                window.scrollTo({ top: 200, behavior: 'smooth' })
                                            }}
                                            className='px-3.5 py-2 rounded-xl border border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 font-semibold inline-flex items-center gap-1'
                                        >
                                            <ChevronLeft className='w-3.5 h-3.5' />
                                            <span>Prev</span>
                                        </button>

                                        {Array.from({ length: totalPages }, (_, i) => i + 1)
                                            .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                                            .map((p, idx, arr) => {
                                                const showEllipsis = idx > 0 && p - arr[idx - 1] > 1
                                                return (
                                                    <React.Fragment key={p}>
                                                        {showEllipsis && <span className='px-1 text-gray-400'>...</span>}
                                                        <button
                                                            type='button'
                                                            onClick={() => {
                                                                setCurrentPage(p)
                                                                window.scrollTo({ top: 200, behavior: 'smooth' })
                                                            }}
                                                            className={`w-8 h-8 rounded-xl font-bold transition ${currentPage === p
                                                                    ? 'bg-primary text-white shadow-xs'
                                                                    : 'bg-white border border-gray-200 hover:bg-gray-50 text-gray-700'
                                                                }`}
                                                        >
                                                            {p}
                                                        </button>
                                                    </React.Fragment>
                                                )
                                            })}

                                        <button
                                            type='button'
                                            disabled={currentPage >= totalPages}
                                            onClick={() => {
                                                setCurrentPage(prev => Math.min(totalPages, prev + 1))
                                                window.scrollTo({ top: 200, behavior: 'smooth' })
                                            }}
                                            className='px-3.5 py-2 rounded-xl border border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 font-semibold inline-flex items-center gap-1'
                                        >
                                            <span>Next</span>
                                            <ChevronRight className='w-3.5 h-3.5' />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* Instant Consultation ("Consult Now") Modal */}
            {instantModalDoc && (
                <div className='fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-gray-200 relative animate-in fade-in zoom-in-95 duration-200'>
                        {/* Close button (allowed when not in middle of joining accepted room) */}
                        {instantStatus !== 'accepted' && (
                            <button
                                type='button'
                                onClick={handleCloseInstantModal}
                                className='absolute top-5 right-5 p-2 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        )}

                        {/* Doctor Mini-Profile Header */}
                        <div className='flex items-center gap-3.5 pb-4 border-b border-gray-100 mb-5'>
                            <img
                                src={resolveDoctorImage(instantModalDoc, backendUrl)}
                                alt={instantModalDoc.name}
                                className='w-14 h-14 rounded-2xl object-cover bg-blue-50 border border-gray-200 shadow-2xs'
                            />
                            <div>
                                <div className='flex items-center gap-1.5'>
                                    <span className='text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200'>
                                        Online Now
                                    </span>
                                    <span className='text-xs text-gray-400'>•</span>
                                    <span className='text-xs font-bold text-blue-900'>
                                        {currencySymbol}{instantModalDoc.consultationModes?.online?.fee || instantModalDoc.fees}
                                    </span>
                                </div>
                                <h3 className='text-base font-bold text-gray-900 mt-0.5'>{instantModalDoc.name}</h3>
                                <p className='text-xs text-gray-500 font-medium'>{instantModalDoc.speciality} • {instantModalDoc.degree || 'MBBS'}</p>
                            </div>
                        </div>

                        {/* Modal Step 1: Initial Request Form */}
                        {instantStatus === 'idle' && (
                            <form onSubmit={handleStartInstantConsultation} className='flex flex-col gap-4 text-xs sm:text-sm'>
                                <div>
                                    <h4 className='text-base font-bold text-gray-900'>Consult Now – Immediate Video Visit</h4>
                                    <p className='text-xs text-gray-500 mt-0.5 leading-relaxed'>
                                        Send an instant consultation alert to Dr. {instantModalDoc.name}. The doctor will review your request and connect with you immediately in an encrypted WebRTC room.
                                    </p>
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>
                                        Chief Complaint / Reason for Consultation
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={instantReason}
                                        onChange={(e) => setInstantReason(e.target.value)}
                                        placeholder='Briefly describe your symptoms or reason for consulting (e.g. fever for 2 days, chest discomfort, skin rash)...'
                                        required
                                        className='w-full border border-gray-300 rounded-xl p-3 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10 text-xs sm:text-sm text-gray-800'
                                    />
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>Preferred Language</label>
                                    <select
                                        value={instantLanguage}
                                        onChange={(e) => setInstantLanguage(e.target.value)}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-blue-600 text-xs sm:text-sm text-gray-800 bg-white'
                                    >
                                        {(instantModalDoc.languages && instantModalDoc.languages.length > 0
                                            ? instantModalDoc.languages
                                            : INDIAN_LANGUAGES
                                        ).map((l) => (
                                            <option key={l} value={l}>
                                                {l}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className='p-3 bg-blue-50/70 rounded-2xl border border-blue-200/80 flex items-center justify-between text-xs'>
                                    <div>
                                        <span className='font-bold text-blue-900 block'>Verified Online Fee</span>
                                        <span className='text-gray-500 text-[11px]'>Includes post-consultation digital prescription</span>
                                    </div>
                                    <span className='text-base font-extrabold text-blue-950'>
                                        {currencySymbol}{instantModalDoc.consultationModes?.online?.fee || instantModalDoc.fees}
                                    </span>
                                </div>

                                <div className='flex items-center justify-end gap-2.5 pt-2'>
                                    <button
                                        type='button'
                                        onClick={handleCloseInstantModal}
                                        className='px-4 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-50 font-semibold text-xs text-gray-700'
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type='submit'
                                        disabled={instantSubmitting}
                                        className='px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-xs inline-flex items-center gap-2'
                                    >
                                        <PhoneCall className='w-4 h-4' />
                                        <span>{instantSubmitting ? 'Requesting...' : 'Request Instant Consultation'}</span>
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* Modal Step 2: Waiting / Countdown Screen */}
                        {instantStatus === 'pending' && (
                            <div className='flex flex-col items-center justify-center text-center py-6 gap-4'>
                                <div className='relative w-24 h-24 flex items-center justify-center'>
                                    <div className='absolute inset-0 rounded-full border-4 border-emerald-200 animate-ping opacity-40'></div>
                                    <div className='w-20 h-20 rounded-full bg-emerald-50 border-4 border-emerald-500 flex flex-col items-center justify-center shadow-md'>
                                        <span className='text-2xl font-black text-emerald-700 leading-none'>{instantCountdown}</span>
                                        <span className='text-[9px] font-bold text-emerald-600 uppercase tracking-wider'>sec</span>
                                    </div>
                                </div>

                                <div>
                                    <h4 className='text-base font-bold text-gray-900'>Calling Dr. {instantModalDoc.name}...</h4>
                                    <p className='text-xs text-gray-500 mt-1 max-w-xs mx-auto leading-relaxed'>
                                        The doctor has received your real-time consultation alert and has 60 seconds to accept. Please stay on this screen.
                                    </p>
                                </div>

                                <div className='w-full bg-gray-100 rounded-full h-2 overflow-hidden mt-1'>
                                    <div
                                        className='bg-emerald-500 h-full transition-all duration-1000'
                                        style={{ width: `${(instantCountdown / 60) * 100}%` }}
                                    ></div>
                                </div>

                                <button
                                    type='button'
                                    onClick={handleCloseInstantModal}
                                    className='text-xs text-rose-600 hover:text-rose-700 font-semibold mt-2'
                                >
                                    Cancel Request
                                </button>
                            </div>
                        )}

                        {/* Modal Step 3: Accepted Screen */}
                        {instantStatus === 'accepted' && (
                            <div className='flex flex-col items-center justify-center text-center py-8 gap-4'>
                                <div className='w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-lg animate-bounce'>
                                    <CheckCircle2 className='w-10 h-10' />
                                </div>
                                <div>
                                    <h4 className='text-lg font-extrabold text-emerald-800'>Consultation Accepted!</h4>
                                    <p className='text-xs text-gray-600 mt-1'>
                                        Dr. {instantModalDoc.name} has joined the video room. Redirecting you right now...
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Modal Step 4: Doctor Declined Screen */}
                        {instantStatus === 'rejected' && (
                            <div className='flex flex-col items-center justify-center text-center py-6 gap-4'>
                                <div className='w-14 h-14 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shadow-xs'>
                                    <AlertCircle className='w-8 h-8' />
                                </div>
                                <div>
                                    <h4 className='text-base font-bold text-gray-900'>Doctor is Currently Unavailable</h4>
                                    <p className='text-xs text-gray-600 mt-1.5 max-w-xs mx-auto'>
                                        Dr. {instantModalDoc.name} was unable to accept your instant call at this moment.
                                        {instantRejectionReason ? ` Reason: ${instantRejectionReason}` : ''}
                                    </p>
                                </div>
                                <div className='flex items-center gap-3 mt-2'>
                                    <button
                                        type='button'
                                        onClick={handleCloseInstantModal}
                                        className='px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs'
                                    >
                                        Choose Another Doctor
                                    </button>
                                    <button
                                        type='button'
                                        onClick={() => {
                                            const docId = instantModalDoc._id
                                            handleCloseInstantModal()
                                            navigate(`/appointment/${docId}?mode=online`)
                                        }}
                                        className='px-4 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-50 text-gray-800 font-semibold text-xs'
                                    >
                                        Book Future Slot
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Modal Step 5: Expired Screen */}
                        {instantStatus === 'expired' && (
                            <div className='flex flex-col items-center justify-center text-center py-6 gap-4'>
                                <div className='w-14 h-14 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center shadow-xs'>
                                    <Clock className='w-8 h-8' />
                                </div>
                                <div>
                                    <h4 className='text-base font-bold text-gray-900'>Request Timed Out</h4>
                                    <p className='text-xs text-gray-500 mt-1.5 max-w-xs mx-auto'>
                                        Dr. {instantModalDoc.name} did not respond within 60 seconds. You may choose another available doctor or book a future consultation slot.
                                    </p>
                                </div>
                                <div className='flex items-center gap-3 mt-2'>
                                    <button
                                        type='button'
                                        onClick={handleCloseInstantModal}
                                        className='px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs'
                                    >
                                        Choose Another Online Doctor
                                    </button>
                                    <button
                                        type='button'
                                        onClick={() => {
                                            const docId = instantModalDoc._id
                                            handleCloseInstantModal()
                                            navigate(`/appointment/${docId}?mode=online`)
                                        }}
                                        className='px-4 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-50 text-gray-800 font-semibold text-xs'
                                    >
                                        Book Future Slot
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}

export default Doctors
