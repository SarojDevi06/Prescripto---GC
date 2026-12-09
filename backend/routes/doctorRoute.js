import express from 'express'
import {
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
} from '../controllers/doctorController.js'
import {
    getDashboard,
    getAppointments,
    updateAppointmentStatus,
    rescheduleByDoctor,
    getQueue,
    updateQueueStatus,
    checkInPatient,
    startConsultation,
    completeAppointment,
    markPatientNoShow,
    markDoctorUnavailable,
    createAppointmentPrescription
} from '../controllers/doctorPanelController.js'
import {
    getDoctorInstantRequests,
    respondInstantConsultation
} from '../controllers/appointmentController.js'

import authAdmin from '../middleware/authAdmin.js'
import authDoctor from '../middleware/authDoctor.js'
import requireApproved from '../middleware/requireApproved.js'
import { uploadImage } from '../middleware/upload.js'
import { loginLimiter } from '../middleware/rateLimiter.js'

const doctorRouter = express.Router()

// ----- Public -----
doctorRouter.get('/list', getDoctors)
doctorRouter.get('/nearby', getNearbyDoctors)
doctorRouter.get('/external-search', searchExternalDoctors)
doctorRouter.post('/:id/invite', inviteExternalDoctor)
doctorRouter.post('/:id/claim', claimExternalDoctorProfile)
doctorRouter.post('/register', loginLimiter, registerDoctor)
doctorRouter.post('/login', loginLimiter, doctorLogin)

// ----- Admin only -----
doctorRouter.post('/add', authAdmin, addDoctor)

// ----- Doctor (any status, so a doctor can see "waiting for approval") -----
doctorRouter.get('/profile', authDoctor, getDoctorProfile)
doctorRouter.put('/profile', authDoctor, updateDoctorProfile)
doctorRouter.put('/live-status', authDoctor, updateDoctorLiveStatus)
doctorRouter.post('/video-consultation/request', authDoctor, requestVideoConsultationActivation)
doctorRouter.put('/video-consultation/toggle', authDoctor, toggleOnlineVideoConsultation)
doctorRouter.put('/image', authDoctor, uploadImage, updateDoctorImage)
doctorRouter.get('/instant-requests', authDoctor, getDoctorInstantRequests)
doctorRouter.put('/instant-respond/:appointmentId', authDoctor, respondInstantConsultation)

// ----- Approved doctors only -----
doctorRouter.put('/availability', authDoctor, requireApproved, updateAvailability)
doctorRouter.get('/dashboard', authDoctor, requireApproved, getDashboard)
doctorRouter.get('/appointments', authDoctor, requireApproved, getAppointments)
doctorRouter.put('/appointments/:id/status', authDoctor, requireApproved, updateAppointmentStatus)
doctorRouter.put('/appointments/:id/check-in', authDoctor, requireApproved, checkInPatient)
doctorRouter.put('/appointments/:id/start-consultation', authDoctor, requireApproved, startConsultation)
doctorRouter.put('/appointments/:id/complete', authDoctor, requireApproved, completeAppointment)
doctorRouter.put('/appointments/:id/no-show', authDoctor, requireApproved, markPatientNoShow)
doctorRouter.put('/appointments/:id/doctor-unavailable', authDoctor, requireApproved, markDoctorUnavailable)
doctorRouter.post('/appointments/:id/prescription', authDoctor, requireApproved, createAppointmentPrescription)
doctorRouter.put('/appointments/:id/reschedule', authDoctor, requireApproved, rescheduleByDoctor)
doctorRouter.put('/appointments/:id/queue', authDoctor, requireApproved, updateQueueStatus)
doctorRouter.get('/queue', authDoctor, requireApproved, getQueue)

// ----- Public routes with an id. They must stay LAST, or "/:id" would
// catch words like "profile", "nearby", and "dashboard" above. -----
doctorRouter.get('/:id/slots', getDoctorSlots)
doctorRouter.get('/:id', getDoctorById)

export default doctorRouter
