import doctorModel from '../models/doctorModel.js'
import hospitalModel from '../models/hospitalModel.js'
import doctorClaimModel from '../models/doctorClaimModel.js'
import { syncExternalDoctors } from '../services/externalDoctorSyncService.js'
import bcrypt from 'bcryptjs'
import generateToken from '../utils/generateToken.js'
import {
    cleanEmail,
    isValidEmail,
    isValidPassword,
    isValidPhone,
    isValidId
} from '../utils/validators.js'
import { isValidDate, isValidTime, timeToMinutes, getDayOfWeek, getNow, addDays } from '../utils/clinicTime.js'
import { checkBookingDate, generateSlots, defaultAvailability } from '../utils/slots.js'
import { getBookedTimes } from '../utils/appointmentActions.js'
import { notifyAdmins } from '../utils/notify.js'
import {
    approvedDoctorFilter,
    hospitalFields,
    getReliabilityMap,
    toDoctorResponse,
    resolveDoctorBookingStatus
} from '../utils/doctorHelpers.js'
import {
    ALLOWED_SLOT_DURATIONS,
    HOSPITAL_TYPES,
    MAX_BOOKING_DAYS,
    BOOKING_AVAILABILITY_LABELS,
    BOOKING_AVAILABILITY_STATES,
    normalizeSpecialtyName
} from '../utils/constants.js'
import {
    isValidCoordinates,
    toGeoPoint,
    haversineDistanceKm,
    resolveIndiaLocationQuery,
    parseExperienceYears,
    buildCitySearchRegex
} from '../utils/geoHelpers.js'
import { escapeRegex } from '../utils/pagination.js'

// Build specialty regex matching both normalized name and legacy variants (e.g. Pediatrician / Pediatricians)
const buildSpecialtyRegex = (input) => {
    const normalized = normalizeSpecialtyName(input)
    const raw = String(input || '').trim().replace(/s$/i, '')
    const normStem = normalized.replace(/s$/i, '')
    const candidates = [...new Set([raw, normStem].filter(Boolean))].map(escapeRegex)
    return new RegExp(`^(${candidates.join('|')})s?$`, 'i')
}

// Compute the earliest upcoming open slot for a doctor across the next `daysAhead` clinic days
const findNextAvailableSlot = async (doctor, daysAhead = 7) => {
    if (!doctor.available || doctor.bookingStatus === 'temporarily_unavailable' || doctor.bookingStatus === 'not_accepting_online') {
        return null
    }
    const today = getNow().date
    for (let i = 0; i < daysAhead; i++) {
        const dateStr = addDays(today, i)
        const bookedTimes = await getBookedTimes(doctor._id, dateStr)
        const slots = generateSlots(doctor, dateStr, bookedTimes)
        const firstOpen = slots.find(s => s.available)
        if (firstOpen) {
            return { date: dateStr, time: firstOpen.time }
        }
    }
    return null
}

// ---------------------------------------------------------------
// PUBLIC: anyone can see approved doctors
// ---------------------------------------------------------------

