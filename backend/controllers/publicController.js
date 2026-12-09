import doctorModel from '../models/doctorModel.js'
import hospitalModel from '../models/hospitalModel.js'
import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'
import specialtyModel from '../models/specialtyModel.js'
import { approvedDoctorFilter } from '../utils/doctorHelpers.js'
import {
    INDIA_LOCATION_DATA,
    getOrderedStates,
    getDistrictsForState,
    getCitiesForDistrict
} from '../utils/indiaLocationData.js'
import { resolvePincode } from '../utils/indiaPincodeService.js'

// GET /api/public/pincode/:pincode
// Resolves a 6-digit Indian PIN code to locality, city, district, state, and coordinates.
const lookupPincode = async (req, res) => {
    try {
        const pin = String(req.params.pincode || '').trim()
        if (!/^\d{6}$/.test(pin)) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a valid 6-digit Indian PIN code'
            })
        }

        const result = await resolvePincode(pin)
        if (!result || !result.success) {
            return res.status(404).json({
                success: false,
                message: result?.message || `PIN code ${pin} could not be resolved`
            })
        }

        res.json({
            success: true,
            pincode: result.pincode,
            locality: result.locality,
            city: result.city,
            district: result.district,
            state: result.state,
            lat: result.lat,
            lng: result.lng,
            source: result.source,
            formattedLocation: [result.locality, result.district, result.state].filter(Boolean).join(', ')
        })
    } catch (error) {
        console.error('lookupPincode error:', error)
        res.status(500).json({ success: false, message: 'Unable to lookup PIN code' })
    }
}

// GET /api/public/stats
// Real numbers from the database, shown on the home page
const getPublicStats = async (req, res) => {
    try {
        const [doctors, hospitals, patients, completedVisits, states, specialties] = await Promise.all([
            doctorModel.countDocuments(approvedDoctorFilter),
            hospitalModel.countDocuments({ verified: true, verificationStatus: { $ne: 'Inactive' } }),
            userModel.countDocuments({ role: { $ne: 'admin' } }),
            appointmentModel.countDocuments({ status: 'Completed' }),
            hospitalModel.distinct('state', { verified: true, verificationStatus: { $ne: 'Inactive' }, state: { $ne: '' } }),
            specialtyModel.countDocuments({ active: true })
        ])

        res.json({
            success: true,
            stats: {
                doctors,
                hospitals,
                patients,
                completedVisits,
                statesCovered: Math.max(states.length, Object.keys(INDIA_LOCATION_DATA).length),
                specialtiesCount: specialties
            }
        })
    } catch (error) {
        console.log(error)
        res.status(500).json({ success: false, message: 'Unable to load statistics' })
    }
}

// GET /api/public/locations/countries
const getCountries = (req, res) => {
    res.json({
        success: true,
        countries: ['India']
    })
}

// GET /api/public/locations/states
const getStates = async (req, res) => {
    try {
        const dbStates = await hospitalModel.distinct('state', { state: { $ne: '' } })
        const baseStates = getOrderedStates()
        const merged = [...baseStates]

        dbStates.forEach((st) => {
            const clean = String(st || '').trim()
            if (clean && !merged.some(m => m.toLowerCase() === clean.toLowerCase())) {
                merged.push(clean)
            }
        })

        res.json({
            success: true,
            states: merged
        })
    } catch (error) {
        console.error('getStates error:', error)
        res.json({ success: true, states: getOrderedStates() })
    }
}

// GET /api/public/locations/districts?state=...
const getDistricts = async (req, res) => {
    try {
        const stateName = req.query.state ? String(req.query.state).trim() : ''
        if (!stateName) {
            return res.json({ success: true, districts: [] })
        }

        const stateRegex = new RegExp(`^${stateName}$`, 'i')
        const [dbHospDistricts, dbDocDistricts] = await Promise.all([
            hospitalModel.distinct('district', { state: stateRegex, district: { $ne: '' } }),
            doctorModel.distinct('district', { state: stateRegex, district: { $ne: '' } })
        ])

        const baseDistricts = getDistrictsForState(stateName)
        const districtSet = new Set(baseDistricts)

        ;[...dbHospDistricts, ...dbDocDistricts].forEach((d) => {
            const clean = String(d || '').trim()
            if (clean) {
                const found = [...districtSet].find(item => item.toLowerCase() === clean.toLowerCase())
                if (!found) districtSet.add(clean)
            }
        })

        res.json({
            success: true,
            state: stateName,
            districts: [...districtSet].sort((a, b) => a.localeCompare(b))
        })
    } catch (error) {
        console.error('getDistricts error:', error)
        res.status(500).json({ success: false, message: 'Unable to load districts' })
    }
}

// GET /api/public/locations/cities?state=...&district=...
const getCities = async (req, res) => {
    try {
        const stateName = req.query.state ? String(req.query.state).trim() : ''
        const districtName = req.query.district ? String(req.query.district).trim() : ''

        if (!stateName && !districtName) {
            return res.json({ success: true, cities: [] })
        }

        const baseCities = getCitiesForDistrict(stateName, districtName)
        const citySet = new Set(baseCities)

        const matchQuery = {}
        if (stateName) matchQuery.state = new RegExp(`^${stateName}$`, 'i')
        if (districtName) matchQuery.district = new RegExp(`^${districtName}$`, 'i')

        const [dbHospCities, dbDocCities] = await Promise.all([
            hospitalModel.distinct('city', { ...matchQuery, city: { $ne: '' } }),
            doctorModel.distinct('city', { ...matchQuery, city: { $ne: '' } })
        ])

        ;[...dbHospCities, ...dbDocCities].forEach((c) => {
            const clean = String(c || '').trim()
            if (clean) {
                const found = [...citySet].find(item => item.toLowerCase() === clean.toLowerCase())
                if (!found) citySet.add(clean)
            }
        })

        res.json({
            success: true,
            state: stateName,
            district: districtName,
            cities: [...citySet].sort((a, b) => a.localeCompare(b))
        })
    } catch (error) {
        console.error('getCities error:', error)
        res.status(500).json({ success: false, message: 'Unable to load cities' })
    }
}

// GET /api/public/locations/hierarchy
const getLocationHierarchy = async (req, res) => {
    try {
        const orderedStates = getOrderedStates()
        const districtsByState = {}
        const citiesByDistrict = {}
        const citiesByState = {}

        orderedStates.forEach((st) => {
            const dists = getDistrictsForState(st)
            districtsByState[st] = dists
            const stateCities = new Set()

            dists.forEach((dt) => {
                const cts = getCitiesForDistrict(st, dt)
                citiesByDistrict[`${st}__${dt}`] = cts
                cts.forEach(c => stateCities.add(c))
            })

            citiesByState[st] = [...stateCities].sort((a, b) => a.localeCompare(b))
        })

        res.json({
            success: true,
            country: 'India',
            states: orderedStates,
            districtsByState,
            citiesByDistrict,
            citiesByState
        })
    } catch (error) {
        console.error('getLocationHierarchy error:', error)
        res.status(500).json({ success: false, message: 'Unable to load location hierarchy' })
    }
}

export {
    getPublicStats,
    getCountries,
    getStates,
    getDistricts,
    getCities,
    getLocationHierarchy,
    lookupPincode
}
