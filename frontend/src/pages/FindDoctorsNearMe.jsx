import React, { useContext, useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { AppContext } from '../context/AppContext'
import { resolveImageUrl } from '../utils/imageHelper'
import {
    MEDICAL_SPECIALTIES,
    ALLOWED_DISTANCES_KM,
    BOOKING_AVAILABILITY_CONFIG,
    VERIFICATION_BADGE_CONFIG
} from '../utils/healthcareConstants'
import CascadingLocationFilter from '../components/CascadingLocationFilter'
import HospitalCard from '../components/HospitalCard'
import {
    Navigation,
    MapPin,
    Search,
    Calendar,
    Building2,
    ShieldCheck,
    Clock,
    Star,
    SlidersHorizontal,
    AlertCircle,
    X,
    Stethoscope
} from 'lucide-react'

const SORT_OPTIONS = [
    { value: 'nearest', label: 'Nearest First' },
    { value: 'experience', label: 'Highest Experience' },
    { value: 'fee_low', label: 'Lowest Consultation Fee' },
    { value: 'rating', label: 'Highest Verified Rating' },
    { value: 'earliest_slot', label: 'Earliest Available Appointment' }
]

const FindDoctorsNearMe = () => {
    const navigate = useNavigate()
    const {
        backendUrl,
        currencySymbol,
        userCoords,
        detectedLocation,
        manualLocation,
        locationMode,
        detectGpsLocation,
        overrideLocationWithCoords,
        setManualLocationFilter,
        clearLocation: clearGlobalLocation
    } = useContext(AppContext)

    const [lat, setLat] = useState(userCoords?.lat ? String(userCoords.lat) : '')
    const [lng, setLng] = useState(userCoords?.lng ? String(userCoords.lng) : '')
    const [locationStatus, setLocationStatus] = useState(
        detectedLocation?.displayName ? `Located: ${detectedLocation.displayName} (Device GPS)` : ''
    )
    const [locationError, setLocationError] = useState('')
    const [locating, setLocating] = useState(false)

    // Cascading Location Sequence: Country (India) -> State -> District -> City
    const [stateFilter, setStateFilter] = useState(detectedLocation?.state || manualLocation?.state || '')
    const [district, setDistrict] = useState(detectedLocation?.district || manualLocation?.district || '')
    const [city, setCity] = useState(detectedLocation?.city || detectedLocation?.locality || manualLocation?.city || '')
    const [pinCode, setPinCode] = useState(detectedLocation?.pinCode || manualLocation?.pinCode || '')
    const [speciality, setSpeciality] = useState('')
    const [radiusKm, setRadiusKm] = useState(25)
    const [sortBy, setSortBy] = useState('nearest')

    // Discovery Mode & Results
    const [activeTab, setActiveTab] = useState('doctors') // 'doctors' | 'hospitals'
    const [results, setResults] = useState([])
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState('')
    const [meta, setMeta] = useState({ total: 0, locationSource: 'none', matchedLabel: null })

    // Matching Hospitals in selected location
    const [matchingHospitals, setMatchingHospitals] = useState([])
    const [loadingHospitals, setLoadingHospitals] = useState(false)

    // 1. Fetch Nearby Doctors
    const fetchNearbyDoctors = useCallback(async (overrideCoords = null, overrideLocation = null) => {
        setLoading(true)
        setErrorMsg('')
        try {
            const params = new URLSearchParams()
            const activeLat = overrideCoords ? overrideCoords.lat : lat
            const activeLng = overrideCoords ? overrideCoords.lng : lng
            const activeState = overrideLocation && overrideLocation.state !== undefined ? overrideLocation.state : stateFilter
            const activeDistrict = overrideLocation && overrideLocation.district !== undefined ? overrideLocation.district : district
            const activeCity = overrideLocation && overrideLocation.city !== undefined ? overrideLocation.city : city
            const activePin = overrideLocation && overrideLocation.pinCode !== undefined ? overrideLocation.pinCode : pinCode

            if (activeLat && activeLng) {
                params.set('lat', activeLat)
                params.set('lng', activeLng)
                params.set('mode', 'gps')
                params.set('source', 'gps')
            } else {
                params.set('mode', 'manual')
            }

            if (activeCity.trim()) params.set('city', activeCity.trim())
            if (activeDistrict.trim()) params.set('district', activeDistrict.trim())
            if (activeState) params.set('state', activeState)
            if (activePin.trim()) params.set('pinCode', activePin.trim())
            if (speciality) params.set('speciality', speciality)
            params.set('radiusKm', String(radiusKm))
            params.set('sortBy', sortBy)

            const { data } = await axios.get(`${backendUrl}/api/doctor/nearby?${params.toString()}`)
            if (data.success) {
                setResults(data.doctors || [])
                setMeta({
                    total: data.total || 0,
                    locationSource: data.locationContext?.mode || 'none',
                    matchedLabel: data.locationContext?.matchedLabel || null
                })
            } else {
                setErrorMsg(data.message || 'Unable to load nearby doctors')
            }
        } catch (err) {
            setErrorMsg(err.response?.data?.message || 'Unable to search nearby doctors')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, lat, lng, city, district, stateFilter, pinCode, speciality, radiusKm, sortBy])

    // 2. Fetch Matching Hospitals in selected location
    const fetchMatchingHospitals = useCallback(async (overrideCoords = null, overrideLocation = null) => {
        setLoadingHospitals(true)
        try {
            const params = new URLSearchParams()
            const activeLat = overrideCoords ? overrideCoords.lat : lat
            const activeLng = overrideCoords ? overrideCoords.lng : lng
            const activeState = overrideLocation && overrideLocation.state !== undefined ? overrideLocation.state : stateFilter
            const activeDistrict = overrideLocation && overrideLocation.district !== undefined ? overrideLocation.district : district
            const activeCity = overrideLocation && overrideLocation.city !== undefined ? overrideLocation.city : city
            const activePin = overrideLocation && overrideLocation.pinCode !== undefined ? overrideLocation.pinCode : pinCode

            if (activeLat && activeLng) {
                params.set('lat', activeLat)
                params.set('lng', activeLng)
                params.set('mode', 'gps')
                params.set('source', 'gps')
                params.set('radiusKm', String(radiusKm))
            } else {
                params.set('mode', 'manual')
            }

            if (activeState) params.set('state', activeState)
            if (activeDistrict.trim()) params.set('district', activeDistrict.trim())
            if (activeCity.trim()) params.set('city', activeCity.trim())
            if (activePin.trim()) params.set('pinCode', activePin.trim())
            if (speciality) params.set('speciality', speciality)

            const { data } = await axios.get(`${backendUrl}/api/hospital/list?${params.toString()}`)
            if (data.success) {
                setMatchingHospitals(data.hospitals || [])
            }
        } catch (err) {
            console.error('Error fetching matching hospitals:', err)
        } finally {
            setLoadingHospitals(false)
        }
    }, [backendUrl, lat, lng, radiusKm, stateFilter, district, city, pinCode, speciality])

    useEffect(() => {
        fetchNearbyDoctors()
        fetchMatchingHospitals()
    }, [fetchNearbyDoctors, fetchMatchingHospitals])

    // Auto-resolve Indian PIN code when a 6-digit code is typed
    useEffect(() => {
        const cleanPin = pinCode.trim()
        if (/^\d{6}$/.test(cleanPin)) {
            let active = true
            const resolveTypedPin = async () => {
                setLocationStatus(`Resolving PIN ${cleanPin}...`)
                setLocationError('')
                try {
                    const { data } = await axios.get(`${backendUrl}/api/public/pincode/${cleanPin}`)
                    if (active && data && data.success) {
                        if (data.state) setStateFilter(data.state)
                        if (data.district) setDistrict(data.district)
                        if (data.locality || data.city) setCity(data.locality || data.city)
                        if (data.lat && data.lng) {
                            const nextLat = String(data.lat)
                            const nextLng = String(data.lng)
                            setLat(nextLat)
                            setLng(nextLng)
                            fetchNearbyDoctors({ lat: nextLat, lng: nextLng })
                            fetchMatchingHospitals({ lat: nextLat, lng: nextLng })
                        }
                        setLocationStatus(
                            `PIN ${cleanPin} resolved: ${data.formattedLocation || [data.locality || data.city, data.district, data.state].filter(Boolean).join(', ')}`
                        )
                    }
                } catch (err) {
                    if (active) {
                        console.warn('PIN lookup notice:', err.message)
                        setLocationStatus(`Searching area around PIN ${cleanPin}`)
                    }
                }
            }
            resolveTypedPin()
            return () => {
                active = false
            }
        }
    }, [pinCode, backendUrl, fetchNearbyDoctors, fetchMatchingHospitals])

    // Accurate Browser GPS Geolocation (No IP substitution)
    const handleDetectLocation = async () => {
        setLocating(true)
        setLocationError('')
        setLocationStatus('Requesting browser location permission...')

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
                if (nextState) setStateFilter(nextState)
                if (nextDistrict) setDistrict(nextDistrict)
                if (locPlace) setCity(locPlace)
                // Do not auto-set pinCode on GPS to prevent conflicting PIN resolver overrides
                setPinCode('')
                setLocationStatus(`Located: ${res.detected.displayName || `${nextLat}, ${nextLng}`} (Device GPS)`)
            } else {
                setLocationStatus(`GPS Active: ${nextLat}, ${nextLng}`)
            }

            fetchNearbyDoctors({ lat: nextLat, lng: nextLng }, { state: nextState, district: nextDistrict, city: locPlace, pinCode: '' })
            fetchMatchingHospitals({ lat: nextLat, lng: nextLng }, { state: nextState, district: nextDistrict, city: locPlace, pinCode: '' })
        } else {
            setLocationStatus('')
            setLocationError(
                res?.message ||
                'Unable to detect GPS location. Please allow location permissions in your browser or select your location manually below.'
            )
        }
    }

    const clearAll = () => {
        setLat('')
        setLng('')
        setCity('')
        setDistrict('')
        setStateFilter('')
        setPinCode('')
        setSpeciality('')
        setRadiusKm(25)
        setSortBy('nearest')
        setLocationStatus('')
        setLocationError('')
        clearGlobalLocation()
        try {
            sessionStorage.removeItem('prescripto_user_location')
            sessionStorage.removeItem('prescripto_healthcare_search_params')
        } catch {
            // ignore
        }
    }

    const activeLocationLabel = pinCode.trim().length === 6
        ? `PIN ${pinCode.trim()}${city || district || stateFilter ? ` (${[city, district, stateFilter].filter(Boolean).join(', ')})` : ''}`
        : [city, district, stateFilter].filter(Boolean).join(', ')

    return (
        <div className='mt-6'>
            {/* Header */}
            <div className='bg-gradient-to-r from-indigo-900 via-indigo-800 to-blue-800 text-white rounded-3xl p-8 sm:p-10 mb-8 shadow-md'>
                <div className='flex flex-col lg:flex-row lg:items-center justify-between gap-6'>
                    <div className='max-w-2xl'>
                        <span className='text-xs font-semibold uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full'>
                            Geospatial & Administrative Discovery
                        </span>
                        <h1 className='text-3xl sm:text-4xl font-bold mt-3'>
                            Find Doctors & Hospitals Near Me
                        </h1>
                        <p className='text-blue-100 text-sm sm:text-base mt-2 leading-relaxed'>
                            Locate verified doctors and multi-specialty hospitals across India through live GPS or cascading location search: Country → State → District → City.
                        </p>
                    </div>

                    <div className='flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0'>
                        <button
                            type='button'
                            onClick={handleDetectLocation}
                            disabled={locating}
                            className='bg-white text-indigo-900 hover:bg-indigo-50 font-semibold text-xs sm:text-sm px-5 py-3 rounded-2xl shadow-sm inline-flex items-center justify-center gap-2 transition disabled:opacity-60'
                        >
                            <Navigation className='w-4 h-4 text-primary' />
                            {locating ? 'Detecting Location...' : 'Use My Current Location'}
                        </button>
                    </div>
                </div>

                {locationStatus && (
                    <div className='mt-4 text-xs text-emerald-100 bg-emerald-900/40 border border-emerald-400/30 rounded-xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-3'>
                        <div className='flex items-center gap-2'>
                            <ShieldCheck className='w-4 h-4 shrink-0 text-emerald-300' />
                            <span className='font-medium'>{locationStatus}</span>
                        </div>
                        <div className='flex flex-wrap items-center gap-2'>
                            <button
                                type='button'
                                onClick={() => {
                                    setLat('')
                                    setLng('')
                                    setStateFilter('Punjab')
                                    setDistrict('')
                                    setCity('')
                                    setPinCode('')
                                    setLocationStatus('Switched to Punjab')
                                    setManualLocationFilter({ state: 'Punjab' })
                                }}
                                className='text-[11px] bg-white/20 hover:bg-white/30 text-white font-medium px-2.5 py-1 rounded-lg transition'
                            >
                                Punjab
                            </button>
                            <button
                                type='button'
                                onClick={() => {
                                    setLat('')
                                    setLng('')
                                    setStateFilter('Himachal Pradesh')
                                    setDistrict('')
                                    setCity('')
                                    setPinCode('')
                                    setLocationStatus('Switched to Himachal Pradesh')
                                    setManualLocationFilter({ state: 'Himachal Pradesh' })
                                }}
                                className='text-[11px] bg-white/20 hover:bg-white/30 text-white font-medium px-2.5 py-1 rounded-lg transition'
                            >
                                Himachal Pradesh
                            </button>
                            <button
                                type='button'
                                onClick={() => {
                                    setLat('')
                                    setLng('')
                                    setStateFilter('Chandigarh')
                                    setDistrict('')
                                    setCity('')
                                    setPinCode('')
                                    setLocationStatus('Switched to Chandigarh')
                                    setManualLocationFilter({ state: 'Chandigarh' })
                                }}
                                className='text-[11px] bg-white/20 hover:bg-white/30 text-white font-medium px-2.5 py-1 rounded-lg transition'
                            >
                                Chandigarh
                            </button>
                            <button
                                type='button'
                                onClick={() => {
                                    const filterElem = document.getElementById('cascading-location-section')
                                    filterElem?.scrollIntoView({ behavior: 'smooth' })
                                }}
                                className='text-[11px] bg-white/20 hover:bg-white/30 text-white font-medium px-2.5 py-1 rounded-lg transition'
                            >
                                Select Manually
                            </button>
                        </div>
                    </div>
                )}

                {locationError && (
                    <div className='mt-4 text-xs text-amber-100 bg-amber-900/40 border border-amber-400/30 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3'>
                        <div className='flex items-center gap-2'>
                            <AlertCircle className='w-4 h-4 shrink-0 text-amber-300' />
                            <span>{locationError}</span>
                        </div>
                        <div className='flex items-center gap-2 shrink-0'>
                            <button
                                type='button'
                                onClick={handleDetectLocation}
                                className='text-xs font-semibold bg-white text-indigo-900 hover:bg-indigo-50 px-3 py-1.5 rounded-lg shadow-xs transition'
                            >
                                Retry GPS
                            </button>
                            <button
                                type='button'
                                onClick={() => {
                                    const filterElem = document.getElementById('cascading-location-section')
                                    filterElem?.scrollIntoView({ behavior: 'smooth' })
                                }}
                                className='text-xs font-semibold bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg border border-white/20 transition'
                            >
                                Select Manually
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Cascading Location Filter (Country -> State -> District -> City) */}
            <div id='cascading-location-section'>
                <CascadingLocationFilter
                    selectedState={stateFilter}
                    selectedDistrict={district}
                    selectedCity={city}
                    onStateChange={(st) => {
                        setLat('')
                        setLng('')
                        setLocationStatus('')
                        setStateFilter(st)
                        setManualLocationFilter({ state: st, district: '', city: '', pinCode: '' })
                    }}
                    onDistrictChange={(dt) => {
                        setLat('')
                        setLng('')
                        setLocationStatus('')
                        setDistrict(dt)
                        setManualLocationFilter({ state: stateFilter, district: dt, city: '', pinCode: '' })
                    }}
                    onCityChange={(ct) => {
                        setLat('')
                        setLng('')
                        setLocationStatus('')
                        setCity(ct)
                        setManualLocationFilter({ state: stateFilter, district, city: ct, pinCode: '' })
                    }}
                    onLocationReset={clearAll}
                />
            </div>

            {/* Additional Search & Sorting Filters */}
            <div className='bg-white border border-gray-200 rounded-2xl p-5 shadow-xs mb-8'>
                <div className='flex items-center justify-between gap-2 mb-4'>
                    <div className='flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-700'>
                        <SlidersHorizontal className='w-4 h-4 text-primary' />
                        Specialty, Distance & Sorting Options
                    </div>
                    {(lat || city || district || stateFilter || pinCode || speciality) && (
                        <button
                            type='button'
                            onClick={clearAll}
                            className='text-xs text-rose-600 hover:underline font-medium inline-flex items-center gap-1'
                        >
                            <X className='w-3.5 h-3.5' />
                            Reset All Filters
                        </button>
                    )}
                </div>

                <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'>
                    {/* PIN Code */}
                    <div className='relative'>
                        <MapPin className='w-3.5 h-3.5 text-gray-400 absolute left-3 top-3' />
                        <input
                            type='text'
                            value={pinCode}
                            onChange={(e) => {
                                setLat('')
                                setLng('')
                                setPinCode(e.target.value)
                            }}
                            placeholder='PIN Code (e.g. 176215)'
                            maxLength={6}
                            className='w-full pl-8 pr-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-primary focus:bg-white'
                        />
                    </div>

                    {/* Medical Specialty */}
                    <select
                        value={speciality}
                        onChange={(e) => setSpeciality(e.target.value)}
                        className='py-2.5 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-primary'
                    >
                        <option value=''>All Medical Specialties</option>
                        {MEDICAL_SPECIALTIES.map((sp) => (
                            <option key={sp} value={sp}>
                                {sp}
                            </option>
                        ))}
                    </select>

                    {/* Sort By */}
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className='py-2.5 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-primary'
                    >
                        {SORT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                Sort: {opt.label}
                            </option>
                        ))}
                    </select>

                    {/* Active Location Info Pill */}
                    <div className='flex items-center px-3 py-2 bg-indigo-50/60 rounded-xl border border-indigo-100 text-xs text-indigo-900 truncate font-medium'>
                        <span className='truncate'>
                            Location: {activeLocationLabel || (lat ? 'Current GPS Location' : 'All India')}
                        </span>
                    </div>
                </div>

                {/* Distance Filter Chips */}
                <div className='mt-4 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3'>
                    <div className='flex flex-wrap items-center gap-2'>
                        <span className='text-xs font-semibold text-gray-600 mr-1'>Radius:</span>
                        {ALLOWED_DISTANCES_KM.map((km) => (
                            <button
                                key={km}
                                type='button'
                                onClick={() => setRadiusKm(km)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                    radiusKm === km
                                        ? 'bg-primary text-white shadow-xs'
                                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                Within {km} km
                            </button>
                        ))}
                    </div>

                    <div className='text-xs text-gray-500'>
                        {meta.matchedLabel && (
                            <span className='mr-2 capitalize text-primary font-medium'>
                                Centered near {meta.matchedLabel} •
                            </span>
                        )}
                        <strong className='text-gray-800'>{results.length}</strong> doctor(s) •{' '}
                        <strong className='text-gray-800'>{matchingHospitals.length}</strong> hospital(s)
                    </div>
                </div>
            </div>

            {/* Discovery Tabs: Doctors vs Hospitals */}
            <div className='flex items-center gap-3 mb-6 border-b border-gray-200 pb-3'>
                <button
                    type='button'
                    onClick={() => setActiveTab('doctors')}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                        activeTab === 'doctors'
                            ? 'bg-primary text-white shadow-sm'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                >
                    <Stethoscope className='w-4 h-4' />
                    Specialist Doctors ({results.length})
                </button>

                <button
                    type='button'
                    onClick={() => setActiveTab('hospitals')}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                        activeTab === 'hospitals'
                            ? 'bg-primary text-white shadow-sm'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                >
                    <Building2 className='w-4 h-4' />
                    Hospitals & Clinics ({matchingHospitals.length})
                </button>
            </div>

            {/* TAB CONTENT: DOCTORS */}
            {activeTab === 'doctors' && (
                <div>
                    {loading ? (
                        <div className='py-20 text-center bg-gray-50 rounded-2xl border border-gray-200'>
                            <div className='w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            <p className='text-sm text-gray-600'>Searching nearby verified doctors...</p>
                        </div>
                    ) : errorMsg ? (
                        <div className='py-14 text-center bg-rose-50 rounded-2xl border border-rose-200 px-4'>
                            <p className='text-sm font-semibold text-rose-800'>{errorMsg}</p>
                            <button
                                type='button'
                                onClick={() => fetchNearbyDoctors()}
                                className='mt-3 text-xs font-semibold bg-rose-600 text-white px-4 py-2 rounded-full'
                            >
                                Retry
                            </button>
                        </div>
                    ) : results.length === 0 ? (
                        <div className='py-16 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-300 px-4'>
                            <Search className='w-10 h-10 text-gray-400 mx-auto mb-3' />
                            <p className='text-sm font-semibold text-gray-800'>
                                No verified doctors matched within {radiusKm} km of your selected location
                            </p>
                            <p className='text-xs text-gray-500 mt-1 max-w-md mx-auto'>
                                Try increasing the distance radius to 50 km or 100 km, or check hospitals registered in this location.
                            </p>
                            <div className='mt-4 flex flex-wrap items-center justify-center gap-2'>
                                <button
                                    type='button'
                                    onClick={() => setRadiusKm(50)}
                                    className='text-xs font-semibold bg-primary text-white px-4 py-2 rounded-full hover:bg-primary/90 transition shadow-xs'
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
                                {matchingHospitals.length > 0 && (
                                    <button
                                        type='button'
                                        onClick={() => setActiveTab('hospitals')}
                                        className='text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 px-4 py-2 rounded-full'
                                    >
                                        View {matchingHospitals.length} Matching Hospital(s)
                                    </button>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
                            {results.map((doc) => {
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
                                                {doc.image ? (
                                                    <img
                                                        src={resolveImageUrl(doc.image, backendUrl)}
                                                        alt={doc.name}
                                                        className='w-16 h-16 rounded-2xl object-cover bg-blue-50 shrink-0 border border-gray-100'
                                                    />
                                                ) : (
                                                    <div className='w-16 h-16 rounded-2xl bg-indigo-50 text-primary font-bold text-lg flex items-center justify-center shrink-0'>
                                                        {doc.name?.charAt(0) || 'D'}
                                                    </div>
                                                )}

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

                                                    <h3 className='text-base font-bold text-gray-900 truncate'>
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
                                                    <span>
                                                        {doc.hospital?.name || doc.clinicAddress || 'Independent Clinic'}
                                                        {(doc.city || doc.state) && (
                                                            <span className='text-gray-400'>
                                                                {' '}— {[doc.city, doc.state].filter(Boolean).join(', ')}
                                                            </span>
                                                        )}
                                                    </span>
                                                </div>

                                                <div className='flex items-center gap-2'>
                                                    <Clock className='w-3.5 h-3.5 text-gray-400 shrink-0' />
                                                    <span>
                                                        {doc.nextAvailableSlot
                                                            ? `Next slot: ${doc.nextAvailableSlot.date} at ${doc.nextAvailableSlot.time}`
                                                            : 'Check live calendar for upcoming slots'}
                                                    </span>
                                                </div>

                                                {doc.reliability?.percent !== undefined && doc.reliability?.percent !== null && (
                                                    <div className='flex items-center gap-1.5 text-amber-700 font-medium'>
                                                        <Star className='w-3.5 h-3.5 fill-current text-amber-500' />
                                                        <span>{doc.reliability.percent}% Clinic Reliability</span>
                                                    </div>
                                                )}
                                            </div>

                                            <div className='mt-3'>
                                                <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-lg border ${bookingMeta.badgeClass}`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${bookingMeta.dotClass}`}></span>
                                                    {bookingMeta.label}
                                                </span>
                                            </div>
                                        </div>

                                        <div className='mt-5 pt-3 border-t border-gray-100 flex items-center justify-between gap-2'>
                                            <div>
                                                <span className='text-[10px] text-gray-400 block uppercase'>Consultation Fee</span>
                                                <span className='text-base font-bold text-gray-900'>
                                                    {currencySymbol}{doc.fees}
                                                </span>
                                            </div>

                                            <button
                                                type='button'
                                                onClick={() => {
                                                    navigate(`/appointment/${doc._id}`)
                                                    window.scrollTo(0, 0)
                                                }}
                                                className='inline-flex items-center gap-1.5 text-xs font-semibold bg-primary hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl transition'
                                            >
                                                <Calendar className='w-3.5 h-3.5' />
                                                Book Appointment
                                            </button>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* TAB CONTENT: HOSPITALS & CLINICS */}
            {activeTab === 'hospitals' && (
                <div>
                    {loadingHospitals ? (
                        <div className='py-20 text-center bg-gray-50 rounded-2xl border border-gray-200'>
                            <div className='w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            <p className='text-sm text-gray-600'>Searching hospitals in selected location...</p>
                        </div>
                    ) : matchingHospitals.length === 0 ? (
                        <div className='py-16 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-300 px-4'>
                            <Building2 className='w-10 h-10 text-gray-400 mx-auto mb-3' />
                            <p className='text-sm font-semibold text-gray-800'>
                                No hospitals found for {activeLocationLabel || 'selected criteria'}
                            </p>
                            <p className='text-xs text-gray-500 mt-1 max-w-md mx-auto'>
                                Try selecting a different district or state from the dropdown above.
                            </p>
                        </div>
                    ) : (
                        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
                            {matchingHospitals.map((hospital) => (
                                <HospitalCard key={hospital._id} hospital={hospital} />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

export default FindDoctorsNearMe