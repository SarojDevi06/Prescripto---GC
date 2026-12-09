import express from 'express'
import {
    getPublicStats,
    getCountries,
    getStates,
    getDistricts,
    getCities,
    getLocationHierarchy,
    lookupPincode
} from '../controllers/publicController.js'
import { reverseGeocodeLocation } from '../controllers/hospitalController.js'

const publicRouter = express.Router()

publicRouter.get('/stats', getPublicStats)
publicRouter.get('/reverse-geocode', reverseGeocodeLocation)
publicRouter.get('/pincode/:pincode', lookupPincode)
publicRouter.get('/locations/countries', getCountries)
publicRouter.get('/locations/states', getStates)
publicRouter.get('/locations/districts', getDistricts)
publicRouter.get('/locations/cities', getCities)
publicRouter.get('/locations/hierarchy', getLocationHierarchy)

export default publicRouter
