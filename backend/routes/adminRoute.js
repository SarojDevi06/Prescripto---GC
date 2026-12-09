import express from 'express'
import { adminLogin, getAdminProfile, getDashboard } from '../controllers/adminController.js'
import {
    listDoctors,
    setDoctorApproval,
    updateDoctor,
    updateDoctorAvailabilityByAdmin,
    deleteDoctor,
    updateDoctorImageByAdmin,
    listPatients,
    setPatientBlocked,
    listAppointments,
    cancelAppointmentByAdmin,
    resolveAppointmentDispute,
    updateAppointmentStatusByAdmin,
    getDoctorAttendanceMetrics,
    markRefunded,
    listHospitals,
    getHospitalAdminById,
    createHospital,
    updateHospital,
    verifyHospital,
    deleteHospital,
    bulkImportHospitals,
    bulkImportDoctors,
    listSpecialties,
    createSpecialty,
    updateSpecialty,
    listAuditLogs,
    listMessages,
    listConsultationDoctors,
    approveDoctorVideoConsultation,
    rejectDoctorVideoConsultation,
    suspendDoctorVideoConsultation,
    getConsultationAnalytics,
    getOnlineDoctorDiagnosticReport,
    adminAddOnlineDoctor,
    getComprehensiveDoctorDiagnostic,
    getExternalDoctorIntegrationStatus,
    syncExternalDoctorsAdmin,
    listExternalDoctorsAdmin,
    verifyDoctorNmcAdmin,
    resolveDoctorConflictAdmin,
    listDoctorClaimsAdmin,
    reviewDoctorClaimAdmin,
    listExternalSyncLogsAdmin,
    testAbdmConnectionAdmin,
    getDoctorPayrollSummaryAdmin,
    updateDoctorPayrollConfigAdmin,
    markDoctorSalaryPaidAdmin
} from '../controllers/adminManageController.js'
import {
    createStaff,
    listStaff,
    updateStaff,
    toggleStaffActive,
    deleteStaff
} from '../controllers/staffController.js'
import {
    listQueries,
    getQueryById,
    assignQuery,
    updateQueryStatus,
    escalateQuery,
    addInternalNote,
    replyToQuery,
    getQueryAnalytics
} from '../controllers/queryController.js'
import {
    getHospitalCompletenessStats,
    syncHospitalData,
    bulkEnrichHospitalsEndpoint,
    resolveHospitalConflictEndpoint
} from '../controllers/hospitalController.js'

import authAdmin from '../middleware/authAdmin.js'
import { authStaffOrAdmin } from '../middleware/authStaff.js'
import { uploadImage } from '../middleware/upload.js'
import { loginLimiter } from '../middleware/rateLimiter.js'

const adminRouter = express.Router()

adminRouter.post('/login', loginLimiter, adminLogin)

// Base authenticator: Requires either valid Admin or active Staff
adminRouter.use(authStaffOrAdmin)

// Shared Portal Routes (accessible to Admin and Support Staff)
adminRouter.get('/profile', getAdminProfile)
adminRouter.get('/dashboard', getDashboard)
adminRouter.get('/messages', listMessages)

// Query desk and real-time analytics (/queries/analytics explicitly before /queries/:id)
adminRouter.get('/queries/analytics', getQueryAnalytics)
adminRouter.get('/query/analytics', getQueryAnalytics)
adminRouter.get('/queries', listQueries)
adminRouter.get('/query', listQueries)
adminRouter.get('/queries/:id', getQueryById)
adminRouter.get('/query/:id', getQueryById)
adminRouter.put('/queries/:id/assign', assignQuery)
adminRouter.put('/query/:id/assign', assignQuery)
adminRouter.put('/queries/:id/status', updateQueryStatus)
adminRouter.put('/query/:id/status', updateQueryStatus)
adminRouter.put('/queries/:id/escalate', escalateQuery)
adminRouter.put('/query/:id/escalate', escalateQuery)
adminRouter.post('/queries/:id/notes', addInternalNote)
adminRouter.post('/query/:id/notes', addInternalNote)
adminRouter.post('/queries/:id/reply', replyToQuery)
adminRouter.post('/query/:id/reply', replyToQuery)
adminRouter.get('/audit-logs', listAuditLogs)

// Staff Directory listing (accessible to Admin & Staff for ticket assignment)
adminRouter.get('/staff', listStaff)

// -------------------------------------------------------------
// STRICT ADMIN-ONLY PRIVILEGED ROUTES
// -------------------------------------------------------------
adminRouter.use(authAdmin)

