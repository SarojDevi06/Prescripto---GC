import React, { useContext, useState, useRef, useEffect, useMemo } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import logo from '../assets/assets_frontend/logo.svg'
import profile_pic from '../assets/assets_frontend/profile_pic.png'
import { resolveImageUrl } from '../utils/imageHelper'
import {
    Bell,
    CheckCheck,
    Menu,
    X,
    User,
    Calendar,
    LogOut,
    Stethoscope,
    ShieldAlert,
    LayoutDashboard,
    ChevronDown,
    Building2,
    MapPin,
    Home as HomeIcon,
    Sparkles,
    ShieldCheck
} from 'lucide-react'

const Navbar = () => {
    const navigate = useNavigate()
    const location = useLocation()
    const {
        backendUrl,
        token,
        userData,
        logoutUser,
        dToken,
        doctorProfile,
        logoutDoctor,
        aToken,
        adminProfile,
        logoutAdmin,
        notifications = [],
        unreadCount = 0,
        markNotificationAsRead,
        markAllNotificationsAsRead
    } = useContext(AppContext)

    const [showMobileMenu, setShowMobileMenu] = useState(false)
    const [showNotifications, setShowNotifications] = useState(false)
    const [showSignInMenu, setShowSignInMenu] = useState(false)

    const signInMenuRef = useRef(null)
    const notifMenuRef = useRef(null)

    // Current route matchers for robust active tab highlight across sub-paths
    const currentPath = location.pathname

    const isHomeActive = currentPath === '/'
    const isDoctorsActive = currentPath.startsWith('/doctors') || currentPath.startsWith('/appointment')
    const isHospitalsActive =
        currentPath.startsWith('/hospitals') ||
        currentPath.startsWith('/hospital/') ||
        currentPath.startsWith('/explore/state') ||
        currentPath.startsWith('/explore/city')
    const isMapActive = currentPath === '/explore-map'
    const isDashboardActive =
        currentPath.startsWith('/dashboard') ||
        currentPath.startsWith('/patient') ||
        currentPath.startsWith('/my-appointments') ||
        currentPath.startsWith('/my-profile')

    // Close dropdowns on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (signInMenuRef.current && !signInMenuRef.current.contains(e.target)) {
                setShowSignInMenu(false)
            }
            if (notifMenuRef.current && !notifMenuRef.current.contains(e.target)) {
                setShowNotifications(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    // Prevent body scroll when mobile menu is open
    useEffect(() => {
        if (showMobileMenu) {
            document.body.style.overflow = 'hidden'
        } else {
            document.body.style.overflow = 'unset'
        }
        return () => {
            document.body.style.overflow = 'unset'
        }
    }, [showMobileMenu])

    // Close mobile menu on Escape key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setShowMobileMenu(false)
                setShowSignInMenu(false)
                setShowNotifications(false)
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [])

    return (
        <header className='sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-gray-200/80 shadow-2xs transition-all'>
            <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8'>
                <div className='flex items-center justify-between h-16 sm:h-18 gap-4'>
                    {/* Brand Logo & Context Badges */}
                    <div className='flex items-center gap-3 sm:gap-5 shrink-0'>
                        <Link
                            to='/'
                            className='flex items-center gap-2 group transition-transform active:scale-95'
                            aria-label='Prescripto Home'
                        >
                            <img
                                className='w-32 sm:w-38 object-contain'
                                src={logo}
                                alt='Prescripto'
                            />
                        </Link>

                        {/* Doctor Portal Active Indicator */}
                        {dToken && (
                            <Link
                                to='/doctor/dashboard'
                                className='hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full hover:bg-emerald-100 transition'
                            >
                                <Stethoscope className='w-3.5 h-3.5' />
                                <span>Doctor: {doctorProfile?.name || 'Portal'}</span>
                            </Link>
                        )}

                        {/* Admin Panel Active Indicator */}
                        {aToken && (
                            <Link
                                to='/admin/dashboard'
                                className='hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 px-3 py-1 rounded-full hover:bg-purple-100 transition'
                            >
                                <ShieldAlert className='w-3.5 h-3.5' />
                                <span>Admin Panel</span>
                            </Link>
                        )}
                    </div>

                    {/* Main Desktop Navigation Links */}
                    <nav className='hidden md:flex items-center gap-1 lg:gap-2 text-xs lg:text-sm font-medium'>
                        <Link
                            to='/'
                            className={`relative px-3.5 py-2 rounded-xl transition-all ${isHomeActive
                                    ? 'text-primary font-bold bg-indigo-50/80'
                                    : 'text-gray-600 hover:text-primary hover:bg-gray-50'
                                }`}
                        >
                            <span className='flex items-center gap-1.5'>
                                <HomeIcon className='w-4 h-4' />
                                Home
                            </span>
                            {isHomeActive && (
                                <span className='absolute bottom-0 left-3 right-3 h-0.5 bg-primary rounded-full'></span>
                            )}
                        </Link>

                        <Link
                            to='/doctors'
                            className={`relative px-3.5 py-2 rounded-xl transition-all ${isDoctorsActive
                                    ? 'text-primary font-bold bg-indigo-50/80'
                                    : 'text-gray-600 hover:text-primary hover:bg-gray-50'
                                }`}
                        >
                            <span className='flex items-center gap-1.5'>
                                <Stethoscope className='w-4 h-4' />
                                All Doctors
                            </span>
                            {isDoctorsActive && (
                                <span className='absolute bottom-0 left-3 right-3 h-0.5 bg-primary rounded-full'></span>
                            )}
                        </Link>

                        <Link
                            to='/hospitals'
                            className={`relative px-3.5 py-2 rounded-xl transition-all ${isHospitalsActive
                                    ? 'text-primary font-bold bg-indigo-50/80'
                                    : 'text-gray-600 hover:text-primary hover:bg-gray-50'
                                }`}
                        >
                            <span className='flex items-center gap-1.5'>
                                <Building2 className='w-4 h-4' />
                                Hospitals &amp; Nearby
                            </span>
                            {isHospitalsActive && (
                                <span className='absolute bottom-0 left-3 right-3 h-0.5 bg-primary rounded-full'></span>
                            )}
                        </Link>

                        <Link
                            to='/explore-map'
                            className={`relative px-3.5 py-2 rounded-xl transition-all ${isMapActive
                                    ? 'text-primary font-bold bg-indigo-50/80'
                                    : 'text-gray-600 hover:text-primary hover:bg-gray-50'
                                }`}
                        >
                            <span className='flex items-center gap-1.5'>
                                <MapPin className='w-4 h-4' />
                                Healthcare Map
                            </span>
                            {isMapActive && (
                                <span className='absolute bottom-0 left-3 right-3 h-0.5 bg-primary rounded-full'></span>
                            )}
                        </Link>

                        {/* Patient Dashboard Link (if patient authenticated) */}
                        {token && (
                            <Link
                                to='/dashboard'
                                className={`relative px-3.5 py-2 rounded-xl transition-all ${isDashboardActive
                                        ? 'text-primary font-bold bg-indigo-50/80'
                                        : 'text-gray-600 hover:text-primary hover:bg-gray-50'
                                    }`}
                            >
                                <span className='flex items-center gap-1.5'>
                                    <LayoutDashboard className='w-4 h-4' />
                                    Dashboard
                                </span>
                                {isDashboardActive && (
                                    <span className='absolute bottom-0 left-3 right-3 h-0.5 bg-primary rounded-full'></span>
                                )}
                            </Link>
                        )}
                    </nav>

                    {/* Right Action Menu */}
                    <div className='flex items-center gap-2 sm:gap-3'>
                        {/* Doctor Portal Quick-Access */}
                        {dToken && (
                            <Link
                                to='/doctor/dashboard'
                                className='hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-50 text-emerald-700 px-3.5 py-2 rounded-xl border border-emerald-200 hover:bg-emerald-100 transition'
                            >
                                <Stethoscope className='w-3.5 h-3.5' />
                                <span>Doctor Portal</span>
                            </Link>
                        )}

                        {/* Admin Portal Quick-Access */}
                        {aToken && (
                            <Link
                                to='/admin/dashboard'
                                className='hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold bg-purple-50 text-purple-700 px-3.5 py-2 rounded-xl border border-purple-200 hover:bg-purple-100 transition'
                            >
                                <ShieldAlert className='w-3.5 h-3.5' />
                                <span>Admin Panel</span>
                            </Link>
                        )}

                        {/* Notification Bell */}
                        {(token || dToken || aToken) && (
                            <div className='relative' ref={notifMenuRef}>
                                <button
                                    onClick={() => setShowNotifications(!showNotifications)}
                                    className='relative p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition'
                                    aria-label='Notifications'
                                >
                                    <Bell className='w-5 h-5' />
                                    {unreadCount > 0 && (
                                        <span className='absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white animate-pulse'>
                                            {unreadCount > 9 ? '9+' : unreadCount}
                                        </span>
                                    )}
                                </button>

                                {/* Notifications Drawer */}
                                {showNotifications && (
                                    <div className='absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white shadow-2xl border border-gray-200 p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150'>
                                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                                            <div className='flex items-center gap-2'>
                                                <h4 className='font-semibold text-gray-900 text-sm'>Notifications</h4>
                                                {unreadCount > 0 && (
                                                    <span className='text-xs bg-red-100 text-red-600 font-medium px-2 py-0.5 rounded-full'>
                                                        {unreadCount} new
                                                    </span>
                                                )}
                                            </div>
                                            {unreadCount > 0 && (
                                                <button
                                                    onClick={markAllNotificationsAsRead}
                                                    className='text-xs text-primary hover:underline font-medium inline-flex items-center gap-1'
                                                >
                                                    <CheckCheck className='w-3.5 h-3.5' />
                                                    Mark all read
                                                </button>
                                            )}
                                        </div>

                                        <div className='max-h-72 overflow-y-auto divide-y divide-gray-100 mt-2'>
                                            {notifications.length === 0 ? (
                                                <div className='py-8 text-center text-xs text-gray-400'>
                                                    No notifications yet.
                                                </div>
                                            ) : (
                                                notifications.map((item) => (
                                                    <div
                                                        key={item._id}
                                                        onClick={() => !item.isRead && markNotificationAsRead(item._id)}
                                                        className={`py-3 px-2 rounded-lg cursor-pointer transition text-left ${item.isRead ? 'opacity-70 hover:bg-gray-50' : 'bg-blue-50/50 hover:bg-blue-50'
                                                            }`}
                                                    >
                                                        <div className='flex items-start justify-between gap-2'>
                                                            <p className={`text-xs ${item.isRead ? 'font-medium text-gray-800' : 'font-semibold text-primary'}`}>
                                                                {item.title}
                                                            </p>
                                                            {!item.isRead && (
                                                                <span className='w-2 h-2 rounded-full bg-primary shrink-0 mt-1'></span>
                                                            )}
                                                        </div>
                                                        <p className='text-xs text-gray-600 mt-1 leading-relaxed'>
                                                            {item.message}
                                                        </p>
                                                        <span className='text-[10px] text-gray-400 mt-1 block'>
                                                            {new Date(item.createdAt).toLocaleDateString([], {
                                                                month: 'short',
                                                                day: 'numeric',
                                                                hour: '2-digit',
                                                                minute: '2-digit'
                                                            })}
                                                        </span>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Patient Authentication / User Profile Dropdown */}
                        {token ? (
                            <div className='flex items-center gap-2 cursor-pointer group relative'>
                                <div className='flex items-center gap-2 p-1 rounded-full hover:bg-gray-100 transition'>
                                    <img
                                        className='w-9 h-9 rounded-full object-cover border-2 border-primary/30'
                                        src={resolveImageUrl(userData?.image, backendUrl) || profile_pic}
                                        onError={(e) => {
                                            e.currentTarget.src = profile_pic
                                        }}
                                        alt='Patient profile'
                                    />
                                    <ChevronDown className='w-3.5 h-3.5 text-gray-400 group-hover:rotate-180 transition-transform' />
                                </div>

                                {/* Dropdown Menu for Patient */}
                                <div className='absolute top-full right-0 pt-2 text-sm font-medium text-gray-700 z-50 hidden group-hover:block'>
                                    <div className='min-w-56 bg-white rounded-2xl shadow-xl border border-gray-100 flex flex-col p-2'>
                                        <div className='px-3 py-2 border-b border-gray-100 text-xs'>
                                            <p className='font-bold text-gray-900 truncate'>{userData?.name || 'Patient'}</p>
                                            <p className='text-gray-500 truncate'>{userData?.email}</p>
                                        </div>

                                        <Link
                                            to='/dashboard'
                                            className='flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-indigo-50/70 hover:text-primary transition'
                                        >
                                            <LayoutDashboard className='w-4 h-4 text-gray-400' />
                                            Patient Dashboard
                                        </Link>

                                        <Link
                                            to='/my-appointments'
                                            className='flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-indigo-50/70 hover:text-primary transition'
                                        >
                                            <Calendar className='w-4 h-4 text-gray-400' />
                                            My Appointments
                                        </Link>

                                        <Link
                                            to='/my-profile'
                                            className='flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-indigo-50/70 hover:text-primary transition'
                                        >
                                            <User className='w-4 h-4 text-gray-400' />
                                            My Profile
                                        </Link>

                                        <div className='border-t border-gray-100 my-1'></div>

                                        <button
                                            onClick={() => {
                                                logoutUser()
                                                navigate('/login')
                                            }}
                                            className='flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 transition w-full'
                                        >
                                            <LogOut className='w-4 h-4 text-rose-500' />
                                            Logout
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : dToken ? (
                            /* Doctor Logged In Actions */
                            <div className='flex items-center gap-2'>
                                <button
                                    onClick={() => {
                                        logoutDoctor()
                                        navigate('/doctor/login')
                                    }}
                                    className='text-xs font-medium text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1'
                                >
                                    <LogOut className='w-3.5 h-3.5' />
                                    <span>Doctor Logout</span>
                                </button>
                            </div>
                        ) : aToken ? (
                            /* Admin Logged In Actions */
                            <div className='flex items-center gap-2'>
                                <button
                                    onClick={() => {
                                        logoutAdmin()
                                        navigate('/admin/login')
                                    }}
                                    className='text-xs font-medium text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1'
                                >
                                    <LogOut className='w-3.5 h-3.5' />
                                    <span>Admin Logout</span>
                                </button>
                            </div>
                        ) : (
                            /* Guest: Role-Based Sign In Popover */
                            <div className='relative' ref={signInMenuRef}>
                                <button
                                    onClick={() => setShowSignInMenu(!showSignInMenu)}
                                    className='bg-primary text-white text-xs sm:text-sm font-semibold px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl hover:bg-indigo-700 transition shadow-xs flex items-center gap-1.5'
                                >
                                    <span>Sign In</span>
                                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showSignInMenu ? 'rotate-180' : ''}`} />
                                </button>

                                {showSignInMenu && (
                                    <div className='absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-gray-200 p-2 z-50 animate-in fade-in zoom-in-95 duration-100'>
                                        <p className='text-[10px] font-bold uppercase tracking-wider text-gray-400 px-3 py-1.5'>
                                            Choose Portal
                                        </p>

                                        <button
                                            onClick={() => {
                                                setShowSignInMenu(false)
                                                navigate('/login?role=patient')
                                            }}
                                            className='w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-indigo-50/70 hover:text-primary transition group'
                                        >
                                            <div className='w-8 h-8 rounded-lg bg-indigo-50 group-hover:bg-indigo-100 text-primary flex items-center justify-center shrink-0'>
                                                <User className='w-4 h-4' />
                                            </div>
                                            <div>
                                                <p className='text-xs font-bold text-gray-900 group-hover:text-primary'>Patient Login / Signup</p>
                                                <p className='text-[10px] text-gray-500'>Book doctors and view appointments</p>
                                            </div>
                                        </button>

                                        <button
                                            onClick={() => {
                                                setShowSignInMenu(false)
                                                navigate('/doctor/login')
                                            }}
                                            className='w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-emerald-50/70 hover:text-emerald-700 transition group'
                                        >
                                            <div className='w-8 h-8 rounded-lg bg-emerald-50 group-hover:bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0'>
                                                <Stethoscope className='w-4 h-4' />
                                            </div>
                                            <div>
                                                <p className='text-xs font-bold text-gray-900 group-hover:text-emerald-700'>Doctor Portal</p>
                                                <p className='text-[10px] text-gray-500'>Manage schedule &amp; clinical queue</p>
                                            </div>
                                        </button>

                                        <button
                                            onClick={() => {
                                                setShowSignInMenu(false)
                                                navigate('/admin/login')
                                            }}
                                            className='w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-purple-50/70 hover:text-purple-700 transition group'
                                        >
                                            <div className='w-8 h-8 rounded-lg bg-purple-50 group-hover:bg-purple-100 text-purple-600 flex items-center justify-center shrink-0'>
                                                <ShieldAlert className='w-4 h-4' />
                                            </div>
                                            <div>
                                                <p className='text-xs font-bold text-gray-900 group-hover:text-purple-700'>Administrator Panel</p>
                                                <p className='text-[10px] text-gray-500'>System audit &amp; hospital catalog</p>
                                            </div>
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Mobile Hamburger Button */}
                        <button
                            onClick={() => setShowMobileMenu(true)}
                            className='md:hidden p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition'
                            aria-label='Open Navigation Menu'
                        >
                            <Menu className='w-6 h-6' />
                        </button>
                    </div>
                </div>
            </div>

            {/* Responsive Mobile Drawer */}
            {showMobileMenu && (
                <div
                    className='fixed inset-0 z-50 bg-black/50 backdrop-blur-xs md:hidden flex justify-end animate-in fade-in duration-200'
                    onClick={() => setShowMobileMenu(false)}
                >
                    <div
                        className='w-80 bg-white h-full p-6 shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-300'
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div>
                            {/* Drawer Header */}
                            <div className='flex items-center justify-between pb-4 border-b border-gray-100'>
                                <Link
                                    to='/'
                                    onClick={() => setShowMobileMenu(false)}
                                    className='flex items-center gap-2'
                                >
                                    <img src={logo} alt='Prescripto' className='w-32' />
                                </Link>
                                <button
                                    onClick={() => setShowMobileMenu(false)}
                                    className='p-1.5 rounded-full hover:bg-gray-100 text-gray-500'
                                    aria-label='Close Menu'
                                >
                                    <X className='w-5 h-5' />
                                </button>
                            </div>

                            {/* Mobile Role Badges */}
                            {dToken && (
                                <div className='mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2'>
                                    <Stethoscope className='w-4 h-4 text-emerald-600' />
                                    <span>Logged in as Dr. {doctorProfile?.name || 'Doctor'}</span>
                                </div>
                            )}

                            {aToken && (
                                <div className='mt-3 p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-purple-800 text-xs font-semibold flex items-center gap-2'>
                                    <ShieldAlert className='w-4 h-4 text-purple-600' />
                                    <span>Administrator Logged In</span>
                                </div>
                            )}

                            {/* Mobile Navigation Links */}
                            <nav className='flex flex-col gap-1.5 mt-5 text-sm font-medium'>
                                <Link
                                    to='/'
                                    onClick={() => setShowMobileMenu(false)}
                                    className={`flex items-center gap-3 py-3 px-3.5 rounded-xl transition ${isHomeActive
                                            ? 'bg-primary text-white font-semibold shadow-xs'
                                            : 'text-gray-700 hover:bg-gray-50'
                                        }`}
                                >
                                    <HomeIcon className='w-4 h-4' />
                                    <span>Home</span>
                                </Link>

                                <Link
                                    to='/doctors'
                                    onClick={() => setShowMobileMenu(false)}
                                    className={`flex items-center gap-3 py-3 px-3.5 rounded-xl transition ${isDoctorsActive
                                            ? 'bg-primary text-white font-semibold shadow-xs'
                                            : 'text-gray-700 hover:bg-gray-50'
                                        }`}
                                >
                                    <Stethoscope className='w-4 h-4' />
                                    <span>All Doctors</span>
                                </Link>

                                <Link
                                    to='/hospitals'
                                    onClick={() => setShowMobileMenu(false)}
                                    className={`flex items-center gap-3 py-3 px-3.5 rounded-xl transition ${isHospitalsActive
                                            ? 'bg-primary text-white font-semibold shadow-xs'
                                            : 'text-gray-700 hover:bg-gray-50'
                                        }`}
                                >
                                    <Building2 className='w-4 h-4' />
                                    <span>Hospitals &amp; Nearby</span>
                                </Link>

                                <Link
                                    to='/explore-map'
                                    onClick={() => setShowMobileMenu(false)}
                                    className={`flex items-center gap-3 py-3 px-3.5 rounded-xl transition ${isMapActive
                                            ? 'bg-primary text-white font-semibold shadow-xs'
                                            : 'text-gray-700 hover:bg-gray-50'
                                        }`}
                                >
                                    <MapPin className='w-4 h-4' />
                                    <span>Healthcare Map</span>
                                </Link>

                                {token && (
                                    <>
                                        <div className='border-t border-gray-100 my-2'></div>
                                        <p className='text-[10px] font-bold uppercase tracking-wider text-gray-400 px-3'>
                                            Patient Area
                                        </p>
                                        <Link
                                            to='/dashboard'
                                            onClick={() => setShowMobileMenu(false)}
                                            className={`flex items-center gap-3 py-3 px-3.5 rounded-xl transition ${isDashboardActive
                                                    ? 'bg-indigo-50 text-primary font-semibold'
                                                    : 'text-gray-700 hover:bg-gray-50'
                                                }`}
                                        >
                                            <LayoutDashboard className='w-4 h-4 text-primary' />
                                            <span>Patient Dashboard</span>
                                        </Link>
                                        <Link
                                            to='/my-appointments'
                                            onClick={() => setShowMobileMenu(false)}
                                            className='flex items-center gap-3 py-3 px-3.5 rounded-xl text-gray-700 hover:bg-gray-50 transition'
                                        >
                                            <Calendar className='w-4 h-4 text-gray-500' />
                                            <span>My Appointments</span>
                                        </Link>
                                        <Link
                                            to='/my-profile'
                                            onClick={() => setShowMobileMenu(false)}
                                            className='flex items-center gap-3 py-3 px-3.5 rounded-xl text-gray-700 hover:bg-gray-50 transition'
                                        >
                                            <User className='w-4 h-4 text-gray-500' />
                                            <span>My Profile</span>
                                        </Link>
                                    </>
                                )}
                            </nav>
                        </div>

                        {/* Mobile Footer / Auth Controls */}
                        <div className='pt-4 border-t border-gray-100'>
                            {token ? (
                                <button
                                    onClick={() => {
                                        setShowMobileMenu(false)
                                        logoutUser()
                                        navigate('/login')
                                    }}
                                    className='w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition'
                                >
                                    <LogOut className='w-4 h-4' />
                                    <span>Logout Patient</span>
                                </button>
                            ) : dToken ? (
                                <div className='flex flex-col gap-2'>
                                    <Link
                                        to='/doctor/dashboard'
                                        onClick={() => setShowMobileMenu(false)}
                                        className='w-full text-center py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white'
                                    >
                                        Doctor Dashboard
                                    </Link>
                                    <button
                                        onClick={() => {
                                            setShowMobileMenu(false)
                                            logoutDoctor()
                                            navigate('/doctor/login')
                                        }}
                                        className='w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50'
                                    >
                                        <LogOut className='w-4 h-4' />
                                        Doctor Logout
                                    </button>
                                </div>
                            ) : aToken ? (
                                <div className='flex flex-col gap-2'>
                                    <Link
                                        to='/admin/dashboard'
                                        onClick={() => setShowMobileMenu(false)}
                                        className='w-full text-center py-2.5 rounded-xl text-xs font-semibold bg-purple-700 text-white'
                                    >
                                        Admin Dashboard
                                    </Link>
                                    <button
                                        onClick={() => {
                                            setShowMobileMenu(false)
                                            logoutAdmin()
                                            navigate('/admin/login')
                                        }}
                                        className='w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50'
                                    >
                                        <LogOut className='w-4 h-4' />
                                        Admin Logout
                                    </button>
                                </div>
                            ) : (
                                <button
                                    onClick={() => {
                                        setShowMobileMenu(false)
                                        navigate('/login')
                                    }}
                                    className='w-full py-3 rounded-xl bg-primary text-white text-xs font-bold hover:bg-indigo-700 transition shadow-xs'
                                >
                                    Sign In / Create Account
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </header>
    )
}

export default Navbar
