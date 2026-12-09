import React, { Suspense, lazy } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'

// Unified Global Layout for all Public and Patient Pages
import PublicLayout from './layouts/PublicLayout'

// Patient / Public Pages
import Home from './pages/Home'
import Doctors from './pages/Doctors'
import Hospitals from './pages/Hospitals'
import HospitalDetails from './pages/HospitalDetails'
import ExploreHealthcareMap from './pages/ExploreHealthcareMap'
import Login from './pages/Login'
import Appointment from './pages/Appointment'
import Myprofile from './pages/Myprofile'
import PatientDashboard from './pages/PatientDashboard'

// Video Consultation Room
const VideoConsultation = lazy(() => import('./pages/VideoConsultation'))

// Lazy-loaded Doctor Portal Pages
const DoctorLayout = lazy(() => import('./pages/doctor/DoctorLayout'))
const DoctorDashboard = lazy(() => import('./pages/doctor/DoctorDashboard'))
const DoctorAppointments = lazy(() => import('./pages/doctor/DoctorAppointments'))
const DoctorQueue = lazy(() => import('./pages/doctor/DoctorQueue'))
const DoctorSchedule = lazy(() => import('./pages/doctor/DoctorSchedule'))
const DoctorProfile = lazy(() => import('./pages/doctor/DoctorProfile'))

// Lazy-loaded Admin Portal Pages
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))
const AdminDoctors = lazy(() => import('./pages/admin/AdminDoctors'))
const AdminPatients = lazy(() => import('./pages/admin/AdminPatients'))
const AdminHospitals = lazy(() => import('./pages/admin/AdminHospitals'))
const AdminAppointments = lazy(() => import('./pages/admin/AdminAppointments'))
const AdminMessages = lazy(() => import('./pages/admin/AdminMessages'))
const AdminStaff = lazy(() => import('./pages/admin/AdminStaff'))
const AdminAuditLogs = lazy(() => import('./pages/admin/AdminAuditLogs'))

const LoadingFallback = () => (
    <div className='py-28 text-center text-gray-500 text-sm'>
        <div className='w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
        Loading Prescripto...
    </div>
)

const App = () => {
    return (
        <Suspense fallback={<LoadingFallback />}>
            <Routes>
                {/* 1. Global Public & Patient Layout (Navbar, Content Container, Footer & AI Assistant) */}
                <Route element={<PublicLayout />}>
                    <Route path='/' element={<Home />} />
                    <Route path='/doctors' element={<Doctors />} />
                    <Route path='/doctors-near-me' element={<Navigate to='/hospitals?tab=doctors' replace />} />
                    <Route path='/hospitals' element={<Hospitals />} />
                    <Route path='/hospital/:id' element={<HospitalDetails />} />
                    <Route path='/explore-map' element={<ExploreHealthcareMap />} />
                    <Route path='/explore/state/:stateName' element={<Hospitals />} />
                    <Route path='/explore/city/:cityName' element={<Hospitals />} />
                    <Route path='/specialties' element={<Navigate to='/doctors' replace />} />
                    <Route path='/about' element={<Navigate to='/' replace />} />
                    <Route path='/contact' element={<Navigate to='/#contact' replace />} />
                    <Route path='/login' element={<Login />} />
                    <Route path='/appointment/:docId' element={<Appointment />} />
                    <Route path='/my-profile' element={<Myprofile />} />
                    <Route path='/dashboard' element={<PatientDashboard />} />
                    <Route path='/patient/dashboard' element={<PatientDashboard />} />
                    <Route path='/my-appointments' element={<PatientDashboard />} />
                    <Route path='/consultation/video/:appointmentId' element={<VideoConsultation />} />
                </Route>

                {/* 2. Doctor Portal Auth & Routes (Isolated clinical portal) */}
                <Route path='/doctor/login' element={<Login />} />
                <Route path='/doctor' element={<DoctorLayout />}>
                    <Route index element={<DoctorDashboard />} />
                    <Route path='dashboard' element={<DoctorDashboard />} />
                    <Route path='appointments' element={<DoctorAppointments />} />
                    <Route path='queue' element={<DoctorQueue />} />
                    <Route path='schedule' element={<DoctorSchedule />} />
                    <Route path='profile' element={<DoctorProfile />} />
                </Route>

                {/* 3. Admin & Staff Portal Auth & Routes (Isolated administration portal) */}
                <Route path='/admin/login' element={<Login />} />
                <Route path='/staff/login' element={<Login />} />
                <Route path='/staff' element={<Navigate to='/admin/messages' replace />} />
                <Route path='/admin' element={<AdminLayout />}>
                    <Route index element={<AdminDashboard />} />
                    <Route path='dashboard' element={<AdminDashboard />} />
                    <Route path='doctors' element={<AdminDoctors />} />
                    <Route path='patients' element={<AdminPatients />} />
                    <Route path='hospitals' element={<AdminHospitals />} />
                    <Route path='appointments' element={<AdminAppointments />} />
                    <Route path='messages' element={<AdminMessages />} />
                    <Route path='staff' element={<AdminStaff />} />
                    <Route path='audit-logs' element={<AdminAuditLogs />} />
                </Route>

                {/* Catch-all redirect to Home */}
                <Route path='*' element={<Navigate to='/' replace />} />
            </Routes>
        </Suspense>
    )
}

export default App