const getDoctors = async (req, res) => {
    try {
        const {
            search,
            speciality,
            specialty,
            hospitalId,
            city,
            state,
            district,
            pinCode,
            bookingStatus,
            lat,
            lng,
            radiusKm = '50',
            page = 1,
            limit = 50,
            sortBy = 'nearest'
        } = req.query || {}

        const specFilter = speciality || specialty
        const consultationMode = req.query?.consultationMode || req.query?.mode || req.query?.consultationType
        const requestedCategory = req.query?.profileCategory

        let baseFilter = {}
        if (consultationMode === 'online' || consultationMode === 'offline' || requestedCategory === 'prescripto_registered') {
            baseFilter = { available: true, ...approvedDoctorFilter }
        } else if (requestedCategory === 'external_discovered') {
            baseFilter = { profileCategory: 'external_discovered', hasJoinedPrescripto: false }
        } else {
            // 'all' in All Doctors discovery: show approved Prescripto doctors + discovered external profiles
            baseFilter = {
                $or: [
                    { available: true, ...approvedDoctorFilter },
                    { profileCategory: 'external_discovered', hasJoinedPrescripto: false }
                ]
            }
        }

        if (specFilter && String(specFilter).trim()) {
            baseFilter.speciality = buildSpecialtyRegex(specFilter)
        }

        if (req.query?.qualification && String(req.query.qualification).trim()) {
            baseFilter.degree = new RegExp(escapeRegex(String(req.query.qualification).trim()), 'i')
        }

        if (req.query?.registrationNumber && String(req.query.registrationNumber).trim()) {
            baseFilter.registrationNumber = new RegExp(escapeRegex(String(req.query.registrationNumber).trim()), 'i')
        }

        if (hospitalId && isValidId(String(hospitalId))) {
            baseFilter.hospitalId = String(hospitalId)
        }

        if (bookingStatus && String(bookingStatus).trim()) {
            baseFilter.bookingStatus = String(bookingStatus).trim()
        }
        if (consultationMode === 'online') {
            baseFilter['consultationModes.online.enabled'] = true
            baseFilter['consultationModes.online.approvalStatus'] = 'approved'

            const onlineNowRequested = req.query?.onlineNow === 'true' || req.query?.liveStatus === 'online_now'
            const availableTodayRequested = req.query?.availableToday === 'true'

            if (onlineNowRequested) {
                baseFilter.$or = [
                    { liveAvailabilityStatus: 'online_now' },
                    {
                        'consultationModes.online.instantConsultationEnabled': true,
                        liveAvailabilityStatus: { $ne: 'offline' }
                    }
                ]
            } else if (availableTodayRequested) {
                baseFilter.$or = [
                    { liveAvailabilityStatus: { $in: ['online_now', 'available_today', 'accepting'] } },
                    { 'consultationModes.online.instantConsultationEnabled': true },
                    { 'consultationModes.online.availableDays': { $exists: true, $not: { $size: 0 } } }
                ]
            }

            if (req.query?.serviceType) {
                baseFilter.serviceType = req.query.serviceType
            }

            if (req.query?.language && String(req.query.language).trim()) {
                baseFilter.languages = new RegExp(escapeRegex(String(req.query.language).trim()), 'i')
            }

            if (req.query?.qualification && String(req.query.qualification).trim()) {
                baseFilter.degree = new RegExp(escapeRegex(String(req.query.qualification).trim()), 'i')
            }

            const minF = Number(req.query?.minFee)
            const maxF = Number(req.query?.maxFee)
            if ((!isNaN(minF) && minF > 0) || (!isNaN(maxF) && maxF > 0)) {
                const feeCondition = {}
                if (!isNaN(minF) && minF > 0) feeCondition.$gte = minF
                if (!isNaN(maxF) && maxF > 0) feeCondition.$lte = maxF
                baseFilter.$or = [
                    { 'consultationModes.online.fee': feeCondition },
                    { 'consultationModes.online.fee': { $exists: false }, fees: feeCondition }
                ]
            }
        } else if (consultationMode === 'offline') {
            baseFilter['consultationModes.offline.enabled'] = { $ne: false }
        }

        // Determine reference coordinates for accurate distance calculation
        const userCoordsProvided = isValidCoordinates(lat, lng)
        const manualResolved = !userCoordsProvided
            ? resolveIndiaLocationQuery({ city, district, state, pinCode })
            : null

        const refCoords = userCoordsProvided
            ? { lat: Number(lat), lng: Number(lng), source: 'device' }
            : manualResolved
                ? { lat: manualResolved.lat, lng: manualResolved.lng, source: 'location-lookup', matchedLabel: manualResolved.matchedLabel }
                : null

        const parsedRadius = Math.min(Math.max(Number(radiusKm) || 50, 2), 250)

        // Tiered doctor candidate collection
        const exactDocs = []
        const nearbyDocs = []
        const districtDocs = []
        const stateDocs = []
        const seenDocIds = new Set()

        // Helper to push with tier
        const addDoctorToTier = (doc, tier) => {
            const idStr = String(doc._id)
            if (!seenDocIds.has(idStr)) {
                seenDocIds.add(idStr)
                doc.matchTier = tier
                if (tier === 'exact') exactDocs.push(doc)
                else if (tier === 'nearby') nearbyDocs.push(doc)
                else if (tier === 'district') districtDocs.push(doc)
                else stateDocs.push(doc)
            }
        }

        if (consultationMode === 'online') {
            // Online video consultations are nationwide telemedicine appointments.
            const onlineNationwideDocs = await doctorModel
                .find(baseFilter)
                .populate('hospitalId', hospitalFields)
            onlineNationwideDocs.forEach(doc => addDoctorToTier(doc, 'exact'))
        } else {
            // 1. TIER 1: EXACT MATCH (PIN Code or City)
            const exactConditions = []
            if (pinCode && String(pinCode).trim()) {
                const pinRegex = new RegExp(`^${escapeRegex(String(pinCode).trim())}`, 'i')
                const pinHospIds = await hospitalModel.find({ verified: true, pinCode: pinRegex }).distinct('_id')
                exactConditions.push({
                    $or: [{ pinCode: pinRegex }, { hospitalId: { $in: pinHospIds } }]
                })
            } else if (city && String(city).trim()) {
                const cityRegex = buildCitySearchRegex(String(city).trim())
                if (cityRegex) {
                    const cityHospIds = await hospitalModel
                        .find({
                            verified: true,
                            $or: [
                                { city: cityRegex },
                                { district: cityRegex },
                                { line1: cityRegex },
                                { address: cityRegex }
                            ]
                        })
                        .distinct('_id')
                    exactConditions.push({
                        $or: [
                            { city: cityRegex },
                            { district: cityRegex },
                            { clinicAddress: cityRegex },
                            { address: cityRegex },
                            { hospitalId: { $in: cityHospIds } }
                        ]
                    })
                }
            } else if (district && String(district).trim() && district !== 'All') {
                const distRegex = buildCitySearchRegex(String(district).trim())
                if (distRegex) {
                    const distHospIds = await hospitalModel
                        .find({ verified: true, $or: [{ district: distRegex }, { city: distRegex }] })
                        .distinct('_id')
                    exactConditions.push({
                        $or: [{ district: distRegex }, { city: distRegex }, { hospitalId: { $in: distHospIds } }]
                    })
                }
            } else if (state && String(state).trim() && state !== 'All') {
                const stateRegex = new RegExp(`^${escapeRegex(String(state).trim())}$`, 'i')
                const stateHospIds = await hospitalModel.find({ verified: true, state: stateRegex }).distinct('_id')
                exactConditions.push({
                    $or: [{ state: stateRegex }, { hospitalId: { $in: stateHospIds } }]
                })
            }

            if (exactConditions.length > 0) {
                const exactFilter = { ...baseFilter, $and: exactConditions }
                const foundExact = await doctorModel.find(exactFilter).populate('hospitalId', hospitalFields)
                foundExact.forEach(doc => addDoctorToTier(doc, 'exact'))
            }

            // 2. TIER 2: NEARBY GEOSPATIAL PROXIMITY (within radiusKm of refCoords)
            if (refCoords && (userCoordsProvided || exactDocs.length < 10)) {
                try {
                    // GeoNear query on doctors
                    const geoRows = await doctorModel.aggregate([
                        {
                            $geoNear: {
                                near: { type: 'Point', coordinates: [refCoords.lng, refCoords.lat] },
                                distanceField: 'distanceMeters',
                                maxDistance: parsedRadius * 1000,
                                spherical: true,
                                query: baseFilter
                            }
                        }
                    ])
                    const geoIds = geoRows.map(r => r._id).filter(id => !seenDocIds.has(String(id)))
                    if (geoIds.length > 0) {
                        const foundNearby = await doctorModel.find({ _id: { $in: geoIds } }).populate('hospitalId', hospitalFields)
                        foundNearby.forEach(doc => addDoctorToTier(doc, 'nearby'))
                    }

                    // Nearby hospital affiliations
                    const nearbyHospitals = await hospitalModel
                        .find({
                            verified: true,
                            location: {
                                $near: {
                                    $geometry: { type: 'Point', coordinates: [refCoords.lng, refCoords.lat] },
                                    $maxDistance: parsedRadius * 1000
                                }
                            }
                        })
                        .select('_id')
                    const nearHospIds = nearbyHospitals.map(h => h._id)
                    if (nearHospIds.length > 0) {
                        const hospDocs = await doctorModel
                            .find({ ...baseFilter, hospitalId: { $in: nearHospIds }, _id: { $nin: [...seenDocIds] } })
                            .populate('hospitalId', hospitalFields)
                        hospDocs.forEach(doc => addDoctorToTier(doc, 'nearby'))
                    }
                } catch (geoErr) {
                    console.warn('[GetDoctors] GeoNear lookup warning:', geoErr.message)
                }
            }

            // 3. TIER 3: DISTRICT EXPANSION (if sparse & district known)
            const targetDistrict = district && district !== 'All' ? district : manualResolved?.district
            if (targetDistrict && seenDocIds.size < 6) {
                const distRegex = buildCitySearchRegex(String(targetDistrict).trim())
                if (distRegex) {
                    const distHospIds = await hospitalModel
                        .find({ verified: true, $or: [{ district: distRegex }, { city: distRegex }] })
                        .distinct('_id')
                    const foundDist = await doctorModel
                        .find({
                            ...baseFilter,
                            _id: { $nin: [...seenDocIds] },
                            $or: [{ district: distRegex }, { city: distRegex }, { hospitalId: { $in: distHospIds } }]
                        })
                        .populate('hospitalId', hospitalFields)
                    foundDist.forEach(doc => addDoctorToTier(doc, 'district'))
                }
            }

            // 4. TIER 4: STATE EXPANSION (if sparse & state known)
            const targetState = state && state !== 'All' ? state : manualResolved?.state
            if (targetState && seenDocIds.size < 4) {
                const stateRegex = new RegExp(`^${escapeRegex(String(targetState).trim())}$`, 'i')
                const stateHospIds = await hospitalModel.find({ verified: true, state: stateRegex }).distinct('_id')
                const foundState = await doctorModel
                    .find({
                        ...baseFilter,
                        _id: { $nin: [...seenDocIds] },
                        $or: [{ state: stateRegex }, { hospitalId: { $in: stateHospIds } }]
                    })
                    .populate('hospitalId', hospitalFields)
                foundState.forEach(doc => addDoctorToTier(doc, 'state'))
            }

            if (!pinCode && !city && !district && (!state || state === 'All') && !refCoords) {
                const allDocs = await doctorModel.find(baseFilter).populate('hospitalId', hospitalFields)
                allDocs.forEach(doc => addDoctorToTier(doc, 'exact'))
            }
        }

        // Combine candidates
        let allDoctors = [...exactDocs, ...nearbyDocs, ...districtDocs, ...stateDocs]

        // Keyword Search Filter across all fields
        if (search && String(search).trim()) {
            const q = String(search).trim().toLowerCase()
            allDoctors = allDoctors.filter(doc => {
                const docName = (doc.name || '').toLowerCase()
                const docSpec = (doc.speciality || '').toLowerCase()
                const docDeg = (doc.degree || '').toLowerCase()
                const docLang = (Array.isArray(doc.languages) ? doc.languages.join(' ') : '').toLowerCase()
                const hospName = (doc.hospitalId?.name || '').toLowerCase()
                const docCity = (doc.city || doc.hospitalId?.city || '').toLowerCase()
                const docState = (doc.state || doc.hospitalId?.state || '').toLowerCase()
                const docPin = (doc.pinCode || doc.hospitalId?.pinCode || '').toLowerCase()
                const docReg = (doc.registrationNumber || '').toLowerCase()
                const docCouncil = (doc.medicalCouncil || '').toLowerCase()
                const docHpr = (doc.hprId || '').toLowerCase()

                return (
                    docName.includes(q) ||
                    docSpec.includes(q) ||
                    docDeg.includes(q) ||
                    docLang.includes(q) ||
                    hospName.includes(q) ||
                    docCity.includes(q) ||
                    docState.includes(q) ||
                    docPin.includes(q) ||
                    docReg.includes(q) ||
                    docCouncil.includes(q) ||
                    docHpr.includes(q)
                )
            })
        }

        const reliabilityMap = await getReliabilityMap(allDoctors.map(doctor => doctor._id))

        // Enrich with Haversine distance and next slot
        const enriched = await Promise.all(
            allDoctors.map(async (doc) => {
                let distanceKm = null
                let distanceMeters = null
                let formattedDistance = null

                if (refCoords) {
                    const dLat = doc.latitude ?? doc.hospitalId?.latitude
                    const dLng = doc.longitude ?? doc.hospitalId?.longitude
                    const dist = haversineDistanceKm(refCoords.lat, refCoords.lng, dLat, dLng)
                    if (dist !== null) {
                        distanceKm = Number(dist.toFixed(2))
                        distanceMeters = Math.round(dist * 1000)
                        formattedDistance = dist < 1 ? `${distanceMeters} m` : `${distanceKm} km`
                    }
                }

                const formatted = toDoctorResponse(doc, reliabilityMap, {
                    distanceKm,
                    distanceMeters,
                    formattedDistance,
                    matchTier: doc.matchTier || 'exact'
                })

                const isExternal = doc.profileCategory === 'external_discovered' || doc.hasJoinedPrescripto === false
                const nextSlot = isExternal ? null : await findNextAvailableSlot(doc, 7)

                return {
                    ...formatted,
                    nextAvailableSlot: nextSlot,
                    matchTier: doc.matchTier || 'exact',
                    experienceYears: parseExperienceYears(doc.experience, doc.experienceYears)
                }
            })
        )

        // Sort doctors
        enriched.sort((a, b) => {
            if (sortBy === 'availability') {
                const liveOrder = {
                    online_now: 1,
                    available_today: 2,
                    next_available_slot: 3,
                    busy: 4,
                    temporarily_unavailable: 5,
                    offline: 6
                }
                const orderA = liveOrder[a.liveAvailabilityStatus] || 7
                const orderB = liveOrder[b.liveAvailabilityStatus] || 7
                if (orderA !== orderB) return orderA - orderB
            }
            if (sortBy === 'fee_asc' || sortBy === 'fee_low') {
                const feeA = consultationMode === 'online' ? (a.consultationModes?.online?.fee ?? a.fees) : a.fees
                const feeB = consultationMode === 'online' ? (b.consultationModes?.online?.fee ?? b.fees) : b.fees
                return Number(feeA || 0) - Number(feeB || 0)
            }
            if (sortBy === 'fee_desc' || sortBy === 'fee_high') {
                const feeA = consultationMode === 'online' ? (a.consultationModes?.online?.fee ?? a.fees) : a.fees
                const feeB = consultationMode === 'online' ? (b.consultationModes?.online?.fee ?? b.fees) : b.fees
                return Number(feeB || 0) - Number(feeA || 0)
            }
            if (sortBy === 'experience') {
                return (b.experienceYears || 0) - (a.experienceYears || 0)
            }
            if (sortBy === 'rating') {
                const scoreA = a.ratingAverage || a.reliability?.percent || 0
                const scoreB = b.ratingAverage || b.reliability?.percent || 0
                return scoreB - scoreA
            }
            // By proximity if distance is available
            if (a.distanceKm !== null && b.distanceKm !== null) {
                return a.distanceKm - b.distanceKm
            }
            if (a.distanceKm !== null) return -1
            if (b.distanceKm !== null) return 1

            // By match tier priority
            const tierOrder = { exact: 1, nearby: 2, district: 3, state: 4 }
            const tierA = tierOrder[a.matchTier] || 5
            const tierB = tierOrder[b.matchTier] || 5
            if (tierA !== tierB) return tierA - tierB

            return a.name.localeCompare(b.name)
        })

        // Pagination
        const pageNum = Math.max(1, parseInt(page, 10) || 1)
        const limitNum = req.query.limit ? Math.max(1, Math.min(500, parseInt(limit, 10) || 50)) : 200
        const total = enriched.length
        const totalPages = Math.ceil(total / limitNum) || 1
        const startIndex = (pageNum - 1) * limitNum
        const pagedDoctors = enriched.slice(startIndex, startIndex + limitNum)

        const matchTierCounts = {
            exact: exactDocs.length,
            nearby: nearbyDocs.length,
            district: districtDocs.length,
            state: stateDocs.length
        }

        return res.status(200).json({
            success: true,
            doctors: pagedDoctors,
            total,
            page: pageNum,
            limit: limitNum,
            totalPages,
            matchTierCounts,
            locationContext: refCoords
                ? {
                    lat: refCoords.lat,
                    lng: refCoords.lng,
                    mode: refCoords.source,
                    matchedLabel: refCoords.matchedLabel || 'Your selected area'
                }
                : null
        })
    } catch (error) {
        console.error('Get doctors error:', error.message)
        return res.status(500).json({
            success: false,
            message: 'Unable to fetch doctors'
        })
    }
}

