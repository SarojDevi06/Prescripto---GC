import doctorModel from '../models/doctorModel.js'
import hospitalModel from '../models/hospitalModel.js'
import appointmentModel from '../models/appointmentModel.js'
import specialtyModel from '../models/specialtyModel.js'
import userModel from '../models/userModel.js'
import { isValidId, isValidPhone } from '../utils/validators.js'
import {
    approvedDoctorFilter,
    getReliabilityMap,
    toDoctorResponse,
    hospitalFields
} from '../utils/doctorHelpers.js'
import {
    PRIORITY_STATES,
    INDIAN_STATES_AND_UTS,
    HOSPITAL_TYPES,
    VERIFICATION_STATUSES,
    BOOKING_AVAILABILITY_STATES,
    MEDICAL_SPECIALTIES,
    BOOKING_AVAILABILITY_LABELS,
    normalizeSpecialtyName
} from '../utils/constants.js'
import { buildCitySearchRegex, haversineDistanceKm, isValidCoordinates, INDIA_LOCATION_CENTROIDS } from '../utils/geoHelpers.js'
import { fetchLiveHealthcareByRadius, upsertOsmFacilities } from '../services/overpassService.js'
import { escapeRegex, getPagination } from '../utils/pagination.js'
import { logAudit } from '../utils/auditLogger.js'
import {
    enrichHospitalDoc,
    bulkEnrichAllHospitals,
    resolveHospitalConflict
} from '../services/hospitalEnrichmentService.js'
import {
    INDIA_LOCATION_DATA,
    getOrderedStates,
    getDistrictsForState,
    getCitiesForDistrict
} from '../utils/indiaLocationData.js'

const buildSpecialtyMatches = (specA, specB) => {
    const normA = normalizeSpecialtyName(specA).toLowerCase()
    const normB = normalizeSpecialtyName(specB).toLowerCase()
    if (!normA || !normB) return false
    return normA === normB || normA.includes(normB) || normB.includes(normA)
}

export const computeReviewSummary = (rawReviews = []) => {
    const reviews = Array.isArray(rawReviews)
        ? [...rawReviews].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        : []
    const reviewCount = reviews.length
    const averageRating =
        reviewCount > 0
            ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount).toFixed(1))
            : null
    return { reviews, averageRating, reviewCount }
}

const parseStringArray = (value) => {
    if (Array.isArray(value)) {
        return value.map(item => String(item || '').trim()).filter(Boolean)
    }
    if (typeof value === 'string') {
        return value
            .split(/[,|;]+/)
            .map(item => item.trim())
            .filter(Boolean)
    }
    return undefined
}

export const readHospitalFields = (body = {}) => {
    const out = {}
    const simpleFields = [
        'name',
        'type',
        'category',
        'sector',
        'line1',
        'address',
        'city',
        'district',
        'state',
        'pinCode',
        'phone',
        'email',
        'image',
        'website',
        'about',
        'areaServed',
        'opdTimings',
        'emergencyTimings',
        'hospitalOpeningHours',
        'emergencyHelpline',
        'consultationAvailability',
        'operatingHours',
        'emergencyServices',
        'verificationStatus',
        'sourceReference',
        'sourceName',
        'sourceUrl',
        'hfrId',
        'registrationNumber'
    ]

    simpleFields.forEach((key) => {
        if (body[key] !== undefined) {
            out[key] = typeof body[key] === 'string' ? body[key].trim() : body[key]
        }
    })

    const rawSpecialties = body.availableSpecialties ?? body.specialties ?? body.specialities
    if (rawSpecialties !== undefined) {
        const parsed = parseStringArray(rawSpecialties) || []
        out.availableSpecialties = [...new Set(parsed.map(normalizeSpecialtyName).filter(Boolean))]
    }
    if (body.facilities !== undefined) {
        out.facilities = parseStringArray(body.facilities) || []
    }
    if (body.diagnostics !== undefined) {
        out.diagnostics = parseStringArray(body.diagnostics) || []
    }
    if (body.departments !== undefined) {
        out.departments = parseStringArray(body.departments) || []
    }
    if (body.governmentSchemes !== undefined) {
        out.governmentSchemes = parseStringArray(body.governmentSchemes) || []
    }
    if (body.mainServices !== undefined) {
        out.mainServices = parseStringArray(body.mainServices) || []
    }
    if (body.weeklyClosingDays !== undefined) {
        out.weeklyClosingDays = parseStringArray(body.weeklyClosingDays) || []
    }
    if (body.emergencyDetails !== undefined) {
        out.emergencyDetails = parseStringArray(body.emergencyDetails) || []
    }

    // Booleans
    const boolFields = [
        'appointmentBookingAvailable',
        'has24x7Emergency',
        'hasAmbulance',
        'hasTraumaCare',
        'hasIcu',
        'hasEmergencyWard',
        'hasBloodBank',
        'hasOperationTheatre',
        'hasPharmacy',
        'hasMaternityChildCare',
        'isAyushmanEmpaneled'
    ]
    boolFields.forEach((key) => {
        if (body[key] !== undefined) {
            out[key] = Boolean(body[key])
        }
    })

    if (body.totalBeds !== undefined) {
        out.totalBeds = body.totalBeds === '' || body.totalBeds === null ? null : Number(body.totalBeds)
    }
    if (body.icuBeds !== undefined) {
        out.icuBeds = body.icuBeds === '' || body.icuBeds === null ? null : Number(body.icuBeds)
    }
    if (body.latitude !== undefined) {
        out.latitude = body.latitude === '' || body.latitude === null ? null : Number(body.latitude)
    }
    if (body.longitude !== undefined) {
        out.longitude = body.longitude === '' || body.longitude === null ? null : Number(body.longitude)
    }

    if (body.address && !body.line1) out.line1 = out.address
    if (body.line1 && !body.address) out.address = out.line1

    return out
}

