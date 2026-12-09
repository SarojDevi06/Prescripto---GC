import express from 'express'
import {
    bookAppointment,
    getUserAppointments,
    cancelAppointment,
    rescheduleAppointment,
    getAppointmentQueue,
    validateVideoRoomAccess,
    sendVideoSignal,
    getVideoSignals,
    endVideoCall,
    getAppointmentPrescription,
    reportAppointmentIssue,
    escalateDoctorNoShow,
    requestInstantConsultation,
    getInstantConsultationStatus
} from '../controllers/appointmentController.js'
import authUser from '../middleware/authUser.js'
import authParticipant from '../middleware/authParticipant.js'

const appointmentRouter = express.Router()

appointmentRouter.post('/book', authUser, bookAppointment)
appointmentRouter.post('/instant-request', authUser, requestInstantConsultation)
appointmentRouter.get('/instant-status/:appointmentId', authParticipant, getInstantConsultationStatus)
appointmentRouter.get('/my-appointments', authUser, getUserAppointments)
appointmentRouter.put('/cancel', authUser, cancelAppointment)
appointmentRouter.put('/reschedule', authUser, rescheduleAppointment)
appointmentRouter.post('/report-issue', authUser, reportAppointmentIssue)
appointmentRouter.post('/doctor-no-show-escalate', authParticipant, escalateDoctorNoShow)
appointmentRouter.get('/queue/:appointmentId', authUser, getAppointmentQueue)

// Video consultation and digital prescription routes (accessed by either authenticated patient or doctor)
appointmentRouter.get('/video/access/:appointmentId', authParticipant, validateVideoRoomAccess)
appointmentRouter.post('/video/signal/:appointmentId', authParticipant, sendVideoSignal)
appointmentRouter.get('/video/signal/:appointmentId', authParticipant, getVideoSignals)
appointmentRouter.post('/video/end/:appointmentId', authParticipant, endVideoCall)
appointmentRouter.get('/prescription/:appointmentId', authParticipant, getAppointmentPrescription)

export default appointmentRouter