// PUBLIC: GET /api/doctor/nearby
// Supports browser geolocation (lat/lng) OR manual city/district/state/pinCode search,
// MongoDB $geoNear distance filtering (2..100 km), and sorting by nearest, experience, fee, rating, earliest_slot.
const getNearbyDoctors = async (req, res) => {
    try {
        const {
            lat,
            lng,
            city,
            district,
            state,
            pinCode,
            radiusKm = '25',
            speciality,
            search,
            sortBy = 'nearest'
        } = req.query || {}

        const parsedRadius = Math.min(Math.max(Number(radiusKm) || 25, 1), 250)
        const baseMatch = { available: true, ...approvedDoctorFilter }

        if (speciality && String(speciality).trim()) {
            baseMatch.speciality = buildSpecialtyRegex(speciality)
        }

        if (search && String(search).trim()) {
            const searchRegex = new RegExp(escapeRegex(String(search).trim()), 'i')
            const searchHospIds = await hospitalModel
                .find({
                    verified: true,
                    $or: [
                        { name: searchRegex },
                        { city: searchRegex },
                        { district: searchRegex },
                        { state: searchRegex },
                        { pinCode: searchRegex }
                    ]
                })
                .distinct('_id')

            baseMatch.$or = [
                { name: searchRegex },
                { speciality: searchRegex },
                { degree: searchRegex },
                { city: searchRegex },
                { state: searchRegex },
                { hospitalId: { $in: searchHospIds } }
            ]
        }

        // Determine coordinate center: user GPS (if passed) OR Indian city/district/PIN centroid
        const userCoordsProvided = isValidCoordinates(lat, lng)
        const manualResolved = !userCoordsProvided
            ? resolveIndiaLocationQuery({ city, district, state, pinCode })
            : null

        const refCoords = userCoordsProvided
            ? { lat: Number(lat), lng: Number(lng), source: 'device' }
            : manualResolved
                ? { lat: manualResolved.lat, lng: manualResolved.lng, source: 'location-lookup', matchedLabel: manualResolved.matchedLabel }
                : null

        let doctorDocs = []
        const distanceById = new Map()

        if (refCoords) {
            // 1. Native MongoDB 2dsphere $geoNear query on doctors
            try {
                const geoRows = await doctorModel.aggregate([
                    {
                        $geoNear: {
                            near: { type: 'Point', coordinates: [refCoords.lng, refCoords.lat] },
                            distanceField: 'distanceMeters',
                            maxDistance: parsedRadius * 1000,
                            spherical: true,
                            query: baseMatch
                        }
                    }
                ])

                const geoIds = geoRows.map(r => r._id)
                if (geoIds.length > 0) {
                    const matchedDocs = await doctorModel
                        .find({ _id: { $in: geoIds } })
                        .populate('hospitalId', hospitalFields)
                    doctorDocs.push(...matchedDocs)
                }
            } catch (geoErr) {
                console.warn('[NearbyDoctors] $geoNear aggregate warning:', geoErr.message)
            }

            // 2. Discover doctors affiliated with hospitals within the search radius
            try {
                const nearbyHospitals = await hospitalModel
                    .find({
                        verified: true,
                        location: {
                            $near: {
                                $geometry: { type: 'Point', coordinates: [refCoords.lng, refCoords.lat] },
                                $maxDistance: parsedRadius * 1000
                            }
                        }
                    })
                    .select('_id latitude longitude city district state name')

                const hospIdsInRadius = nearbyHospitals.map(h => h._id)
                if (hospIdsInRadius.length > 0) {
                    const hospDocs = await doctorModel
                        .find({ ...baseMatch, hospitalId: { $in: hospIdsInRadius } })
                        .populate('hospitalId', hospitalFields)

                    const existingIdSet = new Set(doctorDocs.map(d => String(d._id)))
                    hospDocs.forEach((doc) => {
                        if (!existingIdSet.has(String(doc._id))) {
                            doctorDocs.push(doc)
                            existingIdSet.add(String(doc._id))
                        }
                    })
                }
            } catch (hospGeoErr) {
                console.warn('[NearbyDoctors] Hospital proximity lookup warning:', hospGeoErr.message)
            }

            // 3. If district is specified (or reverse-geocoded from GPS) and city is unselected,
            // also include registered doctors matching this district so GPS in rural/hill regions works
            if (district && String(district).trim() && String(district).trim() !== 'All') {
                const distRegex = buildCitySearchRegex(String(district).trim())
                if (distRegex) {
                    const distHospIds = await hospitalModel
                        .find({ verified: true, $or: [{ district: distRegex }, { city: distRegex }] })
                        .distinct('_id')

                    const distDocs = await doctorModel
                        .find({
                            ...baseMatch,
                            $or: [
                                { district: distRegex },
                                { city: distRegex },
                                { hospitalId: { $in: distHospIds } }
                            ]
                        })
                        .populate('hospitalId', hospitalFields)

                    const existingIdSet = new Set(doctorDocs.map(d => String(d._id)))
                    distDocs.forEach((doc) => {
                        if (!existingIdSet.has(String(doc._id))) {
                            doctorDocs.push(doc)
                            existingIdSet.add(String(doc._id))
                        }
                    })
                }
            }

            // 4. Strict Location & Radius Filtering:
            // Calculate accurate Haversine distance for every candidate doctor from refCoords.
            // Exclude ANY doctor whose distance exceeds parsedRadius.
            const validDoctors = []
            for (const doc of doctorDocs) {
                const dLat = doc.latitude ?? doc.hospitalId?.latitude
                const dLng = doc.longitude ?? doc.hospitalId?.longitude
                const dist = haversineDistanceKm(refCoords.lat, refCoords.lng, dLat, dLng)

                if (dist !== null && dist <= parsedRadius) {
                    const distanceKm = Number(dist.toFixed(2))
                    const distanceMeters = Math.round(dist * 1000)
                    const formattedDistance = dist < 1 ? `${distanceMeters} m` : `${distanceKm} km`
                    distanceById.set(String(doc._id), { distanceKm, distanceMeters, formattedDistance })
                    validDoctors.push(doc)
                }
            }

            doctorDocs = validDoctors
        } else {
            // Text-based location query (e.g., city/district/state/pinCode without resolved centroid, or browse all)
            const textFilter = { ...baseMatch }
            const conds = []
            if (state && String(state).trim() && state !== 'All') {
                const rx = new RegExp(`^${escapeRegex(String(state).trim())}$`, 'i')
                const hospIds = await hospitalModel.find({ verified: true, state: rx }).distinct('_id')
                conds.push({ $or: [{ state: rx }, { hospitalId: { $in: hospIds } }] })
            }
            if (city && String(city).trim()) {
                const rx = buildCitySearchRegex(String(city).trim())
                if (rx) {
                    const hospIds = await hospitalModel
                        .find({
                            verified: true,
                            $or: [{ city: rx }, { district: rx }, { line1: rx }, { address: rx }]
                        })
                        .distinct('_id')
                    conds.push({
                        $or: [
                            { city: rx },
                            { district: rx },
                            { clinicAddress: rx },
                            { address: rx },
                            { hospitalId: { $in: hospIds } }
                        ]
                    })
                }
            }
            if (district && String(district).trim()) {
                const rx = buildCitySearchRegex(String(district).trim())
                if (rx) {
                    const hospIds = await hospitalModel
                        .find({ verified: true, $or: [{ district: rx }, { city: rx }] })
                        .distinct('_id')
                    conds.push({ $or: [{ district: rx }, { city: rx }, { hospitalId: { $in: hospIds } }] })
                }
            }
            if (pinCode && String(pinCode).trim()) {
                const rx = new RegExp(`^${escapeRegex(String(pinCode).trim())}`, 'i')
                const hospIds = await hospitalModel.find({ verified: true, pinCode: rx }).distinct('_id')
                conds.push({ $or: [{ pinCode: rx }, { hospitalId: { $in: hospIds } }] })
            }
            if (conds.length > 0) {
                textFilter.$and = textFilter.$and ? [...textFilter.$and, ...conds] : conds
            }
            doctorDocs = await doctorModel.find(textFilter).populate('hospitalId', hospitalFields)
        }

        const reliabilityMap = await getReliabilityMap(doctorDocs.map(d => d._id))

        const enrichedDoctors = await Promise.all(
            doctorDocs.map(async (doc) => {
                const distanceInfo = distanceById.has(String(doc._id)) ? distanceById.get(String(doc._id)) : null
                const formatted = toDoctorResponse(doc, reliabilityMap, {
                    distanceKm: distanceInfo ? distanceInfo.distanceKm : null,
                    distanceMeters: distanceInfo ? distanceInfo.distanceMeters : null,
                    formattedDistance: distanceInfo ? distanceInfo.formattedDistance : null,
                    matchTier: distanceInfo?.distanceKm != null && distanceInfo.distanceKm <= 5 ? 'exact' : 'nearby'
                })
                const isExternal = doc.profileCategory === 'external_discovered' || doc.hasJoinedPrescripto === false
                const nextSlot = isExternal ? null : await findNextAvailableSlot(doc, 7)
                return {
                    ...formatted,
                    matchTier: distanceInfo?.distanceKm != null && distanceInfo.distanceKm <= 5 ? 'exact' : 'nearby',
                    experienceYears: parseExperienceYears(doc.experience, doc.experienceYears),
                    nextAvailableSlot: nextSlot
                }
            })
        )

        // Sort according to user preference
        enrichedDoctors.sort((a, b) => {
            if (sortBy === 'experience') {
                return (b.experienceYears || 0) - (a.experienceYears || 0)
            }
            if (sortBy === 'fee_asc' || sortBy === 'fee_low') {
                return Number(a.fees || 0) - Number(b.fees || 0)
            }
            if (sortBy === 'rating') {
                const scoreA = a.ratingAverage || a.reliability?.percent || 0
                const scoreB = b.ratingAverage || b.reliability?.percent || 0
                return scoreB - scoreA
            }
            if (sortBy === 'earliest_slot') {
                const keyA = a.nextAvailableSlot ? `${a.nextAvailableSlot.date} ${a.nextAvailableSlot.time}` : '9999'
                const keyB = b.nextAvailableSlot ? `${b.nextAvailableSlot.date} ${b.nextAvailableSlot.time}` : '9999'
                return keyA.localeCompare(keyB)
            }
            // Default: nearest first
            if (a.distanceKm !== null && b.distanceKm !== null) {
                return a.distanceKm - b.distanceKm
            }
            if (a.distanceKm !== null) return -1
            if (b.distanceKm !== null) return 1
            return a.name.localeCompare(b.name)
        })

        return res.json({
            success: true,
            doctors: enrichedDoctors,
            total: enrichedDoctors.length,
            radiusKm: parsedRadius,
            locationContext: refCoords
                ? {
                    mode: refCoords.source,
                    matchedLabel: refCoords.matchedLabel || 'Your detected area'
                }
                : null
        })
    } catch (error) {
        console.error('Get nearby doctors error:', error)
        return res.status(500).json({ success: false, message: 'Unable to search nearby doctors' })
    }
}

