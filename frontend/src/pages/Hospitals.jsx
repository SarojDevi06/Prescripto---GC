import React, { useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom'
import axios from 'axios'
import { AppContext } from '../context/AppContext'
import { resolveImageUrl, resolveDoctorImage, getDoctorFallbackImage } from '../utils/imageHelper'
import {
    PRIORITY_STATES,
    HOSPITAL_TYPES,
    MEDICAL_SPECIALTIES,
    ALLOWED_DISTANCES_KM,
    BOOKING_AVAILABILITY_CONFIG,
    VERIFICATION_BADGE_CONFIG
} from '../utils/healthcareConstants'
import CascadingLocationFilter from '../components/CascadingLocationFilter'
import HospitalCard from '../components/HospitalCard'
import {
    Building2,
    MapPin,
    Search,
    X,
    Map as MapIcon,
    SlidersHorizontal,
    ChevronDown,
    Navigation,
    Clock,
    Star,
    CheckCircle2,
    ShieldCheck,
    Stethoscope,
    AlertCircle,
    Calendar,
    ArrowRight,
    Filter
} from 'lucide-react'

const PAGE_SIZE = 12

const SORT_OPTIONS = [
    { value: 'nearest', label: 'Nearest Proximity First' },
    { value: 'rating', label: 'Highest Verified Rating' },
    { value: 'experience', label: 'Most Experienced Doctors' },
    { value: 'fee_low', label: 'Lowest Consultation Fee' },
    { value: 'earliest_slot', label: 'Earliest Available Slot' }
]

const STORAGE_KEY = 'prescripto_healthcare_search_params'

const Hospitals = () => {
    const navigate = useNavigate()
    const { stateName, cityName } = useParams()
    const [searchParams, setSearchParams] = useSearchParams()
    const {
        backendUrl,
        currencySymbol,
        hospitalFilters,
        userCoords,
        detectedLocation,
        locationMode,
        detectGpsLocation,
        overrideLocationWithCoords,
        setManualLocationFilter,
        clearLocation: clearGlobalLocation
    } = useContext(AppContext)

    // Load persisted state from URL searchParams or fallback to sessionStorage
    const getInitialParam = (key, fallback = '') => {
        if (searchParams.has(key)) {
            const v = searchParams.get(key)
            if (v && (v.toLowerCase() === 'haryana' || v.toLowerCase() === 'sonipat' || v.toLowerCase().includes('atlas cycle'))) {
                return fallback
            }
            return v
        }
        try {
            const saved = sessionStorage.getItem(STORAGE_KEY)
            if (saved) {
                const parsed = JSON.parse(saved)
                if (parsed.state && parsed.state.toLowerCase() === 'haryana') {
                    sessionStorage.removeItem(STORAGE_KEY)
                    return fallback
                }
                if (parsed[key] !== undefined && parsed[key] !== null) return parsed[key]
            }
        } catch {
            // fallback
        }
        return fallback
    }

    // Active View Tab: 'all' | 'hospitals' | 'doctors'
    const [activeTab, setActiveTab] = useState(getInitialParam('tab', 'all'))

    // Location States
    const [selectedState, setSelectedState] = useState(
        stateName ? decodeURIComponent(stateName) : getInitialParam('state', '')
    )
    const [districtFilter, setDistrictFilter] = useState(getInitialParam('district', ''))
    const [selectedCity, setSelectedCity] = useState(
        cityName ? decodeURIComponent(cityName) : getInitialParam('city', '')
    )
    const [pinCodeFilter, setPinCodeFilter] = useState(getInitialParam('pinCode', ''))
    const [lat, setLat] = useState(getInitialParam('lat', ''))
    const [lng, setLng] = useState(getInitialParam('lng', ''))
    const [radiusKm, setRadiusKm] = useState(Number(getInitialParam('radius', '25')) || 25)

    // GPS Status States
    const [locating, setLocating] = useState(false)
    const [locationStatus, setLocationStatus] = useState('')
    const [locationError, setLocationError] = useState('')

    // Filters for Hospitals
    const [searchQuery, setSearchQuery] = useState(getInitialParam('search', ''))
    const [selectedSector, setSelectedSector] = useState(getInitialParam('sector', 'All')) // 'All' | 'Government' | 'Private'
    const [selectedType, setSelectedType] = useState(getInitialParam('type', 'All'))
    const [onlyBookingAvailable, setOnlyBookingAvailable] = useState(getInitialParam('bookable', '') === 'true')

    // Filters for Doctors
    const [selectedSpeciality, setSelectedSpeciality] = useState(getInitialParam('speciality', ''))
    const [doctorSearchQuery, setDoctorSearchQuery] = useState(getInitialParam('docSearch', ''))
    const [sortBy, setSortBy] = useState(getInitialParam('sortBy', 'nearest'))

    // Data Results
    const [hospitals, setHospitals] = useState([])
    const [loadingHospitals, setLoadingHospitals] = useState(true)
    const [hospitalsError, setHospitalsError] = useState('')
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

    const [doctors, setDoctors] = useState([])
    const [loadingDoctors, setLoadingDoctors] = useState(true)
    const [doctorsError, setDoctorsError] = useState('')
    const [doctorsMeta, setDoctorsMeta] = useState({ total: 0, matchedLabel: null })

    // Sync state changes into sessionStorage and URL searchParams without page reload
    useEffect(() => {
        const stateToSave = {
            tab: activeTab,
            state: selectedState,
            district: districtFilter,
            city: selectedCity,
            pinCode: pinCodeFilter,
            lat,
            lng,
            radius: String(radiusKm),
            search: searchQuery,
            sector: selectedSector,
            type: selectedType,
            speciality: selectedSpeciality,
            docSearch: doctorSearchQuery,
            sortBy,
            bookable: onlyBookingAvailable ? 'true' : 'false'
        }

        try {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave))
        } catch {
            // ignore
        }

        const params = new URLSearchParams()
        Object.entries(stateToSave).forEach(([k, v]) => {
            if (v && v !== 'All' && v !== 'false') {
                params.set(k, v)
            }
        })
        setSearchParams(params, { replace: true })
    }, [
        activeTab,
        selectedState,
        districtFilter,
        selectedCity,
        pinCodeFilter,
        lat,
        lng,
        radiusKm,
        searchQuery,
        selectedSector,
        selectedType,
        selectedSpeciality,
        doctorSearchQuery,
        sortBy,
        onlyBookingAvailable,
        setSearchParams
    ])

    // Update if URL params change (e.g. stateName, cityName in path)
    useEffect(() => {
        if (stateName) setSelectedState(decodeURIComponent(stateName))
        if (cityName) setSelectedCity(decodeURIComponent(cityName))
    }, [stateName, cityName])

    // =========================================================================
    // 1. FETCH HOSPITALS (Backend API with Sector, Location, Radius, Type)
    // =========================================================================
    const fetchHospitals = useCallback(async (overrideCoords = null, overrideLocation = null) => {
        setLoadingHospitals(true)
        setHospitalsError('')
        try {
            const params = new URLSearchParams()
            const activeLat = overrideCoords ? overrideCoords.lat : lat
            const activeLng = overrideCoords ? overrideCoords.lng : lng
            const activeState = overrideLocation && overrideLocation.state !== undefined ? overrideLocation.state : selectedState
            const activeDistrict = overrideLocation && overrideLocation.district !== undefined ? overrideLocation.district : districtFilter
            const activeCity = overrideLocation && overrideLocation.city !== undefined ? overrideLocation.city : selectedCity
            const activePin = overrideLocation && overrideLocation.pinCode !== undefined ? overrideLocation.pinCode : pinCodeFilter

            if (activeLat && activeLng) {
                params.set('lat', activeLat)
                params.set('lng', activeLng)
                params.set('radiusKm', String(radiusKm))
                params.set('mode', 'gps')
                params.set('source', 'gps')
            }
            if (activeState) params.set('state', activeState)
            if (activeDistrict.trim()) params.set('district', activeDistrict.trim())
            if (activeCity.trim()) params.set('city', activeCity.trim())
            if (activePin.trim()) params.set('pinCode', activePin.trim())
            if (selectedSector && selectedSector !== 'All') params.set('sector', selectedSector)
            if (selectedType && selectedType !== 'All') params.set('type', selectedType)
            if (selectedSpeciality) params.set('speciality', selectedSpeciality)
            if (onlyBookingAvailable) params.set('onlyBookingAvailable', 'true')
            params.set('limit', '500')

            const { data } = await axios.get(`${backendUrl}/api/hospital/list?${params.toString()}`)
            if (data.success) {
                setHospitals(data.hospitals || [])
                setVisibleCount(PAGE_SIZE)
            } else {
                setHospitalsError(data.message || 'Failed to load hospitals')
            }
        } catch (err) {
            setHospitalsError(err.response?.data?.message || 'Unable to load hospitals')
        } finally {
            setLoadingHospitals(false)
        }
    }, [
        backendUrl,
        lat,
        lng,
        radiusKm,
        selectedState,
        districtFilter,
        selectedCity,
        pinCodeFilter,
        selectedSector,
        selectedType,
        selectedSpeciality,
        onlyBookingAvailable
    ])

    // =========================================================================
    // 2. FETCH SPECIALIST DOCTORS (Backend Proximity API with 20 Specialties)
    // =========================================================================
    const fetchDoctors = useCallback(async (overrideCoords = null, overrideLocation = null) => {
        setLoadingDoctors(true)
        setDoctorsError('')
        try {
            const params = new URLSearchParams()
            const activeLat = overrideCoords ? overrideCoords.lat : lat
            const activeLng = overrideCoords ? overrideCoords.lng : lng
            const activeState = overrideLocation && overrideLocation.state !== undefined ? overrideLocation.state : selectedState
            const activeDistrict = overrideLocation && overrideLocation.district !== undefined ? overrideLocation.district : districtFilter
            const activeCity = overrideLocation && overrideLocation.city !== undefined ? overrideLocation.city : selectedCity
            const activePin = overrideLocation && overrideLocation.pinCode !== undefined ? overrideLocation.pinCode : pinCodeFilter

            if (activeLat && activeLng) {
                params.set('lat', activeLat)
                params.set('lng', activeLng)
                params.set('radiusKm', String(radiusKm))
                params.set('mode', 'gps')
                params.set('source', 'gps')
            }
            if (activeState) params.set('state', activeState)
            if (activeDistrict.trim()) params.set('district', activeDistrict.trim())
            if (activeCity.trim()) params.set('city', activeCity.trim())
            if (activePin.trim()) params.set('pinCode', activePin.trim())
            if (selectedSpeciality) params.set('speciality', selectedSpeciality)
            if (doctorSearchQuery.trim()) params.set('search', doctorSearchQuery.trim())
            params.set('radiusKm', String(radiusKm))
            params.set('sortBy', sortBy)

            const { data } = await axios.get(`${backendUrl}/api/doctor/nearby?${params.toString()}`)
            if (data.success) {
                setDoctors(data.doctors || [])
                setDoctorsMeta({
                    total: data.total || 0,
                    matchedLabel: data.locationContext?.matchedLabel || null
                })
            } else {
                setDoctorsError(data.message || 'Unable to load nearby specialist doctors')
            }
        } catch (err) {
            setDoctorsError(err.response?.data?.message || 'Unable to search specialist doctors')
        } finally {
            setLoadingDoctors(false)
        }
    }, [
        backendUrl,
        lat,
        lng,
        radiusKm,
        selectedState,
        districtFilter,
        selectedCity,
        pinCodeFilter,
        selectedSpeciality,
        doctorSearchQuery,
        sortBy
    ])

    useEffect(() => {
        fetchHospitals()
        fetchDoctors()
    }, [fetchHospitals, fetchDoctors])

    // =========================================================================
    // 3. ACCURATE GPS GEOLOCATION & REVERSE GEOCODING
    // =========================================================================
    const handleDetectLocation = async () => {
        setLocating(true)
        setLocationError('')
        setLocationStatus('Requesting browser GPS permission...')

        const res = await detectGpsLocation()
        setLocating(false)

        if (res && res.success && res.coords) {
            const nextLat = String(res.coords.lat)
            const nextLng = String(res.coords.lng)
            setLat(nextLat)
            setLng(nextLng)

            const nextState = res.detected?.state || ''
            const nextDistrict = res.detected?.district || ''
            const locPlace = res.detected?.village || res.detected?.town || res.detected?.city || res.detected?.locality || ''

            if (res.detected) {
                if (nextState) setSelectedState(nextState)
                if (nextDistrict) setDistrictFilter(nextDistrict)
                if (locPlace) setSelectedCity(locPlace)
                // Do not auto-set pinCodeFilter from GPS to prevent accidental PIN resolver overrides
                setPinCodeFilter('')
                setLocationStatus(`GPS Located: ${res.detected.displayName || `${nextLat}, ${nextLng}`}`)
            } else {
                setLocationStatus(`GPS Active: ${nextLat}, ${nextLng}`)
            }

            fetchHospitals({ lat: nextLat, lng: nextLng }, { state: nextState, district: nextDistrict, city: locPlace, pinCode: '' })
            fetchDoctors({ lat: nextLat, lng: nextLng }, { state: nextState, district: nextDistrict, city: locPlace, pinCode: '' })
        } else {
            setLocationStatus('')
            setLocationError(
                res?.message ||
                'Unable to detect GPS location. Please allow location permissions in your browser or select your location manually below.'
            )
        }
    }

    // =========================================================================
    // 4. AUTO-RESOLVE INDIAN PIN CODES
    // =========================================================================
    useEffect(() => {
        const cleanPin = pinCodeFilter.trim()
        if (/^\d{6}$/.test(cleanPin)) {
            let active = true
            const resolvePin = async () => {
                setLocationStatus(`Resolving PIN code ${cleanPin}...`)
                setLocationError('')
                try {
                    const { data } = await axios.get(`${backendUrl}/api/public/pincode/${cleanPin}`)
                    if (active && data && data.success) {
                        if (data.state) setSelectedState(data.state)
                        if (data.district) setDistrictFilter(data.district)
                        if (data.locality || data.city) setSelectedCity(data.locality || data.city)
                        if (data.lat && data.lng) {
                            const nextLat = String(data.lat)
                            const nextLng = String(data.lng)
                            setLat(nextLat)
                            setLng(nextLng)
                            fetchHospitals({ lat: nextLat, lng: nextLng })
                            fetchDoctors({ lat: nextLat, lng: nextLng })
                        }
                        setLocationStatus(
                            `PIN ${cleanPin} resolved: ${data.formattedLocation || [data.locality || data.city, data.district, data.state].filter(Boolean).join(', ')}`
                        )
                    }
                } catch (err) {
                    if (active) {
                        setLocationStatus(`Searching area around PIN ${cleanPin}`)
                    }
                }
            }
            resolvePin()
            return () => {
                active = false
            }
        }
    }, [pinCodeFilter, backendUrl, fetchHospitals, fetchDoctors])

    // =========================================================================
    // 5. CLIENT-SIDE REAL-TIME NAME FILTER FOR HOSPITALS & PAGINATION
    // =========================================================================
    const filteredHospitals = useMemo(() => {
        const cleanQuery = searchQuery.trim().toLowerCase()
        if (!cleanQuery) return hospitals
        const tokens = cleanQuery.split(/\s+/).filter(Boolean)
        return hospitals.filter((hospital) => {
            const nameLower = String(hospital.name || '').toLowerCase()
            return tokens.every((token) => nameLower.includes(token))
        })
    }, [hospitals, searchQuery])

    const paginatedHospitals = useMemo(() => {
        return filteredHospitals.slice(0, visibleCount)
    }, [filteredHospitals, visibleCount])

    const hasMoreHospitals = visibleCount < filteredHospitals.length

    const handleLoadMoreHospitals = () => {
        setVisibleCount((prev) => prev + PAGE_SIZE)
    }

    // Reset all filters
    const clearAllFilters = () => {
        setSearchQuery('')
        setSelectedState('')
        setDistrictFilter('')
        setSelectedCity('')
        setPinCodeFilter('')
        setLat('')
        setLng('')
        setRadiusKm(25)
        setSelectedSector('All')
        setSelectedType('All')
        setSelectedSpeciality('')
        setDoctorSearchQuery('')
        setSortBy('nearest')
        setOnlyBookingAvailable(false)
        setLocationStatus('')
        setLocationError('')
        clearGlobalLocation()
        try {
            sessionStorage.removeItem(STORAGE_KEY)
            sessionStorage.removeItem('prescripto_user_location')
        } catch {
            // ignore
        }
        setSearchParams({}, { replace: true })
        if (stateName || cityName) {
            navigate('/hospitals')
        }
    }

    const activeLocationLabel = [selectedCity, districtFilter ? `Dist. ${districtFilter}` : '', selectedState]
        .filter(Boolean)
        .join(', ') || (pinCodeFilter ? `PIN ${pinCodeFilter}` : '')

    return (
        <div className='mt-6'>
            {/* Top Healthcare Directory Hero Banner */}
            <div className='bg-gradient-to-r from-blue-900 via-indigo-900 to-indigo-800 text-white rounded-3xl p-8 sm:p-10 mb-8 shadow-md'>
                <div className='flex flex-col lg:flex-row lg:items-center justify-between gap-6'>
                    <div className='max-w-2xl'>
                        <span className='text-xs font-bold uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full'>
                            India Healthcare Discovery
                        </span>
                        <h1 className='text-2xl sm:text-4xl font-extrabold mt-3 leading-tight'>
                            {selectedCity
                                ? `Hospitals & Specialist Doctors in ${selectedCity}`
                                : districtFilter
                                ? `Hospitals & Doctors in Dist. ${districtFilter}`
                                : selectedState
                                ? `Hospitals & Doctors in ${selectedState}`
                                : 'Hospitals, Clinics & Specialist Doctors Across India'}
                        </h1>
                        <p className='text-blue-100 text-xs sm:text-sm mt-2 leading-relaxed'>
                            Locate verified government medical centers, private super-specialty hospitals, and registered medical specialists across Punjab, Himachal Pradesh, Chandigarh, and all 36 States &amp; UTs.
                        </p>
                    </div>

                    <div className='flex flex-wrap gap-2.5 shrink-0'>
                        <button
                            type='button'
                            onClick={handleDetectLocation}
                            disabled={locating}
                            className='bg-white text-indigo-900 hover:bg-blue-50 text-xs font-bold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition shadow-xs disabled:opacity-50'
                        >
                            <Navigation className={`w-4 h-4 text-primary ${locating ? 'animate-spin' : ''}`} />
                            {locating ? 'Detecting Location...' : 'Use My Current Location'}
                        </button>

                        <button
                            type='button'
                            onClick={() => navigate('/explore-map')}
                            className='bg-indigo-700/80 hover:bg-indigo-700 text-white border border-white/20 text-xs font-semibold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition'
                        >
                            <MapIcon className='w-4 h-4' />
                            Interactive Map
                        </button>
                    </div>
                </div>

                {/* Priority State Quick Selector */}
                <div className='mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center gap-2'>
                    <span className='text-xs text-blue-200 font-medium mr-1'>Priority Regions:</span>
                    <button
                        type='button'
                        onClick={() => {
                            setSelectedState('')
                            setDistrictFilter('')
                            setSelectedCity('')
                            setPinCodeFilter('')
                            setLat('')
                            setLng('')
                            setLocationStatus('')
                            setLocationError('')
                            clearGlobalLocation()
                            try {
                                sessionStorage.removeItem(STORAGE_KEY)
                                sessionStorage.removeItem('prescripto_user_location')
                            } catch {
                                // ignore
                            }
                            setSearchParams({}, { replace: true })
                        }}
                        className={`text-xs font-semibold px-3 py-1 rounded-lg transition ${
                            selectedState === '' ? 'bg-white text-indigo-900' : 'bg-white/15 text-white hover:bg-white/25'
                        }`}
                    >
                        All India
                    </button>
                    {PRIORITY_STATES.map((st) => (
                        <button
                            key={st}
                            type='button'
                            onClick={() => {
                                setSelectedState(st)
                                setDistrictFilter('')
                                setSelectedCity('')
                                setPinCodeFilter('')
                                setLat('')
                                setLng('')
                                setLocationStatus(`Browsing ${st}`)
                                setLocationError('')
                                setManualLocationFilter({ state: st, district: '', city: '', pinCode: '' })
                                try {
                                    sessionStorage.removeItem(STORAGE_KEY)
                                } catch {
                                    // ignore
                                }
                                setSearchParams({ state: st }, { replace: true })
                            }}
                            className={`text-xs font-semibold px-3 py-1 rounded-lg transition ${
                                selectedState === st ? 'bg-white text-indigo-900' : 'bg-white/15 text-white hover:bg-white/25'
                            }`}
                        >
                            {st}
                        </button>
                    ))}
                </div>
            </div>

            {/* Quick Location Correction & Region Switcher */}
            {(selectedState || lat) && (
                <div className='mb-6 p-4 bg-blue-50/90 border border-blue-200/90 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs shadow-2xs'>
                    <div className='flex items-center gap-2 text-blue-950'>
                        <MapPin className='w-4 h-4 text-primary shrink-0' />
                        <div>
                            <span className='font-bold mr-1'>Active Location:</span>
                            <span className='font-semibold text-primary'>{activeLocationLabel || (lat ? `${lat}, ${lng}` : 'Selected')}</span>
                            <span className='text-gray-500 ml-2'>(Wrong location? Switch below:)</span>
                        </div>
                    </div>
                    <div className='flex flex-wrap items-center gap-2'>
                        <button
                            type='button'
                            onClick={() => {
                                setSelectedState('Punjab')
                                setDistrictFilter('')
                                setSelectedCity('')
                                setPinCodeFilter('')
                                setLat('')
                                setLng('')
                                setLocationStatus('Switched to Punjab')
                                setManualLocationFilter({ state: 'Punjab' })
                                try {
                                    sessionStorage.removeItem(STORAGE_KEY)
                                } catch {
                                    // ignore
                                }
                                setSearchParams({ state: 'Punjab' }, { replace: true })
                            }}
                            className='px-3 py-1.5 bg-white hover:bg-blue-100/60 border border-blue-200 font-bold text-indigo-900 rounded-xl transition shadow-2xs'
                        >
                            Switch to Punjab
                        </button>
                        <button
                            type='button'
                            onClick={() => {
                                setSelectedState('Himachal Pradesh')
                                setDistrictFilter('')
                                setSelectedCity('')
                                setPinCodeFilter('')
                                setLat('')
                                setLng('')
                                setLocationStatus('Switched to Himachal Pradesh')
                                setManualLocationFilter({ state: 'Himachal Pradesh' })
                                try {
                                    sessionStorage.removeItem(STORAGE_KEY)
                                } catch {
                                    // ignore
                                }
                                setSearchParams({ state: 'Himachal Pradesh' }, { replace: true })
                            }}
                            className='px-3 py-1.5 bg-white hover:bg-blue-100/60 border border-blue-200 font-bold text-indigo-900 rounded-xl transition shadow-2xs'
                        >
                            Switch to Himachal Pradesh
                        </button>
                        <button
                            type='button'
                            onClick={() => {
                                setSelectedState('Chandigarh')
                                setDistrictFilter('')
                                setSelectedCity('')
                                setPinCodeFilter('')
                                setLat('')
                                setLng('')
                                setLocationStatus('Switched to Chandigarh')
                                setManualLocationFilter({ state: 'Chandigarh' })
                                try {
                                    sessionStorage.removeItem(STORAGE_KEY)
                                } catch {
                                    // ignore
                                }
                                setSearchParams({ state: 'Chandigarh' }, { replace: true })
                            }}
                            className='px-3 py-1.5 bg-white hover:bg-blue-100/60 border border-blue-200 font-bold text-indigo-900 rounded-xl transition shadow-2xs'
                        >
                            Chandigarh
                        </button>
                        <button
                            type='button'
                            onClick={clearAllFilters}
                            className='px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 font-bold text-rose-700 rounded-xl transition'
                        >
                            Reset All
                        </button>
                    </div>
                </div>
            )}

            {/* GPS Status & Error Alert */}
            {locationStatus && (
                <div className='mb-4 p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs flex items-center justify-between'>
                    <div className='flex items-center gap-2'>
                        <MapPin className='w-4 h-4 text-primary shrink-0' />
                        <span className='font-medium'>{locationStatus}</span>
                    </div>
                    <button
                        type='button'
                        onClick={() => setLocationStatus('')}
                        className='text-indigo-400 hover:text-indigo-700 p-1'
                    >
                        <X className='w-3.5 h-3.5' />
                    </button>
                </div>
            )}

            {locationError && (
                <div className='mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between'>
                    <div className='flex items-center gap-2'>
                        <AlertCircle className='w-4 h-4 text-amber-600 shrink-0' />
                        <span>{locationError}</span>
                    </div>
                    <button
                        type='button'
                        onClick={() => setLocationError('')}
                        className='text-amber-400 hover:text-amber-700 p-1'
                    >
                        <X className='w-3.5 h-3.5' />
                    </button>
                </div>
            )}

            {/* Cascading Location Filter (Country -> State -> District -> City) */}
            <CascadingLocationFilter
                selectedState={selectedState}
                selectedDistrict={districtFilter}
                selectedCity={selectedCity}
                onStateChange={(st) => {
                    setSelectedState(st)
                    setDistrictFilter('')
                    setSelectedCity('')
                }}
                onDistrictChange={(dt) => {
                    setDistrictFilter(dt)
                    setSelectedCity('')
                }}
                onCityChange={(ct) => {
                    setSelectedCity(ct)
                }}
                onLocationReset={() => {
                    setSelectedState('')
                    setDistrictFilter('')
                    setSelectedCity('')
                    setPinCodeFilter('')
                    setLat('')
                    setLng('')
                    clearGlobalLocation()
                    try {
                        sessionStorage.removeItem(STORAGE_KEY)
                        sessionStorage.removeItem('prescripto_user_location')
                    } catch {
                        // ignore
                    }
                    setSearchParams({}, { replace: true })
                }}
            />

            {/* Search Controls Card (PIN Code, Radius, View Mode) */}
            <div className='bg-white p-5 rounded-2xl border border-gray-200 shadow-xs mb-8'>
                <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end'>
                    {/* PIN Code Search */}
                    <div>
                        <label className='block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1'>
                            Indian PIN Code
                        </label>
                        <div className='relative'>
                            <MapPin className='w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2' />
                            <input
                                type='text'
                                value={pinCodeFilter}
                                onChange={(e) => setPinCodeFilter(e.target.value)}
                                placeholder='6-digit PIN (e.g. 173212)'
                                maxLength={6}
                                className='w-full pl-8 pr-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-primary focus:bg-white'
                            />
                        </div>
                    </div>

                    {/* Radius Distance Selector */}
                    <div>
                        <label className='block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1'>
                            Distance Radius
                        </label>
                        <select
                            value={radiusKm}
                            onChange={(e) => setRadiusKm(Number(e.target.value))}
                            className='w-full py-2.5 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-primary'
                        >
                            {ALLOWED_DISTANCES_KM.map((km) => (
                                <option key={km} value={km}>
                                    Within {km} km
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Sector Filter for Hospitals (Government vs Private) */}
                    <div>
                        <label className='block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1'>
                            Hospital Sector
                        </label>
                        <select
                            value={selectedSector}
                            onChange={(e) => setSelectedSector(e.target.value)}
                            className='w-full py-2.5 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 outline-none focus:border-primary'
                        >
                            <option value='All'>All Healthcare Sectors</option>
                            <option value='Government'>Government Hospitals &amp; PHCs</option>
                            <option value='Private'>Private &amp; Multispecialty Hospitals</option>
                        </select>
                    </div>

                    {/* Active Location Info & Clear */}
                    <div className='flex items-center justify-between gap-2 py-2 px-3 bg-indigo-50/50 rounded-xl border border-indigo-100 text-xs text-indigo-900'>
                        <div className='truncate'>
                            <span className='font-bold block text-[10px] uppercase text-indigo-400'>Active Area</span>
                            <span className='truncate font-semibold'>
                                {activeLocationLabel || (lat ? 'Device Coordinates' : 'All India')}
                            </span>
                        </div>
                        <button
                            type='button'
                            onClick={clearAllFilters}
                            className='text-xs font-bold text-rose-600 hover:underline shrink-0'
                        >
                            Reset
                        </button>
                    </div>
                </div>

                {/* View Switcher Pills */}
                <div className='mt-5 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3'>
                    <div className='flex flex-wrap items-center gap-2'>
                        <button
                            type='button'
                            onClick={() => setActiveTab('all')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                                activeTab === 'all'
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                        >
                            <Building2 className='w-3.5 h-3.5' />
                            All Healthcare ({filteredHospitals.length} facilities • {doctors.length} doctors)
                        </button>

                        <button
                            type='button'
                            onClick={() => setActiveTab('hospitals')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                                activeTab === 'hospitals'
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                        >
                            <Building2 className='w-3.5 h-3.5' />
                            Hospitals &amp; Clinics ({filteredHospitals.length})
                        </button>

                        <button
                            type='button'
                            onClick={() => setActiveTab('doctors')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                                activeTab === 'doctors'
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                        >
                            <Stethoscope className='w-3.5 h-3.5' />
                            Specialist Doctors ({doctors.length})
                        </button>
                    </div>

                    <span className='text-xs text-gray-500'>
                        Search Radius: <strong className='text-gray-900'>{radiusKm} km</strong>
                    </span>
                </div>
            </div>

            {/* ================================================================= */}
            {/* SECTION 1: FIND SPECIALIST DOCTORS IN YOUR AREA                    */}
            {/* ================================================================= */}
            {(activeTab === 'all' || activeTab === 'doctors') && (
                <section className='mb-14'>
                    <div className='flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 pb-3 border-b border-gray-200'>
                        <div>
                            <span className='text-[11px] font-bold uppercase tracking-wider text-primary'>
                                Medical Specialists Proximity Search
                            </span>
                            <h2 className='text-xl sm:text-2xl font-bold text-gray-900 mt-0.5 flex items-center gap-2'>
                                <Stethoscope className='w-5 h-5 text-primary' />
                                Find Specialist Doctors in Your Area
                            </h2>
                            <p className='text-xs text-gray-500 mt-1'>
                                Discover registered medical specialists practicing in clinics and hospitals near your selected location.
                            </p>
                        </div>

                        {/* Doctor Sorting */}
                        <div className='flex items-center gap-2 shrink-0'>
                            <span className='text-xs font-medium text-gray-500'>Sort:</span>
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                className='py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 outline-none focus:border-primary'
                            >
                                {SORT_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Specialty Quick Filter Chips (All 20 Medical Specialties) */}
                    <div className='bg-slate-50/80 p-4 rounded-2xl border border-gray-200 mb-6'>
                        <div className='flex items-center justify-between mb-2.5'>
                            <span className='text-xs font-bold uppercase tracking-wider text-gray-600 flex items-center gap-1.5'>
                                <Filter className='w-3.5 h-3.5 text-primary' />
                                Filter by Medical Specialty ({MEDICAL_SPECIALTIES.length} Disciplines)
                            </span>
                            {selectedSpeciality && (
                                <button
                                    type='button'
                                    onClick={() => setSelectedSpeciality('')}
                                    className='text-xs font-semibold text-rose-600 hover:underline'
                                >
                                    Reset Specialty
                                </button>
                            )}
                        </div>

                        <div className='flex flex-wrap gap-1.5'>
                            <button
                                type='button'
                                onClick={() => setSelectedSpeciality('')}
                                className={`text-xs font-semibold px-3 py-1.5 rounded-xl transition ${
                                    selectedSpeciality === ''
                                        ? 'bg-primary text-white shadow-xs'
                                        : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                                }`}
                            >
                                All Specialties
                            </button>
                            {MEDICAL_SPECIALTIES.map((spec) => (
                                <button
                                    key={spec}
                                    type='button'
                                    onClick={() => setSelectedSpeciality(spec === selectedSpeciality ? '' : spec)}
                                    className={`text-xs font-semibold px-3 py-1.5 rounded-xl transition ${
                                        selectedSpeciality === spec
                                            ? 'bg-primary text-white shadow-xs'
                                            : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                                    }`}
                                >
                                    {spec}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Doctor Search Results */}
                    {loadingDoctors ? (
                        <div className='py-16 text-center bg-gray-50 rounded-2xl border border-gray-200'>
                            <div className='w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            <p className='text-xs text-gray-600 font-medium'>Searching verified specialist doctors in your area...</p>
                        </div>
                    ) : doctorsError ? (
                        <div className='py-12 text-center bg-rose-50 rounded-2xl border border-rose-200 px-4'>
                            <p className='text-xs font-semibold text-rose-800'>{doctorsError}</p>
                            <button
                                type='button'
                                onClick={() => fetchDoctors()}
                                className='mt-3 text-xs font-semibold bg-rose-600 text-white px-4 py-2 rounded-full'
                            >
                                Retry Doctor Search
                            </button>
                        </div>
                    ) : doctors.length === 0 ? (
                        <div className='py-14 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-300 px-4'>
                            <Stethoscope className='w-10 h-10 text-gray-400 mx-auto mb-3' />
                            <h3 className='text-sm font-bold text-gray-800'>
                                No verified doctors found within {radiusKm} km of {activeLocationLabel || 'your selected location'}
                            </h3>
                            <p className='text-xs text-gray-500 mt-1 max-w-md mx-auto'>
                                There are currently no registered doctors in this immediate radius matching your filters. You can expand your search distance to view specialist doctors in nearby medical centers.
                            </p>
                            <div className='mt-4 flex flex-wrap items-center justify-center gap-2'>
                                <button
                                    type='button'
                                    onClick={() => setRadiusKm(50)}
                                    className='text-xs font-semibold bg-primary text-white px-4 py-2 rounded-full hover:bg-indigo-700 transition shadow-xs'
                                >
                                    Expand Radius to 50 km
                                </button>
                                <button
                                    type='button'
                                    onClick={() => setRadiusKm(100)}
                                    className='text-xs font-semibold bg-indigo-50 text-primary border border-indigo-200 px-4 py-2 rounded-full hover:bg-indigo-100 transition'
                                >
                                    Expand Radius to 100 km
                                </button>
                                {filteredHospitals.length > 0 && (
                                    <button
                                        type='button'
                                        onClick={() => setActiveTab('hospitals')}
                                        className='text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 px-4 py-2 rounded-full'
                                    >
                                        View {filteredHospitals.length} Nearby Hospital(s)
                                    </button>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start'>
                            {doctors.map((doc) => {
                                const bookingMeta =
                                    BOOKING_AVAILABILITY_CONFIG[doc.bookingStatus] ||
                                    BOOKING_AVAILABILITY_CONFIG.unconfirmed
                                const verifyMeta =
                                    VERIFICATION_BADGE_CONFIG[doc.verificationStatus] ||
                                    VERIFICATION_BADGE_CONFIG.Verified

                                return (
                                    <div
                                        key={doc._id}
                                        className='bg-white border border-gray-200 rounded-2xl p-5 shadow-xs hover:shadow-lg hover:border-primary/40 transition flex flex-col justify-between'
                                    >
                                        <div>
                                            <div className='flex items-start gap-4'>
                                                <img
                                                    src={resolveDoctorImage(doc, backendUrl)}
                                                    alt={doc.name}
                                                    onError={(e) => {
                                                        e.currentTarget.onerror = null
                                                        e.currentTarget.src = getDoctorFallbackImage(doc.name || doc._id)
                                                    }}
                                                    className='w-16 h-16 rounded-2xl object-cover bg-blue-50 shrink-0 border border-gray-100'
                                                />

                                                <div className='min-w-0 flex-1'>
                                                    <div className='flex flex-wrap items-center gap-1.5 mb-1'>
                                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${verifyMeta.badgeClass}`}>
                                                            {verifyMeta.label}
                                                        </span>
                                                        {doc.distanceKm !== null && doc.distanceKm !== undefined && (
                                                            <span className='text-[10px] font-bold bg-indigo-50 text-primary px-2 py-0.5 rounded-full border border-indigo-200/80'>
                                                                {doc.formattedDistance ? `${doc.formattedDistance} away` : `${doc.distanceKm} km away`}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <h3 className='text-sm sm:text-base font-bold text-gray-900 truncate'>
                                                        {doc.name}
                                                    </h3>
                                                    <p className='text-xs font-semibold text-primary'>
                                                        {doc.speciality}
                                                    </p>
                                                    <p className='text-[11px] text-gray-500 mt-0.5'>
                                                        {doc.degree || 'MBBS'} • {doc.experience || 'Experienced'}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className='mt-4 space-y-1.5 text-xs text-gray-600'>
                                                <div className='flex items-start gap-2'>
                                                    <Building2 className='w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5' />
                                                    <span className='truncate'>
                                                        {doc.hospital?.name || doc.clinicAddress || 'Healthcare Clinic'}
                                                        {(doc.city || doc.state) && (
                                                            <span className='text-gray-400'>
                                                                {' '}— {[doc.city, doc.state].filter(Boolean).join(', ')}
                                                            </span>
                                                        )}
                                                    </span>
                                                </div>

                                                <div className='flex items-center gap-2'>
                                                    <Clock className='w-3.5 h-3.5 text-gray-400 shrink-0' />
                                                    <span className='truncate'>
                                                        {doc.nextAvailableSlot
                                                            ? `Next slot: ${doc.nextAvailableSlot.date} at ${doc.nextAvailableSlot.time}`
                                                            : 'Accepting appointment bookings'}
                                                    </span>
                                                </div>

                                                {doc.reliability?.percent !== undefined && doc.reliability?.percent !== null && (
                                                    <div className='flex items-center gap-1.5 text-amber-700 font-medium'>
                                                        <Star className='w-3.5 h-3.5 fill-current text-amber-500' />
                                                        <span>{doc.reliability.percent}% Reliability Score</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className='mt-5 pt-4 border-t border-gray-100 flex items-center justify-between'>
                                            <div>
                                                <span className='text-[10px] text-gray-400 block'>Consultation Fee</span>
                                                <span className='text-sm font-bold text-gray-900'>
                                                    {currencySymbol} {doc.fees || 500}
                                                </span>
                                            </div>

                                            <button
                                                type='button'
                                                onClick={() => navigate(`/appointment/${doc._id}`, { state: { fromLocationSearch: true } })}
                                                className='bg-primary hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-xl transition shadow-xs'
                                            >
                                                Book Appointment
                                            </button>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </section>
            )}

            {/* ================================================================= */}
            {/* SECTION 2: HOSPITALS & HEALTHCARE FACILITIES                      */}
            {/* ================================================================= */}
            {(activeTab === 'all' || activeTab === 'hospitals') && (
                <section className='mb-14'>
                    <div className='flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 pb-3 border-b border-gray-200'>
                        <div>
                            <span className='text-[11px] font-bold uppercase tracking-wider text-primary'>
                                Verified Medical Institutions
                            </span>
                            <h2 className='text-xl sm:text-2xl font-bold text-gray-900 mt-0.5 flex items-center gap-2'>
                                <Building2 className='w-5 h-5 text-primary' />
                                Hospitals, Clinics &amp; Medical Centers
                            </h2>
                            <p className='text-xs text-gray-500 mt-1'>
                                Verified government civil hospitals, community health centers, and private super-specialty institutions.
                            </p>
                        </div>

                        {/* Real-time Hospital Search Input */}
                        <div className='w-full md:w-80 relative'>
                            <Search className='w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none' />
                            <input
                                type='search'
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder='Search hospital name (AIIMS, Fortis, Civil)...'
                                className='w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-primary focus:bg-white'
                            />
                            {searchQuery && (
                                <button
                                    type='button'
                                    onClick={() => setSearchQuery('')}
                                    className='absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-0.5'
                                >
                                    <X className='w-3.5 h-3.5' />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Hospitals Results Grid */}
                    {loadingHospitals ? (
                        <div className='text-center py-20 bg-gray-50 rounded-2xl border border-gray-200'>
                            <div className='w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            <p className='text-gray-600 text-xs font-medium'>Loading hospitals and healthcare facilities...</p>
                        </div>
                    ) : hospitalsError ? (
                        <div className='text-center py-16 bg-rose-50 rounded-2xl border border-rose-200 px-4'>
                            <p className='text-rose-800 font-semibold text-sm'>Failed to load hospitals</p>
                            <p className='text-xs text-rose-600 mt-1'>{hospitalsError}</p>
                            <button
                                type='button'
                                onClick={() => fetchHospitals()}
                                className='mt-4 px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition'
                            >
                                Retry
                            </button>
                        </div>
                    ) : filteredHospitals.length === 0 ? (
                        <div className='text-center py-16 bg-gray-50 rounded-2xl border border-dashed border-gray-200 px-4'>
                            <Building2 className='w-12 h-12 text-gray-400 mx-auto mb-3' />
                            <h3 className='text-sm font-bold text-gray-800'>
                                {searchQuery.trim()
                                    ? `No hospitals matching "${searchQuery.trim()}" found`
                                    : `No hospitals found in ${activeLocationLabel || 'your selected area'} within ${radiusKm} km`}
                            </h3>
                            <p className='text-xs text-gray-500 mt-1 max-w-md mx-auto'>
                                Try broadening your location selection or increasing your search radius to discover healthcare facilities in neighboring districts.
                            </p>
                            <div className='mt-4 flex flex-wrap items-center justify-center gap-2'>
                                <button
                                    type='button'
                                    onClick={() => setRadiusKm(50)}
                                    className='text-xs font-semibold bg-primary text-white px-4 py-2 rounded-full hover:bg-indigo-700 transition shadow-xs'
                                >
                                    Expand Radius to 50 km
                                </button>
                                <button
                                    type='button'
                                    onClick={clearAllFilters}
                                    className='text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 px-4 py-2 rounded-full'
                                >
                                    Reset Filters
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div>
                            <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start'>
                                {paginatedHospitals.map((hospital) => (
                                    <HospitalCard
                                        key={hospital._id}
                                        hospital={hospital}
                                        onReviewSubmitted={() => fetchHospitals()}
                                    />
                                ))}
                            </div>

                            {/* Load More Pagination */}
                            {hasMoreHospitals && (
                                <div className='mt-10 text-center'>
                                    <button
                                        type='button'
                                        onClick={handleLoadMoreHospitals}
                                        className='inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-gray-300 hover:border-primary text-gray-800 hover:text-primary text-xs font-bold shadow-xs hover:shadow-md transition'
                                    >
                                        <ChevronDown className='w-4 h-4' />
                                        Load More Hospitals ({filteredHospitals.length - visibleCount} remaining)
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </section>
            )}
        </div>
    )
}

export default Hospitals
