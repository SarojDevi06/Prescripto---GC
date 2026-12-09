import express from 'express'
import {
    getHospitalFilters,
    listHospitals,
    getMapHospitals,
    getHospitalById,
    addHospitalReview,
    addHospital,
    updateHospital,
    deleteHospital,
    reverseGeocodeLocation,
    syncLiveOsmHealthcare,
    getHospitalCompletenessStats,
    syncHospitalData,
    bulkEnrichHospitalsEndpoint,
    resolveHospitalConflictEndpoint
} from '../controllers/hospitalController.js'
import authUser from '../middleware/authUser.js'
import authAdmin from '../middleware/authAdmin.js'

const hospitalRouter = express.Router()

// Public discovery & filtering routes (state, city, district, pinCode, specialty/speciality, type)
hospitalRouter.get('/filters', getHospitalFilters)
hospitalRouter.get('/list', listHospitals)
hospitalRouter.get('/map', getMapHospitals)
hospitalRouter.get('/reverse-geocode', reverseGeocodeLocation)
hospitalRouter.get('/live-sync', syncLiveOsmHealthcare)
hospitalRouter.get('/completeness-stats', authAdmin, getHospitalCompletenessStats)
hospitalRouter.post('/bulk-enrich', authAdmin, bulkEnrichHospitalsEndpoint)
hospitalRouter.post('/:id/sync', authAdmin, syncHospitalData)
hospitalRouter.post('/:id/resolve-conflict', authAdmin, resolveHospitalConflictEndpoint)
hospitalRouter.get('/', listHospitals)

// Admin-protected Hospital CRUD routes
hospitalRouter.post('/add', authAdmin, addHospital)
hospitalRouter.post('/', authAdmin, addHospital)
hospitalRouter.put('/:id', authAdmin, updateHospital)
hospitalRouter.patch('/:id', authAdmin, updateHospital)
hospitalRouter.delete('/:id', authAdmin, deleteHospital)

// Patient review & public detail routes
hospitalRouter.post('/:id/reviews', authUser, addHospitalReview)
hospitalRouter.get('/:id', getHospitalById)

export default hospitalRouter