const getDoctorById = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ success: false, message: 'Invalid doctor' })
        }

        const doctor = await doctorModel
            .findOne({
                _id: req.params.id,
                $or: [
                    approvedDoctorFilter,
                    { profileCategory: 'external_discovered' }
                ]
            })
            .populate('hospitalId', hospitalFields)

        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        const isExternal = doctor.profileCategory === 'external_discovered' || doctor.hasJoinedPrescripto === false
        const reliabilityMap = await getReliabilityMap([doctor._id])
        const nextAvailableSlot = isExternal ? null : await findNextAvailableSlot(doctor, MAX_BOOKING_DAYS)

        return res.json({
            success: true,
            doctor: {
                ...toDoctorResponse(doctor, reliabilityMap),
                nextAvailableSlot
            }
        })
    } catch (error) {
        console.error('Get doctor error:', error.message)

        return res.status(500).json({ success: false, message: 'Unable to load doctor' })
    }
}

// GET /api/doctor/:id/slots?date=2026-11-05
const getDoctorSlots = async (req, res) => {
    try {
        const { id } = req.params
        const { date } = req.query

        if (!isValidId(id)) {
            return res.status(400).json({ success: false, message: 'Invalid doctor' })
        }

        if (!isValidDate(date)) {
            return res.status(400).json({ success: false, message: 'Please choose a valid date (YYYY-MM-DD)' })
        }

        const dateError = checkBookingDate(date)

        if (dateError) {
            return res.status(400).json({ success: false, message: dateError })
        }

        const doctor = await doctorModel.findOne({ _id: id, ...approvedDoctorFilter })

        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        const bookingStatus = resolveDoctorBookingStatus(doctor)
        const bookingStatusLabel =
            BOOKING_AVAILABILITY_LABELS[bookingStatus] || BOOKING_AVAILABILITY_LABELS.unconfirmed

        const isAccepting = doctor.available !== false && bookingStatus === 'accepting'
        if (!isAccepting) {
            return res.json({
                success: true,
                date,
                slotDuration: doctor.slotDuration,
                accepting: false,
                bookingStatus,
                bookingStatusLabel,
                slots: []
            })
        }

        const bookedTimes = await getBookedTimes(doctor._id, date)
        const schedule = (Array.isArray(doctor.availability) && doctor.availability.length > 0)
            ? doctor.availability
            : defaultAvailability
        const dayOfWeek = getDayOfWeek(date)
        const workingHours = schedule
            .filter(entry => entry.day === dayOfWeek)
            .sort((a, b) => a.startTime.localeCompare(b.startTime))
            .map(({ startTime, endTime }) => ({ startTime, endTime }))

        const slots = generateSlots(doctor, date, bookedTimes)
        const hasOpenSlotOnDate = slots.some(s => s.available)
        const nextAvailableSlot = hasOpenSlotOnDate ? { date, time: slots.find(s => s.available).time } : await findNextAvailableSlot(doctor, 14)

        return res.json({
            success: true,
            date,
            slotDuration: doctor.slotDuration,
            onLeave: doctor.unavailableDates.includes(date),
            accepting: bookingStatus === 'accepting',
            bookingStatus,
            bookingStatusLabel,
            verificationStatus: doctor.verificationStatus || 'Verified',
            workingHours,
            slots,
            nextAvailableSlot
        })
    } catch (error) {
        console.error('Get slots error:', error.message)

        return res.status(500).json({ success: false, message: 'Unable to load time slots' })
    }
}

// ---------------------------------------------------------------
// ADMIN: add a doctor directly (already approved)
// ---------------------------------------------------------------