export const validateHospitalFields = (fields = {}, { requireName = false } = {}) => {
    if (requireName && (!fields.name || !String(fields.name).trim())) {
        return 'Hospital name is required'
    }
    if (fields.name !== undefined && !String(fields.name).trim()) {
        return 'Hospital name cannot be empty'
    }
    if (fields.type && !HOSPITAL_TYPES.includes(fields.type)) {
        return `Type must be one of: ${HOSPITAL_TYPES.join(', ')}`
    }
    if (fields.phone && !isValidPhone(fields.phone)) {
        return 'Please enter a valid phone number (10 to 15 digits)'
    }
    if (fields.pinCode && !/^\d{6}$/.test(String(fields.pinCode).trim())) {
        return 'Indian PIN code must be exactly 6 digits'
    }
    if (fields.website && !/^https?:\/\/.+/i.test(String(fields.website).trim())) {
        return 'Official website URL must start with http:// or https://'
    }
    if (fields.verificationStatus && !VERIFICATION_STATUSES.includes(fields.verificationStatus)) {
        return 'Invalid verification status'
    }
    if (fields.consultationAvailability && !BOOKING_AVAILABILITY_STATES.includes(fields.consultationAvailability)) {
        return 'Invalid consultation availability state'
    }
    if ((fields.latitude !== undefined && fields.latitude !== null) || (fields.longitude !== undefined && fields.longitude !== null)) {
        if (!isValidCoordinates(fields.latitude, fields.longitude)) {
            return 'Latitude and longitude must be valid coordinates'
        }
    }
    return null
}

// PUBLIC: GET /api/hospital/filters
// Returns states (prioritized order), cities/districts per state, facility types, and specialties
const getHospitalFilters = async (req, res) => {
    try {
        const [hospitals, specialtiesDocs, doctorCounts] = await Promise.all([
            hospitalModel
                .find({ verified: true, verificationStatus: { $ne: 'Inactive' } })
                .select('state city district type availableSpecialties'),
            specialtyModel.find({ active: true }).sort({ name: 1 }).select('name category'),
            doctorModel.aggregate([
                { $match: { available: true, ...approvedDoctorFilter } },
                { $group: { _id: '$speciality', count: { $sum: 1 } } }
            ])
        ])

        const baseOrderedStates = getOrderedStates()
        const stateSet = new Set([...PRIORITY_STATES, ...INDIAN_STATES_AND_UTS, ...baseOrderedStates])
        const citiesByState = {}
        const districtsByState = {}
        const citiesByDistrict = {}
        const typesSet = new Set()

        // 1. Initialize complete districts and cities from INDIA_LOCATION_DATA
        baseOrderedStates.forEach((st) => {
            const dists = getDistrictsForState(st)
            districtsByState[st] = new Set(dists)
            citiesByState[st] = new Set()

            dists.forEach((dt) => {
                const cts = getCitiesForDistrict(st, dt)
                citiesByDistrict[`${st}__${dt}`] = new Set(cts)
                cts.forEach(c => citiesByState[st].add(c))
            })
        })

        // 2. Merge actual locations from database records
        hospitals.forEach((h) => {
            const st = String(h.state || '').trim()
            const ct = String(h.city || '').trim()
            const dt = String(h.district || '').trim()
            if (st) {
                stateSet.add(st)
                if (!citiesByState[st]) citiesByState[st] = new Set()
                if (!districtsByState[st]) districtsByState[st] = new Set()
                if (dt) {
                    districtsByState[st].add(dt)
                    const distKey = `${st}__${dt}`
                    if (!citiesByDistrict[distKey]) citiesByDistrict[distKey] = new Set()
                    if (ct) citiesByDistrict[distKey].add(ct)
                }
                if (ct) citiesByState[st].add(ct)
            }
            if (h.type) typesSet.add(h.type)
        })

        const orderedStates = [
            ...PRIORITY_STATES.filter(s => stateSet.has(s)),
            ...INDIAN_STATES_AND_UTS.filter(s => !PRIORITY_STATES.includes(s) && stateSet.has(s)),
            ...[...stateSet].filter(s => !INDIAN_STATES_AND_UTS.includes(s) && !PRIORITY_STATES.includes(s)).sort()
        ]

        const formattedCities = {}
        const formattedDistricts = {}
        const formattedCitiesByDistrict = {}

        orderedStates.forEach((st) => {
            formattedCities[st] = citiesByState[st] ? [...citiesByState[st]].sort((a, b) => a.localeCompare(b)) : []
            formattedDistricts[st] = districtsByState[st] ? [...districtsByState[st]].sort((a, b) => a.localeCompare(b)) : []

            if (formattedDistricts[st]) {
                formattedDistricts[st].forEach((dt) => {
                    const key = `${st}__${dt}`
                    formattedCitiesByDistrict[key] = citiesByDistrict[key]
                        ? [...citiesByDistrict[key]].sort((a, b) => a.localeCompare(b))
                        : []
                })
            }
        })

        const specNames =
            specialtiesDocs.length > 0
                ? specialtiesDocs.map(s => s.name)
                : MEDICAL_SPECIALTIES

        const specialties = specNames.map((name) => {
            const matchingDoctorRows = doctorCounts.filter(row => buildSpecialtyMatches(row._id, name))
            const doctorCount = matchingDoctorRows.reduce((sum, row) => sum + row.count, 0)
            const hospitalCount = hospitals.filter(h =>
                Array.isArray(h.availableSpecialties) &&
                h.availableSpecialties.some(spec => buildSpecialtyMatches(spec, name))
            ).length

            return {
                name,
                doctorCount,
                hospitalCount
            }
        })

        res.json({
            success: true,
            country: 'India',
            states: orderedStates,
            districtsByState: formattedDistricts,
            citiesByDistrict: formattedCitiesByDistrict,
            citiesByState: formattedCities,
            types: [...new Set([...HOSPITAL_TYPES.filter(t => typesSet.has(t)), ...typesSet])],
            specialties
        })
    } catch (error) {
        console.error('Get hospital filters error:', error.message)
        res.status(500).json({ success: false, message: 'Unable to load search filters' })
    }
}