// Video Consultation Approvals & Oversight
adminRouter.get('/consultations/analytics', getConsultationAnalytics)
adminRouter.get('/consultations/diagnostic', getOnlineDoctorDiagnosticReport)
adminRouter.get('/online-doctors/diagnostic', getOnlineDoctorDiagnosticReport)
adminRouter.post('/online-doctors/add', adminAddOnlineDoctor)
adminRouter.post('/doctors/online', adminAddOnlineDoctor)
adminRouter.get('/consultations/doctors', listConsultationDoctors)
adminRouter.put('/consultations/:doctorId/approve', approveDoctorVideoConsultation)
adminRouter.put('/consultations/:doctorId/reject', rejectDoctorVideoConsultation)
adminRouter.put('/consultations/:doctorId/suspend', suspendDoctorVideoConsultation)

adminRouter.get('/doctors/diagnostic', getComprehensiveDoctorDiagnostic)
adminRouter.get('/payroll/summary', getDoctorPayrollSummaryAdmin)
adminRouter.put('/payroll/doctor/:doctorId/config', updateDoctorPayrollConfigAdmin)
adminRouter.post('/payroll/doctor/:doctorId/pay', markDoctorSalaryPaidAdmin)
adminRouter.get('/external-doctors/status', getExternalDoctorIntegrationStatus)
adminRouter.post('/external-doctors/test-abdm', testAbdmConnectionAdmin)
adminRouter.post('/external-doctors/sync', syncExternalDoctorsAdmin)
adminRouter.get('/external-doctors/claims', listDoctorClaimsAdmin)
adminRouter.put('/external-doctors/claims/:claimId/review', reviewDoctorClaimAdmin)
adminRouter.get('/external-doctors/sync-logs', listExternalSyncLogsAdmin)
adminRouter.post('/external-doctors/:id/verify-nmc', verifyDoctorNmcAdmin)
adminRouter.post('/external-doctors/:id/resolve-conflict', resolveDoctorConflictAdmin)
adminRouter.get('/external-doctors', listExternalDoctorsAdmin)

adminRouter.get('/doctors', listDoctors)
adminRouter.put('/doctors/:id/approval', setDoctorApproval)
adminRouter.put('/doctors/:id/availability', updateDoctorAvailabilityByAdmin)
adminRouter.put('/doctors/:id/image', uploadImage, updateDoctorImageByAdmin)
adminRouter.put('/doctors/:id', updateDoctor)
adminRouter.delete('/doctors/:id', deleteDoctor)

adminRouter.get('/patients', listPatients)
adminRouter.put('/patients/:id/block', setPatientBlocked)

adminRouter.get('/appointments', listAppointments)
adminRouter.get('/appointments/monitoring/doctor-metrics', getDoctorAttendanceMetrics)
adminRouter.put('/appointments/:id/resolve-dispute', resolveAppointmentDispute)
adminRouter.put('/appointments/:id/status', updateAppointmentStatusByAdmin)
adminRouter.put('/appointments/:id/cancel', cancelAppointmentByAdmin)
adminRouter.put('/appointments/:id/refund', markRefunded)

adminRouter.get('/hospitals/completeness-stats', getHospitalCompletenessStats)
adminRouter.post('/hospitals/bulk-enrich', bulkEnrichHospitalsEndpoint)
adminRouter.get('/hospitals', listHospitals)
adminRouter.get('/hospitals/:id', getHospitalAdminById)
adminRouter.post('/hospitals', createHospital)
adminRouter.post('/hospitals/:id/sync', syncHospitalData)
adminRouter.post('/hospitals/:id/resolve-conflict', resolveHospitalConflictEndpoint)
adminRouter.put('/hospitals/:id/verify', verifyHospital)
adminRouter.put('/hospitals/:id', updateHospital)
adminRouter.delete('/hospitals/:id', deleteHospital)

adminRouter.post('/import/hospitals', bulkImportHospitals)
adminRouter.post('/import/doctors', bulkImportDoctors)

adminRouter.get('/specialties', listSpecialties)
adminRouter.post('/specialties', createSpecialty)
adminRouter.put('/specialties/:id', updateSpecialty)

// Staff Management Mutations (Admin-only)
adminRouter.post('/staff', createStaff)
adminRouter.put('/staff/:id/status', toggleStaffActive)
adminRouter.put('/staff/:id', updateStaff)
adminRouter.delete('/staff/:id', deleteStaff)

export default adminRouter