const addDoctor = async (req, res) => {
    try {
        const {
            name,
            password,
            image,
            speciality,
            degree,
            experience,
            about,
            fees,
            phone,
            address,
            hospitalId,
            registrationNumber,
            medicalCouncil,
            city,
            district,
            state,
            pinCode,
            clinicAddress,
            latitude,
            longitude,
            sourceReference,
            available,
            bookingStatus,
            consultationModes,
            availability,
            slotDuration,
            serviceType = 'both',
            isOnlineOnly = false,
            languages = ['English', 'Hindi'],
            liveAvailabilityStatus = 'offline'
        } = req.body || {}

        const email = cleanEmail(req.body?.email)

        if (!name || !email || !password || !speciality) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, password and speciality are required'
            })
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({ success: false, message: 'Please enter a valid email address' })
        }

        if (!isValidPassword(password)) {
            return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' })
        }

        if (fees !== undefined && (isNaN(fees) || Number(fees) < 0)) {
            return res.status(400).json({ success: false, message: 'Fees must be a number that is 0 or more' })
        }

        let linkedHospital = null
        if (hospitalId) {
            linkedHospital = isValidId(hospitalId) ? await hospitalModel.findById(hospitalId) : null
            if (!linkedHospital) {
                return res.status(400).json({ success: false, message: 'Selected hospital does not exist' })
            }
        }

        const hashedPassword = await bcrypt.hash(password, 10)
        const docLat = isValidCoordinates(latitude, longitude) ? Number(latitude) : linkedHospital?.latitude ?? null
        const docLng = isValidCoordinates(latitude, longitude) ? Number(longitude) : linkedHospital?.longitude ?? null

        const defaultFee = fees !== undefined ? Number(fees) : 500
        const offlineFee = consultationModes?.offline?.fee !== undefined && !isNaN(consultationModes.offline.fee)
            ? Number(consultationModes.offline.fee)
            : defaultFee
        const onlineFee = consultationModes?.online?.fee !== undefined && !isNaN(consultationModes.online.fee)
            ? Number(consultationModes.online.fee)
            : defaultFee

        const isOnlineOnlyDoc = serviceType === 'online_only' || Boolean(isOnlineOnly)
        const finalServiceType = isOnlineOnlyDoc ? 'online_only' : (serviceType || 'both')

        const isOnlineAdminEnabled = isOnlineOnlyDoc || (consultationModes?.online?.enabled !== undefined ? Boolean(consultationModes.online.enabled) : false)
        const onlineApprovalStatus = isOnlineAdminEnabled ? 'approved' : (consultationModes?.online?.approvalStatus || 'disabled')

        const formattedConsultationModes = {
            offline: {
                enabled: isOnlineOnlyDoc ? false : (consultationModes?.offline?.enabled !== undefined ? Boolean(consultationModes.offline.enabled) : true),
                fee: offlineFee,
                allowPayAtClinic: consultationModes?.offline?.allowPayAtClinic !== undefined ? Boolean(consultationModes.offline.allowPayAtClinic) : true
            },
            online: {
                enabled: isOnlineAdminEnabled,
                fee: onlineFee,
                approvalStatus: onlineApprovalStatus,
                approvedAt: isOnlineAdminEnabled ? new Date() : null,
                rejectionReason: '',
                availableDays: Array.isArray(consultationModes?.online?.availableDays) && consultationModes.online.availableDays.length > 0
                    ? consultationModes.online.availableDays
                    : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
                availableSlots: Array.isArray(consultationModes?.online?.availableSlots) && consultationModes.online.availableSlots.length > 0
                    ? consultationModes.online.availableSlots
                    : ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'],
                slotDuration: consultationModes?.online?.slotDuration ? Number(consultationModes.online.slotDuration) : 30,
                instantConsultationEnabled: consultationModes?.online?.instantConsultationEnabled !== false,
                instructions: consultationModes?.online?.instructions ? String(consultationModes.online.instructions).trim() : ''
            }
        }

        const isDocAvailable = available !== undefined ? Boolean(available) : true
        const docBookingStatus = bookingStatus && BOOKING_AVAILABILITY_STATES.includes(bookingStatus)
            ? bookingStatus
            : (isDocAvailable ? 'accepting' : 'temporarily_unavailable')

        const docAvailability = Array.isArray(availability) && availability.length > 0
            ? availability
            : (isOnlineAdminEnabled
                ? [1, 2, 3, 4, 5, 6].map(day => ({ day, startTime: '09:00', endTime: '22:00' }))
                : defaultAvailability)

        const docSlotDuration = slotDuration && ALLOWED_SLOT_DURATIONS.includes(Number(slotDuration))
            ? Number(slotDuration)
            : 30

        let parsedLanguages = ['English', 'Hindi']
        if (Array.isArray(languages)) {
            parsedLanguages = languages
        } else if (typeof languages === 'string') {
            try {
                const parsed = JSON.parse(languages)
                if (Array.isArray(parsed) && parsed.length > 0) parsedLanguages = parsed
                else parsedLanguages = languages.split(',').map(s => s.trim()).filter(Boolean)
            } catch {
                parsedLanguages = languages.split(',').map(s => s.trim()).filter(Boolean)
            }
        }

        const doctor = await doctorModel.create({
            name: name.trim(),
            email,
            password: hashedPassword,
            image,
            speciality: normalizeSpecialtyName(speciality) || speciality,
            degree,
            experience,
            experienceYears: parseExperienceYears(experience),
            about,
            fees: isOnlineOnlyDoc ? onlineFee : offlineFee,
            serviceType: finalServiceType,
            isOnlineOnly: isOnlineOnlyDoc,
            languages: parsedLanguages,
            liveAvailabilityStatus: (liveAvailabilityStatus && liveAvailabilityStatus !== 'offline')
                ? liveAvailabilityStatus
                : (isOnlineAdminEnabled ? 'online_now' : (isDocAvailable ? 'available_today' : 'offline')),
            consultationModes: formattedConsultationModes,
            availability: docAvailability,
            slotDuration: docSlotDuration,
            available: isDocAvailable,
            bookingStatus: docBookingStatus,
            approvalStatus: 'approved',
            verificationStatus: 'Verified',
            profileCategory: 'prescripto_registered',
            hasJoinedPrescripto: true,
            onboardingOrigin: 'admin_added',
            bookingConsentGiven: true,
            bookingConsentDate: new Date(),
            termsAccepted: true,
            termsAcceptedAt: new Date(),
            onlineConsentGiven: Boolean(req.body?.onlineConsentGiven || isOnlineAdminEnabled),
            onlineConsentDate: (req.body?.onlineConsentGiven || isOnlineAdminEnabled) ? new Date() : null,
            isOnlineConsultationEnabled: isOnlineAdminEnabled,
            onlineConsultationStatus: onlineApprovalStatus,
            phone,
            address: address || {},
            clinicAddress: clinicAddress || linkedHospital?.line1 || (isOnlineOnlyDoc ? 'Online Practice Only (Nationwide)' : ''),
            city: city || linkedHospital?.city || '',
            district: district || linkedHospital?.district || '',
            state: state || linkedHospital?.state || '',
            pinCode: pinCode || linkedHospital?.pinCode || '',
            latitude: docLat,
            longitude: docLng,
            location: toGeoPoint(docLat, docLng),
            registrationNumber: registrationNumber || '',
            medicalCouncil: medicalCouncil || '',
            hospitalId: hospitalId || null,
            sourceReference: sourceReference || (isOnlineOnlyDoc ? 'Admin Added Online Doctor' : 'Admin Verified Entry'),
            lastVerifiedDate: new Date()
        })

        const safeDoctor = doctor.toObject()
        delete safeDoctor.password

        return res.status(201).json({
            success: true,
            message: 'Doctor added successfully',
            doctor: safeDoctor
        })
    } catch (error) {
        console.error('Add doctor error:', error.message)

        if (error.code === 11000) {
            return res.status(409).json({ success: false, message: 'A doctor with this email already exists' })
        }

        return res.status(500).json({ success: false, message: 'Unable to add doctor' })
    }
}

// ---------------------------------------------------------------
// DOCTOR SELF-REGISTRATION (the admin must approve & verify credentials)
// ---------------------------------------------------------------

const registerDoctor = async (req, res) => {
    let newHospital = null

    try {
        const {
            name,
            password,
            speciality,
            degree,
            experience,
            about,
            fees,
            phone,
            hospitalId,
            clinic,
            registrationNumber,
            medicalCouncil,
            city,
            district,
            state,
            pinCode,
            clinicAddress,
            serviceType = 'both',
            isOnlineOnly = false,
            languages = ['English', 'Hindi']
        } = req.body || {}

        const email = cleanEmail(req.body?.email)

        if (!name || !email || !password || !speciality) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, password and speciality are required'
            })
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({ success: false, message: 'Please enter a valid email address' })
        }

        if (!isValidPassword(password)) {
            return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' })
        }

        if (fees === undefined || isNaN(fees) || Number(fees) < 0) {
            return res.status(400).json({ success: false, message: 'Please enter the consultation fee' })
        }

        if (phone && !isValidPhone(phone)) {
            return res.status(400).json({ success: false, message: 'Please enter a valid phone number (10 to 15 digits)' })
        }

        const isOnlineOnlyDoc = serviceType === 'online_only' || Boolean(isOnlineOnly)
        const finalServiceType = isOnlineOnlyDoc ? 'online_only' : (serviceType || 'both')

        if (!isOnlineOnlyDoc && !hospitalId && !clinic?.name) {
            return res.status(400).json({
                success: false,
                message: 'Please choose your hospital or enter your clinic details'
            })
        }

        if (await doctorModel.exists({ email })) {
            return res.status(409).json({ success: false, message: 'A doctor with this email already exists' })
        }

        let hospitalToUse = null

        if (hospitalId) {
            hospitalToUse = isValidId(hospitalId)
                ? await hospitalModel.findOne({ _id: hospitalId, verified: true })
                : null

            if (!hospitalToUse) {
                return res.status(400).json({ success: false, message: 'Selected hospital does not exist' })
            }
        } else if (clinic?.name) {
            const clinicLat = isValidCoordinates(clinic.latitude, clinic.longitude) ? Number(clinic.latitude) : null
            const clinicLng = isValidCoordinates(clinic.latitude, clinic.longitude) ? Number(clinic.longitude) : null

            newHospital = await hospitalModel.create({
                name: clinic.name.trim(),
                type: HOSPITAL_TYPES.includes(clinic.type) ? clinic.type : 'Independent Medical Clinic',
                line1: clinic.line1 || '',
                address: clinic.line1 || '',
                city: clinic.city || city || '',
                district: clinic.district || district || '',
                state: clinic.state || state || '',
                pinCode: clinic.pinCode || pinCode || '',
                latitude: clinicLat,
                longitude: clinicLng,
                location: toGeoPoint(clinicLat, clinicLng),
                phone: clinic.phone || '',
                availableSpecialties: [normalizeSpecialtyName(speciality) || speciality],
                verificationStatus: 'Pending Verification',
                sourceReference: 'Doctor Self-Registration Submission',
                verified: false
            })

            hospitalToUse = newHospital
        }

        const docLat = hospitalToUse?.latitude ?? null
        const docLng = hospitalToUse?.longitude ?? null

        const feeNum = Number(fees) || 500

        let parsedLanguages = ['English', 'Hindi']
        if (Array.isArray(languages)) {
            parsedLanguages = languages
        } else if (typeof languages === 'string') {
            try {
                const parsed = JSON.parse(languages)
                if (Array.isArray(parsed) && parsed.length > 0) parsedLanguages = parsed
                else parsedLanguages = languages.split(',').map(s => s.trim()).filter(Boolean)
            } catch {
                parsedLanguages = languages.split(',').map(s => s.trim()).filter(Boolean)
            }
        }

        const doctor = await doctorModel.create({
            name: name.trim(),
            email,
            password: await bcrypt.hash(password, 10),
            speciality: normalizeSpecialtyName(speciality) || speciality,
            degree,
            experience,
            experienceYears: parseExperienceYears(experience),
            about,
            fees: feeNum,
            serviceType: finalServiceType,
            isOnlineOnly: isOnlineOnlyDoc,
            languages: parsedLanguages,
            liveAvailabilityStatus: 'offline',
            consultationModes: {
                offline: {
                    enabled: !isOnlineOnlyDoc,
                    fee: feeNum,
                    allowPayAtClinic: true
                },
                online: {
                    enabled: false,
                    fee: feeNum,
                    approvalStatus: isOnlineOnlyDoc ? 'pending_approval' : 'disabled',
                    requestedAt: isOnlineOnlyDoc ? new Date() : null,
                    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
                    availableSlots: ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00'],
                    slotDuration: 30,
                    instantConsultationEnabled: true,
                    instructions: ''
                }
            },
            availability: defaultAvailability,
            slotDuration: 30,
            available: true,
            phone,
            registrationNumber: registrationNumber ? String(registrationNumber).trim() : '',
            medicalCouncil: medicalCouncil ? String(medicalCouncil).trim() : '',
            clinicAddress: clinicAddress || hospitalToUse?.line1 || (isOnlineOnlyDoc ? 'Online Practice Only (Nationwide)' : ''),
            city: city || hospitalToUse?.city || '',
            district: district || hospitalToUse?.district || '',
            state: state || hospitalToUse?.state || '',
            pinCode: pinCode || hospitalToUse?.pinCode || '',
            latitude: docLat,
            longitude: docLng,
            location: toGeoPoint(docLat, docLng),
            hospitalId: hospitalToUse?._id || null,
            approvalStatus: 'pending',
            verificationStatus: 'Pending Verification',
            profileCategory: 'prescripto_registered',
            hasJoinedPrescripto: true,
            onboardingOrigin: 'self_registered',
            bookingConsentGiven: true,
            bookingConsentDate: new Date(),
            termsAccepted: true,
            termsAcceptedAt: new Date(),
            bookingStatus: 'unconfirmed',
            sourceReference: isOnlineOnlyDoc
                ? (registrationNumber ? `Online Doctor Self-Registration (Reg: ${String(registrationNumber).trim()})` : 'Online Doctor Self-Registration')
                : (registrationNumber ? `Self-Registered (Reg: ${String(registrationNumber).trim()})` : 'Doctor Self-Registration')
        })

        await notifyAdmins(
            'New doctor credential verification',
            `${doctor.name} (${doctor.speciality}) registered${registrationNumber ? ` with Reg #${registrationNumber}` : ''} and is pending verification.`
        )

        return res.status(201).json({
            success: true,
            message: 'Registration submitted. Your credentials are pending admin verification.',
            doctorId: doctor._id,
            doctor: toDoctorResponse(doctor)
        })
    } catch (error) {
        console.error('Doctor register error:', error.message)

        if (newHospital) {
            await hospitalModel.findByIdAndDelete(newHospital._id)
        }

        if (error.code === 11000) {
            return res.status(409).json({ success: false, message: 'A doctor with this email already exists' })
        }

        return res.status(500).json({ success: false, message: 'Unable to register. Please try again' })
    }
}