// PUBLIC: GET /api/hospital or /api/hospital/list?search=&state=&city=&district=&pinCode=&type=&specialty=&speciality=&doctorName=&onlyBookingAvailable=&lat=&lng=&radiusKm=
const listHospitals = async (req, res) => {
    try {
        const {
            search,
            state,
            city,
            district,
            pinCode,
            type,
            sector,
            speciality,
            specialty,
            doctorName,
            onlyBookingAvailable,
            lat,
            lng,
            radiusKm
        } = req.query || {}
        const specialtyFilter = speciality || specialty

        const filter = { verified: true, verificationStatus: { $ne: 'Inactive' } }
        const andConditions = []

        const cleanSector = String(sector || '').trim().toLowerCase()
        const cleanType = String(type || '').trim().toLowerCase()

        if (cleanSector === 'government' || cleanType === 'government') {
            andConditions.push({
                $or: [
                    { type: /government|community|primary|public|district hospital|civil hospital|sub-district/i },
                    { name: /government|govt|civil hospital|community health|primary health|chc|phc|gmch|pgimer|aiims/i }
                ]
            })
        } else if (cleanSector === 'private' || cleanType === 'private') {
            andConditions.push({
                $or: [
                    { type: /private|multispecialty|nursing|clinic|specialized/i },
                    { name: /private|memorial|fortis|max|apollo|ivy|cure|clinic|nursing home/i }
                ]
            })
        } else if (type && type !== 'All') {
            filter.type = new RegExp(`^${escapeRegex(String(type).trim())}$`, 'i')
        }

        const hasValidUserCoords = isValidCoordinates(lat, lng)
        const isGpsSearch = hasValidUserCoords && (req.query.mode === 'gps' || req.query.source === 'gps')

        if (state && String(state).trim() && state !== 'All') {
            if (!isGpsSearch) {
                filter.state = new RegExp(`^${escapeRegex(String(state).trim())}$`, 'i')
            }
        }

        if (city && String(city).trim() && String(city).trim() !== 'All') {
            if (!isGpsSearch) {
                const cityRegex = buildCitySearchRegex(String(city).trim())
                if (cityRegex) {
                    andConditions.push({
                        $or: [
                            { city: cityRegex },
                            { district: cityRegex },
                            { line1: cityRegex },
                            { address: cityRegex }
                        ]
                    })
                }
            }
        }

        if (district && String(district).trim() && String(district).trim() !== 'All') {
            if (!isGpsSearch) {
                const distRegex = buildCitySearchRegex(String(district).trim())
                if (distRegex) {
                    andConditions.push({
                        $or: [
                            { district: distRegex },
                            { city: distRegex },
                            { address: distRegex },
                            { line1: distRegex }
                        ]
                    })
                }
            }
        }

        if (pinCode && String(pinCode).trim()) {
            filter.pinCode = new RegExp(`^${escapeRegex(String(pinCode).trim())}`, 'i')
        }

        let doctorMatchedHospitalIds = null
        if (doctorName && String(doctorName).trim()) {
            const docRegex = new RegExp(escapeRegex(String(doctorName).trim()), 'i')
            const docs = await doctorModel
                .find({ available: true, ...approvedDoctorFilter, name: docRegex, hospitalId: { $ne: null } })
                .select('hospitalId')
            doctorMatchedHospitalIds = [...new Set(docs.map(d => String(d.hospitalId)))]
        }

        if (search && String(search).trim()) {
            const cleanSearch = String(search).trim()
            const regex = new RegExp(escapeRegex(cleanSearch), 'i')
            const docsMatchingSearch = await doctorModel
                .find({
                    available: true,
                    ...approvedDoctorFilter,
                    hospitalId: { $ne: null },
                    $or: [{ name: regex }, { speciality: regex }]
                })
                .select('hospitalId')
            const docHospitalIds = docsMatchingSearch.map(d => d.hospitalId)

            andConditions.push({
                $or: [
                    { name: regex },
                    { city: regex },
                    { district: regex },
                    { state: regex },
                    { pinCode: regex },
                    { line1: regex },
                    { address: regex },
                    { availableSpecialties: regex },
                    { _id: { $in: docHospitalIds } }
                ]
            })
        }

        if (andConditions.length > 0) {
            filter.$and = andConditions
        }

        const queryLimit = req.query?.limit
            ? Math.max(1, parseInt(req.query.limit, 10))
            : (search || state || city || district || pinCode ? 500 : 300)

        let hospitals = await hospitalModel
            .find(filter)
            .sort({ name: 1 })
            .limit(queryLimit)
            .lean()

        // Live OSM Discovery: If fewer than 4 facilities matched locally, query OpenStreetMap Overpass API
        if (hospitals.length < 4) {
            let osmLat = isValidCoordinates(lat, lng) ? Number(lat) : null
            let osmLng = isValidCoordinates(lat, lng) ? Number(lng) : null

            if (!osmLat && (city || district)) {
                const term = String(city || district).trim().toLowerCase()
                const centroid = INDIA_LOCATION_CENTROIDS.find(c =>
                    c.city.toLowerCase() === term ||
                    c.district.toLowerCase() === term ||
                    term.includes(c.city.toLowerCase()) ||
                    c.city.toLowerCase().includes(term)
                )
                if (centroid) {
                    osmLat = centroid.lat
                    osmLng = centroid.lng
                }
            }

            if (isValidCoordinates(osmLat, osmLng)) {
                try {
                    const liveFacilities = await fetchLiveHealthcareByRadius(osmLat, osmLng, radiusKm || 25, { city, district, state })
                    if (liveFacilities.length > 0) {
                        await upsertOsmFacilities(liveFacilities)
                        hospitals = await hospitalModel.find(filter).sort({ name: 1 }).limit(queryLimit).lean()
                    }
                } catch {
                    // Non-blocking fallback
                }
            }
        }

        const doctorStats = await doctorModel.aggregate([
            { $match: { available: true, ...approvedDoctorFilter, hospitalId: { $ne: null } } },
            {
                $group: {
                    _id: '$hospitalId',
                    count: { $sum: 1 },
                    specialities: { $addToSet: '$speciality' }
                }
            }
        ])

        const maxRadius = Number(radiusKm) > 0 ? Number(radiusKm) : null

        let result = hospitals.map((hospital) => {
            const obj = typeof hospital.toObject === 'function' ? hospital.toObject() : hospital
            const found = doctorStats.find(row => String(row._id) === String(hospital._id))
            const verifiedDoctorSpecialties = found
                ? [...new Set(found.specialities.filter(Boolean).map(normalizeSpecialtyName))].sort()
                : []
            const listedSpecialties = Array.isArray(obj.availableSpecialties)
                ? obj.availableSpecialties.filter(Boolean).map(normalizeSpecialtyName)
                : []
            const combinedSpecialties = [...new Set([...listedSpecialties, ...verifiedDoctorSpecialties])].sort()

            const distanceKm = hasValidUserCoords
                ? haversineDistanceKm(lat, lng, obj.latitude, obj.longitude)
                : null
            const distanceMeters = distanceKm !== null ? Math.round(distanceKm * 1000) : null
            const formattedDistance = distanceKm !== null
                ? (distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(2)} km`)
                : null

            const doctorCount = found ? found.count : 0
            const effectiveBookingAvailable = Boolean(obj.appointmentBookingAvailable || doctorCount > 0)
            const consultationAvailability =
                doctorCount > 0
                    ? 'accepting'
                    : obj.consultationAvailability || 'not_accepting_online'

            const { reviews: sortedReviews, averageRating, reviewCount } = computeReviewSummary(obj.reviews)

            return {
                ...obj,
                doctorCount,
                verifiedDoctorSpecialties,
                specialities: combinedSpecialties,
                availableSpecialties: combinedSpecialties,
                appointmentBookingAvailable: effectiveBookingAvailable,
                consultationAvailability,
                consultationAvailabilityLabel:
                    BOOKING_AVAILABILITY_LABELS[consultationAvailability] ||
                    BOOKING_AVAILABILITY_LABELS.unconfirmed,
                averageRating,
                reviewCount,
                reviews: sortedReviews.slice(0, 5),
                distanceKm,
                distanceMeters,
                formattedDistance
            }
        })

        if (doctorMatchedHospitalIds !== null) {
            result = result.filter(h => doctorMatchedHospitalIds.includes(String(h._id)))
        }

        if (specialtyFilter && String(specialtyFilter).trim()) {
            const targetSpec = String(specialtyFilter).trim()
            result = result.filter(h =>
                h.specialities.some(spec => buildSpecialtyMatches(spec, targetSpec))
            )
        }

        if (onlyBookingAvailable === 'true') {
            result = result.filter(h => h.appointmentBookingAvailable)
        }

        if (hasValidUserCoords && maxRadius !== null) {
            result = result.filter(h => h.distanceKm !== null && h.distanceKm <= maxRadius)
        }

        // Order results: nearest first when user coords provided, otherwise priority states + bookable first + name
        if (hasValidUserCoords) {
            result.sort((a, b) => {
                if (a.distanceKm === null && b.distanceKm === null) return a.name.localeCompare(b.name)
                if (a.distanceKm === null) return 1
                if (b.distanceKm === null) return -1
                return a.distanceKm - b.distanceKm
            })
        } else {
            result.sort((a, b) => {
                const pa = PRIORITY_STATES.indexOf(a.state)
                const pb = PRIORITY_STATES.indexOf(b.state)
                const rankA = pa === -1 ? 99 : pa
                const rankB = pb === -1 ? 99 : pb
                if (rankA !== rankB) return rankA - rankB
                if (b.doctorCount !== a.doctorCount) return b.doctorCount - a.doctorCount
                return a.name.localeCompare(b.name)
            })
        }

        const total = result.length
        if (req.query?.page !== undefined) {
            const { page, limit, skip } = getPagination(req.query)
            const paged = result.slice(skip, skip + limit)
            return res.json({
                success: true,
                hospitals: paged,
                total,
                page,
                pages: Math.ceil(total / limit) || 1
            })
        }

        res.json({ success: true, hospitals: result, total })
    } catch (error) {
        console.error('List hospitals error:', error)
        res.status(500).json({ success: false, message: 'Unable to load hospitals' })
    }
}

const getHospitals = listHospitals

// PUBLIC: GET /api/hospital/map?state=&city=&type=&speciality=
// Returns hospitals that have verified latitude & longitude coordinates for interactive map rendering.
const getMapHospitals = async (req, res) => {
    try {
        const { state, city, type, speciality, specialty } = req.query || {}
        const specialtyFilter = speciality || specialty
        const filter = {
            verified: true,
            verificationStatus: { $ne: 'Inactive' },
            latitude: { $ne: null },
            longitude: { $ne: null }
        }

        const andClauses = []

        if (state && String(state).trim() && state !== 'All') {
            const stClean = String(state).trim()
            if (stClean.toLowerCase() === 'chandigarh') {
                andClauses.push({
                    $or: [
                        { state: new RegExp('^Chandigarh$', 'i') },
                        { city: new RegExp('^Chandigarh$', 'i') },
                        { district: new RegExp('^Chandigarh$', 'i') }
                    ]
                })
            } else {
                andClauses.push({ state: new RegExp(`^${escapeRegex(stClean)}$`, 'i') })
            }
        }

        if (city && String(city).trim() && String(city).trim() !== 'All') {
            const cityRegex = buildCitySearchRegex(String(city).trim())
            if (cityRegex) {
                andClauses.push({
                    $or: [
                        { city: cityRegex },
                        { district: cityRegex },
                        { line1: cityRegex },
                        { address: cityRegex },
                        { name: cityRegex }
                    ]
                })
            }
        }

        if (type && type !== 'All') {
            const cleanType = String(type).trim()
            if (cleanType.toLowerCase() === 'government hospital') {
                andClauses.push({
                    $or: [
                        { type: new RegExp('^Government Hospital$', 'i') },
                        { type: new RegExp('^Medical College Hospital$', 'i') },
                        { type: new RegExp('^Community Health Centre$', 'i') },
                        {
                            type: new RegExp('^Super-Specialty Hospital$', 'i'),
                            about: /government|institute of national importance|chandigarh administration|ministry/i
                        }
                    ]
                })
            } else {
                andClauses.push({ type: new RegExp(`^${escapeRegex(cleanType)}$`, 'i') })
            }
        }

        if (andClauses.length > 0) {
            filter.$and = andClauses
        }

        const hospitals = await hospitalModel
            .find(filter)
            .select(hospitalFields)

        const doctorStats = await doctorModel.aggregate([
            { $match: { available: true, ...approvedDoctorFilter, hospitalId: { $ne: null } } },
            {
                $group: {
                    _id: '$hospitalId',
                    count: { $sum: 1 },
                    specialities: { $addToSet: '$speciality' }
                }
            }
        ])

        let markers = hospitals
            .filter(h => isValidCoordinates(h.latitude, h.longitude))
            .map((h) => {
                const obj = h.toObject()
                const found = doctorStats.find(row => String(row._id) === String(h._id))
                const docSpecs = found ? found.specialities.filter(Boolean).map(normalizeSpecialtyName) : []
                const combinedSpecialties = [...new Set([...(obj.availableSpecialties || []), ...docSpecs])].sort()

                return {
                    ...obj,
                    doctorCount: found ? found.count : 0,
                    availableSpecialties: combinedSpecialties
                }
            })

        if (specialtyFilter && String(specialtyFilter).trim()) {
            const target = String(specialtyFilter).trim()
            markers = markers.filter(m =>
                m.availableSpecialties.some(spec => buildSpecialtyMatches(spec, target))
            )
        }

        res.json({ success: true, hospitals: markers, total: markers.length })
    } catch (error) {
        console.error('Get map hospitals error:', error.message)
        res.status(500).json({ success: false, message: 'Unable to load map locations' })
    }
}

// PUBLIC: GET /api/hospital/:id  (full hospital profile, specialties directory, doctors & verified reviews)
const getHospitalById = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ success: false, message: 'Invalid hospital' })
        }

        const hospital = await hospitalModel.findById(req.params.id)

        if (!hospital) {
            return res.status(404).json({ success: false, message: 'Hospital not found' })
        }

        const doctors = await doctorModel
            .find({ hospitalId: hospital._id, available: true, ...approvedDoctorFilter })
            .populate('hospitalId', hospitalFields)

        const reliabilityMap = await getReliabilityMap(doctors.map(doctor => doctor._id))
        const formattedDoctors = doctors.map(doctor => toDoctorResponse(doctor, reliabilityMap))

        // Build verified department/specialty breakdown strictly from hospital + doctor DB records
        const specialtyMap = new Map()
        const listedDepartments = Array.isArray(hospital.availableSpecialties)
            ? hospital.availableSpecialties
            : []

        listedDepartments.forEach((dept) => {
            const norm = normalizeSpecialtyName(dept)
            if (norm && !specialtyMap.has(norm)) {
                specialtyMap.set(norm, [])
            }
        })

        formattedDoctors.forEach((doc) => {
            const norm = normalizeSpecialtyName(doc.speciality)
            if (!norm) return
            if (!specialtyMap.has(norm)) specialtyMap.set(norm, [])
            specialtyMap.get(norm).push(doc)
        })

        const specialtiesDirectory = [...specialtyMap.entries()]
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([specialty, specDoctors]) => ({
                specialty,
                doctorCount: specDoctors.length,
                doctors: specDoctors
            }))

        const hospitalObj = hospital.toObject()
        const { reviews, averageRating, reviewCount } = computeReviewSummary(hospitalObj.reviews)

        const effectiveBookingAvailable = Boolean(hospitalObj.appointmentBookingAvailable || formattedDoctors.length > 0)
        const consultationAvailability =
            formattedDoctors.length > 0
                ? 'accepting'
                : hospitalObj.consultationAvailability || 'not_accepting_online'

        res.json({
            success: true,
            hospital: {
                ...hospitalObj,
                doctorCount: formattedDoctors.length,
                availableSpecialties: specialtiesDirectory.map(s => s.specialty),
                appointmentBookingAvailable: effectiveBookingAvailable,
                consultationAvailability,
                consultationAvailabilityLabel:
                    BOOKING_AVAILABILITY_LABELS[consultationAvailability] ||
                    BOOKING_AVAILABILITY_LABELS.unconfirmed,
                averageRating,
                reviewCount
            },
            doctors: formattedDoctors,
            specialtiesDirectory,
            reviews
        })
    } catch (error) {
        console.error('Get hospital by id error:', error)
        res.status(500).json({ success: false, message: 'Unable to load hospital' })
    }
}

// PATIENT: POST /api/hospital/:id/reviews
// Authenticated patients can rate and review a hospital; verifiedVisit reflects whether they had a Completed appointment there.
const addHospitalReview = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ success: false, message: 'Invalid hospital' })
        }

        const rating = Number(req.body?.rating)
        const comment = String(req.body?.comment || '').trim()

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({ success: false, message: 'Please provide a rating from 1 to 5 stars' })
        }

        if (comment.length > 600) {
            return res.status(400).json({ success: false, message: 'Review comment cannot exceed 600 characters' })
        }

        const hospital = await hospitalModel.findById(req.params.id)
        if (!hospital) {
            return res.status(404).json({ success: false, message: 'Hospital not found' })
        }

        const hospitalDoctorIds = await doctorModel
            .find({ hospitalId: hospital._id })
            .distinct('_id')

        const hasCompletedVisit = hospitalDoctorIds.length > 0
            ? Boolean(
                await appointmentModel.exists({
                    userId: req.userId,
                    doctorId: { $in: hospitalDoctorIds },
                    status: 'Completed'
                })
            )
            : false

        const patient = await userModel.findById(req.userId).select('name')
        const existingIndex = (hospital.reviews || []).findIndex(
            r => String(r.userId) === String(req.userId)
        )

        const reviewEntry = {
            userId: req.userId,
            patientName: patient?.name || 'Patient',
            rating,
            comment,
            verifiedVisit: hasCompletedVisit
        }

        if (existingIndex >= 0) {
            hospital.reviews[existingIndex].rating = rating
            hospital.reviews[existingIndex].comment = comment
            hospital.reviews[existingIndex].verifiedVisit = hasCompletedVisit
        } else {
            hospital.reviews.push(reviewEntry)
        }

        await hospital.save()

        const summary = computeReviewSummary(hospital.toObject().reviews)

        res.status(201).json({
            success: true,
            message: existingIndex >= 0 ? 'Your hospital review has been updated.' : 'Thank you for submitting your review.',
            reviews: summary.reviews,
            averageRating: summary.averageRating,
            reviewCount: summary.reviewCount
        })
    } catch (error) {
        console.error('Add hospital review error:', error)
        res.status(500).json({ success: false, message: 'Unable to save review' })
    }
}

// ADMIN: POST /api/hospital (or /api/admin/hospitals)
const addHospital = async (req, res) => {
    try {
        const fields = readHospitalFields(req.body)
        const validationError = validateHospitalFields(fields, { requireName: true })
        if (validationError) {
            return res.status(400).json({ success: false, message: validationError })
        }

        const verificationStatus = fields.verificationStatus || 'Verified'

        const hospital = await hospitalModel.create({
            ...fields,
            name: String(fields.name).trim(),
            verificationStatus,
            verified: verificationStatus === 'Verified',
            lastVerifiedDate: verificationStatus === 'Verified' ? new Date() : null
        })

        await logAudit({
            actorId: req.adminId,
            action: 'hospital.created',
            targetType: 'hospital',
            targetId: hospital._id,
            targetName: hospital.name,
            summary: `Added hospital "${hospital.name}" (${hospital.city || 'India'}, ${hospital.state || ''})`,
            details: { type: hospital.type, verificationStatus: hospital.verificationStatus }
        })

        res.status(201).json({ success: true, message: 'Hospital added', hospital })
    } catch (error) {
        console.error('Add hospital error:', error)
        res.status(500).json({ success: false, message: 'Unable to add hospital' })
    }
}

const createHospital = addHospital

// ADMIN: PUT/PATCH /api/hospital/:id (or /api/admin/hospitals/:id)
const updateHospital = async (req, res) => {
    try {
        if (!isValidId(req.params?.id)) {
            return res.status(400).json({ success: false, message: 'Invalid hospital' })
        }

        const fields = readHospitalFields(req.body)
        const validationError = validateHospitalFields(fields, { requireName: false })
        if (validationError) {
            return res.status(400).json({ success: false, message: validationError })
        }

        const hospital = await hospitalModel.findById(req.params.id)
        if (!hospital) {
            return res.status(404).json({ success: false, message: 'Hospital not found' })
        }

        const changes = []
        const now = new Date()
        Object.keys(fields).forEach((key) => {
            if (JSON.stringify(hospital[key]) !== JSON.stringify(fields[key])) {
                changes.push({
                    field: key,
                    oldValue: hospital[key] || null,
                    newValue: fields[key],
                    source: hospital.sourceName || 'admin_manual_edit',
                    sourceUrl: hospital.sourceUrl || '',
                    updatedBy: 'admin',
                    updatedAt: now
                })
                hospital[key] = fields[key]
            }
        })

        if (!Array.isArray(hospital.updateHistory)) hospital.updateHistory = []
        if (changes.length > 0) {
            hospital.updateHistory.push(...changes)
        }

        if (req.body?.verified !== undefined && fields.verificationStatus === undefined) {
            hospital.verified = Boolean(req.body.verified)
            hospital.verificationStatus = hospital.verified ? 'Verified' : 'Pending Verification'
        }

        if (
            hospital.verificationStatus === 'Verified' &&
            (fields.verificationStatus === 'Verified' || req.body?.verified === true)
        ) {
            hospital.lastVerifiedDate = new Date()
        }

        await hospital.save()

        await logAudit({
            actorId: req.adminId,
            action: 'hospital.updated',
            targetType: 'hospital',
            targetId: hospital._id,
            targetName: hospital.name,
            summary: `Updated hospital "${hospital.name}"`,
            details: {
                state: hospital.state,
                city: hospital.city,
                verificationStatus: hospital.verificationStatus
            }
        })

        res.json({ success: true, message: 'Hospital updated', hospital })
    } catch (error) {
        console.error('Update hospital error:', error)
        res.status(500).json({ success: false, message: 'Unable to update hospital' })
    }
}

// ADMIN: DELETE /api/hospital/:id?soft=true (or /api/admin/hospitals/:id?soft=true)
const deleteHospital = async (req, res) => {
    try {
        if (!isValidId(req.params?.id)) {
            return res.status(400).json({ success: false, message: 'Invalid hospital' })
        }

        if (req.query?.soft === 'true') {
            const hospital = await hospitalModel.findById(req.params.id)
            if (!hospital) {
                return res.status(404).json({ success: false, message: 'Hospital not found' })
            }
            hospital.verificationStatus = 'Inactive'
            hospital.verified = false
            await hospital.save()

            await logAudit({
                actorId: req.adminId,
                action: 'hospital.deactivated',
                targetType: 'hospital',
                targetId: hospital._id,
                targetName: hospital.name,
                summary: `Deactivated hospital "${hospital.name}"`
            })

            return res.json({ success: true, message: 'Hospital deactivated' })
        }

        const doctorCount = await doctorModel.countDocuments({ hospitalId: req.params.id })
        if (doctorCount > 0) {
            return res.status(409).json({
                success: false,
                message: `${doctorCount} doctor(s) work here. Move or remove them first, or deactivate the hospital.`
            })
        }

        const hospital = await hospitalModel.findByIdAndDelete(req.params.id)
        if (!hospital) {
            return res.status(404).json({ success: false, message: 'Hospital not found' })
        }

        await logAudit({
            actorId: req.adminId,
            action: 'hospital.deleted',
            targetType: 'hospital',
            targetId: hospital._id,
            targetName: hospital.name,
            summary: `Deleted hospital "${hospital.name}"`
        })

        res.json({ success: true, message: 'Hospital removed' })
    } catch (error) {
        console.error('Delete hospital error:', error)
        res.status(500).json({ success: false, message: 'Unable to remove hospital' })
    }
}

// Helper to capitalize Indian administrative and locality names cleanly
const formatIndianPlaceName = (str) => {
    if (!str || typeof str !== 'string') return ''
    return str
        .trim()
        .split(/\s+/)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ')
}

// PUBLIC: GET /api/hospital/reverse-geocode?lat=...&lng=...
const reverseGeocodeLocation = async (req, res) => {
    try {
        const { lat, lng } = req.query
        if (!isValidCoordinates(lat, lng)) {
            return res.status(400).json({ success: false, message: 'Invalid latitude or longitude coordinates' })
        }

        const numLat = Number(lat)
        const numLng = Number(lng)

        let resolved = null

        // -------------------------------------------------------------
        // Tier 1: OpenStreetMap Nominatim with high zoom (zoom 18)
        // -------------------------------------------------------------
        try {
            const controller = new AbortController()
            const timer = setTimeout(() => controller.abort(), 4500)
            const resp = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${numLat}&lon=${numLng}&zoom=18&addressdetails=1`,
                {
                    headers: { 'User-Agent': 'PrescriptoHealthApp/2.5 (health-services@prescripto.org)' },
                    signal: controller.signal
                }
            )
            clearTimeout(timer)
            if (resp.ok) {
                const data = await resp.json()
                const addr = data.address || {}
                const state = formatIndianPlaceName(addr.state || '')
                const rawDistrict = addr.state_district || addr.county || addr.district || ''
                const district = formatIndianPlaceName(rawDistrict.replace(/\s+district$/i, ''))

                // Discriminate city, town, village, hamlet
                const city = formatIndianPlaceName(addr.city || addr.municipality || '')
                const town = formatIndianPlaceName(addr.town || '')
                const hamlet = formatIndianPlaceName(addr.hamlet || '')
                const village = formatIndianPlaceName(addr.village || addr.hamlet || addr.suburb || addr.neighbourhood || '')
                const pinCode = String(addr.postcode || '').trim()

                // Ground truth locality & settlement
                const locality = hamlet || village || town || city || district || ''
                const settlement = city || town || village || hamlet || locality
                const formattedAddress = data.display_name || [locality, district, state].filter(Boolean).join(', ')

                if (state || district || settlement) {
                    resolved = {
                        country: formatIndianPlaceName(addr.country || 'India'),
                        state,
                        district,
                        city: settlement,
                        town,
                        village: village || hamlet,
                        locality,
                        pinCode: /^\d{6}$/.test(pinCode) ? pinCode : '',
                        formattedAddress,
                        displayName: [locality || settlement, district, state].filter(Boolean).join(', ') || formattedAddress,
                        lat: numLat,
                        lng: numLng,
                        source: 'nominatim'
                    }
                }
            }
        } catch {
            // Non-blocking, fallback to BigDataCloud
        }

        // -------------------------------------------------------------
        // Tier 2: BigDataCloud Reverse Geocoding Client API
        // Fast, accurate for India, returns comprehensive admin hierarchy
        // -------------------------------------------------------------
        if (!resolved) {
            try {
                const controller = new AbortController()
                const timer = setTimeout(() => controller.abort(), 4500)
                const resp = await fetch(
                    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${numLat}&longitude=${numLng}&localityLanguage=en`,
                    { signal: controller.signal }
                )
                clearTimeout(timer)
                if (resp.ok) {
                    const data = await resp.json()
                    const state = formatIndianPlaceName(data.principalSubdivision || '')
                    let district = ''
                    let city = formatIndianPlaceName(data.city || '')
                    const locality = formatIndianPlaceName(data.locality || '')
                    const pinCode = String(data.postcode || '').trim()

                    if (Array.isArray(data.localityInfo?.administrative)) {
                        // In Indian admin hierarchy: adminLevel 5 or order 9 represents District
                        const distEntry = data.localityInfo.administrative.find(
                            item => (item.adminLevel === 5 || item.order === 9 || /district/i.test(item.description || '') || /district/i.test(item.name || '')) && item.name
                        )
                        if (distEntry) {
                            district = formatIndianPlaceName(distEntry.name.replace(/\s+district$/i, ''))
                        }
                    }

                    if (state || district || city || locality) {
                        const cleanCity = city || locality
                        const formattedAddress = [locality, cleanCity !== locality ? cleanCity : '', district, state].filter(Boolean).join(', ')

                        resolved = {
                            country: formatIndianPlaceName(data.countryName || 'India'),
                            state,
                            district: district || (city && city !== locality ? city : ''),
                            city: cleanCity,
                            town: '',
                            village: locality && locality !== city ? locality : '',
                            locality: locality || cleanCity,
                            pinCode: /^\d{6}$/.test(pinCode) ? pinCode : '',
                            formattedAddress,
                            displayName: [locality || cleanCity, district, state].filter(Boolean).join(', ') || formattedAddress,
                            lat: numLat,
                            lng: numLng,
                            source: 'bigdatacloud'
                        }
                    }
                }
            } catch {
                // Non-blocking fallback to Tier 3
            }
        }

        // -------------------------------------------------------------
        // Tier 3: High-Confidence Geographic Boundary Fallback (NO FAKE CITY)
        // If external reverse geocoding is unavailable (e.g. offline, rate-limited),
        // we DO NOT substitute a fake city or PIN code from distant centroids.
        // If coordinates match a known district within 50km, we identify the state/district.
        // Otherwise, return pure exact coordinates without fabricating any city or PIN code.
        // -------------------------------------------------------------
        if (!resolved) {
            let closest = null
            let minDistance = Infinity

            for (const item of INDIA_LOCATION_CENTROIDS) {
                const dist = haversineDistanceKm(numLat, numLng, item.lat, item.lng)
                if (dist !== null && dist < minDistance) {
                    minDistance = dist
                    closest = item
                }
            }

            if (closest && minDistance <= 50) {
                const isExactSpot = minDistance <= 5
                const placeCity = isExactSpot ? formatIndianPlaceName(closest.city) : ''
                resolved = {
                    country: 'India',
                    state: formatIndianPlaceName(closest.state),
                    district: formatIndianPlaceName(closest.district),
                    city: placeCity,
                    town: '',
                    village: placeCity,
                    locality: placeCity || formatIndianPlaceName(closest.district),
                    pinCode: '', // Do NOT invent PIN code
                    formattedAddress: [placeCity, formatIndianPlaceName(closest.district), formatIndianPlaceName(closest.state)].filter(Boolean).join(', '),
                    displayName: [placeCity, formatIndianPlaceName(closest.district), formatIndianPlaceName(closest.state)].filter(Boolean).join(', '),
                    lat: numLat,
                    lng: numLng,
                    distanceKm: Number(minDistance.toFixed(2)),
                    source: 'regional-district-proximity'
                }
            }
        }

        // Final graceful fallback: return exact coordinates without fake data
        if (!resolved) {
            return res.json({
                success: true,
                country: 'India',
                state: '',
                district: '',
                city: '',
                town: '',
                village: '',
                pinCode: '',
                formattedAddress: `${numLat.toFixed(5)}, ${numLng.toFixed(5)}`,
                displayName: `${numLat.toFixed(5)}, ${numLng.toFixed(5)}`,
                lat: numLat,
                lng: numLng,
                source: 'exact-coordinates-only'
            })
        }

        return res.json({
            success: true,
            ...resolved
        })
    } catch (err) {
        console.error('Reverse geocode error:', err.message)
        res.status(500).json({ success: false, message: 'Failed to reverse geocode coordinates' })
    }
}

// PUBLIC: GET /api/hospital/live-sync?lat=...&lng=...&radiusKm=...
const syncLiveOsmHealthcare = async (req, res) => {
    try {
        const { lat, lng, radiusKm = 25, city, district, state } = req.query
        if (!isValidCoordinates(lat, lng)) {
            return res.status(400).json({ success: false, message: 'Valid coordinates required for live OSM sync' })
        }

        const facilities = await fetchLiveHealthcareByRadius(lat, lng, radiusKm, { city, district, state })
        const saved = await upsertOsmFacilities(facilities)

        res.json({
            success: true,
            fetched: facilities.length,
            saved,
            message: `Discovered and synchronized ${saved} live healthcare facility records from OpenStreetMap.`
        })
    } catch (err) {
        console.error('Live OSM sync error:', err.message)
        res.status(500).json({ success: false, message: 'Live healthcare synchronization failed' })
    }
}

// ADMIN: GET /api/hospital/completeness-stats (or /api/admin/hospitals/completeness-stats)
const getHospitalCompletenessStats = async (req, res) => {
    try {
        const total = await hospitalModel.countDocuments()
        const verified = await hospitalModel.countDocuments({ verificationStatus: 'Verified' })
        const partiallyVerified = await hospitalModel.countDocuments({ verificationStatus: 'Partially Verified' })
        const pendingVerification = await hospitalModel.countDocuments({
            verificationStatus: { $in: ['Pending Verification', 'Information Unconfirmed', 'Information Not Available', null] }
        })
        const conflicting = await hospitalModel.countDocuments({ conflictFlag: true })
        const missingPhone = await hospitalModel.countDocuments({
            $or: [{ phone: '' }, { phone: null }, { missingFields: 'phone' }]
        })
        const missingWebsite = await hospitalModel.countDocuments({
            $or: [{ website: '' }, { website: null }, { missingFields: 'website' }]
        })
        const missingOpd = await hospitalModel.countDocuments({
            $or: [{ opdTimings: '' }, { opdTimings: null }, { missingFields: 'opdTimings' }]
        })

        const avgScoreAgg = await hospitalModel.aggregate([
            { $group: { _id: null, avgScore: { $avg: '$completenessScore' } } }
        ])
        const avgScore = avgScoreAgg.length > 0 ? Math.round(avgScoreAgg[0].avgScore || 0) : 0

        res.json({
            success: true,
            stats: {
                total,
                verified,
                partiallyVerified,
                pendingVerification,
                conflicting,
                missingPhone,
                missingWebsite,
                missingOpd,
                avgCompletenessScore: avgScore
            }
        })
    } catch (error) {
        console.error('getHospitalCompletenessStats error:', error)
        res.status(500).json({ success: false, message: 'Unable to compute completeness statistics' })
    }
}

// ADMIN: POST /api/hospital/:id/sync (or /api/admin/hospitals/:id/sync)
const syncHospitalData = async (req, res) => {
    try {
        const { id } = req.params
        if (!isValidId(id)) return res.status(400).json({ success: false, message: 'Invalid hospital ID' })
        const hospital = await hospitalModel.findById(id)
        if (!hospital) return res.status(404).json({ success: false, message: 'Hospital not found' })

        const result = await enrichHospitalDoc(hospital, { force: true, source: 'admin_manual_sync' })
        res.json({ success: true, message: 'Hospital synchronized with official online sources', result, hospital })
    } catch (error) {
        console.error('syncHospitalData error:', error)
        res.status(500).json({ success: false, message: 'Failed to synchronize hospital data' })
    }
}

// ADMIN: POST /api/hospital/bulk-enrich (or /api/admin/hospitals/bulk-enrich)
const bulkEnrichHospitalsEndpoint = async (req, res) => {
    try {
        const { state, district, onlyUnverified, limit, force } = req.body || {}
        const report = await bulkEnrichAllHospitals({ state, district, onlyUnverified, limit, force })
        res.json({
            success: true,
            message: `Enriched ${report.totalHospitalsSuccessfullyEnriched} of ${report.totalHospitalsChecked} hospitals`,
            report
        })
    } catch (error) {
        console.error('bulkEnrichHospitalsEndpoint error:', error)
        res.status(500).json({ success: false, message: 'Bulk hospital data enrichment failed' })
    }
}

// ADMIN: POST /api/hospital/:id/resolve-conflict (or /api/admin/hospitals/:id/resolve-conflict)
const resolveHospitalConflictEndpoint = async (req, res) => {
    try {
        const { id } = req.params
        const { conflictIndex = 0, resolution = 'approve_proposed', approvedValue } = req.body || {}
        if (!isValidId(id)) return res.status(400).json({ success: false, message: 'Invalid hospital ID' })
        const updated = await resolveHospitalConflict(id, conflictIndex, resolution, approvedValue)
        res.json({ success: true, message: 'Conflict resolved', hospital: updated })
    } catch (error) {
        console.error('resolveHospitalConflictEndpoint error:', error)
        res.status(500).json({ success: false, message: error.message || 'Failed to resolve conflict' })
    }
}

export {
    getHospitalFilters,
    listHospitals,
    getHospitals,
    getMapHospitals,
    getHospitalById,
    addHospitalReview,
    addHospital,
    createHospital,
    updateHospital,
    deleteHospital,
    reverseGeocodeLocation,
    syncLiveOsmHealthcare,
    getHospitalCompletenessStats,
    syncHospitalData,
    bulkEnrichHospitalsEndpoint,
    resolveHospitalConflictEndpoint
}
