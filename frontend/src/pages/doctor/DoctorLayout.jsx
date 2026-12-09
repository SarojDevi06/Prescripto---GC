import React, { useContext } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { AppContext } from '../../context/AppContext'
import logo from '../../assets/assets_frontend/logo.svg'
import {
    LayoutDashboard,
    Calendar,
    Users,
    Clock,
    UserCheck,
    LogOut,
    ArrowLeft,
    AlertCircle
} from 'lucide-react'

const DoctorLayout = () => {
    const navigate = useNavigate()
    const { token, dToken, doctorProfile, logoutDoctor } = useContext(AppContext)

    // Guard: Patient logged in cannot access doctor portal
    if (!dToken) {
        if (token) {
            return (
                <div className='py-28 text-center'>
                    <AlertCircle className='w-12 h-12 text-rose-500 mx-auto mb-3' />
                    <h2 className='text-xl font-bold text-gray-800'>Doctor Access Restricted</h2>
                    <p className='text-xs text-gray-500 mt-1 max-w-sm mx-auto'>
                        You are currently signed in as a Patient. The Doctor Clinical Portal is restricted to verified healthcare professionals.
                    </p>
                    <div className='flex items-center justify-center gap-3 mt-5'>
                        <button
                            onClick={() => navigate('/')}
                            className='bg-primary text-white text-xs font-semibold px-6 py-2.5 rounded-full'
                        >
                            Return to Homepage
                        </button>
                        <button
                            onClick={() => navigate('/login?role=doctor')}
                            className='bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold px-6 py-2.5 rounded-full'
                        >
                            Switch to Doctor Login
                        </button>
                    </div>
                </div>
            )
        }

        return (
            <div className='py-28 text-center'>
                <AlertCircle className='w-12 h-12 text-amber-500 mx-auto mb-3' />
                <h2 className='text-xl font-bold text-gray-800'>Doctor Access Required</h2>
                <p className='text-xs text-gray-500 mt-1 max-w-sm mx-auto'>
                    Please sign in with your doctor credentials to access your professional clinical portal.
                </p>
                <button
                    onClick={() => navigate('/login?role=doctor')}
                    className='mt-5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-6 py-2.5 rounded-full'
                >
                    Sign in to Doctor Portal
                </button>
            </div>
        )
    }

    const isPending = doctorProfile?.approvalStatus === 'pending'

    return (
        <div className='min-h-screen bg-slate-50/70 px-4 sm:px-8 py-4'>
            {/* Top Bar for Doctor Portal */}
            <div className='bg-white border border-gray-200 rounded-2xl px-6 py-3.5 mb-6 flex items-center justify-between shadow-xs'>
                <div className='flex items-center gap-4'>
                    <img
                        onClick={() => navigate('/')}
                        src={logo}
                        alt='Prescripto'
                        className='w-32 sm:w-36 cursor-pointer'
                    />
                    <span className='hidden sm:inline-block h-5 w-px bg-gray-200'></span>
                    <span className='text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200'>
                        Doctor Clinical Portal
                    </span>
                </div>

                <div className='flex items-center gap-3'>
                    <button
                        onClick={() => navigate('/')}
                        className='text-xs font-medium text-gray-600 hover:text-gray-900 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition hidden sm:inline-flex items-center gap-1.5'
                    >
                        <ArrowLeft className='w-3.5 h-3.5' />
                        View Website
                    </button>

                    <div className='flex items-center gap-2 pl-3 border-l border-gray-200'>
                        <div className='text-right hidden sm:block'>
                            <p className='text-xs font-bold text-gray-900'>{doctorProfile?.name || 'Doctor'}</p>
                            <p className='text-[10px] text-gray-500'>{doctorProfile?.speciality || 'Specialist'}</p>
                        </div>

                        <button
                            onClick={() => {
                                logoutDoctor()
                                navigate('/login?role=doctor')
                            }}
                            className='text-xs font-semibold text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1'
                        >
                            <LogOut className='w-3.5 h-3.5' />
                            Logout
                        </button>
                    </div>
                </div>
            </div>

            {/* Pending Approval Notice */}
            {isPending && (
                <div className='bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 mb-6 text-xs flex items-center gap-3'>
                    <AlertCircle className='w-5 h-5 text-amber-600 shrink-0' />
                    <div>
                        <strong className='font-bold'>Account Pending Administrator Approval:</strong> Your doctor registration has been received and is currently under review by our hospital administrator. Once approved, your profile will be publicly listed and open for patient bookings.
                    </div>
                </div>
            )}

            {/* Main Portal Container */}
            <div className='flex flex-col lg:flex-row items-start gap-6'>
                {/* Doctor Sidebar Navigation */}
                <aside className='w-full lg:w-64 bg-white border border-gray-200 rounded-2xl p-4 shadow-xs shrink-0 flex flex-col gap-1.5'>
                    <p className='text-[10px] font-bold uppercase tracking-wider text-gray-400 px-3 py-1.5'>
                        Doctor Workspace
                    </p>

                    <NavLink
                        to='/doctor/dashboard'
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                                isActive
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-gray-600 hover:bg-gray-100'
                            }`
                        }
                    >
                        <LayoutDashboard className='w-4 h-4' />
                        Dashboard Overview
                    </NavLink>

                    <NavLink
                        to='/doctor/appointments'
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                                isActive
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-gray-600 hover:bg-gray-100'
                            }`
                        }
                    >
                        <Calendar className='w-4 h-4' />
                        Appointments
                    </NavLink>

                    <NavLink
                        to='/doctor/queue'
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                                isActive
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-gray-600 hover:bg-gray-100'
                            }`
                        }
                    >
                        <Users className='w-4 h-4' />
                        Live Clinic Queue
                    </NavLink>

                    <NavLink
                        to='/doctor/schedule'
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                                isActive
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-gray-600 hover:bg-gray-100'
                            }`
                        }
                    >
                        <Clock className='w-4 h-4' />
                        Schedule & Leave
                    </NavLink>

                    <NavLink
                        to='/doctor/profile'
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                                isActive
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-gray-600 hover:bg-gray-100'
                            }`
                        }
                    >
                        <UserCheck className='w-4 h-4' />
                        Doctor Profile
                    </NavLink>
                </aside>

                {/* Subpage Content */}
                <main className='flex-1 w-full'>
                    <Outlet />
                </main>
            </div>
        </div>
    )
}

export default DoctorLayout