// ---------------------------------------------------------------
// DOCTOR: login, own profile, availability
// ---------------------------------------------------------------

const doctorLogin = async (req, res) => {
    try {
        const { password } = req.body || {}
        const email = cleanEmail(req.body?.email)

        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Please enter email and password' })
        }

        const doctor = await doctorModel.findOne({ email })

        if (!doctor) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' })
        }

        if (doctor.profileCategory === 'external_discovered' || doctor.hasJoinedPrescripto === false || !doctor.password) {
            return res.status(403).json({
                success: false,
                message: 'This profile is an unclaimed external registry listing. Please submit a Profile Claim request and wait for Admin verification.'
            })
        }

        if (!(await bcrypt.compare(password, doctor.password))) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' })
        }

        const token = generateToken(doctor._id, 'doctor')

        return res.json({
            success: true,
            message: 'Login successful',
            token,
            approvalStatus: doctor.approvalStatus,
            verificationStatus: doctor.verificationStatus
        })
    } catch (error) {
        console.error('Doctor login error:', error.message)

        return res.status(500).json({ success: false, message: 'Unable to login. Please try again' })
    }
}

const getDoctorProfile = async (req, res) => {
    try {
        const doctor = await doctorModel
            .findById(req.doctorId)
            .populate('hospitalId', hospitalFields)

        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        const reliabilityMap = await getReliabilityMap([doctor._id])

        return res.json({
            success: true,
            doctor: toDoctorResponse(doctor, reliabilityMap, { isOwner: true })
        })
    } catch (error) {
        console.error('Doctor profile error:', error.message)

        return res.status(500).json({ success: false, message: 'Unable to load profile' })
    }
}

// The doctor changes their own details
const updateDoctorProfile = async (req, res) => {
    try {
        const {
            name,
            speciality,
            degree,
            experience,
            about,
            fees,
            phone,
            available,
            hospitalId,
            bookingStatus,
            registrationNumber,
            medicalCouncil,
            city,
            district,
            state,
            pinCode,
            clinicAddress,
            serviceType = 'both',
            isOnlineOnly = false,
            languages = ['English', 'Hindi']
        } = req.body || {}

        if (name !== undefined && !String(name).trim()) {
            return res.status(400).json({ success: false, message: 'Name cannot be empty' })
        }

        if (fees !== undefined && (isNaN(fees) || Number(fees) < 0)) {
            return res.status(400).json({ success: false, message: 'Fees must be a number that is 0 or more' })
        }

        if (phone && !isValidPhone(phone)) {
            return res.status(400).json({ success: false, message: 'Please enter a valid phone number (10 to 15 digits)' })
        }

        if (available !== undefined && typeof available !== 'boolean') {
            return res.status(400).json({ success: false, message: 'Available must be true or false' })
        }

        let linkedHospital = null
        if (hospitalId) {
            linkedHospital = isValidId(hospitalId) ? await hospitalModel.findOne({ _id: hospitalId, verified: true }) : null

            if (!linkedHospital) {
                return res.status(400).json({ success: false, message: 'Selected hospital does not exist' })
            }
        }

        // Only safe editable fields can be changed here; verificationStatus/approvalStatus require admin.
        const updates = {}

        if (name !== undefined) updates.name = String(name).trim()
        if (speciality !== undefined) updates.speciality = normalizeSpecialtyName(speciality) || speciality
        if (degree !== undefined) updates.degree = degree
        if (experience !== undefined) {
            updates.experience = experience
            updates.experienceYears = parseExperienceYears(experience)
        }
        if (about !== undefined) updates.about = about
        if (fees !== undefined) updates.fees = Number(fees)
        if (phone !== undefined) updates.phone = phone
        if (available !== undefined) {
            updates.available = Boolean(available)
            if (bookingStatus === undefined) {
                updates.bookingStatus = updates.available ? 'accepting' : 'temporarily_unavailable'
            }
        }
        if (bookingStatus !== undefined && ['accepting', 'temporarily_unavailable', 'not_accepting_online', 'unconfirmed'].includes(bookingStatus)) {
            updates.bookingStatus = bookingStatus
            if (available === undefined) {
                updates.available = bookingStatus === 'accepting'
            }
        }
        if (registrationNumber !== undefined) updates.registrationNumber = String(registrationNumber).trim()
        if (medicalCouncil !== undefined) updates.medicalCouncil = String(medicalCouncil).trim()
        if (city !== undefined) updates.city = String(city).trim()
        if (district !== undefined) updates.district = String(district).trim()
        if (state !== undefined) updates.state = String(state).trim()
        if (pinCode !== undefined) updates.pinCode = String(pinCode).trim()
        if (clinicAddress !== undefined) updates.clinicAddress = String(clinicAddress).trim()
        if (req.body?.address) {
            updates.address = {
                line1: String(req.body.address.line1 || '').trim(),
                line2: String(req.body.address.line2 || '').trim()
            }
            if (!updates.clinicAddress) {
                updates.clinicAddress = [updates.address.line1, updates.address.line2].filter(Boolean).join(', ')
            }
        }

        if (req.body?.serviceType !== undefined) {
            const valid = ['online_only', 'offline_only', 'both']
            if (valid.includes(req.body.serviceType)) {
                updates.serviceType = req.body.serviceType
                updates.isOnlineOnly = req.body.serviceType === 'online_only'
            }
        }

        if (req.body?.isOnlineOnly !== undefined) {
            updates.isOnlineOnly = Boolean(req.body.isOnlineOnly)
            if (updates.isOnlineOnly) {
                updates.serviceType = 'online_only'
            }
        }

        if (req.body?.languages !== undefined) {
            updates.languages = Array.isArray(req.body.languages)
                ? req.body.languages.map(l => String(l).trim()).filter(Boolean)
                : ['English', 'Hindi']
        }

        if (req.body?.liveAvailabilityStatus !== undefined) {
            const validLive = ['online_now', 'available_today', 'next_available_slot', 'busy', 'offline', 'temporarily_unavailable']
            if (validLive.includes(req.body.liveAvailabilityStatus)) {
                updates.liveAvailabilityStatus = req.body.liveAvailabilityStatus
                if (updates.liveAvailabilityStatus === 'online_now') {
                    updates.lastActiveAt = new Date()
                }
            }
        }

        if (req.body?.consultationModes) {
            const cm = req.body.consultationModes
            const currentDoc = await doctorModel.findById(req.doctorId).select('name consultationModes fees')
            const existing = currentDoc?.consultationModes || {}
            const existingOnline = existing.online || {}

            let onlineEnabled = existingOnline.enabled ?? false
            let onlineApproval = existingOnline.approvalStatus || 'disabled'
            let requestedAt = existingOnline.requestedAt || null
            let rejectionReason = existingOnline.rejectionReason || ''

            // If doctor explicitly requests activation or enables online when not approved
            if (cm.online?.requestActivation === true || (cm.online?.enabled === true && existingOnline.approvalStatus !== 'approved')) {
                onlineEnabled = false // Stays disabled until Admin reviews & approves
                onlineApproval = 'pending_approval'
                requestedAt = new Date()
                rejectionReason = ''
                await notifyAdmins(
                    'Doctor requested video consultation activation',
                    `Dr. ${currentDoc.name} has requested Online Video Consultation activation.`
                )
            } else if (cm.online?.enabled !== undefined) {
                if (existingOnline.approvalStatus === 'approved') {
                    // Approved doctor toggling availability
                    onlineEnabled = Boolean(cm.online.enabled)
                } else if (!cm.online.enabled) {
                    onlineEnabled = false
                    if (onlineApproval === 'pending_approval') {
                        onlineApproval = 'disabled'
                    }
                }
            }

            const isOnlineOnlyDoc = updates.serviceType === 'online_only' || currentDoc?.serviceType === 'online_only'

            updates.consultationModes = {
                offline: {
                    enabled: isOnlineOnlyDoc ? false : (cm.offline?.enabled !== undefined ? Boolean(cm.offline.enabled) : (existing.offline?.enabled ?? true)),
                    fee: cm.offline?.fee !== undefined && !isNaN(cm.offline.fee) && Number(cm.offline.fee) >= 0 ? Number(cm.offline.fee) : (existing.offline?.fee ?? currentDoc?.fees ?? 500),
                    allowPayAtClinic: cm.offline?.allowPayAtClinic !== undefined ? Boolean(cm.offline.allowPayAtClinic) : (existing.offline?.allowPayAtClinic ?? true)
                },
                online: {
                    enabled: onlineEnabled,
                    fee: cm.online?.fee !== undefined && !isNaN(cm.online.fee) && Number(cm.online.fee) >= 0 ? Number(cm.online.fee) : (existingOnline.fee ?? currentDoc?.fees ?? 500),
                    approvalStatus: onlineApproval,
                    rejectionReason: rejectionReason,
                    requestedAt: requestedAt,
                    approvedAt: existingOnline.approvedAt || null,
                    availableDays: Array.isArray(cm.online?.availableDays) ? cm.online.availableDays : (existingOnline.availableDays || []),
                    availableSlots: Array.isArray(cm.online?.availableSlots) ? cm.online.availableSlots : (existingOnline.availableSlots || []),
                    slotDuration: cm.online?.slotDuration ? Number(cm.online.slotDuration) : (existingOnline.slotDuration || 30),
                    maxPerSlot: cm.online?.maxPerSlot ? Number(cm.online.maxPerSlot) : (existingOnline.maxPerSlot || 1),
                    instructions: cm.online?.instructions !== undefined ? String(cm.online.instructions).trim() : (existingOnline.instructions ?? ''),
                    instantConsultationEnabled: cm.online?.instantConsultationEnabled !== undefined ? Boolean(cm.online.instantConsultationEnabled) : (existingOnline.instantConsultationEnabled ?? true)
                }
            }

            // Sync main fees field with offline fee (or online fee if online only)
            if (isOnlineOnlyDoc && updates.consultationModes.online.fee !== undefined) {
                updates.fees = updates.consultationModes.online.fee
            } else if (updates.consultationModes.offline.fee !== undefined) {
                updates.fees = updates.consultationModes.offline.fee
            }
        }

        if (hospitalId !== undefined) {
            updates.hospitalId = hospitalId || null
            if (linkedHospital && linkedHospital.latitude != null && linkedHospital.longitude != null) {
                updates.latitude = linkedHospital.latitude
                updates.longitude = linkedHospital.longitude
                updates.location = toGeoPoint(linkedHospital.latitude, linkedHospital.longitude)
            }
        }

        await doctorModel.findByIdAndUpdate(req.doctorId, updates)

        return res.json({ success: true, message: 'Profile updated successfully' })
    } catch (error) {
        console.error('Update doctor profile error:', error.message)

        return res.status(500).json({ success: false, message: 'Unable to update profile' })
    }
}

