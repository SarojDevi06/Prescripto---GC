import React, { useContext, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../../context/AppContext'
import logo from '../../assets/assets_frontend/logo.svg'
import {
    LayoutDashboard,
    Stethoscope,
    Users,
    Building2,
    Calendar,
    MessageSquare,
    UserCheck,
    LogOut,
    ArrowLeft,
    ShieldAlert,
    KeyRound,
    Lock
} from 'lucide-react'
import PasswordField from '../../components/PasswordField'

const AdminLayout = () => {
    const navigate = useNavigate()
    const { token, dToken, aToken, adminProfile, loadAdminProfileData, logoutAdmin, backendUrl } = useContext(AppContext)
    const isStaff = Boolean(adminProfile?.isStaff)

    // Password change state for first-time staff login
    const [currentPassword, setCurrentPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [isSubmittingPassword, setIsSubmittingPassword] = useState(false)
    const [passwordDismissed, setPasswordDismissed] = useState(false)

    const handlePasswordChangeSubmit = async (e) => {
        e.preventDefault()
        if (newPassword.length < 8) {
            toast.warn('New password must be at least 8 characters long.')
            return
        }
        if (newPassword !== confirmPassword) {
            toast.warn('New password and confirmation do not match.')
            return
        }

        setIsSubmittingPassword(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/staff/change-password`,
                { currentPassword, newPassword },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success('Your permanent password has been set! You can now access your staff dashboard.')
                if (adminProfile) adminProfile.mustChangePassword = false
                setPasswordDismissed(true)
                loadAdminProfileData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Password change error:', error)
            toast.error(error.response?.data?.message || 'Failed to update password. Please check your current password.')
        } finally {
            setIsSubmittingPassword(false)
        }
    }

    // Guard: Require admin/staff token
    if (!aToken) {
        if (token || dToken) {
            return (
                <div className='py-28 text-center'>
                    <ShieldAlert className='w-12 h-12 text-rose-600 mx-auto mb-3' />
                    <h2 className='text-xl font-bold text-gray-800'>Administrator Access Denied</h2>
                    <p className='text-xs text-gray-500 mt-1 max-w-sm mx-auto'>
                        This administrative area is strictly restricted to system administrators with privileged role access.
                    </p>
                    <button
                        onClick={() => navigate('/')}
                        className='mt-5 bg-primary text-white text-xs font-semibold px-6 py-2.5 rounded-full'
                    >
                        Return to Homepage
                    </button>
                </div>
            )
        }

        return (
            <div className='py-28 text-center'>
                <ShieldAlert className='w-12 h-12 text-purple-600 mx-auto mb-3' />
                <h2 className='text-xl font-bold text-gray-800'>Administrator Authentication Required</h2>
                <p className='text-xs text-gray-500 mt-1 max-w-sm mx-auto'>
                    This administrative area is restricted to system administrators with privileged role access.
                </p>
                <button
                    onClick={() => navigate('/login?role=admin')}
                    className='mt-5 bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold px-6 py-2.5 rounded-full shadow-md'
                >
                    Sign in as Administrator
                </button>
            </div>
        )
    }

    return (
        <div className='min-h-screen bg-slate-50/70 px-4 sm:px-8 py-4'>
            {/* Top Bar for Admin */}
            <div className='bg-white border border-gray-200 rounded-2xl px-6 py-3.5 mb-6 flex items-center justify-between shadow-xs'>
                <div className='flex items-center gap-4'>
                    <img
                        onClick={() => navigate('/')}
                        src={logo}
                        alt='Prescripto'
                        className='w-32 sm:w-36 cursor-pointer'
                    />
                    <span className='hidden sm:inline-block h-5 w-px bg-gray-200'></span>
                    <span className='text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-1 rounded-md border border-purple-200'>
                        {isStaff ? `${adminProfile?.staffRole || 'Support Staff'} • ${adminProfile?.department || 'Operations'}` : 'System Administration Panel'}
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
                            <p className='text-xs font-bold text-gray-900'>{adminProfile?.name || 'Administrator'}</p>
                            <p className='text-[10px] text-gray-500'>{adminProfile?.email}</p>
                        </div>

                        <button
                            onClick={() => {
                                logoutAdmin()
                                navigate('/login?role=admin')
                            }}
                            className='text-xs font-semibold text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1'
                        >
                            <LogOut className='w-3.5 h-3.5' />
                            Logout
                        </button>
                    </div>
                </div>
            </div>

            {/* Admin Layout with Sidebar */}
            <div className='flex flex-col lg:flex-row items-start gap-6'>
                {/* Admin Sidebar Navigation */}
                <aside className='w-full lg:w-64 bg-white border border-gray-200 rounded-2xl p-4 shadow-xs shrink-0 flex flex-col gap-1.5'>
                    <p className='text-[10px] font-bold uppercase tracking-wider text-gray-400 px-3 py-1.5'>
                        Administration Menu
                    </p>

                    <NavLink
                        to='/admin/dashboard'
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${isActive
                                ? 'bg-purple-700 text-white shadow-xs'
                                : 'text-gray-600 hover:bg-gray-100'
                            }`
                        }
                    >
                        <LayoutDashboard className='w-4 h-4' />
                        Dashboard Overview
                    </NavLink>

                    <NavLink
                        to='/admin/messages'
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${isActive
                                ? 'bg-purple-700 text-white shadow-xs'
                                : 'text-gray-600 hover:bg-gray-100'
                            }`
                        }
                    >
                        <MessageSquare className='w-4 h-4' />
                        Support & Query Desk
                    </NavLink>

                    {!isStaff && (
                        <>
                            <NavLink
                                to='/admin/doctors'
                                className={({ isActive }) =>
                                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${isActive
                                        ? 'bg-purple-700 text-white shadow-xs'
                                        : 'text-gray-600 hover:bg-gray-100'
                                    }`
                                }
                            >
                                <Stethoscope className='w-4 h-4' />
                                Doctors & Approvals
                            </NavLink>

                            <NavLink
                                to='/admin/patients'
                                className={({ isActive }) =>
                                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${isActive
                                        ? 'bg-purple-700 text-white shadow-xs'
                                        : 'text-gray-600 hover:bg-gray-100'
                                    }`
                                }
                            >
                                <Users className='w-4 h-4' />
                                Patient Management
                            </NavLink>

                            <NavLink
                                to='/admin/hospitals'
                                className={({ isActive }) =>
                                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${isActive
                                        ? 'bg-purple-700 text-white shadow-xs'
                                        : 'text-gray-600 hover:bg-gray-100'
                                    }`
                                }
                            >
                                <Building2 className='w-4 h-4' />
                                Hospitals & Clinics
                            </NavLink>

                            <NavLink
                                to='/admin/appointments'
                                className={({ isActive }) =>
                                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${isActive
                                        ? 'bg-purple-700 text-white shadow-xs'
                                        : 'text-gray-600 hover:bg-gray-100'
                                    }`
                                }
                            >
                                <Calendar className='w-4 h-4' />
                                Appointment Records
                            </NavLink>

                            <NavLink
                                to='/admin/staff'
                                className={({ isActive }) =>
                                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${isActive
                                        ? 'bg-purple-700 text-white shadow-xs'
                                        : 'text-gray-600 hover:bg-gray-100'
                                    }`
                                }
                            >
                                <UserCheck className='w-4 h-4' />
                                Staff & Role Management
                            </NavLink>
                        </>
                    )}

                    <NavLink
                        to='/admin/audit-logs'
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${isActive
                                ? 'bg-purple-700 text-white shadow-xs'
                                : 'text-gray-600 hover:bg-gray-100'
                            }`
                        }
                    >
                        <ShieldAlert className='w-4 h-4' />
                        Audit & Verification Logs
                    </NavLink>
                </aside>

                {/* Subpage Content */}
                <main className='flex-1 w-full'>
                    <Outlet />
                </main>
            </div>

            {/* Mandatory First-Time Staff Password Update Modal */}
            {isStaff && adminProfile?.mustChangePassword && !passwordDismissed && (
                <div className='fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl border border-gray-200 shadow-2xl w-full max-w-md p-6 flex flex-col gap-4'>
                        <div className='w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-1'>
                            <KeyRound className='w-6 h-6' />
                        </div>

                        <div>
                            <h2 className='text-lg font-bold text-gray-900'>Mandatory Password Change</h2>
                            <p className='text-xs text-gray-500 mt-1 leading-relaxed'>
                                You are logging in with a temporary security credential. In compliance with support governance policy, you must set a permanent password before proceeding.
                            </p>
                        </div>

                        <form onSubmit={handlePasswordChangeSubmit} className='flex flex-col gap-3'>
                            <div>
                                <label className='block text-xs font-semibold text-gray-700 mb-1'>
                                    Temporary Password *
                                </label>
                                <PasswordField
                                    id='staff-current-password'
                                    required
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    placeholder='Enter temporary password'
                                    autoComplete='current-password'
                                    className='px-3 py-2 text-xs border-gray-200 focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block text-xs font-semibold text-gray-700 mb-1'>
                                    New Permanent Password (min 8 characters) *
                                </label>
                                <PasswordField
                                    id='staff-new-password'
                                    required
                                    minLength={8}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder='Enter at least 8 characters'
                                    autoComplete='new-password'
                                    className='px-3 py-2 text-xs border-gray-200 focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block text-xs font-semibold text-gray-700 mb-1'>
                                    Confirm New Password *
                                </label>
                                <PasswordField
                                    id='staff-confirm-password'
                                    required
                                    minLength={8}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder='Re-type new permanent password'
                                    autoComplete='new-password'
                                    className='px-3 py-2 text-xs border-gray-200 focus:border-purple-600'
                                />
                            </div>

                            <button
                                type='submit'
                                disabled={isSubmittingPassword}
                                className='w-full mt-2 bg-purple-700 hover:bg-purple-800 text-white font-bold py-2.5 rounded-xl transition shadow-xs text-xs disabled:opacity-50'
                            >
                                {isSubmittingPassword ? 'Updating Password...' : 'Set Permanent Password & Continue'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default AdminLayout
