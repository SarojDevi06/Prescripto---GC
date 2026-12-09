import React, { useContext, useState, useEffect, useCallback } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import { AppContext } from '../context/AppContext'
import apiClient, { getApiErrorMessage } from '../utils/apiClient'
import {
    MEDICAL_SPECIALTIES,
    INDIAN_STATES_AND_UTS,
    HOSPITAL_TYPES
} from '../utils/healthcareConstants'
import {
    User,
    Stethoscope,
    ShieldAlert
} from 'lucide-react'
import PasswordField from '../components/PasswordField'

const Login = () => {
    const navigate = useNavigate()
    const location = useLocation()
    const [searchParams] = useSearchParams()
    const {
        token,
        setToken,
        dToken,
        setDToken,
        aToken,
        setAToken,
        hospitals
    } = useContext(AppContext)

    const resolveRoleFromUrl = useCallback(() => {
        if (location.pathname.startsWith('/doctor/login')) return 'doctor'
        if (location.pathname.startsWith('/admin/login') || location.pathname.startsWith('/staff/login')) return 'admin'
        const paramRole = searchParams.get('role')
        if (paramRole === 'staff') return 'admin'
        if (['patient', 'doctor', 'admin'].includes(paramRole)) return paramRole
        return 'patient'
    }, [location.pathname, searchParams])

    // Role Tab: 'patient' | 'doctor' | 'admin'
    const [role, setRole] = useState(resolveRoleFromUrl)
    // Sub-mode: 'Sign Up' | 'Login'
    const [state, setState] = useState('Login')
    const [authError, setAuthError] = useState('')

    useEffect(() => {
        const nextRole = resolveRoleFromUrl()
        setRole(nextRole)
        setState('Login')
        setAuthError('')
    }, [resolveRoleFromUrl])

    // Common fields
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [name, setName] = useState('')
    const [loading, setLoading] = useState(false)

    // Doctor Registration specific fields
    const [speciality, setSpeciality] = useState('General Physician')
    const [degree, setDegree] = useState('')
    const [experience, setExperience] = useState('1 Year')
    const [fees, setFees] = useState(500)
    const [phone, setPhone] = useState('')
    const [about, setAbout] = useState('')
    const [registrationNumber, setRegistrationNumber] = useState('')
    const [medicalCouncil, setMedicalCouncil] = useState('')
    const [serviceType, setServiceType] = useState('both') // 'online_only' | 'offline_only' | 'both'
    const [languages, setLanguages] = useState('English, Hindi')
    const [docCity, setDocCity] = useState('')
    const [docDistrict, setDocDistrict] = useState('')
    const [docState, setDocState] = useState('Punjab')
    const [docPinCode, setDocPinCode] = useState('')
    const [hospitalMode, setHospitalMode] = useState('existing') // 'existing' | 'new'
    const [selectedHospitalId, setSelectedHospitalId] = useState('')
    const [newClinic, setNewClinic] = useState({
        name: '',
        type: 'Specialized Clinic',
        line1: '',
        city: '',
        district: '',
        state: 'Punjab',
        pinCode: '',
        phone: ''
    })

    // Auto-redirect if already logged in as that role
    useEffect(() => {
        if (role === 'patient' && token) navigate('/')
        if (role === 'doctor' && dToken) navigate('/doctor/dashboard')
        if (role === 'admin' && aToken) navigate('/admin/dashboard')
    }, [role, token, dToken, aToken, navigate])

    const onSubmitHandler = async (e) => {
        e.preventDefault()
        setAuthError('')
        setLoading(true)

        try {
            // =========================================================
            // 1. PATIENT AUTHENTICATION
            // =========================================================
            if (role === 'patient') {
                if (state === 'Sign Up') {
                    const { data } = await apiClient.post('/api/user/register', {
                        name,
                        email,
                        password
                    })

                    if (data.success) {
                        toast.success('Account created successfully! Please sign in.')
                        setState('Login')
                        setPassword('')
                    } else {
                        toast.error(data.message)
                    }
                } else {
                    const { data } = await apiClient.post('/api/user/login', {
                        email,
                        password
                    })

                    if (data.success) {
                        localStorage.setItem('token', data.token)
                        localStorage.removeItem('dToken')
                        localStorage.removeItem('aToken')
                        setToken(data.token)
                        setDToken('')
                        setAToken('')
                        toast.success('Welcome back!')
                        navigate('/')
                    } else {
                        toast.error(data.message)
                    }
                }
            }

            // =========================================================
            // 2. DOCTOR AUTHENTICATION
            // =========================================================
            else if (role === 'doctor') {
                if (state === 'Sign Up') {
                    // Registration payload
                    const isOnlineOnly = serviceType === 'online_only'
                    const payload = {
                        name,
                        email,
                        password,
                        speciality,
                        degree: degree || 'MBBS',
                        experience,
                        fees: Number(fees),
                        about,
                        phone,
                        registrationNumber: registrationNumber.trim(),
                        medicalCouncil: medicalCouncil.trim(),
                        city: docCity.trim(),
                        district: docDistrict.trim(),
                        state: docState,
                        pinCode: docPinCode.trim(),
                        serviceType,
                        isOnlineOnly,
                        languages: typeof languages === 'string'
                            ? languages.split(',').map(s => s.trim()).filter(Boolean)
                            : ['English', 'Hindi']
                    }

                    if (!isOnlineOnly) {
                        if (hospitalMode === 'existing') {
                            payload.hospitalId = selectedHospitalId
                        } else {
                            payload.clinic = newClinic
                        }
                    }

                    const { data } = await apiClient.post('/api/doctor/register', payload)

                    if (data.success) {
                        toast.success(data.message)
                        setState('Login')
                        setPassword('')
                    } else {
                        toast.error(data.message)
                    }
                } else {
                    const { data } = await apiClient.post('/api/doctor/login', {
                        email,
                        password
                    })

                    if (data.success) {
                        if (data.approvalStatus === 'pending') {
                            toast.warn('Your doctor account is pending admin approval. You can view your status.')
                        } else if (data.approvalStatus === 'rejected') {
                            toast.error('Your registration was not approved. Please contact clinic administration.')
                        } else {
                            toast.success('Doctor login successful!')
                        }

                        localStorage.setItem('dToken', data.token)
                        localStorage.removeItem('token')
                        localStorage.removeItem('aToken')
                        setDToken(data.token)
                        setToken('')
                        setAToken('')
                        navigate('/doctor/dashboard')
                    } else {
                        toast.error(data.message)
                    }
                }
            }

            // =========================================================
            // 3. ADMIN AUTHENTICATION
            // =========================================================
            else if (role === 'admin') {
                const { data } = await apiClient.post('/api/admin/login', {
                    email,
                    password
                })

                if (data.success) {
                    localStorage.setItem('aToken', data.token)
                    localStorage.removeItem('token')
                    localStorage.removeItem('dToken')
                    setAToken(data.token)
                    setToken('')
                    setDToken('')
                    if (data.isStaff) {
                        toast.success(`Welcome back, ${data.staff?.name || 'Staff Specialist'}!`)
                        navigate('/admin/messages')
                    } else {
                        toast.success('Admin login verified!')
                        navigate('/admin/dashboard')
                    }
                } else {
                    toast.error(data.message)
                }
            }
        } catch (error) {
            const status = error.response?.status
            const msg = getApiErrorMessage(error, 'Authentication failed. Please verify credentials.')
            if (!status || status >= 500) {
                console.error('Auth error:', error)
            }
            setAuthError(msg)
            toast.error(msg)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className='min-h-[85vh] flex flex-col justify-center items-center py-10'>
            {/* Role Switcher Navigation Bar */}
            <div className='bg-gray-100 p-1.5 rounded-2xl flex items-center gap-1 mb-8 shadow-xs w-full max-w-md'>
                <button
                    type='button'
                    onClick={() => {
                        setRole('patient')
                        setState('Login')
                        setAuthError('')
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                        role === 'patient'
                            ? 'bg-white text-primary shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                    }`}
                >
                    <User className='w-4 h-4' />
                    Patient
                </button>

                <button
                    type='button'
                    onClick={() => {
                        setRole('doctor')
                        setState('Login')
                        setAuthError('')
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                        role === 'doctor'
                            ? 'bg-white text-emerald-700 shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                    }`}
                >
                    <Stethoscope className='w-4 h-4' />
                    Doctor
                </button>

                <button
                    type='button'
                    onClick={() => {
                        setRole('admin')
                        setState('Login')
                        setAuthError('')
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                        role === 'admin'
                            ? 'bg-white text-purple-700 shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                    }`}
                >
                    <ShieldAlert className='w-4 h-4' />
                    Admin / Staff
                </button>
            </div>

            {/* Auth Form Card */}
            <form
                onSubmit={onSubmitHandler}
                className={`w-full ${role === 'doctor' && state === 'Sign Up' ? 'max-w-2xl' : 'max-w-md'} bg-white border border-gray-200/90 rounded-3xl p-8 sm:p-10 shadow-lg transition-all`}
            >
                {/* Form Heading */}
                <div className='mb-6'>
                    <div className='flex items-center gap-2 mb-1'>
                        <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                                role === 'patient'
                                    ? 'bg-blue-50 text-primary'
                                    : role === 'doctor'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-purple-50 text-purple-700'
                            }`}
                        >
                            {role === 'patient' ? 'Patient Portal' : role === 'doctor' ? 'Medical Practitioner' : 'Administrative Access'}
                        </span>
                    </div>

                    <h2 className='text-2xl font-bold text-gray-900'>
                        {role === 'admin'
                            ? 'Admin Login'
                            : state === 'Sign Up'
                            ? `Register as ${role === 'patient' ? 'Patient' : 'Doctor'}`
                            : `${role === 'patient' ? 'Patient' : 'Doctor'} Login`}
                    </h2>

                    <p className='text-xs text-gray-500 mt-1'>
                        {role === 'admin'
                            ? 'Secure portal access for healthcare system administrators.'
                            : state === 'Sign Up'
                            ? 'Create your account to access our healthcare scheduling platform.'
                            : 'Please enter your registered credentials to sign in.'}
                    </p>
                </div>

                <div className='flex flex-col gap-4 text-xs sm:text-sm'>
                    {/* Full Name for Sign Up */}
                    {state === 'Sign Up' && (
                        <div>
                            <label className='block font-semibold text-gray-700 mb-1'>
                                {role === 'doctor' ? 'Doctor Full Name' : 'Full Name'}
                            </label>
                            <input
                                type='text'
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder={role === 'doctor' ? 'Dr. Sarah Connor' : 'Rahul Sharma'}
                                required
                                className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                            />
                        </div>
                    )}

                    {/* Email */}
                    <div>
                        <label className='block font-semibold text-gray-700 mb-1'>Email Address</label>
                        <input
                            type='email'
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder='name@example.com'
                            required
                            className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                        />
                    </div>

                    {/* Password */}
                    <div>
                        <label className='block font-semibold text-gray-700 mb-1'>Password</label>
                        <PasswordField
                            id='login-password'
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder='At least 8 characters'
                            minLength={state === 'Sign Up' ? 8 : 1}
                            required
                            autoComplete={state === 'Sign Up' ? 'new-password' : 'current-password'}
                        />
                    </div>

                    {/* ================================================= */}
                    {/* DOCTOR REGISTRATION SPECIAL FIELDS */}
                    {/* ================================================= */}
                    {role === 'doctor' && state === 'Sign Up' && (
                        <div className='border-t border-gray-100 pt-4 flex flex-col gap-4'>
                            <h3 className='text-xs font-bold uppercase tracking-wider text-emerald-700'>
                                Professional & Credential Details
                            </h3>

                            <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                                <div className='sm:col-span-2'>
                                    <label className='block font-semibold text-gray-700 mb-1'>Practice / Consultation Mode</label>
                                    <select
                                        value={serviceType}
                                        onChange={(e) => setServiceType(e.target.value)}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary text-gray-800 bg-white font-medium'
                                    >
                                        <option value='both'>Both Clinic Visit and Online Video Consultation</option>
                                        <option value='online_only'>Online Consultation Only (Nationwide Practice)</option>
                                        <option value='offline_only'>Clinic Visit Only</option>
                                    </select>
                                    {serviceType === 'online_only' && (
                                        <p className='text-xs text-emerald-700 mt-1.5 font-medium bg-emerald-50 p-2.5 rounded-xl border border-emerald-200'>
                                            ✓ Online Consultation Only: Physical clinic address and hospital affiliation are optional. You will be able to consult patients across India online once your medical degree and credentials are verified by Prescripto administration.
                                        </p>
                                    )}
                                </div>

                                <div className='sm:col-span-2'>
                                    <label className='block font-semibold text-gray-700 mb-1'>Languages Spoken</label>
                                    <input
                                        type='text'
                                        value={languages}
                                        onChange={(e) => setLanguages(e.target.value)}
                                        placeholder='English, Hindi, Bengali, Punjabi, Tamil, Telugu...'
                                        className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                                    />
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>Speciality</label>
                                    <select
                                        value={speciality}
                                        onChange={(e) => setSpeciality(e.target.value)}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary text-gray-800'
                                    >
                                        {MEDICAL_SPECIALTIES.map((sp) => (
                                            <option key={sp} value={sp}>
                                                {sp}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>Degree / Qualification</label>
                                    <input
                                        type='text'
                                        value={degree}
                                        onChange={(e) => setDegree(e.target.value)}
                                        placeholder='MBBS, MD'
                                        required
                                        className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                                    />
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>Medical Registration Number</label>
                                    <input
                                        type='text'
                                        value={registrationNumber}
                                        onChange={(e) => setRegistrationNumber(e.target.value)}
                                        placeholder='e.g. PMC-12345 / NMC Reg No.'
                                        className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                                    />
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>Medical Council</label>
                                    <input
                                        type='text'
                                        value={medicalCouncil}
                                        onChange={(e) => setMedicalCouncil(e.target.value)}
                                        placeholder='e.g. Punjab Medical Council / HP Medical Council'
                                        className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                                    />
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>Experience</label>
                                    <select
                                        value={experience}
                                        onChange={(e) => setExperience(e.target.value)}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary text-gray-800'
                                    >
                                        <option value='1 Year'>1 Year</option>
                                        <option value='2 Years'>2 Years</option>
                                        <option value='3 Years'>3 Years</option>
                                        <option value='5+ Years'>5+ Years</option>
                                        <option value='10+ Years'>10+ Years</option>
                                    </select>
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>Consultation Fee (₹)</label>
                                    <input
                                        type='number'
                                        value={fees}
                                        onChange={(e) => setFees(e.target.value)}
                                        min={0}
                                        required
                                        className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                                    />
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>Contact Phone</label>
                                    <input
                                        type='tel'
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder='10-digit mobile number'
                                        className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                                    />
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>State</label>
                                    <select
                                        value={docState}
                                        onChange={(e) => setDocState(e.target.value)}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary text-gray-800'
                                    >
                                        {INDIAN_STATES_AND_UTS.map((st) => (
                                            <option key={st} value={st}>
                                                {st}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>City / Town</label>
                                    <input
                                        type='text'
                                        value={docCity}
                                        onChange={(e) => setDocCity(e.target.value)}
                                        placeholder='e.g. Ludhiana, Shimla'
                                        className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                                    />
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>District</label>
                                    <input
                                        type='text'
                                        value={docDistrict}
                                        onChange={(e) => setDocDistrict(e.target.value)}
                                        placeholder='e.g. Ludhiana, Shimla'
                                        className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                                    />
                                </div>

                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>PIN Code</label>
                                    <input
                                        type='text'
                                        value={docPinCode}
                                        onChange={(e) => setDocPinCode(e.target.value)}
                                        placeholder='e.g. 141001'
                                        maxLength={6}
                                        className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                                    />
                                </div>

                                <div className='sm:col-span-2'>
                                    <label className='block font-semibold text-gray-700 mb-1'>Professional Bio / About</label>
                                    <textarea
                                        value={about}
                                        onChange={(e) => setAbout(e.target.value)}
                                        placeholder='Brief description of your clinical expertise, background and patient care philosophy...'
                                        rows={2}
                                        className='w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800'
                                    />
                                </div>
                            </div>

                            {/* Hospital Affiliation vs New Clinic */}
                            {serviceType !== 'online_only' ? (
                                <div className='border-t border-gray-100 pt-4'>
                                    <label className='block font-bold text-gray-800 mb-2'>
                                        Practicing Location (Reviewed by Admin Before Public Listing)
                                    </label>

                                    <div className='flex gap-3 mb-3'>
                                        <button
                                            type='button'
                                            onClick={() => setHospitalMode('existing')}
                                            className={`flex-1 py-2 text-xs font-semibold rounded-xl border transition ${
                                                hospitalMode === 'existing'
                                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                                    : 'bg-gray-50 border-gray-200 text-gray-600'
                                            }`}
                                        >
                                            Select Existing Hospital
                                        </button>
                                        <button
                                            type='button'
                                            onClick={() => setHospitalMode('new')}
                                            className={`flex-1 py-2 text-xs font-semibold rounded-xl border transition ${
                                                hospitalMode === 'new'
                                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                                    : 'bg-gray-50 border-gray-200 text-gray-600'
                                            }`}
                                        >
                                            Register New Clinic
                                        </button>
                                    </div>

                                    {hospitalMode === 'existing' ? (
                                        <div>
                                            <select
                                                value={selectedHospitalId}
                                                onChange={(e) => setSelectedHospitalId(e.target.value)}
                                                required={hospitalMode === 'existing'}
                                                className='w-full border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-primary text-gray-800'
                                            >
                                                <option value=''>Choose Hospital / Clinic</option>
                                                {hospitals.map((h) => (
                                                    <option key={h._id} value={h._id}>
                                                        {h.name} ({[h.city, h.state].filter(Boolean).join(', ') || 'India'})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    ) : (
                                        <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-gray-50 rounded-2xl border border-gray-200'>
                                            <div className='sm:col-span-2'>
                                                <input
                                                    type='text'
                                                    placeholder='Clinic / Hospital Name'
                                                    value={newClinic.name}
                                                    onChange={(e) => setNewClinic({ ...newClinic, name: e.target.value })}
                                                    required={hospitalMode === 'new'}
                                                    className='w-full border border-gray-300 bg-white rounded-xl px-3 py-2 outline-none text-xs'
                                                />
                                            </div>
                                            <div>
                                                <select
                                                    value={newClinic.type}
                                                    onChange={(e) => setNewClinic({ ...newClinic, type: e.target.value })}
                                                    className='w-full border border-gray-300 bg-white rounded-xl px-3 py-2 outline-none text-xs'
                                                >
                                                    {HOSPITAL_TYPES.map((tp) => (
                                                        <option key={tp} value={tp}>
                                                            {tp}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <input
                                                    type='text'
                                                    placeholder='Street Address'
                                                    value={newClinic.line1}
                                                    onChange={(e) => setNewClinic({ ...newClinic, line1: e.target.value })}
                                                    className='w-full border border-gray-300 bg-white rounded-xl px-3 py-2 outline-none text-xs'
                                                />
                                            </div>
                                            <div>
                                                <input
                                                    type='text'
                                                    placeholder='City'
                                                    value={newClinic.city}
                                                    onChange={(e) => setNewClinic({ ...newClinic, city: e.target.value })}
                                                    className='w-full border border-gray-300 bg-white rounded-xl px-3 py-2 outline-none text-xs'
                                                />
                                            </div>
                                            <div>
                                                <input
                                                    type='text'
                                                    placeholder='District'
                                                    value={newClinic.district}
                                                    onChange={(e) => setNewClinic({ ...newClinic, district: e.target.value })}
                                                    className='w-full border border-gray-300 bg-white rounded-xl px-3 py-2 outline-none text-xs'
                                                />
                                            </div>
                                            <div>
                                                <select
                                                    value={newClinic.state}
                                                    onChange={(e) => setNewClinic({ ...newClinic, state: e.target.value })}
                                                    className='w-full border border-gray-300 bg-white rounded-xl px-3 py-2 outline-none text-xs'
                                                >
                                                    {INDIAN_STATES_AND_UTS.map((st) => (
                                                        <option key={st} value={st}>
                                                            {st}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <input
                                                    type='text'
                                                    placeholder='PIN Code'
                                                    maxLength={6}
                                                    value={newClinic.pinCode}
                                                    onChange={(e) => setNewClinic({ ...newClinic, pinCode: e.target.value })}
                                                    className='w-full border border-gray-300 bg-white rounded-xl px-3 py-2 outline-none text-xs'
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className='border-t border-gray-100 pt-4 bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200 text-xs text-emerald-900'>
                                    <span className='font-bold text-sm block text-emerald-800 mb-1'>✓ Online Telehealth Practice (Nationwide)</span>
                                    <p className='text-emerald-700 leading-relaxed'>
                                        Physical clinic address and hospital affiliation are not required for online-only consultation practice. Once Prescripto administration verifies your medical degree and registration details, you will receive nationwide video consultation bookings directly.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {authError && (
                        <div
                            role='alert'
                            className='rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700'
                        >
                            {authError}
                        </div>
                    )}

                    {/* Submit Button */}
                    <button
                        type='submit'
                        disabled={loading}
                        className={`w-full py-3.5 rounded-full text-white font-semibold shadow-md transition-all mt-2 disabled:opacity-50 ${
                            role === 'patient'
                                ? 'bg-primary hover:bg-indigo-700'
                                : role === 'doctor'
                                ? 'bg-emerald-600 hover:bg-emerald-700'
                                : 'bg-purple-700 hover:bg-purple-800'
                        }`}
                    >
                        {loading
                            ? 'Processing...'
                            : role === 'admin'
                            ? 'Sign In as Administrator'
                            : state === 'Sign Up'
                            ? 'Create Account'
                            : 'Sign In'}
                    </button>

                    {/* Toggle between Sign Up and Login (Patients & Doctors only) */}
                    {role !== 'admin' && (
                        <div className='text-center text-xs text-gray-600 mt-2'>
                            {state === 'Sign Up' ? (
                                <p>
                                    Already registered?{' '}
                                    <span
                                        onClick={() => setState('Login')}
                                        className='text-primary font-bold cursor-pointer hover:underline'
                                    >
                                        Sign In
                                    </span>
                                </p>
                            ) : (
                                <p>
                                    Don't have an account?{' '}
                                    <span
                                        onClick={() => setState('Sign Up')}
                                        className='text-primary font-bold cursor-pointer hover:underline'
                                    >
                                        Create Account
                                    </span>
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </form>
        </div>
    )
}

export default Login