const updateAvailability = async (req, res) => {
    try {
        const { availability, slotDuration, unavailableDates, bookingStatus } = req.body || {}
        const updates = {}

        if (availability !== undefined) {
            if (!Array.isArray(availability) || availability.length > 30) {
                return res.status(400).json({ success: false, message: 'Working hours must be a list' })
            }

            for (const period of availability) {
                const dayIsValid = Number.isInteger(period.day) && period.day >= 0 && period.day <= 6

                if (!dayIsValid || !isValidTime(period.startTime) || !isValidTime(period.endTime)) {
                    return res.status(400).json({ success: false, message: 'Each working period needs a day (0-6), a start time and an end time (HH:MM)' })
                }

                if (timeToMinutes(period.startTime) >= timeToMinutes(period.endTime)) {
                    return res.status(400).json({ success: false, message: 'End time must be after start time' })
                }
            }

            const sorted = [...availability].sort((a, b) =>
                a.day - b.day || timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
            )

            for (let i = 1; i < sorted.length; i++) {
                const sameDay = sorted[i].day === sorted[i - 1].day
                const overlaps = timeToMinutes(sorted[i].startTime) < timeToMinutes(sorted[i - 1].endTime)

                if (sameDay && overlaps) {
                    return res.status(400).json({ success: false, message: 'Working periods on the same day cannot overlap' })
                }
            }

            updates.availability = sorted.map(({ day, startTime, endTime }) => ({ day, startTime, endTime }))
        }

        if (slotDuration !== undefined) {
            if (!ALLOWED_SLOT_DURATIONS.includes(Number(slotDuration))) {
                return res.status(400).json({
                    success: false,
                    message: `Time per patient must be one of: ${ALLOWED_SLOT_DURATIONS.join(', ')} minutes`
                })
            }

            updates.slotDuration = Number(slotDuration)
        }

        if (unavailableDates !== undefined) {
            if (!Array.isArray(unavailableDates) || unavailableDates.length > 90 || !unavailableDates.every(isValidDate)) {
                return res.status(400).json({ success: false, message: 'Leave days must be a list of dates (YYYY-MM-DD)' })
            }

            updates.unavailableDates = [...new Set(unavailableDates)].sort()
        }

        if (bookingStatus !== undefined && ['accepting', 'temporarily_unavailable', 'not_accepting_online', 'unconfirmed'].includes(bookingStatus)) {
            updates.bookingStatus = bookingStatus
            updates.available = bookingStatus === 'accepting'
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ success: false, message: 'Nothing to update' })
        }

        await doctorModel.findByIdAndUpdate(req.doctorId, updates)

        return res.json({ success: true, message: 'Availability updated successfully' })
    } catch (error) {
        console.error('Update availability error:', error.message)

        return res.status(500).json({ success: false, message: 'Unable to update availability' })
    }
}

const updateDoctorImage = async (req, res) => {
    try {
        await doctorModel.findByIdAndUpdate(req.doctorId, { image: req.imagePath })

        return res.json({ success: true, message: 'Photo updated', image: req.imagePath })
    } catch (error) {
        console.error('Doctor image error:', error.message)

        return res.status(500).json({ success: false, message: 'Unable to save the photo' })
    }
}

// POST /api/doctor/video-consultation/request
const requestVideoConsultationActivation = async (req, res) => {
    try {
        const { fee, availableDays, availableSlots, slotDuration, maxPerSlot, instructions, languages, serviceType } = req.body || {}

        const doctor = await doctorModel.findById(req.doctorId)
        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        const online = doctor.consultationModes?.online || {}
        online.approvalStatus = 'pending_approval'
        online.enabled = false
        online.requestedAt = new Date()
        online.rejectionReason = ''

        if (fee !== undefined && !isNaN(fee) && Number(fee) >= 0) online.fee = Number(fee)
        if (Array.isArray(availableDays)) online.availableDays = availableDays
        if (Array.isArray(availableSlots)) online.availableSlots = availableSlots
        if (slotDuration) online.slotDuration = Number(slotDuration)
        if (maxPerSlot) online.maxPerSlot = Number(maxPerSlot)
        if (instructions !== undefined) online.instructions = String(instructions).trim()

        if (!doctor.consultationModes) {
            doctor.consultationModes = {
                offline: { enabled: true, fee: doctor.fees || 500, allowPayAtClinic: true },
                online
            }
        } else {
            doctor.consultationModes.online = online
        }

        doctor.onlineConsentGiven = true
        doctor.onlineConsentDate = new Date()
        doctor.onlineConsultationStatus = 'pending_approval'

        if (Array.isArray(languages) && languages.length > 0) {
            doctor.languages = languages
        }
        if (serviceType && ['online_only', 'offline_only', 'both'].includes(serviceType)) {
            doctor.serviceType = serviceType
            if (serviceType === 'online_only') doctor.isOnlineOnly = true
        }

        doctor.markModified('consultationModes')
        await doctor.save()

        await notifyAdmins(
            'Doctor requested video consultation activation',
            `Dr. ${doctor.name} (${doctor.speciality}) has requested Online Video Consultation activation.`
        )

        const reliabilityMap = await getReliabilityMap([doctor._id])
        return res.json({
            success: true,
            approvalStatus: 'pending_approval',
            message: 'Online Video Consultation activation request submitted for Admin review.',
            doctor: toDoctorResponse(doctor, reliabilityMap, { isOwner: true })
        })
    } catch (error) {
        console.error('requestVideoConsultationActivation error:', error)
        return res.status(500).json({ success: false, message: 'Unable to submit activation request' })
    }
}

// PUT /api/doctor/video-consultation/toggle
const toggleOnlineVideoConsultation = async (req, res) => {
    try {
        const doctor = await doctorModel.findById(req.doctorId)
        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        const online = doctor.consultationModes?.online || {}

        if (online.approvalStatus !== 'approved') {
            return res.status(403).json({
                success: false,
                message: 'Your online video consultation has not been approved by Admin yet. Please submit an activation request.'
            })
        }

        const newEnabled = req.body?.enabled !== undefined ? Boolean(req.body.enabled) : !online.enabled
        doctor.consultationModes.online.enabled = newEnabled

        doctor.markModified('consultationModes')
        await doctor.save()

        const reliabilityMap = await getReliabilityMap([doctor._id])
        return res.json({
            success: true,
            message: `Online video consultations ${newEnabled ? 'enabled' : 'temporarily paused'}`,
            doctor: toDoctorResponse(doctor, reliabilityMap, { isOwner: true })
        })
    } catch (error) {
        console.error('toggleOnlineVideoConsultation error:', error)
        return res.status(500).json({ success: false, message: 'Unable to toggle video consultation' })
    }
}

