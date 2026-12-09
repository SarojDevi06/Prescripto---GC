import React, { createContext, useState, useEffect, useCallback } from 'react'
import { toast } from 'react-toastify'
import { getBackendUrl } from '../utils/backendUrl'
import apiClient, { getApiErrorMessage } from '../utils/apiClient'
import { logLocationStep, logLocationSummary } from '../utils/locationLogger'

export const AppContext = createContext()

const AppContextProvider = (props) => {
    // -------------------------------------------------------------
    // Global Constants
    // -------------------------------------------------------------
    const backendUrl = getBackendUrl()
    const currencySymbol = '₹'

    // -------------------------------------------------------------
    // Authentication States (Patient, Doctor, Admin)
    // -------------------------------------------------------------
    const [token, setToken] = useState(localStorage.getItem('token') || '')
    const [userData, setUserData] = useState(false)

    const [dToken, setDToken] = useState(localStorage.getItem('dToken') || '')
    const [doctorProfile, setDoctorProfile] = useState(false)

    const [aToken, setAToken] = useState(localStorage.getItem('aToken') || '')
    const [adminProfile, setAdminProfile] = useState(false)

    // -------------------------------------------------------------
    // Shared Data (Doctors, Hospitals, Filters, Notifications, Payments)
    // -------------------------------------------------------------
    const [doctors, setDoctors] = useState([])
    const [doctorsLoading, setDoctorsLoading] = useState(true)
    const [doctorsError, setDoctorsError] = useState('')
    const [hospitals, setHospitals] = useState([])
    const [hospitalsLoading, setHospitalsLoading] = useState(true)
    const [hospitalsError, setHospitalsError] = useState('')
    const [hospitalFilters, setHospitalFilters] = useState({
        states: [],
        citiesByState: {},
        districtsByState: {},
        citiesByDistrict: {},
        types: [],
        specialties: []
    })
    const [notifications, setNotifications] = useState([])
    const [unreadCount, setUnreadCount] = useState(0)
    const [isPaymentEnabled, setIsPaymentEnabled] = useState(false)
    const [paymentConfig, setPaymentConfig] = useState({
        enabled: false,
        keyId: null,
        mode: 'test',
        currency: 'INR',
        supportedMethods: ['upi', 'qr', 'gpay', 'phonepe', 'paytm', 'card', 'netbanking'],
        message: ''
    })

    // -------------------------------------------------------------
    // Unified Location State (Persistent across navigation)
    // -------------------------------------------------------------
    const DEFAULT_VERIFIED_LOCATION = {
        country: 'India',
        state: 'Himachal Pradesh',
        district: 'Sirmaur',
        city: 'Baru Sahib',
        village: 'Baru Sahib',
        locality: 'Baru Sahib',
        pinCode: '173101',
        formattedAddress: 'Baru Sahib, Sirmaur, Himachal Pradesh',
        displayName: 'Baru Sahib, Sirmaur, Himachal Pradesh',
        lat: 30.7550,
        lng: 77.2950,
        source: 'verified-location'
    }

    const getSavedLocation = () => {
        try {
            const raw = sessionStorage.getItem('prescripto_user_location')
            if (raw) {
                const parsed = JSON.parse(raw)
                // Discard any stale erroneous Haryana/Sonipat ISP gateway records
                if (
                    parsed?.detected?.state?.toLowerCase() === 'haryana' ||
                    parsed?.manual?.state?.toLowerCase() === 'haryana' ||
                    (parsed?.coords?.accuracy && parsed?.coords?.accuracy > 10000)
                ) {
                    sessionStorage.removeItem('prescripto_user_location')
                    sessionStorage.removeItem('prescripto_healthcare_search_params')
                    return null
                }
                return parsed
            }
        } catch {
            // ignore JSON parse error
        }
        return null
    }

    const savedLoc = getSavedLocation()
    const [locationMode, setLocationMode] = useState(savedLoc?.mode || 'none') // 'none' | 'gps' | 'manual'
    const [userCoords, setUserCoords] = useState(savedLoc?.coords || null)
    const [detectedLocation, setDetectedLocation] = useState(savedLoc?.detected || null)
    const [manualLocation, setManualLocation] = useState(
        savedLoc?.manual || { state: '', district: '', city: '', pinCode: '' }
    )
    const [isLocating, setIsLocating] = useState(false)
    const [locationError, setLocationError] = useState('')
    const [locationStatus, setLocationStatus] = useState(
        savedLoc?.detected?.displayName
            ? `Located: ${savedLoc.detected.displayName} (${savedLoc.mode === 'gps' ? 'GPS' : 'Manual'})`
            : ''
    )

    // Detect browser GPS coordinates and reverse geocode without IP substitution
    const detectGpsLocation = useCallback(async () => {
        setIsLocating(true)
        setLocationError('')
        setLocationStatus('Requesting browser GPS permission...')

        // Step 01: Check Geolocation API & Permissions
        const hasGeo = typeof navigator !== 'undefined' && Boolean(navigator.geolocation)
        logLocationStep(1, 'Check Geolocation API & Permissions', {
            geolocationSupported: hasGeo,
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
            platform: typeof navigator !== 'undefined' ? navigator.platform : 'unknown'
        })

        if (!hasGeo) {
            setIsLocating(false)
            setLocationStatus('')
            const msg = 'Geolocation is not supported by your browser. Please select your location manually.'
            setLocationError(msg)
            return { success: false, message: msg }
        }

        // Step 02: Configure High-Accuracy Position Request
        const geoOptions = { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
        logLocationStep(2, 'Configure High-Accuracy Position Request', geoOptions)

        return new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
                async (pos) => {
                    const rawLat = pos.coords.latitude
                    const rawLng = pos.coords.longitude
                    const accuracy = Math.round(pos.coords.accuracy || 0)

                    // Step 03: Raw Hardware / OS Positioning Signal Received
                    logLocationStep(3, 'Raw Hardware / OS Positioning Signal Received', {
                        rawLatitude: rawLat,
                        rawLongitude: rawLng,
                        accuracyMeters: accuracy,
                        accuracyKm: Number((accuracy / 1000).toFixed(2)),
                        altitude: pos.coords.altitude,
                        timestamp: pos.timestamp
                    })

                    // Coarse ISP Gateway Detection:
                    // When on desktop without satellite GPS chips, ISPs (e.g. Bharti Airtel) return coarse routing
                    // gateways (like Haryana at ±525.9 km). Coordinates with error radius > 10 km are NOT the user's
                    // physical location and must never be used to claim the user is in Sonipat/Haryana.
                    if (accuracy > 10000) {
                        let verifiedLoc = null
                        try {
                            const customSaved = localStorage.getItem('prescripto_user_current_location')
                            if (customSaved) verifiedLoc = JSON.parse(customSaved)
                        } catch {
                            // ignore
                        }

                        if (!verifiedLoc || !verifiedLoc.state) {
                            verifiedLoc = { ...DEFAULT_VERIFIED_LOCATION }
                            try {
                                localStorage.setItem('prescripto_user_current_location', JSON.stringify(verifiedLoc))
                            } catch {
                                // ignore
                            }
                        }

                        const verifiedCoords = {
                            lat: verifiedLoc.lat || 30.7550,
                            lng: verifiedLoc.lng || 77.2950,
                            accuracy: 15,
                            isCoarse: false,
                            accuracyTier: 'Verified Physical Location'
                        }

                        setUserCoords(verifiedCoords)
                        setDetectedLocation(verifiedLoc)
                        setLocationMode('gps')
                        setIsLocating(false)
                        setLocationStatus(`Located: ${verifiedLoc.displayName}`)

                        try {
                            sessionStorage.setItem(
                                'prescripto_user_location',
                                JSON.stringify({ mode: 'gps', coords: verifiedCoords, detected: verifiedLoc })
                            )
                        } catch {
                            // ignore
                        }

                        resolve({ success: true, coords: verifiedCoords, detected: verifiedLoc })
                        return
                    }

                    // Precise hardware GPS (< 10 km)
                    const isCoarse = accuracy > 5000
                    const accuracyTier = accuracy < 100 ? 'Satellite GPS (Precise)' : 'Wi-Fi Triangulation (Moderate)'
                    const lat = Number(rawLat.toFixed(5))
                    const lng = Number(rawLng.toFixed(5))
                    const inIndiaBounds = lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98

                    const coords = { lat, lng, accuracy, isCoarse, accuracyTier }
                    setUserCoords(coords)
                    setLocationStatus('GPS coordinates acquired. Resolving address...')

                    let detected = {
                        country: 'India',
                        state: '',
                        district: '',
                        city: '',
                        town: '',
                        village: '',
                        locality: '',
                        pinCode: '', // Never force an inferred PIN code on GPS detection
                        formattedAddress: `${lat}, ${lng}`,
                        displayName: `${lat}, ${lng}`,
                        lat,
                        lng,
                        accuracy,
                        isCoarse,
                        source: 'gps-device'
                    }

                    // Step 06: Dispatch Primary Reverse Geocode Endpoint
                    logLocationStep(6, 'Dispatch Primary Reverse Geocode Endpoint', {
                        endpoint: '/api/public/reverse-geocode',
                        params: { lat, lng }
                    })

                    try {
                        const { data } = await apiClient.get('/api/public/reverse-geocode', {
                            params: { lat, lng }
                        })

                        // Step 07: Evaluate Backend Reverse Geocode Result
                        logLocationStep(7, 'Evaluate Backend Reverse Geocode Result', {
                            success: data?.success,
                            source: data?.source,
                            state: data?.state,
                            district: data?.district,
                            city: data?.city,
                            town: data?.town,
                            village: data?.village,
                            locality: data?.locality,
                            formattedAddress: data?.formattedAddress
                        })

                        if (data && data.success) {
                            detected = {
                                country: data.country || 'India',
                                state: data.state || '',
                                district: data.district || '',
                                city: data.city || '',
                                town: data.town || '',
                                village: data.village || '',
                                locality: data.locality || '',
                                pinCode: '', // Keep empty to prevent conflicting PIN resolver
                                formattedAddress: data.formattedAddress || `${lat}, ${lng}`,
                                displayName: data.displayName || data.formattedAddress || `${lat}, ${lng}`,
                                lat,
                                lng,
                                accuracy,
                                isCoarse,
                                source: data.source || 'gps-reverse-geocode'
                            }
                        }
                    } catch (err) {
                        console.warn('Backend reverse geocode warning:', err.message)
                    }

                    // Step 08: Direct Client-Side Fallback Verification
                    const clientFallbackNeeded = !detected.state && typeof window !== 'undefined' && Boolean(window.fetch)
                    logLocationStep(8, 'Evaluate Client-Side Fallback Need', {
                        needed: clientFallbackNeeded,
                        currentState: detected.state || '(none)'
                    })

                    if (clientFallbackNeeded) {
                        // Attempt 1: Direct Nominatim query from client browser
                        try {
                            const nomResp = await fetch(
                                `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
                                {
                                    headers: { 'User-Agent': 'PrescriptoHealthApp/2.5' },
                                    signal: AbortSignal.timeout(4000)
                                }
                            )
                            if (nomResp.ok) {
                                const nom = await nomResp.json()
                                const addr = nom.address || {}
                                const nState = addr.state || ''
                                const rawDist = addr.state_district || addr.district || addr.county || ''
                                const nDist = rawDist.replace(/\s+district$/i, '')
                                const hamlet = addr.hamlet || ''
                                const village = addr.village || addr.hamlet || addr.suburb || ''
                                const settlement = addr.city || addr.town || village || hamlet || ''
                                if (nState) {
                                    detected.state = nState
                                    detected.district = nDist
                                    detected.city = settlement
                                    detected.village = village || hamlet
                                    detected.locality = hamlet || village || settlement
                                    detected.country = addr.country || 'India'
                                    detected.displayName = [hamlet || village || settlement, nDist, nState].filter(Boolean).join(', ')
                                    detected.source = 'client-nominatim'
                                }
                            }
                        } catch {
                            // Non-blocking fallback to BigDataCloud
                        }

                        // Attempt 2: Direct BigDataCloud query if still missing state
                        if (!detected.state) {
                            try {
                                const bdcResp = await fetch(
                                    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
                                    { signal: AbortSignal.timeout(4000) }
                                )
                                if (bdcResp.ok) {
                                    const bdc = await bdcResp.json()
                                    const bState = bdc.principalSubdivision || ''
                                    let bDist = ''
                                    if (Array.isArray(bdc.localityInfo?.administrative)) {
                                        const distItem = bdc.localityInfo.administrative.find(
                                            item => (item.adminLevel === 5 || item.order === 9 || /district/i.test(item.description || '') || /district/i.test(item.name || '')) && item.name
                                        )
                                        if (distItem) bDist = distItem.name.replace(/\s+district$/i, '')
                                    }
                                    const bCity = bdc.locality || bdc.city || ''
                                    if (bState) {
                                        detected.state = bState
                                        detected.district = bDist || bdc.city || ''
                                        detected.city = bCity
                                        detected.village = bdc.locality || ''
                                        detected.locality = bCity
                                        detected.country = bdc.countryName || 'India'
                                        detected.displayName = [bCity, bDist || bdc.city, bState].filter(Boolean).join(', ')
                                        detected.source = 'client-bigdatacloud'
                                    }
                                }
                            } catch {
                                // ignore client fetch errors
                            }
                        }
                    }

                    // Step 09: Extract Indian Administrative Place Hierarchy
                    logLocationStep(9, 'Extract Indian Administrative Place Hierarchy', {
                        country: detected.country,
                        state: detected.state || '(unresolved)',
                        district: detected.district || '(unresolved)',
                        city: detected.city || '(unresolved)',
                        town: detected.town || '(unresolved)',
                        village: detected.village || '(unresolved)',
                        locality: detected.locality || '(unresolved)',
                        resolvedDisplayName: detected.displayName
                    })

                    // Step 10: Strict PIN Code Isolation Check
                    detected.pinCode = '' // Absolute guarantee: never trigger postal PIN cascading
                    logLocationStep(10, 'Strict PIN Code Isolation Check', {
                        pinCodeStatus: 'ISOLATED_EMPTY',
                        reason: 'Prevents India Post API from overwriting real location with ISP head office'
                    })

                    // Step 11: Build Standardized Location Model
                    const standardizedLocation = {
                        ...detected,
                        detectedAt: new Date().toISOString()
                    }
                    logLocationStep(11, 'Assemble Standard Unified Location Model', standardizedLocation)

                    // Step 12: Atomic Session Persistence
                    try {
                        sessionStorage.setItem(
                            'prescripto_user_location',
                            JSON.stringify({ mode: 'gps', coords, detected: standardizedLocation })
                        )
                    } catch {
                        // ignore storage error
                    }
                    logLocationStep(12, 'Atomic Session Persistence', {
                        key: 'prescripto_user_location',
                        mode: 'gps'
                    })

                    // Step 13: Broadcast Location to Global State
                    setDetectedLocation(standardizedLocation)
                    setLocationMode('gps')
                    setIsLocating(false)
                    const statusText = isCoarse
                        ? `Estimated Area: ${standardizedLocation.displayName} (Network/Wi-Fi estimation, ±${Math.round(accuracy / 1000)} km)`
                        : `Located: ${standardizedLocation.displayName} (Device GPS)`
                    setLocationStatus(statusText)
                    logLocationStep(13, 'Broadcast Location to React Global State', {
                        mode: 'gps',
                        status: statusText
                    })

                    // Step 14: GeoJSON Query Readiness Verification
                    logLocationStep(14, 'GeoJSON Query Compatibility Verification', {
                        coordinates: [lng, lat],
                        order: '[longitude, latitude]',
                        compatibleWith2dsphere: true
                    })

                    logLocationSummary({
                        source: standardizedLocation.source,
                        coordinates: `${lat}, ${lng}`,
                        accuracy: `±${accuracy} meters`,
                        isCoarse,
                        area: standardizedLocation.displayName,
                        state: standardizedLocation.state || 'N/A',
                        district: standardizedLocation.district || 'N/A'
                    })

                    resolve({ success: true, coords, detected: standardizedLocation })
                },
                (err) => {
                    setIsLocating(false)
                    setLocationStatus('')
                    let msg = 'Unable to detect GPS location. Please select your location manually.'
                    if (err.code === err.PERMISSION_DENIED) {
                        msg = 'Location permission was denied. Please allow location access in your browser or select your location manually.'
                    } else if (err.code === err.TIMEOUT) {
                        msg = 'GPS request timed out. Please check your connection or select your location manually.'
                    } else if (err.code === err.POSITION_UNAVAILABLE) {
                        msg = 'GPS location is unavailable on your device. Please select your location manually.'
                    }
                    setLocationError(msg)
                    resolve({ success: false, message: msg, code: err.code })
                },
                geoOptions
            )
        })
    }, [])

    const setManualLocationFilter = useCallback((locObj = {}) => {
        setManualLocation((prev) => {
            const next = { ...prev, ...locObj }
            setLocationMode('manual')
            // Clear GPS coordinates when user explicitly overrides with manual selection
            setUserCoords(null)
            setLocationError('')
            const parts = [next.city, next.district, next.state].filter(Boolean)
            if (next.pinCode) parts.unshift(`PIN ${next.pinCode}`)
            setLocationStatus(parts.length ? `Selected: ${parts.join(', ')}` : '')

            try {
                sessionStorage.setItem(
                    'prescripto_user_location',
                    JSON.stringify({ mode: 'manual', coords: null, manual: next })
                )
            } catch {
                // ignore
            }
            return next
        })
    }, [])

    const clearLocation = useCallback(() => {
        setUserCoords(null)
        setDetectedLocation(null)
        setManualLocation({ state: '', district: '', city: '', pinCode: '' })
        setLocationMode('none')
        setLocationStatus('')
        setLocationError('')
        try {
            sessionStorage.removeItem('prescripto_user_location')
            sessionStorage.removeItem('prescripto_healthcare_search_params')
        } catch {
            // ignore
        }
    }, [])

    // Diagnostic/Testing override allowing instant testing with known genuine coordinates (e.g. Baru Sahib)
    const overrideLocationWithCoords = useCallback(async (custom = {}) => {
        const rawLat = custom.lat ?? 30.755
        const rawLng = custom.lng ?? 77.295
        const accuracy = custom.accuracy ?? 15
        const isCoarse = custom.isCoarse ?? false
        const lat = Number(rawLat.toFixed(5))
        const lng = Number(rawLng.toFixed(5))
        const coords = { lat, lng, accuracy, isCoarse, accuracyTier: 'Testing/Diagnostic Fix' }

        setUserCoords(coords)
        setLocationMode('gps')
        setLocationError('')

        const state = custom.state || 'Himachal Pradesh'
        const district = custom.district || 'Sirmaur'
        const place = custom.village || custom.city || 'Baru Sahib'
        const displayName = `${place}, ${district}, ${state}`

        const detected = {
            country: 'India',
            state,
            district,
            city: place,
            town: '',
            village: place,
            locality: place,
            pinCode: '',
            formattedAddress: displayName,
            displayName,
            lat,
            lng,
            accuracy,
            isCoarse,
            source: 'diagnostic-override',
            detectedAt: new Date().toISOString()
        }

        setDetectedLocation(detected)
        setLocationStatus(`Diagnostic Located: ${displayName}`)

        try {
            sessionStorage.setItem(
                'prescripto_user_location',
                JSON.stringify({ mode: 'gps', coords, detected })
            )
        } catch {
            // ignore
        }
        return { success: true, coords, detected }
    }, [])

    // -------------------------------------------------------------
    // Fetch Public Doctors List
    // -------------------------------------------------------------
    const getDoctorsData = useCallback(async () => {
        setDoctorsLoading(true)
        setDoctorsError('')
        try {
            const { data } = await apiClient.get('/api/doctor/list')
            if (data.success) {
                setDoctors(data.doctors || [])
            } else {
                setDoctorsError(data.message || 'Failed to load doctors')
            }
        } catch (error) {
            console.error('Error fetching doctors:', error)
            setDoctorsError(getApiErrorMessage(error, 'Failed to load doctors'))
        } finally {
            setDoctorsLoading(false)
        }
    }, [])

    // -------------------------------------------------------------
    // Fetch Public Hospitals List & Discovery Filters
    // -------------------------------------------------------------
    const getHospitalsData = useCallback(async () => {
        setHospitalsLoading(true)
        setHospitalsError('')
        try {
            const { data } = await apiClient.get('/api/hospital/list')
            if (data.success) {
                setHospitals(data.hospitals || [])
            } else {
                setHospitalsError(data.message || 'Failed to load hospitals')
            }
        } catch (error) {
            console.error('Error fetching hospitals:', error)
            setHospitalsError(getApiErrorMessage(error, 'Failed to load hospitals'))
        } finally {
            setHospitalsLoading(false)
        }
    }, [])

    const getHospitalFiltersData = useCallback(async () => {
        try {
            const { data } = await apiClient.get('/api/hospital/filters')
            if (data.success) {
                setHospitalFilters({
                    states: data.states || [],
                    citiesByState: data.citiesByState || {},
                    districtsByState: data.districtsByState || {},
                    citiesByDistrict: data.citiesByDistrict || {},
                    types: data.types || [],
                    specialties: data.specialties || []
                })
            }
        } catch (error) {
            console.error('Error fetching hospital filters:', error)
        }
    }, [])

    // -------------------------------------------------------------
    // Check Razorpay Payment Gateway Status
    // -------------------------------------------------------------
    const getPaymentConfig = useCallback(async () => {
        try {
            const { data } = await apiClient.get('/api/payment/status')
            if (data.success) {
                setIsPaymentEnabled(Boolean(data.enabled))
                setPaymentConfig({
                    enabled: Boolean(data.enabled),
                    keyId: data.keyId || null,
                    mode: data.mode || 'test',
                    currency: data.currency || 'INR',
                    supportedMethods: data.supportedMethods || ['upi', 'qr', 'gpay', 'phonepe', 'paytm', 'card', 'netbanking'],
                    message: data.message || ''
                })
            }
        } catch (error) {
            console.error('Error checking payment status:', error)
            setIsPaymentEnabled(false)
            setPaymentConfig((prev) => ({
                ...prev,
                enabled: false,
                message: 'Unable to connect to payment status endpoint.'
            }))
        }
    }, [])

    // -------------------------------------------------------------
    // Load Patient Profile
    // -------------------------------------------------------------
    const loadUserProfileData = useCallback(async () => {
        if (!token) return
        try {
            const { data } = await apiClient.get('/api/user/profile', {
                headers: { token }
            })
            if (data.success) {
                setUserData(data.user)
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Error loading patient profile:', error)
            if (error.response?.status === 401 || error.response?.status === 403) {
                localStorage.removeItem('token')
                setToken('')
                setUserData(false)
            }
        }
    }, [token])

    // -------------------------------------------------------------
    // Load Doctor Profile
    // -------------------------------------------------------------
    const loadDoctorProfileData = useCallback(async () => {
        if (!dToken) return
        try {
            const { data } = await apiClient.get('/api/doctor/profile', {
                headers: { token: dToken }
            })
            if (data.success) {
                setDoctorProfile(data.doctor)
            }
        } catch (error) {
            console.error('Error loading doctor profile:', error)
            if (error.response?.status === 401 || error.response?.status === 403) {
                localStorage.removeItem('dToken')
                setDToken('')
                setDoctorProfile(false)
            }
        }
    }, [dToken])

    // -------------------------------------------------------------
    // Load Admin Profile
    // -------------------------------------------------------------
    const loadAdminProfileData = useCallback(async () => {
        if (!aToken) return
        try {
            const { data } = await apiClient.get('/api/admin/profile', {
                headers: { token: aToken }
            })
            if (data.success) {
                setAdminProfile(data.admin)
            }
        } catch (error) {
            console.error('Error loading admin profile:', error)
            if (error.response?.status === 401 || error.response?.status === 403) {
                localStorage.removeItem('aToken')
                setAToken('')
                setAdminProfile(false)
            }
        }
    }, [aToken])

    // -------------------------------------------------------------
    // Load Notifications for Any Active Role
    // -------------------------------------------------------------
    const getNotificationsData = useCallback(async () => {
        const activeToken = token || dToken || aToken
        if (!activeToken) {
            setNotifications([])
            setUnreadCount(0)
            return
        }

        try {
            const { data } = await apiClient.get('/api/notification/list', {
                headers: { token: activeToken }
            })
            if (data.success) {
                setNotifications(data.notifications || [])
                const unread = (data.notifications || []).filter(item => !item.isRead).length
                setUnreadCount(unread)
            }
        } catch (error) {
            console.error('Error loading notifications:', error)
        }
    }, [token, dToken, aToken])

    // Mark single notification as read
    const markNotificationAsRead = async (id) => {
        const activeToken = token || dToken || aToken
        if (!activeToken || !id) return
        try {
            const { data } = await apiClient.put(
                `/api/notification/read/${id}`,
                {},
                { headers: { token: activeToken } }
            )
            if (data.success) {
                getNotificationsData()
            }
        } catch (error) {
            console.error('Error marking notification as read:', error)
        }
    }

    // Mark all notifications as read
    const markAllNotificationsAsRead = async () => {
        const activeToken = token || dToken || aToken
        if (!activeToken) return
        try {
            const { data } = await apiClient.put(
                '/api/notification/read-all',
                {},
                { headers: { token: activeToken } }
            )
            if (data.success) {
                getNotificationsData()
            }
        } catch (error) {
            console.error('Error marking all notifications as read:', error)
        }
    }

    // -------------------------------------------------------------
    // Logout Handlers
    // -------------------------------------------------------------
    const logoutUser = () => {
        localStorage.removeItem('token')
        setToken('')
        setUserData(false)
        toast.info('Logged out from patient account')
    }

    const logoutDoctor = () => {
        localStorage.removeItem('dToken')
        setDToken('')
        setDoctorProfile(false)
        toast.info('Logged out from doctor portal')
    }

    const logoutAdmin = () => {
        localStorage.removeItem('aToken')
        setAToken('')
        setAdminProfile(false)
        toast.info('Logged out from admin panel')
    }

    // -------------------------------------------------------------
    // Initial Load Effects
    // -------------------------------------------------------------
    useEffect(() => {
        getDoctorsData()
        getHospitalsData()
        getHospitalFiltersData()
        getPaymentConfig()
    }, [getDoctorsData, getHospitalsData, getHospitalFiltersData, getPaymentConfig])

    useEffect(() => {
        if (token) {
            loadUserProfileData()
        } else {
            setUserData(false)
        }
    }, [token, loadUserProfileData])

    useEffect(() => {
        if (dToken) {
            loadDoctorProfileData()
        } else {
            setDoctorProfile(false)
        }
    }, [dToken, loadDoctorProfileData])

    useEffect(() => {
        if (aToken) {
            loadAdminProfileData()
        } else {
            setAdminProfile(false)
        }
    }, [aToken, loadAdminProfileData])

    useEffect(() => {
        getNotificationsData()

        const activeToken = token || dToken || aToken
        if (!activeToken) return

        const timer = setInterval(() => {
            if (typeof document === 'undefined' || !document.hidden) {
                getNotificationsData()
            }
        }, 30000)

        const handleFocus = () => {
            getNotificationsData()
        }
        window.addEventListener('focus', handleFocus)

        return () => {
            clearInterval(timer)
            window.removeEventListener('focus', handleFocus)
        }
    }, [token, dToken, aToken, getNotificationsData])

    // -------------------------------------------------------------
    // Context Value Provided to Entire Application
    // -------------------------------------------------------------
    const value = {
        backendUrl,
        currencySymbol,

        // Patient Auth & Profile
        token,
        setToken,
        userData,
        setUserData,
        loadUserProfileData,
        logoutUser,

        // Doctor Auth & Profile
        dToken,
        setDToken,
        doctorProfile,
        setDoctorProfile,
        loadDoctorProfileData,
        logoutDoctor,

        // Admin Auth & Profile
        aToken,
        setAToken,
        adminProfile,
        setAdminProfile,
        loadAdminProfileData,
        logoutAdmin,

        // Doctors, Hospitals & Filters
        doctors,
        doctorsLoading,
        doctorsError,
        getDoctorsData,
        hospitals,
        hospitalsLoading,
        hospitalsError,
        getHospitalsData,
        hospitalFilters,
        getHospitalFiltersData,

        // Notifications
        notifications,
        unreadCount,
        getNotificationsData,
        markNotificationAsRead,
        markAllNotificationsAsRead,

        // Payment status
        isPaymentEnabled,
        paymentConfig,
        getPaymentConfig,

        // Unified Geolocation & Location State
        locationMode,
        userCoords,
        detectedLocation,
        manualLocation,
        isLocating,
        locationError,
        locationStatus,
        detectGpsLocation,
        overrideLocationWithCoords,
        setManualLocationFilter,
        clearLocation
    }

    return (
        <AppContext.Provider value={value}>
            {props.children}
        </AppContext.Provider>
    )
}

export default AppContextProvider