// PUT /api/doctor/live-status
// Doctor toggles their live availability status: online_now | available_today | next_available_slot | busy | offline | temporarily_unavailable
const updateDoctorLiveStatus = async (req, res) => {
    try {
        const { status, liveAvailabilityStatus, liveStatus } = req.body || {}
        const newStatus = liveAvailabilityStatus || liveStatus || status
        const validStatuses = [
            'online_now',
            'available_today',
            'next_available_slot',
            'busy',
            'offline',
            'temporarily_unavailable'
        ]

        if (!newStatus || !validStatuses.includes(newStatus)) {
            return res.status(400).json({
                success: false,
                message: `Status must be one of: ${validStatuses.join(', ')}`
            })
        }

        const updates = {
            liveAvailabilityStatus: newStatus,
            lastActiveAt: new Date()
        }

        const doctor = await doctorModel.findByIdAndUpdate(req.doctorId, updates, { new: true })
        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor not found' })
        }

        return res.json({
            success: true,
            message: 'Live availability status updated',
            liveAvailabilityStatus: doctor.liveAvailabilityStatus
        })
    } catch (error) {
        console.error('updateDoctorLiveStatus error:', error.message)
        return res.status(500).json({ success: false, message: 'Unable to update live status' })
    }
}

// ---------------------------------------------------------------
// EXTERNAL REGISTRY DISCOVERY, INVITE & PROFILE CLAIM WORKFLOW
// ---------------------------------------------------------------

// GET /api/doctor/external-search?state=&city=&district=&pinCode=&speciality=&name=&registrationNumber=&sync=false
const searchExternalDoctors = async (req, res) => {
    try {
        const {
            state = '',
            district = '',
            city = '',
            pinCode = '',
            speciality = '',
            name = '',
            registrationNumber = '',
            hprId = '',
            sync = 'false'
        } = req.query || {}

        let syncSummary = null
        if (sync === 'true' && (state || city || district || pinCode || hprId || registrationNumber)) {
            syncSummary = await syncExternalDoctors({
                source: 'all',
                state,
                district,
                city,
                pinCode,
                speciality,
                name,
                registrationNumber,
                hprId
            }).catch((err) => ({
                success: false,
                status: 'error',
                errors: [{ source: 'sync', message: err.message }]
            }))
        }

        const filter = { profileCategory: 'external_discovered', hasJoinedPrescripto: false }
        if (state && state !== 'All') filter.state = new RegExp(`^${escapeRegex(String(state).trim())}$`, 'i')
        if (city && String(city).trim()) filter.city = buildCitySearchRegex(String(city).trim())
        if (district && String(district).trim()) filter.district = buildCitySearchRegex(String(district).trim())
        if (pinCode && String(pinCode).trim()) filter.pinCode = new RegExp(`^${escapeRegex(String(pinCode).trim())}`, 'i')
        if (speciality && String(speciality).trim()) filter.speciality = buildSpecialtyRegex(speciality)
        if (name && String(name).trim()) filter.name = new RegExp(escapeRegex(String(name).trim()), 'i')
        if (registrationNumber && String(registrationNumber).trim()) {
            filter.registrationNumber = new RegExp(escapeRegex(String(registrationNumber).trim()), 'i')
        }
        if (hprId && String(hprId).trim()) filter.hprId = new RegExp(escapeRegex(String(hprId).trim()), 'i')

        const doctors = await doctorModel
            .find(filter)
            .sort({ lastSyncedAt: -1, createdAt: -1 })
            .limit(50)

        return res.json({
            success: true,
            doctors: doctors.map(d => toDoctorResponse(d)),
            total: doctors.length,
            syncSummary
        })
    } catch (error) {
        console.error('searchExternalDoctors error:', error.message)
        return res.status(500).json({ success: false, message: 'Unable to search external doctor registries' })
    }
}

// POST /api/doctor/:id/invite
// Patient/visitor requests to invite an external doctor to join Prescripto
const inviteExternalDoctor = async (req, res) => {
    try {
        const { id } = req.params
        const { note = '' } = req.body || {}

        if (!isValidId(id)) {
            return res.status(400).json({ success: false, message: 'Invalid doctor ID' })
        }

        const doctor = await doctorModel.findById(id)
        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor profile not found' })
        }

        if (doctor.profileCategory !== 'external_discovered' && doctor.hasJoinedPrescripto !== false) {
            return res.status(400).json({ success: false, message: 'This doctor has already joined Prescripto' })
        }

        const invitation = await doctorClaimModel.create({
            type: 'invitation',
            doctorId: doctor._id,
            requestedByUserId: req.userId || null,
            requestedByRole: req.userId ? 'patient' : 'visitor',
            requesterNote: String(note || '').trim().slice(0, 500),
            status: 'pending'
        })

        await notifyAdmins(
            'Patient requested external doctor invitation',
            `An invitation request was submitted for external doctor "${doctor.name}" (${doctor.speciality}).`
        )

        return res.status(201).json({
            success: true,
            message: `Invitation request recorded for ${doctor.name}. Prescripto administration will review outreach.`,
            invitationId: invitation._id
        })
    } catch (error) {
        console.error('inviteExternalDoctor error:', error.message)
        return res.status(500).json({ success: false, message: 'Unable to submit invitation request' })
    }
}

// POST /api/doctor/:id/claim
// Doctor claims their external registry profile with identity confirmation & explicit consent
const claimExternalDoctorProfile = async (req, res) => {
    try {
        const { id } = req.params
        const {
            name,
            email,
            password,
            phone = '',
            registrationNumber,
            medicalCouncil,
            degree = '',
            hprId = '',
            speciality = '',
            serviceType = 'both',
            fees = 500,
            languages = ['English', 'Hindi'],
            consentDisplayProfile,
            consentAcceptAppointments,
            consentOnlineConsultations = false,
            termsAccepted
        } = req.body || {}

        if (!isValidId(id)) {
            return res.status(400).json({ success: false, message: 'Invalid doctor ID' })
        }

        const doctor = await doctorModel.findById(id)
        if (!doctor) {
            return res.status(404).json({ success: false, message: 'Doctor profile not found' })
        }

        if (doctor.profileCategory !== 'external_discovered' && doctor.hasJoinedPrescripto !== false) {
            return res.status(400).json({ success: false, message: 'This profile has already been claimed and joined Prescripto' })
        }

        const cleanEmailAddr = cleanEmail(email)
        if (!cleanEmailAddr || !isValidEmail(cleanEmailAddr)) {
            return res.status(400).json({ success: false, message: 'Please enter a valid email address' })
        }
        if (!password || !isValidPassword(password)) {
            return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' })
        }
        if (!registrationNumber || !String(registrationNumber).trim()) {
            return res.status(400).json({ success: false, message: 'Medical registration number is required to verify your identity' })
        }
        if (!consentDisplayProfile || !consentAcceptAppointments || !termsAccepted) {
            return res.status(400).json({
                success: false,
                message: 'Explicit consent to display your profile, accept appointments, and accept Prescripto terms is required.'
            })
        }

        const passwordHash = await bcrypt.hash(password, 10)
        const parsedLanguages = Array.isArray(languages)
            ? languages
            : String(languages || 'English, Hindi').split(',').map(s => s.trim()).filter(Boolean)

        const claim = await doctorClaimModel.create({
            type: 'claim',
            doctorId: doctor._id,
            requestedByRole: 'doctor',
            submittedName: String(name || doctor.name).trim(),
            submittedEmail: cleanEmailAddr,
            submittedPhone: String(phone || '').trim(),
            passwordHash,
            submittedRegistrationNumber: String(registrationNumber).trim(),
            submittedMedicalCouncil: String(medicalCouncil || doctor.medicalCouncil || '').trim(),
            submittedDegree: String(degree || doctor.degree || '').trim(),
            submittedHprId: String(hprId || doctor.hprId || '').trim(),
            submittedSpeciality: normalizeSpecialtyName(speciality || doctor.speciality) || doctor.speciality,
            serviceType: ['online_only', 'offline_only', 'both'].includes(serviceType) ? serviceType : 'both',
            fees: Number(fees) >= 0 ? Number(fees) : 500,
            languages: parsedLanguages,
            consentDisplayProfile: true,
            consentAcceptAppointments: true,
            consentOnlineConsultations: Boolean(consentOnlineConsultations),
            termsAccepted: true,
            consentTimestamp: new Date(),
            status: 'pending'
        })

        doctor.claimStatus = 'claim_pending'
        await doctor.save()

        await notifyAdmins(
            'Doctor profile claim submitted',
            `${claim.submittedName} (${claim.submittedRegistrationNumber}) submitted a claim for external profile "${doctor.name}".`
        )

        return res.status(201).json({
            success: true,
            message: 'Profile claim submitted successfully. Admin will verify your registration and activate your account.',
            claimId: claim._id
        })
    } catch (error) {
        console.error('claimExternalDoctorProfile error:', error.message)
        return res.status(500).json({ success: false, message: 'Unable to submit profile claim' })
    }
}

export {
    getDoctors,
    getNearbyDoctors,
    getDoctorById,
    getDoctorSlots,
    addDoctor,
    registerDoctor,
    doctorLogin,
    getDoctorProfile,
    updateDoctorProfile,
    updateAvailability,
    updateDoctorImage,
    requestVideoConsultationActivation,
    toggleOnlineVideoConsultation,
    updateDoctorLiveStatus,
    searchExternalDoctors,
    inviteExternalDoctor,
    claimExternalDoctorProfile
}
