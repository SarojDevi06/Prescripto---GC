import React, { useContext, useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { resolveImageUrl } from '../../utils/imageHelper'
import {
    MEDICAL_SPECIALTIES,
    INDIAN_STATES_AND_UTS,
    VERIFICATION_BADGE_CONFIG,
    BOOKING_AVAILABILITY_CONFIG
} from '../../utils/healthcareConstants'
import { toast } from 'react-toastify'
import {
    Search,
    Plus,
    X,
    Trash2,
    Edit3,
    Camera,
    ChevronLeft,
    ChevronRight,
    Building2,
    CheckCircle2,
    Upload,
    Tag,
    Video,
    Clock,
    ShieldAlert,
    BarChart3,
    Bot,
    AlertCircle,
    Check,
    Play,
    Pause
} from 'lucide-react'
import PasswordField from '../../components/PasswordField'
import AdminExternalDoctorDiscovery from '../../components/AdminExternalDoctorDiscovery'
import AdminDoctorPayroll from '../../components/AdminDoctorPayroll'

const SAMPLE_DOCTOR_CSV = `name,email,speciality,degree,experience,fees,phone,hospitalName,city,state,pinCode,registrationNumber,medicalCouncil,verificationStatus,sourceReference
Dr. Sample Clinician,sample.doc@clinic.in,Cardiologist,"MBBS, MD",8 Years,700,9876543210,Dayanand Medical College and Hospital,Ludhiana,Punjab,141001,PMC-00001,Punjab Medical Council,Pending Verification,Clinic Verification Pending`

const AdminDoctors = () => {
    const {
        backendUrl,
        aToken,
        hospitals,
        currencySymbol,
        getDoctorsData,
        getHospitalFiltersData
    } = useContext(AppContext)

    const [doctors, setDoctors] = useState([])
    const [loading, setLoading] = useState(true)
    const [statusFilter, setStatusFilter] = useState('')
    const [searchQuery, setSearchQuery] = useState('')
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [pendingCount, setPendingCount] = useState(0)

    // Add Doctor Modal
    const [showAddModal, setShowAddModal] = useState(false)
    const [submittingDoctor, setSubmittingDoctor] = useState(false)
    const [newDoctor, setNewDoctor] = useState({
        name: '',
        email: '',
        password: '',
        speciality: 'General Physician',
        degree: 'MBBS',
        experience: '2 Years',
        fees: 500,
        phone: '',
        about: '',
        hospitalId: '',
        available: true,
        bookingStatus: 'accepting',
        offlineEnabled: true,
        offlineFee: 500,
        allowPayAtClinic: true,
        onlineEnabled: false,
        onlineFee: 500,
        registrationNumber: '',
        medicalCouncil: '',
        clinicAddress: '',
        city: '',
        state: '',
        pinCode: '',
        serviceType: 'both',
        isOnlineOnly: false,
        languages: 'English, Hindi'
    })

    // Edit Doctor Modal
    const [editDoctorItem, setEditDoctorItem] = useState(null)
    const [savingEdit, setSavingEdit] = useState(false)

    // Approval / Verification Modal
    const [approvalModalDoc, setApprovalModalDoc] = useState(null)
    const [approvalStatusChoice, setApprovalStatusChoice] = useState('approved')
    const [approvalVerificationStatus, setApprovalVerificationStatus] = useState('Verified')
    const [approvalSourceReference, setApprovalSourceReference] = useState('')
    const [approvalNote, setApprovalNote] = useState('')
    const [submittingApproval, setSubmittingApproval] = useState(false)

    // Delete Modal
    const [deleteConfirmDoc, setDeleteConfirmDoc] = useState(null)
    const [deletingDoc, setDeletingDoc] = useState(false)

    // Bulk CSV Import Doctors Modal
    const [showCsvModal, setShowCsvModal] = useState(false)
    const [csvText, setCsvText] = useState(SAMPLE_DOCTOR_CSV)
    const [csvResult, setCsvResult] = useState(null)
    const [importingCsv, setImportingCsv] = useState(false)

    // Specialty Manager Modal
    const [showSpecModal, setShowSpecModal] = useState(false)
    const [specialtiesList, setSpecialtiesList] = useState([])
    const [newSpecName, setNewSpecName] = useState('')
    const [savingSpec, setSavingSpec] = useState(false)

    // Main Tab: 'directory' | 'video_approvals' | 'analytics'
    const [activeTab, setActiveTab] = useState('directory')

    // Video Consultation Approvals State
    const [videoDoctors, setVideoDoctors] = useState([])
    const [loadingVideo, setLoadingVideo] = useState(false)
    const [videoStatusFilter, setVideoStatusFilter] = useState('pending_approval')
    const [videoPendingCount, setVideoPendingCount] = useState(0)
    const [videoApprovedCount, setVideoApprovedCount] = useState(0)
    const [videoRejectModalDoc, setVideoRejectModalDoc] = useState(null)
    const [videoRejectionReason, setVideoRejectionReason] = useState('')
    const [submittingVideoDecision, setSubmittingVideoDecision] = useState(false)

    // Consultation Analytics State
    const [analyticsData, setAnalyticsData] = useState(null)
    const [loadingAnalytics, setLoadingAnalytics] = useState(false)

    // Online Doctor Diagnostic Report State
    const [diagnosticReport, setDiagnosticReport] = useState(null)
    const [loadingDiagnostic, setLoadingDiagnostic] = useState(false)
    const [diagnosticSearch, setDiagnosticSearch] = useState('')
    const [diagnosticExclusionFilter, setDiagnosticExclusionFilter] = useState('all')

    // Add Online Consultation Doctor Modal
    const [showAddOnlineModal, setShowAddOnlineModal] = useState(false)
    const [submittingOnlineDoctor, setSubmittingOnlineDoctor] = useState(false)
    const [newOnlineDoctor, setNewOnlineDoctor] = useState({
        name: '',
        email: '',
        password: '',
        speciality: 'General Physician',
        degree: 'MBBS',
        experience: '5 Years',
        registrationNumber: '',
        medicalCouncil: 'National Medical Commission',
        fees: 500,
        languages: 'English, Hindi',
        serviceType: 'online_only',
        onlineConsentGiven: true
    })

    const fetchAdminDoctors = useCallback(async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            params.set('page', String(page))
            if (statusFilter) params.set('status', statusFilter)
            if (searchQuery.trim()) params.set('search', searchQuery.trim())

            const { data } = await axios.get(
                `${backendUrl}/api/admin/doctors?${params.toString()}`,
                { headers: { token: aToken } }
            )

            if (data.success) {
                setDoctors(data.doctors || [])
                setTotalPages(data.pages || 1)
                setPendingCount(data.pendingCount || 0)
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load doctors list')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, aToken, page, statusFilter, searchQuery])

    useEffect(() => {
        fetchAdminDoctors()
    }, [fetchAdminDoctors])

    const loadSpecialtiesAdmin = async () => {
        try {
            const { data } = await axios.get(`${backendUrl}/api/admin/specialties`, {
                headers: { token: aToken }
            })
            if (data.success) setSpecialtiesList(data.specialties || [])
        } catch (err) {
            toast.error('Unable to load specialties list')
        }
    }

    const handleAddSpecialty = async (e) => {
        e.preventDefault()
        if (!newSpecName.trim()) return
        setSavingSpec(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/specialties`,
                { name: newSpecName.trim() },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success('Specialty added')
                setNewSpecName('')
                loadSpecialtiesAdmin()
                getHospitalFiltersData?.()
            } else {
                toast.error(data.message)
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Unable to add specialty')
        } finally {
            setSavingSpec(false)
        }
    }

    const handleToggleSpecialtyActive = async (spec) => {
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/specialties/${spec._id}`,
                { active: !spec.active },
                { headers: { token: aToken } }
            )
            if (data.success) {
                loadSpecialtiesAdmin()
                getHospitalFiltersData?.()
            }
        } catch {
            toast.error('Unable to update specialty')
        }
    }

    const handleApprovalSubmit = async (e) => {
        e.preventDefault()
        if (!approvalModalDoc) return
        setSubmittingApproval(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/doctors/${approvalModalDoc._id}/approval`,
                {
                    status: approvalStatusChoice,
                    verificationStatus: approvalVerificationStatus,
                    sourceReference: approvalSourceReference.trim(),
                    note: approvalNote.trim()
                },
                { headers: { token: aToken } }
            )

            if (data.success) {
                toast.success(`Doctor registration marked as ${approvalStatusChoice}`)
                setApprovalModalDoc(null)
                fetchAdminDoctors()
                getDoctorsData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update doctor approval')
        } finally {
            setSubmittingApproval(false)
        }
    }

    const fetchVideoDoctors = useCallback(async () => {
        setLoadingVideo(true)
        try {
            const params = new URLSearchParams()
            if (videoStatusFilter) params.set('status', videoStatusFilter)
            if (searchQuery.trim()) params.set('search', searchQuery.trim())

            const { data } = await axios.get(
                `${backendUrl}/api/admin/consultations/doctors?${params.toString()}`,
                { headers: { token: aToken } }
            )

            if (data.success) {
                setVideoDoctors(data.doctors || [])
                setVideoPendingCount(data.pendingCount || 0)
                setVideoApprovedCount(data.approvedCount || 0)
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('fetchVideoDoctors error:', error)
            toast.error(error.response?.data?.message || 'Failed to load video consultation requests')
        } finally {
            setLoadingVideo(false)
        }
    }, [backendUrl, aToken, videoStatusFilter, searchQuery])

    const fetchAnalytics = useCallback(async () => {
        setLoadingAnalytics(true)
        try {
            const { data } = await axios.get(
                `${backendUrl}/api/admin/consultations/analytics`,
                { headers: { token: aToken } }
            )
            if (data.success) {
                setAnalyticsData(data.analytics)
            }
        } catch (error) {
            console.error('fetchAnalytics error:', error)
        } finally {
            setLoadingAnalytics(false)
        }
    }, [backendUrl, aToken])

    const fetchDiagnostic = useCallback(async () => {
        setLoadingDiagnostic(true)
        try {
            const { data } = await axios.get(
                `${backendUrl}/api/admin/online-doctors/diagnostic`,
                { headers: { token: aToken } }
            )
            if (data.success) {
                setDiagnosticReport(data)
            } else {
                toast.error(data.message || 'Failed to load diagnostic report')
            }
        } catch (error) {
            console.error('fetchDiagnostic error:', error)
            toast.error(error.response?.data?.message || 'Failed to fetch online doctor diagnostic report')
        } finally {
            setLoadingDiagnostic(false)
        }
    }, [backendUrl, aToken])

    const handleAddOnlineDoctorSubmit = async (e) => {
        e.preventDefault()
        setSubmittingOnlineDoctor(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/online-doctors/add`,
                newOnlineDoctor,
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success(data.message || 'Online consultation doctor added successfully!')
                setShowAddOnlineModal(false)
                setNewOnlineDoctor({
                    name: '',
                    email: '',
                    password: '',
                    speciality: 'General Physician',
                    degree: 'MBBS',
                    experience: '5 Years',
                    registrationNumber: '',
                    medicalCouncil: 'National Medical Commission',
                    fees: 500,
                    languages: 'English, Hindi',
                    serviceType: 'online_only',
                    onlineConsentGiven: true
                })
                fetchAdminDoctors()
                if (typeof getDoctorsData === 'function') getDoctorsData()
                fetchDiagnostic()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to add online doctor')
        } finally {
            setSubmittingOnlineDoctor(false)
        }
    }

    useEffect(() => {
        if (activeTab === 'video_approvals') {
            fetchVideoDoctors()
        } else if (activeTab === 'analytics') {
            fetchAnalytics()
        } else if (activeTab === 'diagnostic') {
            fetchDiagnostic()
        }
    }, [activeTab, fetchVideoDoctors, fetchAnalytics, fetchDiagnostic])

    const handleApproveVideo = async (doctor) => {
        setSubmittingVideoDecision(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/consultations/${doctor._id}/approve`,
                {},
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success(`Video consultation approved for Dr. ${doctor.name}!`)
                fetchVideoDoctors()
                fetchAdminDoctors()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to approve video consultation')
        } finally {
            setSubmittingVideoDecision(false)
        }
    }

    const handleRejectVideoSubmit = async (e) => {
        e.preventDefault()
        if (!videoRejectModalDoc || !videoRejectionReason.trim()) {
            toast.warn('Please provide a rejection reason')
            return
        }

        setSubmittingVideoDecision(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/consultations/${videoRejectModalDoc._id}/reject`,
                { reason: videoRejectionReason.trim() },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success(`Video consultation rejected for Dr. ${videoRejectModalDoc.name}`)
                setVideoRejectModalDoc(null)
                setVideoRejectionReason('')
                fetchVideoDoctors()
                fetchAdminDoctors()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to reject video consultation')
        } finally {
            setSubmittingVideoDecision(false)
        }
    }

    const handleSuspendVideo = async (doctor) => {
        if (!window.confirm(`Are you sure you want to temporarily suspend video consultations for Dr. ${doctor.name}?`)) {
            return
        }
        setSubmittingVideoDecision(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/consultations/${doctor._id}/suspend`,
                { reason: 'Temporarily suspended by administration' },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.info(`Video consultation suspended for Dr. ${doctor.name}`)
                fetchVideoDoctors()
                fetchAdminDoctors()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to suspend video consultation')
        } finally {
            setSubmittingVideoDecision(false)
        }
    }

    const handleAddDoctorSubmit = async (e) => {
        e.preventDefault()
        setSubmittingDoctor(true)
        try {
            const isOnlineOnly = newDoctor.serviceType === 'online_only'
            const offFee = Number(newDoctor.offlineFee || newDoctor.fees || 500)
            const onlFee = Number(newDoctor.onlineFee || newDoctor.fees || 500)
            const langs = typeof newDoctor.languages === 'string'
                ? newDoctor.languages.split(',').map(s => s.trim()).filter(Boolean)
                : (newDoctor.languages || ['English', 'Hindi'])

            const { data } = await axios.post(
                `${backendUrl}/api/doctor/add`,
                {
                    name: newDoctor.name,
                    email: newDoctor.email,
                    password: newDoctor.password,
                    speciality: newDoctor.speciality,
                    degree: newDoctor.degree,
                    experience: newDoctor.experience,
                    fees: isOnlineOnly ? onlFee : offFee,
                    phone: newDoctor.phone,
                    about: newDoctor.about,
                    hospitalId: newDoctor.hospitalId || null,
                    available: newDoctor.available !== false,
                    bookingStatus: newDoctor.bookingStatus || 'accepting',
                    registrationNumber: newDoctor.registrationNumber || '',
                    medicalCouncil: newDoctor.medicalCouncil || '',
                    clinicAddress: newDoctor.clinicAddress || '',
                    city: newDoctor.city || '',
                    state: newDoctor.state || '',
                    pinCode: newDoctor.pinCode || '',
                    serviceType: newDoctor.serviceType || 'both',
                    isOnlineOnly,
                    languages: langs,
                    slotDuration: Number(newDoctor.slotDuration || 30),
                    consultationModes: {
                        offline: {
                            enabled: isOnlineOnly ? false : (newDoctor.offlineEnabled !== false),
                            fee: offFee,
                            allowPayAtClinic: newDoctor.allowPayAtClinic !== false
                        },
                        online: {
                            enabled: isOnlineOnly ? true : Boolean(newDoctor.onlineEnabled),
                            fee: onlFee,
                            slotDuration: Number(newDoctor.slotDuration || 30),
                            availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
                            availableSlots: ['09:00 - 13:00', '14:00 - 18:00', '18:00 - 22:00'],
                            instructions: ''
                        }
                    }
                },
                { headers: { token: aToken } }
            )

            if (data.success) {
                toast.success('Doctor added and verified successfully!')
                setShowAddModal(false)
                setNewDoctor({
                    name: '',
                    email: '',
                    password: '',
                    speciality: 'General Physician',
                    degree: 'MBBS',
                    experience: '2 Years',
                    fees: 500,
                    phone: '',
                    about: '',
                    hospitalId: '',
                    available: true,
                    bookingStatus: 'accepting',
                    offlineEnabled: true,
                    offlineFee: 500,
                    allowPayAtClinic: true,
                    onlineEnabled: false,
                    onlineFee: 500,
                    registrationNumber: '',
                    medicalCouncil: '',
                    clinicAddress: '',
                    city: '',
                    state: '',
                    pinCode: '',
                    serviceType: 'both',
                    isOnlineOnly: false,
                    languages: 'English, Hindi'
                })
                fetchAdminDoctors()
                getDoctorsData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to add doctor')
        } finally {
            setSubmittingDoctor(false)
        }
    }

    const handleToggleDoctorAccepting = async (doc) => {
        try {
            const isCurrentlyAccepting = doc.available !== false && doc.bookingStatus === 'accepting'
            const newAvailable = !isCurrentlyAccepting
            const newBookingStatus = newAvailable ? 'accepting' : 'temporarily_unavailable'

            const { data } = await axios.put(
                `${backendUrl}/api/admin/doctors/${doc._id}`,
                {
                    available: newAvailable,
                    bookingStatus: newBookingStatus
                },
                { headers: { token: aToken } }
            )

            if (data.success) {
                toast.success(`Doctor appointment booking ${newAvailable ? 'enabled (accepting)' : 'disabled (temporarily unavailable)'}`)
                fetchAdminDoctors()
                getDoctorsData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update doctor availability')
        }
    }

    const handleEditDoctorSubmit = async (e) => {
        e.preventDefault()
        if (!editDoctorItem) return
        setSavingEdit(true)
        try {
            const isAvail = editDoctorItem.available !== false
            const bStatus = editDoctorItem.bookingStatus || (isAvail ? 'accepting' : 'temporarily_unavailable')
            const offFee = Number(editDoctorItem.consultationModes?.offline?.fee ?? editDoctorItem.fees ?? 500)
            const onlFee = Number(editDoctorItem.consultationModes?.online?.fee ?? editDoctorItem.fees ?? 500)

            const { data } = await axios.put(
                `${backendUrl}/api/admin/doctors/${editDoctorItem._id}`,
                {
                    name: editDoctorItem.name,
                    speciality: editDoctorItem.speciality,
                    degree: editDoctorItem.degree,
                    experience: editDoctorItem.experience,
                    fees: offFee,
                    phone: editDoctorItem.phone,
                    about: editDoctorItem.about,
                    hospitalId: editDoctorItem.hospitalId?._id || editDoctorItem.hospitalId || null,
                    available: isAvail,
                    registrationNumber: editDoctorItem.registrationNumber || '',
                    medicalCouncil: editDoctorItem.medicalCouncil || '',
                    verificationStatus: editDoctorItem.verificationStatus || 'Verified',
                    bookingStatus: bStatus,
                    sourceReference: editDoctorItem.sourceReference || '',
                    clinicAddress: editDoctorItem.clinicAddress || '',
                    city: editDoctorItem.city || '',
                    state: editDoctorItem.state || '',
                    pinCode: editDoctorItem.pinCode || '',
                    consultationModes: {
                        offline: {
                            enabled: editDoctorItem.consultationModes?.offline?.enabled !== false,
                            fee: offFee,
                            allowPayAtClinic: editDoctorItem.consultationModes?.offline?.allowPayAtClinic !== false
                        },
                        online: {
                            enabled: Boolean(editDoctorItem.consultationModes?.online?.enabled),
                            fee: onlFee,
                            instructions: editDoctorItem.consultationModes?.online?.instructions || ''
                        }
                    }
                },
                { headers: { token: aToken } }
            )

            if (data.success) {
                toast.success('Doctor details updated')
                setEditDoctorItem(null)
                fetchAdminDoctors()
                getDoctorsData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update doctor')
        } finally {
            setSavingEdit(false)
        }
    }

    const handleDeleteDoctor = async (doctorId) => {
        setDeletingDoc(true)
        try {
            const { data } = await axios.delete(
                `${backendUrl}/api/admin/doctors/${doctorId}`,
                { headers: { token: aToken } }
            )

            if (data.success) {
                toast.success('Doctor removed from system')
                setDeleteConfirmDoc(null)
                fetchAdminDoctors()
                getDoctorsData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete doctor')
        } finally {
            setDeletingDoc(false)
        }
    }

    const handleAdminPhotoUpload = async (doctorId, file) => {
        if (!file) return
        const form = new FormData()
        form.append('image', file)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/doctors/${doctorId}/image`,
                form,
                { headers: { token: aToken, 'Content-Type': 'multipart/form-data' } }
            )
            if (data.success) {
                toast.success('Doctor photo uploaded')
                fetchAdminDoctors()
                getDoctorsData()
            } else {
                toast.error(data.message)
            }
        } catch {
            toast.error('Failed to upload photo')
        }
    }

    const handleCsvImport = async (dryRun) => {
        if (!csvText.trim()) return
        setImportingCsv(true)
        setCsvResult(null)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/import/doctors`,
                { csvText, dryRun },
                { headers: { token: aToken } }
            )
            setCsvResult(data)
            if (data.success && !dryRun) {
                toast.success(data.message)
                fetchAdminDoctors()
                getDoctorsData()
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Doctor CSV import failed')
        } finally {
            setImportingCsv(false)
        }
    }

    return (
        <div className='flex flex-col gap-6'>
            {/* Header */}
            <div className='flex flex-col lg:flex-row lg:items-center justify-between gap-4'>
                <div className='min-w-0'>
                    <h1 className='text-2xl font-bold text-gray-900'>Doctor Directory, Credentials & Specialties</h1>
                    <p className='text-xs text-gray-500 mt-1'>
                        Verify medical council registrations, manage availability, bulk import doctors, and configure medical specialties.
                    </p>
                </div>

                <div className='flex flex-wrap items-center gap-2'>
                    <button
                        type='button'
                        onClick={() => {
                            loadSpecialtiesAdmin()
                            setShowSpecModal(true)
                        }}
                        className='bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-semibold px-4 py-2.5 rounded-full transition inline-flex items-center gap-1.5'
                    >
                        <Tag className='w-3.5 h-3.5' />
                        Specialties
                    </button>
                    <button
                        type='button'
                        onClick={() => {
                            setCsvResult(null)
                            setShowCsvModal(true)
                        }}
                        className='bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-semibold px-4 py-2.5 rounded-full transition inline-flex items-center gap-1.5'
                    >
                        <Upload className='w-3.5 h-3.5' />
                        Bulk CSV Import
                    </button>
                    <button
                        type='button'
                        onClick={() => {
                            setNewDoctor({
                                name: '',
                                email: '',
                                password: '',
                                speciality: 'General Physician',
                                degree: 'MBBS',
                                experience: '2 Years',
                                fees: 500,
                                phone: '',
                                about: '',
                                hospitalId: '',
                                available: true,
                                bookingStatus: 'accepting',
                                offlineEnabled: true,
                                offlineFee: 500,
                                allowPayAtClinic: true,
                                onlineEnabled: false,
                                onlineFee: 500,
                                registrationNumber: '',
                                medicalCouncil: '',
                                clinicAddress: '',
                                city: '',
                                state: '',
                                pinCode: '',
                                serviceType: 'both',
                                isOnlineOnly: false,
                                languages: 'English, Hindi',
                                slotDuration: 30
                            })
                            setShowAddModal(true)
                        }}
                        className='bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold px-5 py-2.5 rounded-full shadow-md transition inline-flex items-center gap-2'
                    >
                        <Plus className='w-4 h-4' />
                        Add In-Person Doctor
                    </button>

                    <button
                        onClick={() => {
                            setNewOnlineDoctor({
                                name: '',
                                email: '',
                                password: '',
                                speciality: 'General Physician',
                                degree: 'MBBS',
                                experience: '5 Years',
                                registrationNumber: '',
                                medicalCouncil: 'National Medical Commission',
                                fees: 500,
                                languages: 'English, Hindi',
                                serviceType: 'online_only',
                                onlineConsentGiven: true
                            })
                            setShowAddOnlineModal(true)
                        }}
                        className='bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-5 py-2.5 rounded-full shadow-md transition inline-flex items-center gap-2 cursor-pointer'
                    >
                        <Video className='w-4 h-4' />
                        Add Online Doctor
                    </button>
                </div>
            </div>

            {/* Portal Tabs */}
            <div className='flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3'>
                <button
                    type='button'
                    onClick={() => setActiveTab('directory')}
                    className={`px-4 py-2 text-xs font-bold rounded-xl transition inline-flex items-center gap-2 shrink-0 ${activeTab === 'directory' ? 'bg-purple-700 text-white shadow-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                    <Building2 className='w-4 h-4' />
                    <span>Doctor Directory & Verification</span>
                    {pendingCount > 0 && (
                        <span className='px-1.5 py-0.5 text-[10px] font-extrabold rounded-full bg-amber-400 text-amber-950'>
                            {pendingCount}
                        </span>
                    )}
                </button>

                <button
                    type='button'
                    onClick={() => setActiveTab('video_approvals')}
                    className={`px-4 py-2 text-xs font-bold rounded-xl transition inline-flex items-center gap-2 shrink-0 ${activeTab === 'video_approvals' ? 'bg-purple-700 text-white shadow-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                    <Video className='w-4 h-4' />
                    <span>Video Consultation Approvals</span>
                    {videoPendingCount > 0 && (
                        <span className='px-1.5 py-0.5 text-[10px] font-extrabold rounded-full bg-rose-500 text-white animate-pulse'>
                            {videoPendingCount}
                        </span>
                    )}
                </button>

                <button
                    type='button'
                    onClick={() => setActiveTab('diagnostic')}
                    className={`px-4 py-2 text-xs font-bold rounded-xl transition inline-flex items-center gap-2 shrink-0 ${activeTab === 'diagnostic' ? 'bg-purple-700 text-white shadow-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                    <ShieldAlert className='w-4 h-4' />
                    <span>Online Doctors Diagnostic</span>
                </button>

                <button
                    type='button'
                    onClick={() => setActiveTab('analytics')}
                    className={`px-4 py-2 text-xs font-bold rounded-xl transition inline-flex items-center gap-2 shrink-0 ${activeTab === 'analytics' ? 'bg-purple-700 text-white shadow-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                    <BarChart3 className='w-4 h-4' />
                    <span>Consultation Analytics</span>
                </button>

                <button
                    type='button'
                    onClick={() => setActiveTab('payroll')}
                    className={`px-4 py-2 text-xs font-bold rounded-xl transition inline-flex items-center gap-2 shrink-0 ${activeTab === 'payroll' ? 'bg-purple-700 text-white shadow-xs' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                    <Tag className='w-4 h-4' />
                    <span>Salary &amp; Payouts</span>
                </button>
            </div>

            {activeTab === 'payroll' && (
                <AdminDoctorPayroll
                    backendUrl={backendUrl}
                    aToken={aToken}
                    currencySymbol={currencySymbol}
                />
            )}

            {/* TAB 1: ALL DOCTORS DIRECTORY */}
            {activeTab === 'directory' && (
                <>
            {/* Filter and Search Bar */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between'>
                <div className='relative w-full md:max-w-sm'>
                    <Search className='w-4 h-4 text-gray-400 absolute left-3 top-3' />
                    <input
                        type='text'
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value)
                            setPage(1)
                        }}
                        placeholder='Search doctor, email, city, or Reg No...'
                        className='w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-purple-600 focus:bg-white'
                    />
                </div>

                <div className='flex items-center gap-2 w-full md:w-auto'>
                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value)
                            setPage(1)
                        }}
                        className='py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-purple-600'
                    >
                        <option value=''>All Statuses</option>
                        <option value='pending'>Pending Approval ({pendingCount})</option>
                        <option value='approved'>Approved</option>
                        <option value='rejected'>Rejected</option>
                    </select>

                    {(statusFilter || searchQuery) && (
                        <button
                            type='button'
                            onClick={() => {
                                setStatusFilter('')
                                setSearchQuery('')
                                setPage(1)
                            }}
                            className='text-xs text-rose-600 hover:underline px-2'
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Doctors Table */}
            <div className='bg-white border border-gray-200/90 rounded-2xl shadow-xs overflow-hidden'>
                <div className='overflow-x-auto'>
                    <table className='w-full text-left text-xs'>
                        <thead className='bg-slate-50 border-b border-gray-200/80 text-gray-500 font-bold uppercase tracking-wider text-[10px]'>
                            <tr>
                                <th className='py-3.5 px-4'>Doctor & Credentials</th>
                                <th className='py-3.5 px-4'>Speciality</th>
                                <th className='py-3.5 px-4'>Hospital & City</th>
                                <th className='py-3.5 px-4'>Fee</th>
                                <th className='py-3.5 px-4'>Verification & Booking</th>
                                <th className='py-3.5 px-4 text-right'>Actions</th>
                            </tr>
                        </thead>

                        <tbody className='divide-y divide-gray-100'>
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className='py-12 text-center text-gray-400'>
                                        Loading doctors...
                                    </td>
                                </tr>
                            ) : doctors.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className='py-12 text-center text-gray-400'>
                                        No doctors found.
                                    </td>
                                </tr>
                            ) : (
                                doctors.map((doc) => {
                                    const approval = doc.approvalStatus || 'approved'
                                    const hospitalName = doc.hospital?.name || doc.hospitalId?.name
                                    const verMeta =
                                        VERIFICATION_BADGE_CONFIG[doc.verificationStatus] ||
                                        VERIFICATION_BADGE_CONFIG.Verified

                                    return (
                                        <tr key={doc._id} className='hover:bg-slate-50/50 transition'>
                                            <td className='py-3.5 px-4'>
                                                <div className='flex items-center gap-3'>
                                                    <div className='relative group shrink-0'>
                                                        {doc.image ? (
                                                            <img
                                                                src={resolveImageUrl(doc.image, backendUrl)}
                                                                alt={doc.name}
                                                                className='w-10 h-10 rounded-xl object-cover bg-blue-50 border border-gray-200'
                                                            />
                                                        ) : (
                                                            <div className='w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-xs font-bold text-purple-700'>
                                                                {doc.name?.charAt(0) || 'D'}
                                                            </div>
                                                        )}
                                                        <label
                                                            htmlFor={`photo_${doc._id}`}
                                                            className='absolute inset-0 bg-black/40 rounded-xl opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition text-white'
                                                            title='Upload Photo'
                                                        >
                                                            <Camera className='w-4 h-4' />
                                                        </label>
                                                        <input
                                                            type='file'
                                                            id={`photo_${doc._id}`}
                                                            accept='image/*'
                                                            onChange={(e) => handleAdminPhotoUpload(doc._id, e.target.files[0])}
                                                            className='hidden'
                                                        />
                                                    </div>

                                                    <div>
                                                        <h4 className='font-bold text-gray-900'>{doc.name}</h4>
                                                        <p className='text-[10px] text-gray-400'>{doc.email}</p>
                                                        {doc.registrationNumber && (
                                                            <p className='text-[10px] text-indigo-700 font-medium'>
                                                                Reg: {doc.registrationNumber}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            <td className='py-3.5 px-4'>
                                                <p className='font-semibold text-gray-800'>{doc.speciality}</p>
                                                <span className='text-[10px] text-gray-400 block'>
                                                    {doc.degree || 'MBBS'} • {doc.experience}
                                                </span>
                                                {doc.serviceType === 'online_only' || doc.isOnlineOnly ? (
                                                    <span className='inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-200 mt-0.5'>
                                                        Online Consultation Only
                                                    </span>
                                                ) : (
                                                    <span className='inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 mt-0.5'>
                                                        Online + Offline
                                                    </span>
                                                )}
                                            </td>

                                            <td className='py-3.5 px-4 text-gray-700'>
                                                {doc.serviceType === 'online_only' || doc.isOnlineOnly ? (
                                                    <span className='text-cyan-700 font-medium text-[11px] bg-cyan-50 px-2 py-0.5 rounded-md border border-cyan-200 inline-block'>
                                                        Nationwide Online Practice
                                                    </span>
                                                ) : hospitalName ? (
                                                    <div className='flex items-center gap-1.5'>
                                                        <Building2 className='w-3.5 h-3.5 text-gray-400 shrink-0' />
                                                        <span>{hospitalName}</span>
                                                    </div>
                                                ) : (
                                                    <span className='text-gray-400'>Independent</span>
                                                )}
                                                {(doc.city || doc.state) && (
                                                    <span className='text-[10px] text-gray-400 block'>
                                                        {[doc.city, doc.state].filter(Boolean).join(', ')}
                                                    </span>
                                                )}
                                            </td>

                                            <td className='py-3.5 px-4 font-bold text-gray-900'>
                                                {currencySymbol}{doc.fees}
                                            </td>

                                            <td className='py-3.5 px-4'>
                                                <div className='flex flex-col gap-1.5'>
                                                    <span className={`w-fit px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase ${verMeta.badgeClass}`}>
                                                        {verMeta.label}
                                                    </span>
                                                    <button
                                                        type='button'
                                                        onClick={() => handleToggleDoctorAccepting(doc)}
                                                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition flex items-center gap-1 w-fit cursor-pointer ${
                                                            doc.available !== false && doc.bookingStatus === 'accepting'
                                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                                                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                                                        }`}
                                                        title='Click to toggle appointment acceptance'
                                                    >
                                                        <span className={`w-1.5 h-1.5 rounded-full ${
                                                            doc.available !== false && doc.bookingStatus === 'accepting' ? 'bg-emerald-500' : 'bg-rose-500'
                                                        }`}></span>
                                                        {doc.available !== false && doc.bookingStatus === 'accepting' ? 'Accepting' : 'Not Accepting'}
                                                    </button>
                                                </div>
                                            </td>

                                            <td className='py-3.5 px-4 text-right'>
                                                <div className='flex items-center justify-end gap-1.5'>
                                                    {approval === 'pending' && (
                                                        <button
                                                            type='button'
                                                            onClick={() => {
                                                                setApprovalModalDoc(doc)
                                                                setApprovalStatusChoice('approved')
                                                                setApprovalVerificationStatus('Verified')
                                                                setApprovalSourceReference(doc.sourceReference || '')
                                                                setApprovalNote('')
                                                            }}
                                                            className='p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                                                            title='Verify & Approve'
                                                        >
                                                            <CheckCircle2 className='w-4 h-4' />
                                                        </button>
                                                    )}

                                                    <button
                                                        type='button'
                                                        onClick={() =>
                                                            setEditDoctorItem({
                                                                ...doc,
                                                                available: doc.available !== false,
                                                                verificationStatus: doc.verificationStatus || 'Verified',
                                                                bookingStatus: doc.bookingStatus || 'accepting'
                                                            })
                                                        }
                                                        className='p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600'
                                                        title='Edit Doctor'
                                                    >
                                                        <Edit3 className='w-4 h-4' />
                                                    </button>

                                                    <button
                                                        type='button'
                                                        onClick={() => setDeleteConfirmDoc(doc)}
                                                        className='p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600'
                                                        title='Delete Doctor'
                                                    >
                                                        <Trash2 className='w-4 h-4' />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {totalPages > 1 && (
                    <div className='p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600'>
                        <span>Page {page} of {totalPages}</span>
                        <div className='flex items-center gap-2'>
                            <button
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                                className='p-1.5 rounded-lg border border-gray-200 disabled:opacity-40'
                            >
                                <ChevronLeft className='w-4 h-4' />
                            </button>
                            <button
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                                className='p-1.5 rounded-lg border border-gray-200 disabled:opacity-40'
                            >
                                <ChevronRight className='w-4 h-4' />
                            </button>
                        </div>
                    </div>
                )}
            </div>
            </>
            )}

            {/* TAB 2: DOCTOR VIDEO CONSULTATION APPROVALS */}
            {activeTab === 'video_approvals' && (
                <div className='flex flex-col gap-4'>
                    {/* Video Sub-filter Controls */}
                    <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3'>
                        <div className='flex items-center gap-1.5 flex-wrap'>
                            {[
                                { key: 'pending_approval', label: 'Pending Review', count: videoPendingCount, color: 'rose' },
                                { key: 'approved', label: 'Approved & Active', count: videoApprovedCount, color: 'emerald' },
                                { key: 'rejected', label: 'Rejected', count: null },
                                { key: 'suspended', label: 'Suspended', count: null },
                                { key: 'all', label: 'All Requests', count: null }
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type='button'
                                    onClick={() => setVideoStatusFilter(tab.key)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 ${videoStatusFilter === tab.key ? 'bg-purple-700 text-white shadow-2xs' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                                >
                                    <span>{tab.label}</span>
                                    {tab.count !== null && tab.count > 0 && (
                                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${videoStatusFilter === tab.key ? 'bg-white text-purple-900' : 'bg-purple-200 text-purple-950'}`}>
                                            {tab.count}
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>

                        <span className='text-xs text-gray-500 font-medium'>
                            Total {videoDoctors.length} doctor request(s) shown
                        </span>
                    </div>

                    {/* Video Requests Table */}
                    <div className='bg-white border border-gray-200/90 rounded-2xl shadow-xs overflow-hidden'>
                        <div className='overflow-x-auto'>
                            <table className='w-full text-left text-xs'>
                                <thead className='bg-slate-50 border-b border-gray-200/80 text-gray-500 font-bold uppercase tracking-wider text-[10px]'>
                                    <tr>
                                        <th className='py-3.5 px-4'>Doctor & Credentials</th>
                                        <th className='py-3.5 px-4'>Speciality & Hospital</th>
                                        <th className='py-3.5 px-4'>Proposed Video Fee</th>
                                        <th className='py-3.5 px-4'>Online Status</th>
                                        <th className='py-3.5 px-4'>Instructions / Reason</th>
                                        <th className='py-3.5 px-4 text-right'>Admin Action</th>
                                    </tr>
                                </thead>

                                <tbody className='divide-y divide-gray-100'>
                                    {loadingVideo ? (
                                        <tr>
                                            <td colSpan={6} className='py-12 text-center text-gray-400'>
                                                <div className='w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2'></div>
                                                Loading video consultation requests...
                                            </td>
                                        </tr>
                                    ) : videoDoctors.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className='py-12 text-center text-gray-400'>
                                                No doctor requests found for this status filter.
                                            </td>
                                        </tr>
                                    ) : (
                                        videoDoctors.map((doc) => {
                                            const online = doc.consultationModes?.online || {}
                                            const status = online.approvalStatus || 'disabled'

                                            return (
                                                <tr key={doc._id} className='hover:bg-slate-50/60 transition'>
                                                    <td className='py-3.5 px-4'>
                                                        <div className='flex items-center gap-3'>
                                                            <img
                                                                src={resolveImageUrl(doc.image, backendUrl)}
                                                                alt={doc.name}
                                                                className='w-10 h-10 rounded-xl object-cover bg-slate-100 border border-gray-200'
                                                                onError={(e) => {
                                                                    e.currentTarget.src =
                                                                        'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=150&auto=format&fit=crop&q=80'
                                                                }}
                                                            />
                                                            <div>
                                                                <span className='font-bold text-gray-900 block'>{doc.name}</span>
                                                                <span className='text-[11px] text-gray-500 block'>{doc.email}</span>
                                                                {doc.registrationNumber && (
                                                                    <span className='text-[10px] text-purple-700 font-semibold block'>
                                                                        Reg: {doc.registrationNumber} {doc.medicalCouncil ? `(${doc.medicalCouncil})` : ''}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td className='py-3.5 px-4'>
                                                        <span className='font-semibold text-gray-800'>{doc.speciality}</span>
                                                        <span className='text-[10px] text-gray-500 block'>
                                                            {doc.hospital?.name || doc.clinicAddress || 'Independent Clinic'}
                                                        </span>
                                                    </td>

                                                    <td className='py-3.5 px-4'>
                                                        <span className='font-bold text-blue-900 block'>
                                                            {currencySymbol}{online.fee || doc.fees || 500}
                                                        </span>
                                                        <span className='text-[10px] text-gray-400 block'>
                                                            Slot: {online.slotDuration || 30} mins
                                                        </span>
                                                    </td>

                                                    <td className='py-3.5 px-4'>
                                                        {status === 'approved' ? (
                                                            <div className='flex flex-col gap-1'>
                                                                <span className='w-fit px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200'>
                                                                    Approved & Active
                                                                </span>
                                                                <span className='text-[10px] text-gray-500'>
                                                                    {online.enabled ? 'Bookings Open' : 'Bookings Paused by Doctor'}
                                                                </span>
                                                            </div>
                                                        ) : status === 'pending_approval' ? (
                                                            <span className='w-fit px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300 animate-pulse'>
                                                                Pending Admin Review
                                                            </span>
                                                        ) : status === 'rejected' ? (
                                                            <span className='w-fit px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200'>
                                                                Rejected
                                                            </span>
                                                        ) : status === 'suspended' ? (
                                                            <span className='w-fit px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 text-orange-800 border border-orange-300'>
                                                                Suspended
                                                            </span>
                                                        ) : (
                                                            <span className='w-fit px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-600'>
                                                                Disabled
                                                            </span>
                                                        )}
                                                    </td>

                                                    <td className='py-3.5 px-4 max-w-[200px]'>
                                                        {status === 'rejected' && online.rejectionReason ? (
                                                            <span className='text-rose-700 text-[11px] font-medium block truncate' title={online.rejectionReason}>
                                                                Reason: {online.rejectionReason}
                                                            </span>
                                                        ) : online.instructions ? (
                                                            <span className='text-gray-600 text-[11px] block truncate' title={online.instructions}>
                                                                {online.instructions}
                                                            </span>
                                                        ) : (
                                                            <span className='text-gray-400 text-[10px]'>No special notes</span>
                                                        )}
                                                    </td>

                                                    <td className='py-3.5 px-4 text-right'>
                                                        <div className='flex items-center justify-end gap-1.5'>
                                                            {status !== 'approved' && (
                                                                <button
                                                                    type='button'
                                                                    onClick={() => handleApproveVideo(doc)}
                                                                    disabled={submittingVideoDecision}
                                                                    className='bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl transition inline-flex items-center gap-1 shadow-2xs'
                                                                    title='Approve Online Video Consultation'
                                                                >
                                                                    <Check className='w-3.5 h-3.5' />
                                                                    <span>Approve</span>
                                                                </button>
                                                            )}

                                                            {status === 'pending_approval' && (
                                                                <button
                                                                    type='button'
                                                                    onClick={() => {
                                                                        setVideoRejectModalDoc(doc)
                                                                        setVideoRejectionReason('')
                                                                    }}
                                                                    disabled={submittingVideoDecision}
                                                                    className='bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold px-3 py-1.5 rounded-xl border border-rose-200 transition inline-flex items-center gap-1'
                                                                    title='Reject Request with Reason'
                                                                >
                                                                    <X className='w-3.5 h-3.5' />
                                                                    <span>Reject</span>
                                                                </button>
                                                            )}

                                                            {status === 'approved' && (
                                                                <button
                                                                    type='button'
                                                                    onClick={() => handleSuspendVideo(doc)}
                                                                    disabled={submittingVideoDecision}
                                                                    className='bg-orange-50 hover:bg-orange-100 text-orange-800 text-[11px] font-bold px-3 py-1.5 rounded-xl border border-orange-200 transition inline-flex items-center gap-1'
                                                                    title='Temporarily Suspend Video Service'
                                                                >
                                                                    <Pause className='w-3.5 h-3.5' />
                                                                    <span>Suspend</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            


            {/* TAB 4: ONLINE DOCTOR DIAGNOSTIC REPORT */}
            {activeTab === 'diagnostic' && (
                <div className='flex flex-col gap-6'>
                    {loadingDiagnostic ? (
                        <div className='py-16 text-center text-gray-400'>
                            <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            Loading online doctor diagnostic metrics...
                        </div>
                    ) : diagnosticReport ? (
                        <>
                            {/* Diagnostic Status Banner */}
                            {diagnosticReport.metrics?.eligibleOnlineCount === 0 ? (
                                <div className='p-5 rounded-3xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <AlertCircle className='w-7 h-7 text-rose-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                No approved doctors are currently available for online consultation.
                                            </h3>
                                            <p className='text-xs text-rose-700 mt-0.5'>
                                                Patients visiting the Online Doctors section will see 0 available doctors. Please onboard or activate eligible verified doctors below.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowAddOnlineModal(true)}
                                        className='bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition inline-flex items-center gap-2 shrink-0 cursor-pointer'
                                    >
                                        <Plus className='w-4 h-4' />
                                        Add Online Doctor
                                    </button>
                                </div>
                            ) : (
                                <div className='p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <CheckCircle2 className='w-7 h-7 text-emerald-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                {diagnosticReport.summaryMessage || 'Online doctor consultation system operational.'}
                                            </h3>
                                            <p className='text-xs text-emerald-800 mt-0.5'>
                                                {diagnosticReport.metrics?.onlineNowDoctors} doctors currently online now • {diagnosticReport.metrics?.availableTodayDoctors} available for today's video consultations across India.
                                            </p>
                                        </div>
                                    </div>
                                    <div className='flex items-center gap-2 shrink-0'>
                                        <button
                                            onClick={fetchDiagnostic}
                                            className='bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer'
                                        >
                                            Refresh Diagnostic
                                        </button>
                                        <button
                                            onClick={() => setShowAddOnlineModal(true)}
                                            className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer'
                                        >
                                            <Plus className='w-3.5 h-3.5' />
                                            Add Online Doctor
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Diagnostic KPI Metric Cards */}
                            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5'>
                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-gray-500 uppercase tracking-wider block'>Total Doctors</span>
                                    <span className='text-xl sm:text-2xl font-black text-gray-900 mt-1 block'>{diagnosticReport.metrics?.totalDoctors || 0}</span>
                                    <span className='text-[11px] text-gray-400 mt-0.5 block'>In database</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider block'>Professionally Verified</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-700 mt-1 block'>{diagnosticReport.metrics?.verifiedDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-600 mt-0.5 block'>NMC / Council verified</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-blue-700 uppercase tracking-wider block'>Online Permission</span>
                                    <span className='text-xl sm:text-2xl font-black text-blue-700 mt-1 block'>{diagnosticReport.metrics?.onlinePermissionApproved || 0}</span>
                                    <span className='text-[11px] text-blue-600 mt-0.5 block'>Admin approved</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-purple-700 uppercase tracking-wider block'>Consent Recorded</span>
                                    <span className='text-xl sm:text-2xl font-black text-purple-700 mt-1 block'>{diagnosticReport.metrics?.consentedDoctors || 0}</span>
                                    <span className='text-[11px] text-purple-600 mt-0.5 block'>Telemedicine consent</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-600 uppercase tracking-wider block'>Online Now</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-600 mt-1 block'>{diagnosticReport.metrics?.onlineNowDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-500 mt-0.5 block'>Active live status</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-indigo-700 uppercase tracking-wider block'>Available Today</span>
                                    <span className='text-xl sm:text-2xl font-black text-indigo-700 mt-1 block'>{diagnosticReport.metrics?.availableTodayDoctors || 0}</span>
                                    <span className='text-[11px] text-indigo-600 mt-0.5 block'>Has today's slots</span>
                                </div>
                            </div>

                            {/* Specialty Distribution Grid */}
                            {Array.isArray(diagnosticReport.specialtyBreakdown) && diagnosticReport.specialtyBreakdown.length > 0 && (
                                <div className='bg-white p-5 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <h4 className='text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-3'>
                                        Specialty Online Availability Breakdown
                                    </h4>
                                    <div className='flex flex-wrap gap-2'>
                                        {diagnosticReport.specialtyBreakdown.map((item) => (
                                            <div
                                                key={item._id}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                                                    item.onlineApproved > 0
                                                        ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                                                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                                                }`}
                                            >
                                                <span>{item._id || 'General Physician'}</span>
                                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                                                    item.onlineApproved > 0 ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
                                                }`}>
                                                    {item.onlineApproved} / {item.total}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Doctor Exclusion & Eligibility Analysis Table */}
                            <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                                <div className='p-4 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50/60'>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Doctor Exclusion & Online Eligibility Analysis</h3>
                                        <p className='text-xs text-gray-500 mt-0.5'>
                                            Detailed breakdown of eligibility and exact exclusion reasons per doctor
                                        </p>
                                    </div>

                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <input
                                            type='text'
                                            placeholder='Filter by doctor or specialty...'
                                            value={diagnosticSearch}
                                            onChange={(e) => setDiagnosticSearch(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600 w-full sm:w-48'
                                        />
                                        <select
                                            value={diagnosticExclusionFilter}
                                            onChange={(e) => setDiagnosticExclusionFilter(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-2.5 py-1.5 outline-none focus:border-purple-600'
                                        >
                                            <option value='all'>All Doctors</option>
                                            <option value='eligible'>Eligible Only</option>
                                            <option value='excluded'>Excluded Only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className='overflow-x-auto max-h-[500px] overflow-y-auto'>
                                    <table className='w-full text-left text-xs'>
                                        <thead className='bg-gray-100/80 text-gray-600 font-bold sticky top-0 z-10'>
                                            <tr>
                                                <th className='py-2.5 px-3.5'>Doctor</th>
                                                <th className='py-2.5 px-3.5'>Specialty</th>
                                                <th className='py-2.5 px-3.5'>Reg. Number</th>
                                                <th className='py-2.5 px-3.5'>NMC Verified</th>
                                                <th className='py-2.5 px-3.5'>Online Permission</th>
                                                <th className='py-2.5 px-3.5'>Consent</th>
                                                <th className='py-2.5 px-3.5'>Live Status</th>
                                                <th className='py-2.5 px-3.5'>Status / Exclusion Reasons</th>
                                            </tr>
                                        </thead>
                                        <tbody className='divide-y divide-gray-100'>
                                            {(diagnosticReport.doctorExclusions || [])
                                                .filter((d) => {
                                                    const matchesSearch = !diagnosticSearch.trim() ||
                                                        d.name.toLowerCase().includes(diagnosticSearch.toLowerCase()) ||
                                                        (d.speciality && d.speciality.toLowerCase().includes(diagnosticSearch.toLowerCase())) ||
                                                        (d.registrationNumber && d.registrationNumber.toLowerCase().includes(diagnosticSearch.toLowerCase()))
                                                    if (!matchesSearch) return false
                                                    if (diagnosticExclusionFilter === 'eligible') return d.isEligible
                                                    if (diagnosticExclusionFilter === 'excluded') return !d.isEligible
                                                    return true
                                                })
                                                .map((doc) => (
                                                    <tr key={doc.doctorId} className='hover:bg-gray-50/80 transition'>
                                                        <td className='py-2.5 px-3.5'>
                                                            <div className='font-bold text-gray-900'>{doc.name}</div>
                                                            <div className='text-[10px] text-gray-400'>{doc.email}</div>
                                                        </td>
                                                        <td className='py-2.5 px-3.5 font-medium text-gray-700'>{doc.speciality}</td>
                                                        <td className='py-2.5 px-3.5 font-mono text-[11px] text-gray-600'>{doc.registrationNumber || 'N/A'}</td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                            }`}>
                                                                {doc.verificationStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.onlineApproved ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
                                                            }`}>
                                                                {doc.onlineApproved ? 'Approved' : 'Disabled'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.consentGiven ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-800'
                                                            }`}>
                                                                {doc.consentGiven ? 'Consented' : 'Missing'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.liveAvailabilityStatus === 'online_now' ? 'bg-emerald-100 text-emerald-800' :
                                                                doc.liveAvailabilityStatus === 'available_today' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {doc.liveAvailabilityStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            {doc.isEligible ? (
                                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200'>
                                                                    <Check className='w-3 h-3 text-emerald-600' />
                                                                    Eligible & Ready
                                                                </span>
                                                            ) : (
                                                                <div className='flex flex-col gap-1'>
                                                                    {(doc.exclusionReasons || []).map((reason, idx) => (
                                                                        <span
                                                                            key={idx}
                                                                            className='text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 inline-block'
                                                                        >
                                                                            {reason}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className='py-12 text-center text-gray-400 text-xs'>
                            Click Refresh to fetch diagnostic metrics.
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: CONSULTATION OVERVIEW & ANALYTICS */}
            {activeTab === 'analytics' && (
                <div className='flex flex-col gap-6'>
                    {loadingAnalytics ? (
                        <div className='py-16 text-center text-gray-400'>
                            <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            Loading consultation metrics...
                        </div>
                    ) : (
                        <>
                            {/* Summary Cards */}
                            <div className='grid grid-cols-1 md:grid-cols-3 gap-5'>
                                {/* Option 1: In-Person Clinic Visits */}
                                <div className='bg-white p-5 rounded-3xl border border-emerald-200/90 shadow-xs'>
                                    <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                                        <div className='flex items-center gap-2.5'>
                                            <div className='p-2.5 rounded-2xl bg-emerald-50 text-emerald-700'>
                                                <Building2 className='w-5 h-5' />
                                            </div>
                                            <div>
                                                <h3 className='font-bold text-sm text-gray-900'>Clinic In-Person Visits</h3>
                                                <p className='text-[11px] text-gray-500'>Physical doctor appointments</p>
                                            </div>
                                        </div>
                                    </div>
                                    <div className='grid grid-cols-2 gap-3 mt-4 text-xs'>
                                        <div className='p-3 bg-gray-50 rounded-2xl'>
                                            <span className='text-gray-400 block text-[10px] uppercase font-bold'>Total Bookings</span>
                                            <span className='text-xl font-bold text-gray-900'>
                                                {analyticsData?.humanConsultations?.offline?.totalBookings || 0}
                                            </span>
                                        </div>
                                        <div className='p-3 bg-gray-50 rounded-2xl'>
                                            <span className='text-gray-400 block text-[10px] uppercase font-bold'>Completed</span>
                                            <span className='text-xl font-bold text-emerald-700'>
                                                {analyticsData?.humanConsultations?.offline?.completed || 0}
                                            </span>
                                        </div>
                                    </div>
                                    <div className='mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs'>
                                        <span className='text-gray-500 font-medium'>Verified Consultations:</span>
                                        <span className='font-bold text-gray-900'>
                                            {currencySymbol}{analyticsData?.humanConsultations?.offline?.revenue || 0} Paid
                                        </span>
                                    </div>
                                </div>

                                {/* Option 2: Human Doctor Video Consultations */}
                                <div className='bg-white p-5 rounded-3xl border border-blue-200/90 shadow-xs'>
                                    <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                                        <div className='flex items-center gap-2.5'>
                                            <div className='p-2.5 rounded-2xl bg-blue-50 text-blue-700'>
                                                <Video className='w-5 h-5' />
                                            </div>
                                            <div>
                                                <h3 className='font-bold text-sm text-gray-900'>Doctor Video Calls</h3>
                                                <p className='text-[11px] text-gray-500'>Encrypted WebRTC consultations</p>
                                            </div>
                                        </div>
                                    </div>
                                    <div className='grid grid-cols-2 gap-3 mt-4 text-xs'>
                                        <div className='p-3 bg-gray-50 rounded-2xl'>
                                            <span className='text-gray-400 block text-[10px] uppercase font-bold'>Total Video Calls</span>
                                            <span className='text-xl font-bold text-gray-900'>
                                                {analyticsData?.humanConsultations?.onlineVideo?.totalBookings || 0}
                                            </span>
                                        </div>
                                        <div className='p-3 bg-gray-50 rounded-2xl'>
                                            <span className='text-gray-400 block text-[10px] uppercase font-bold'>Completed</span>
                                            <span className='text-xl font-bold text-blue-700'>
                                                {analyticsData?.humanConsultations?.onlineVideo?.completed || 0}
                                            </span>
                                        </div>
                                    </div>
                                    <div className='mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs'>
                                        <span className='text-gray-500 font-medium'>Approved Doctors:</span>
                                        <span className='font-bold text-blue-800'>
                                            {analyticsData?.doctorVideoApprovals?.approved || 0} Doctor(s) Live
                                        </span>
                                    </div>
                                </div>

                                {/* Option 3: AI Health Assistant Consultations */}
                                <div className='bg-white p-5 rounded-3xl border border-purple-200/90 shadow-xs'>
                                    <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                                        <div className='flex items-center gap-2.5'>
                                            <div className='p-2.5 rounded-2xl bg-purple-50 text-purple-700'>
                                                <Bot className='w-5 h-5' />
                                            </div>
                                            <div>
                                                <h3 className='font-bold text-sm text-gray-900'>AI Health Assistant</h3>
                                                <p className='text-[11px] text-gray-500'>Multilingual Educational Triage</p>
                                            </div>
                                        </div>
                                    </div>
                                    <div className='grid grid-cols-2 gap-3 mt-4 text-xs'>
                                        <div className='p-3 bg-gray-50 rounded-2xl'>
                                            <span className='text-gray-400 block text-[10px] uppercase font-bold'>Total Sessions</span>
                                            <span className='text-xl font-bold text-gray-900'>
                                                {analyticsData?.aiConsultations?.totalSessions || 0}
                                            </span>
                                        </div>
                                        <div className='p-3 bg-gray-50 rounded-2xl'>
                                            <span className='text-gray-400 block text-[10px] uppercase font-bold'>Summaries Issued</span>
                                            <span className='text-xl font-bold text-purple-700'>
                                                {analyticsData?.aiConsultations?.completed || 0}
                                            </span>
                                        </div>
                                    </div>
                                    <div className='mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs'>
                                        <span className='text-gray-500 font-medium'>Identity Guarantee:</span>
                                        <span className='font-bold text-purple-800'>
                                            Educational Only (No Rx)
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            )}

            

{/* TAB 4: ONLINE DOCTOR DIAGNOSTIC REPORT */}
            {activeTab === 'diagnostic' && (
                <div className='flex flex-col gap-6'>
                    {loadingDiagnostic ? (
                        <div className='py-16 text-center text-gray-400'>
                            <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            Loading online doctor diagnostic metrics...
                        </div>
                    ) : diagnosticReport ? (
                        <>
                            {/* Diagnostic Status Banner */}
                            {diagnosticReport.metrics?.eligibleOnlineCount === 0 ? (
                                <div className='p-5 rounded-3xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <AlertCircle className='w-7 h-7 text-rose-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                No approved doctors are currently available for online consultation.
                                            </h3>
                                            <p className='text-xs text-rose-700 mt-0.5'>
                                                Patients visiting the Online Doctors section will see 0 available doctors. Please onboard or activate eligible verified doctors below.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowAddOnlineModal(true)}
                                        className='bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition inline-flex items-center gap-2 shrink-0 cursor-pointer'
                                    >
                                        <Plus className='w-4 h-4' />
                                        Add Online Doctor
                                    </button>
                                </div>
                            ) : (
                                <div className='p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <CheckCircle2 className='w-7 h-7 text-emerald-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                {diagnosticReport.summaryMessage || 'Online doctor consultation system operational.'}
                                            </h3>
                                            <p className='text-xs text-emerald-800 mt-0.5'>
                                                {diagnosticReport.metrics?.onlineNowDoctors} doctors currently online now • {diagnosticReport.metrics?.availableTodayDoctors} available for today's video consultations across India.
                                            </p>
                                        </div>
                                    </div>
                                    <div className='flex items-center gap-2 shrink-0'>
                                        <button
                                            onClick={fetchDiagnostic}
                                            className='bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer'
                                        >
                                            Refresh Diagnostic
                                        </button>
                                        <button
                                            onClick={() => setShowAddOnlineModal(true)}
                                            className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer'
                                        >
                                            <Plus className='w-3.5 h-3.5' />
                                            Add Online Doctor
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Diagnostic KPI Metric Cards */}
                            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5'>
                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-gray-500 uppercase tracking-wider block'>Total Doctors</span>
                                    <span className='text-xl sm:text-2xl font-black text-gray-900 mt-1 block'>{diagnosticReport.metrics?.totalDoctors || 0}</span>
                                    <span className='text-[11px] text-gray-400 mt-0.5 block'>In database</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider block'>Professionally Verified</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-700 mt-1 block'>{diagnosticReport.metrics?.verifiedDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-600 mt-0.5 block'>NMC / Council verified</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-blue-700 uppercase tracking-wider block'>Online Permission</span>
                                    <span className='text-xl sm:text-2xl font-black text-blue-700 mt-1 block'>{diagnosticReport.metrics?.onlinePermissionApproved || 0}</span>
                                    <span className='text-[11px] text-blue-600 mt-0.5 block'>Admin approved</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-purple-700 uppercase tracking-wider block'>Consent Recorded</span>
                                    <span className='text-xl sm:text-2xl font-black text-purple-700 mt-1 block'>{diagnosticReport.metrics?.consentedDoctors || 0}</span>
                                    <span className='text-[11px] text-purple-600 mt-0.5 block'>Telemedicine consent</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-600 uppercase tracking-wider block'>Online Now</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-600 mt-1 block'>{diagnosticReport.metrics?.onlineNowDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-500 mt-0.5 block'>Active live status</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-indigo-700 uppercase tracking-wider block'>Available Today</span>
                                    <span className='text-xl sm:text-2xl font-black text-indigo-700 mt-1 block'>{diagnosticReport.metrics?.availableTodayDoctors || 0}</span>
                                    <span className='text-[11px] text-indigo-600 mt-0.5 block'>Has today's slots</span>
                                </div>
                            </div>

                            {/* Specialty Distribution Grid */}
                            {Array.isArray(diagnosticReport.specialtyBreakdown) && diagnosticReport.specialtyBreakdown.length > 0 && (
                                <div className='bg-white p-5 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <h4 className='text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-3'>
                                        Specialty Online Availability Breakdown
                                    </h4>
                                    <div className='flex flex-wrap gap-2'>
                                        {diagnosticReport.specialtyBreakdown.map((item) => (
                                            <div
                                                key={item._id}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                                                    item.onlineApproved > 0
                                                        ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                                                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                                                }`}
                                            >
                                                <span>{item._id || 'General Physician'}</span>
                                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                                                    item.onlineApproved > 0 ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
                                                }`}>
                                                    {item.onlineApproved} / {item.total}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Doctor Exclusion & Eligibility Analysis Table */}
                            <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                                <div className='p-4 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50/60'>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Doctor Exclusion & Online Eligibility Analysis</h3>
                                        <p className='text-xs text-gray-500 mt-0.5'>
                                            Detailed breakdown of eligibility and exact exclusion reasons per doctor
                                        </p>
                                    </div>

                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <input
                                            type='text'
                                            placeholder='Filter by doctor or specialty...'
                                            value={diagnosticSearch}
                                            onChange={(e) => setDiagnosticSearch(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600 w-full sm:w-48'
                                        />
                                        <select
                                            value={diagnosticExclusionFilter}
                                            onChange={(e) => setDiagnosticExclusionFilter(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-2.5 py-1.5 outline-none focus:border-purple-600'
                                        >
                                            <option value='all'>All Doctors</option>
                                            <option value='eligible'>Eligible Only</option>
                                            <option value='excluded'>Excluded Only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className='overflow-x-auto max-h-[500px] overflow-y-auto'>
                                    <table className='w-full text-left text-xs'>
                                        <thead className='bg-gray-100/80 text-gray-600 font-bold sticky top-0 z-10'>
                                            <tr>
                                                <th className='py-2.5 px-3.5'>Doctor</th>
                                                <th className='py-2.5 px-3.5'>Specialty</th>
                                                <th className='py-2.5 px-3.5'>Reg. Number</th>
                                                <th className='py-2.5 px-3.5'>NMC Verified</th>
                                                <th className='py-2.5 px-3.5'>Online Permission</th>
                                                <th className='py-2.5 px-3.5'>Consent</th>
                                                <th className='py-2.5 px-3.5'>Live Status</th>
                                                <th className='py-2.5 px-3.5'>Status / Exclusion Reasons</th>
                                            </tr>
                                        </thead>
                                        <tbody className='divide-y divide-gray-100'>
                                            {(diagnosticReport.doctorExclusions || [])
                                                .filter((d) => {
                                                    const matchesSearch = !diagnosticSearch.trim() ||
                                                        d.name.toLowerCase().includes(diagnosticSearch.toLowerCase()) ||
                                                        (d.speciality && d.speciality.toLowerCase().includes(diagnosticSearch.toLowerCase())) ||
                                                        (d.registrationNumber && d.registrationNumber.toLowerCase().includes(diagnosticSearch.toLowerCase()))
                                                    if (!matchesSearch) return false
                                                    if (diagnosticExclusionFilter === 'eligible') return d.isEligible
                                                    if (diagnosticExclusionFilter === 'excluded') return !d.isEligible
                                                    return true
                                                })
                                                .map((doc) => (
                                                    <tr key={doc.doctorId} className='hover:bg-gray-50/80 transition'>
                                                        <td className='py-2.5 px-3.5'>
                                                            <div className='font-bold text-gray-900'>{doc.name}</div>
                                                            <div className='text-[10px] text-gray-400'>{doc.email}</div>
                                                        </td>
                                                        <td className='py-2.5 px-3.5 font-medium text-gray-700'>{doc.speciality}</td>
                                                        <td className='py-2.5 px-3.5 font-mono text-[11px] text-gray-600'>{doc.registrationNumber || 'N/A'}</td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                            }`}>
                                                                {doc.verificationStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.onlineApproved ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
                                                            }`}>
                                                                {doc.onlineApproved ? 'Approved' : 'Disabled'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.consentGiven ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-800'
                                                            }`}>
                                                                {doc.consentGiven ? 'Consented' : 'Missing'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.liveAvailabilityStatus === 'online_now' ? 'bg-emerald-100 text-emerald-800' :
                                                                doc.liveAvailabilityStatus === 'available_today' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {doc.liveAvailabilityStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            {doc.isEligible ? (
                                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200'>
                                                                    <Check className='w-3 h-3 text-emerald-600' />
                                                                    Eligible & Ready
                                                                </span>
                                                            ) : (
                                                                <div className='flex flex-col gap-1'>
                                                                    {(doc.exclusionReasons || []).map((reason, idx) => (
                                                                        <span
                                                                            key={idx}
                                                                            className='text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 inline-block'
                                                                        >
                                                                            {reason}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className='py-12 text-center text-gray-400 text-xs'>
                            Click Refresh to fetch diagnostic metrics.
                        </div>
                    )}
                </div>
            )}



            {/* TAB 4: ONLINE DOCTOR DIAGNOSTIC REPORT */}
            {activeTab === 'diagnostic' && (
                <div className='flex flex-col gap-6'>
                    {loadingDiagnostic ? (
                        <div className='py-16 text-center text-gray-400'>
                            <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            Loading online doctor diagnostic metrics...
                        </div>
                    ) : diagnosticReport ? (
                        <>
                            {/* Diagnostic Status Banner */}
                            {diagnosticReport.metrics?.eligibleOnlineCount === 0 ? (
                                <div className='p-5 rounded-3xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <AlertCircle className='w-7 h-7 text-rose-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                No approved doctors are currently available for online consultation.
                                            </h3>
                                            <p className='text-xs text-rose-700 mt-0.5'>
                                                Patients visiting the Online Doctors section will see 0 available doctors. Please onboard or activate eligible verified doctors below.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowAddOnlineModal(true)}
                                        className='bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition inline-flex items-center gap-2 shrink-0 cursor-pointer'
                                    >
                                        <Plus className='w-4 h-4' />
                                        Add Online Doctor
                                    </button>
                                </div>
                            ) : (
                                <div className='p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <CheckCircle2 className='w-7 h-7 text-emerald-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                {diagnosticReport.summaryMessage || 'Online doctor consultation system operational.'}
                                            </h3>
                                            <p className='text-xs text-emerald-800 mt-0.5'>
                                                {diagnosticReport.metrics?.onlineNowDoctors} doctors currently online now • {diagnosticReport.metrics?.availableTodayDoctors} available for today's video consultations across India.
                                            </p>
                                        </div>
                                    </div>
                                    <div className='flex items-center gap-2 shrink-0'>
                                        <button
                                            onClick={fetchDiagnostic}
                                            className='bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer'
                                        >
                                            Refresh Diagnostic
                                        </button>
                                        <button
                                            onClick={() => setShowAddOnlineModal(true)}
                                            className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer'
                                        >
                                            <Plus className='w-3.5 h-3.5' />
                                            Add Online Doctor
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Diagnostic KPI Metric Cards */}
                            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5'>
                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-gray-500 uppercase tracking-wider block'>Total Doctors</span>
                                    <span className='text-xl sm:text-2xl font-black text-gray-900 mt-1 block'>{diagnosticReport.metrics?.totalDoctors || 0}</span>
                                    <span className='text-[11px] text-gray-400 mt-0.5 block'>In database</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider block'>Professionally Verified</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-700 mt-1 block'>{diagnosticReport.metrics?.verifiedDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-600 mt-0.5 block'>NMC / Council verified</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-blue-700 uppercase tracking-wider block'>Online Permission</span>
                                    <span className='text-xl sm:text-2xl font-black text-blue-700 mt-1 block'>{diagnosticReport.metrics?.onlinePermissionApproved || 0}</span>
                                    <span className='text-[11px] text-blue-600 mt-0.5 block'>Admin approved</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-purple-700 uppercase tracking-wider block'>Consent Recorded</span>
                                    <span className='text-xl sm:text-2xl font-black text-purple-700 mt-1 block'>{diagnosticReport.metrics?.consentedDoctors || 0}</span>
                                    <span className='text-[11px] text-purple-600 mt-0.5 block'>Telemedicine consent</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-600 uppercase tracking-wider block'>Online Now</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-600 mt-1 block'>{diagnosticReport.metrics?.onlineNowDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-500 mt-0.5 block'>Active live status</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-indigo-700 uppercase tracking-wider block'>Available Today</span>
                                    <span className='text-xl sm:text-2xl font-black text-indigo-700 mt-1 block'>{diagnosticReport.metrics?.availableTodayDoctors || 0}</span>
                                    <span className='text-[11px] text-indigo-600 mt-0.5 block'>Has today's slots</span>
                                </div>
                            </div>

                            {/* Specialty Distribution Grid */}
                            {Array.isArray(diagnosticReport.specialtyBreakdown) && diagnosticReport.specialtyBreakdown.length > 0 && (
                                <div className='bg-white p-5 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <h4 className='text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-3'>
                                        Specialty Online Availability Breakdown
                                    </h4>
                                    <div className='flex flex-wrap gap-2'>
                                        {diagnosticReport.specialtyBreakdown.map((item) => (
                                            <div
                                                key={item._id}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                                                    item.onlineApproved > 0
                                                        ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                                                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                                                }`}
                                            >
                                                <span>{item._id || 'General Physician'}</span>
                                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                                                    item.onlineApproved > 0 ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
                                                }`}>
                                                    {item.onlineApproved} / {item.total}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Doctor Exclusion & Eligibility Analysis Table */}
                            <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                                <div className='p-4 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50/60'>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Doctor Exclusion & Online Eligibility Analysis</h3>
                                        <p className='text-xs text-gray-500 mt-0.5'>
                                            Detailed breakdown of eligibility and exact exclusion reasons per doctor
                                        </p>
                                    </div>

                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <input
                                            type='text'
                                            placeholder='Filter by doctor or specialty...'
                                            value={diagnosticSearch}
                                            onChange={(e) => setDiagnosticSearch(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600 w-full sm:w-48'
                                        />
                                        <select
                                            value={diagnosticExclusionFilter}
                                            onChange={(e) => setDiagnosticExclusionFilter(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-2.5 py-1.5 outline-none focus:border-purple-600'
                                        >
                                            <option value='all'>All Doctors</option>
                                            <option value='eligible'>Eligible Only</option>
                                            <option value='excluded'>Excluded Only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className='overflow-x-auto max-h-[500px] overflow-y-auto'>
                                    <table className='w-full text-left text-xs'>
                                        <thead className='bg-gray-100/80 text-gray-600 font-bold sticky top-0 z-10'>
                                            <tr>
                                                <th className='py-2.5 px-3.5'>Doctor</th>
                                                <th className='py-2.5 px-3.5'>Specialty</th>
                                                <th className='py-2.5 px-3.5'>Reg. Number</th>
                                                <th className='py-2.5 px-3.5'>NMC Verified</th>
                                                <th className='py-2.5 px-3.5'>Online Permission</th>
                                                <th className='py-2.5 px-3.5'>Consent</th>
                                                <th className='py-2.5 px-3.5'>Live Status</th>
                                                <th className='py-2.5 px-3.5'>Status / Exclusion Reasons</th>
                                            </tr>
                                        </thead>
                                        <tbody className='divide-y divide-gray-100'>
                                            {(diagnosticReport.doctorExclusions || [])
                                                .filter((d) => {
                                                    const matchesSearch = !diagnosticSearch.trim() ||
                                                        d.name.toLowerCase().includes(diagnosticSearch.toLowerCase()) ||
                                                        (d.speciality && d.speciality.toLowerCase().includes(diagnosticSearch.toLowerCase())) ||
                                                        (d.registrationNumber && d.registrationNumber.toLowerCase().includes(diagnosticSearch.toLowerCase()))
                                                    if (!matchesSearch) return false
                                                    if (diagnosticExclusionFilter === 'eligible') return d.isEligible
                                                    if (diagnosticExclusionFilter === 'excluded') return !d.isEligible
                                                    return true
                                                })
                                                .map((doc) => (
                                                    <tr key={doc.doctorId} className='hover:bg-gray-50/80 transition'>
                                                        <td className='py-2.5 px-3.5'>
                                                            <div className='font-bold text-gray-900'>{doc.name}</div>
                                                            <div className='text-[10px] text-gray-400'>{doc.email}</div>
                                                        </td>
                                                        <td className='py-2.5 px-3.5 font-medium text-gray-700'>{doc.speciality}</td>
                                                        <td className='py-2.5 px-3.5 font-mono text-[11px] text-gray-600'>{doc.registrationNumber || 'N/A'}</td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                            }`}>
                                                                {doc.verificationStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.onlineApproved ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
                                                            }`}>
                                                                {doc.onlineApproved ? 'Approved' : 'Disabled'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.consentGiven ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-800'
                                                            }`}>
                                                                {doc.consentGiven ? 'Consented' : 'Missing'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.liveAvailabilityStatus === 'online_now' ? 'bg-emerald-100 text-emerald-800' :
                                                                doc.liveAvailabilityStatus === 'available_today' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {doc.liveAvailabilityStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            {doc.isEligible ? (
                                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200'>
                                                                    <Check className='w-3 h-3 text-emerald-600' />
                                                                    Eligible & Ready
                                                                </span>
                                                            ) : (
                                                                <div className='flex flex-col gap-1'>
                                                                    {(doc.exclusionReasons || []).map((reason, idx) => (
                                                                        <span
                                                                            key={idx}
                                                                            className='text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 inline-block'
                                                                        >
                                                                            {reason}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className='py-12 text-center text-gray-400 text-xs'>
                            Click Refresh to fetch diagnostic metrics.
                        </div>
                    )}
                </div>
            )}

            {/* TAB 5: EXTERNAL DOCTOR DISCOVERY */}
            {activeTab === 'external_discovery' && (
                <AdminExternalDoctorDiscovery
                    backendUrl={backendUrl}
                    aToken={aToken}
                    onRefreshMainDoctors={fetchAdminDoctors}
                />
            )}

            {/* Approval Decision Modal */}
            {approvalModalDoc && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form
                        onSubmit={handleApprovalSubmit}
                        className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200'
                    >
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div>
                                <h3 className='text-base font-bold text-gray-900'>Credential Verification Decision</h3>
                                <p className='text-xs text-gray-500'>{approvalModalDoc.name}</p>
                            </div>
                            <button
                                type='button'
                                onClick={() => setApprovalModalDoc(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 flex flex-col gap-3 text-xs'>
                            {approvalModalDoc.registrationNumber && (
                                <div className='p-2.5 rounded-xl bg-slate-50 border border-gray-200'>
                                    <span className='font-semibold text-gray-700'>Submitted Registration:</span>{' '}
                                    {approvalModalDoc.registrationNumber} ({approvalModalDoc.medicalCouncil || 'Council not specified'})
                                </div>
                            )}

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Decision</label>
                                <select
                                    value={approvalStatusChoice}
                                    onChange={(e) => {
                                        const val = e.target.value
                                        setApprovalStatusChoice(val)
                                        setApprovalVerificationStatus(val === 'approved' ? 'Verified' : 'Inactive')
                                    }}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600 text-gray-800'
                                >
                                    <option value='approved'>Approve & Verify Credentials</option>
                                    <option value='rejected'>Reject Registration</option>
                                </select>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Verification Status</label>
                                <select
                                    value={approvalVerificationStatus}
                                    onChange={(e) => setApprovalVerificationStatus(e.target.value)}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    {Object.keys(VERIFICATION_BADGE_CONFIG).map((st) => (
                                        <option key={st} value={st}>
                                            {st}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Verification Source Reference</label>
                                <input
                                    type='text'
                                    value={approvalSourceReference}
                                    onChange={(e) => setApprovalSourceReference(e.target.value)}
                                    placeholder='e.g. NMC Indian Medical Register verified'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Decision Note (Optional)</label>
                                <textarea
                                    value={approvalNote}
                                    onChange={(e) => setApprovalNote(e.target.value)}
                                    rows={2}
                                    className='w-full border border-gray-300 rounded-xl p-3 outline-none focus:border-purple-600 resize-none'
                                ></textarea>
                            </div>
                        </div>

                        <div className='mt-5 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setApprovalModalDoc(null)}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={submittingApproval}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-purple-700 hover:bg-purple-800 text-white shadow-xs disabled:opacity-50'
                            >
                                {submittingApproval ? 'Saving...' : 'Submit Decision'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            


            {/* TAB 4: ONLINE DOCTOR DIAGNOSTIC REPORT */}
            {activeTab === 'diagnostic' && (
                <div className='flex flex-col gap-6'>
                    {loadingDiagnostic ? (
                        <div className='py-16 text-center text-gray-400'>
                            <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            Loading online doctor diagnostic metrics...
                        </div>
                    ) : diagnosticReport ? (
                        <>
                            {/* Diagnostic Status Banner */}
                            {diagnosticReport.metrics?.eligibleOnlineCount === 0 ? (
                                <div className='p-5 rounded-3xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <AlertCircle className='w-7 h-7 text-rose-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                No approved doctors are currently available for online consultation.
                                            </h3>
                                            <p className='text-xs text-rose-700 mt-0.5'>
                                                Patients visiting the Online Doctors section will see 0 available doctors. Please onboard or activate eligible verified doctors below.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowAddOnlineModal(true)}
                                        className='bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition inline-flex items-center gap-2 shrink-0 cursor-pointer'
                                    >
                                        <Plus className='w-4 h-4' />
                                        Add Online Doctor
                                    </button>
                                </div>
                            ) : (
                                <div className='p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <CheckCircle2 className='w-7 h-7 text-emerald-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                {diagnosticReport.summaryMessage || 'Online doctor consultation system operational.'}
                                            </h3>
                                            <p className='text-xs text-emerald-800 mt-0.5'>
                                                {diagnosticReport.metrics?.onlineNowDoctors} doctors currently online now • {diagnosticReport.metrics?.availableTodayDoctors} available for today's video consultations across India.
                                            </p>
                                        </div>
                                    </div>
                                    <div className='flex items-center gap-2 shrink-0'>
                                        <button
                                            onClick={fetchDiagnostic}
                                            className='bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer'
                                        >
                                            Refresh Diagnostic
                                        </button>
                                        <button
                                            onClick={() => setShowAddOnlineModal(true)}
                                            className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer'
                                        >
                                            <Plus className='w-3.5 h-3.5' />
                                            Add Online Doctor
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Diagnostic KPI Metric Cards */}
                            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5'>
                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-gray-500 uppercase tracking-wider block'>Total Doctors</span>
                                    <span className='text-xl sm:text-2xl font-black text-gray-900 mt-1 block'>{diagnosticReport.metrics?.totalDoctors || 0}</span>
                                    <span className='text-[11px] text-gray-400 mt-0.5 block'>In database</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider block'>Professionally Verified</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-700 mt-1 block'>{diagnosticReport.metrics?.verifiedDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-600 mt-0.5 block'>NMC / Council verified</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-blue-700 uppercase tracking-wider block'>Online Permission</span>
                                    <span className='text-xl sm:text-2xl font-black text-blue-700 mt-1 block'>{diagnosticReport.metrics?.onlinePermissionApproved || 0}</span>
                                    <span className='text-[11px] text-blue-600 mt-0.5 block'>Admin approved</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-purple-700 uppercase tracking-wider block'>Consent Recorded</span>
                                    <span className='text-xl sm:text-2xl font-black text-purple-700 mt-1 block'>{diagnosticReport.metrics?.consentedDoctors || 0}</span>
                                    <span className='text-[11px] text-purple-600 mt-0.5 block'>Telemedicine consent</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-600 uppercase tracking-wider block'>Online Now</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-600 mt-1 block'>{diagnosticReport.metrics?.onlineNowDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-500 mt-0.5 block'>Active live status</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-indigo-700 uppercase tracking-wider block'>Available Today</span>
                                    <span className='text-xl sm:text-2xl font-black text-indigo-700 mt-1 block'>{diagnosticReport.metrics?.availableTodayDoctors || 0}</span>
                                    <span className='text-[11px] text-indigo-600 mt-0.5 block'>Has today's slots</span>
                                </div>
                            </div>

                            {/* Specialty Distribution Grid */}
                            {Array.isArray(diagnosticReport.specialtyBreakdown) && diagnosticReport.specialtyBreakdown.length > 0 && (
                                <div className='bg-white p-5 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <h4 className='text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-3'>
                                        Specialty Online Availability Breakdown
                                    </h4>
                                    <div className='flex flex-wrap gap-2'>
                                        {diagnosticReport.specialtyBreakdown.map((item) => (
                                            <div
                                                key={item._id}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                                                    item.onlineApproved > 0
                                                        ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                                                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                                                }`}
                                            >
                                                <span>{item._id || 'General Physician'}</span>
                                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                                                    item.onlineApproved > 0 ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
                                                }`}>
                                                    {item.onlineApproved} / {item.total}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Doctor Exclusion & Eligibility Analysis Table */}
                            <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                                <div className='p-4 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50/60'>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Doctor Exclusion & Online Eligibility Analysis</h3>
                                        <p className='text-xs text-gray-500 mt-0.5'>
                                            Detailed breakdown of eligibility and exact exclusion reasons per doctor
                                        </p>
                                    </div>

                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <input
                                            type='text'
                                            placeholder='Filter by doctor or specialty...'
                                            value={diagnosticSearch}
                                            onChange={(e) => setDiagnosticSearch(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600 w-full sm:w-48'
                                        />
                                        <select
                                            value={diagnosticExclusionFilter}
                                            onChange={(e) => setDiagnosticExclusionFilter(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-2.5 py-1.5 outline-none focus:border-purple-600'
                                        >
                                            <option value='all'>All Doctors</option>
                                            <option value='eligible'>Eligible Only</option>
                                            <option value='excluded'>Excluded Only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className='overflow-x-auto max-h-[500px] overflow-y-auto'>
                                    <table className='w-full text-left text-xs'>
                                        <thead className='bg-gray-100/80 text-gray-600 font-bold sticky top-0 z-10'>
                                            <tr>
                                                <th className='py-2.5 px-3.5'>Doctor</th>
                                                <th className='py-2.5 px-3.5'>Specialty</th>
                                                <th className='py-2.5 px-3.5'>Reg. Number</th>
                                                <th className='py-2.5 px-3.5'>NMC Verified</th>
                                                <th className='py-2.5 px-3.5'>Online Permission</th>
                                                <th className='py-2.5 px-3.5'>Consent</th>
                                                <th className='py-2.5 px-3.5'>Live Status</th>
                                                <th className='py-2.5 px-3.5'>Status / Exclusion Reasons</th>
                                            </tr>
                                        </thead>
                                        <tbody className='divide-y divide-gray-100'>
                                            {(diagnosticReport.doctorExclusions || [])
                                                .filter((d) => {
                                                    const matchesSearch = !diagnosticSearch.trim() ||
                                                        d.name.toLowerCase().includes(diagnosticSearch.toLowerCase()) ||
                                                        (d.speciality && d.speciality.toLowerCase().includes(diagnosticSearch.toLowerCase())) ||
                                                        (d.registrationNumber && d.registrationNumber.toLowerCase().includes(diagnosticSearch.toLowerCase()))
                                                    if (!matchesSearch) return false
                                                    if (diagnosticExclusionFilter === 'eligible') return d.isEligible
                                                    if (diagnosticExclusionFilter === 'excluded') return !d.isEligible
                                                    return true
                                                })
                                                .map((doc) => (
                                                    <tr key={doc.doctorId} className='hover:bg-gray-50/80 transition'>
                                                        <td className='py-2.5 px-3.5'>
                                                            <div className='font-bold text-gray-900'>{doc.name}</div>
                                                            <div className='text-[10px] text-gray-400'>{doc.email}</div>
                                                        </td>
                                                        <td className='py-2.5 px-3.5 font-medium text-gray-700'>{doc.speciality}</td>
                                                        <td className='py-2.5 px-3.5 font-mono text-[11px] text-gray-600'>{doc.registrationNumber || 'N/A'}</td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                            }`}>
                                                                {doc.verificationStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.onlineApproved ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
                                                            }`}>
                                                                {doc.onlineApproved ? 'Approved' : 'Disabled'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.consentGiven ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-800'
                                                            }`}>
                                                                {doc.consentGiven ? 'Consented' : 'Missing'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.liveAvailabilityStatus === 'online_now' ? 'bg-emerald-100 text-emerald-800' :
                                                                doc.liveAvailabilityStatus === 'available_today' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {doc.liveAvailabilityStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            {doc.isEligible ? (
                                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200'>
                                                                    <Check className='w-3 h-3 text-emerald-600' />
                                                                    Eligible & Ready
                                                                </span>
                                                            ) : (
                                                                <div className='flex flex-col gap-1'>
                                                                    {(doc.exclusionReasons || []).map((reason, idx) => (
                                                                        <span
                                                                            key={idx}
                                                                            className='text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 inline-block'
                                                                        >
                                                                            {reason}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className='py-12 text-center text-gray-400 text-xs'>
                            Click Refresh to fetch diagnostic metrics.
                        </div>
                    )}
                </div>
            )}

            {/* Video Rejection Modal */}
            {videoRejectModalDoc && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form
                        onSubmit={handleRejectVideoSubmit}
                        className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200'
                    >
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div>
                                <h3 className='text-base font-bold text-gray-900'>Reject Video Consultation Request</h3>
                                <p className='text-xs text-gray-500'>Dr. {videoRejectModalDoc.name}</p>
                            </div>
                            <button
                                type='button'
                                onClick={() => setVideoRejectModalDoc(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 text-xs text-gray-700'>
                            <label className='block font-semibold mb-1'>
                                Mandatory Rejection Reason <span className='text-rose-500'>*</span>
                            </label>
                            <textarea
                                value={videoRejectionReason}
                                onChange={(e) => setVideoRejectionReason(e.target.value)}
                                required
                                rows={3}
                                placeholder='State clearly why video consultation is not approved (e.g., registration verification pending, insufficient clinic details, invalid slot timings)...'
                                className='w-full p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-rose-500 resize-none text-xs'
                            ></textarea>
                            <span className='text-[11px] text-gray-400 mt-1 block'>
                                This reason will be emailed to the doctor and displayed in their profile.
                            </span>
                        </div>

                        <div className='flex items-center justify-end gap-2 mt-5 pt-3 border-t border-gray-100'>
                            <button
                                type='button'
                                onClick={() => setVideoRejectModalDoc(null)}
                                className='text-xs font-semibold text-gray-600 hover:text-gray-800 px-4 py-2'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={submittingVideoDecision || !videoRejectionReason.trim()}
                                className='bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold px-5 py-2 rounded-xl transition'
                            >
                                {submittingVideoDecision ? 'Submitting...' : 'Confirm Rejection'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            


            {/* TAB 4: ONLINE DOCTOR DIAGNOSTIC REPORT */}
            {activeTab === 'diagnostic' && (
                <div className='flex flex-col gap-6'>
                    {loadingDiagnostic ? (
                        <div className='py-16 text-center text-gray-400'>
                            <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            Loading online doctor diagnostic metrics...
                        </div>
                    ) : diagnosticReport ? (
                        <>
                            {/* Diagnostic Status Banner */}
                            {diagnosticReport.metrics?.eligibleOnlineCount === 0 ? (
                                <div className='p-5 rounded-3xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <AlertCircle className='w-7 h-7 text-rose-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                No approved doctors are currently available for online consultation.
                                            </h3>
                                            <p className='text-xs text-rose-700 mt-0.5'>
                                                Patients visiting the Online Doctors section will see 0 available doctors. Please onboard or activate eligible verified doctors below.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowAddOnlineModal(true)}
                                        className='bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition inline-flex items-center gap-2 shrink-0 cursor-pointer'
                                    >
                                        <Plus className='w-4 h-4' />
                                        Add Online Doctor
                                    </button>
                                </div>
                            ) : (
                                <div className='p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <CheckCircle2 className='w-7 h-7 text-emerald-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                {diagnosticReport.summaryMessage || 'Online doctor consultation system operational.'}
                                            </h3>
                                            <p className='text-xs text-emerald-800 mt-0.5'>
                                                {diagnosticReport.metrics?.onlineNowDoctors} doctors currently online now • {diagnosticReport.metrics?.availableTodayDoctors} available for today's video consultations across India.
                                            </p>
                                        </div>
                                    </div>
                                    <div className='flex items-center gap-2 shrink-0'>
                                        <button
                                            onClick={fetchDiagnostic}
                                            className='bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer'
                                        >
                                            Refresh Diagnostic
                                        </button>
                                        <button
                                            onClick={() => setShowAddOnlineModal(true)}
                                            className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer'
                                        >
                                            <Plus className='w-3.5 h-3.5' />
                                            Add Online Doctor
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Diagnostic KPI Metric Cards */}
                            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5'>
                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-gray-500 uppercase tracking-wider block'>Total Doctors</span>
                                    <span className='text-xl sm:text-2xl font-black text-gray-900 mt-1 block'>{diagnosticReport.metrics?.totalDoctors || 0}</span>
                                    <span className='text-[11px] text-gray-400 mt-0.5 block'>In database</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider block'>Professionally Verified</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-700 mt-1 block'>{diagnosticReport.metrics?.verifiedDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-600 mt-0.5 block'>NMC / Council verified</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-blue-700 uppercase tracking-wider block'>Online Permission</span>
                                    <span className='text-xl sm:text-2xl font-black text-blue-700 mt-1 block'>{diagnosticReport.metrics?.onlinePermissionApproved || 0}</span>
                                    <span className='text-[11px] text-blue-600 mt-0.5 block'>Admin approved</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-purple-700 uppercase tracking-wider block'>Consent Recorded</span>
                                    <span className='text-xl sm:text-2xl font-black text-purple-700 mt-1 block'>{diagnosticReport.metrics?.consentedDoctors || 0}</span>
                                    <span className='text-[11px] text-purple-600 mt-0.5 block'>Telemedicine consent</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-600 uppercase tracking-wider block'>Online Now</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-600 mt-1 block'>{diagnosticReport.metrics?.onlineNowDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-500 mt-0.5 block'>Active live status</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-indigo-700 uppercase tracking-wider block'>Available Today</span>
                                    <span className='text-xl sm:text-2xl font-black text-indigo-700 mt-1 block'>{diagnosticReport.metrics?.availableTodayDoctors || 0}</span>
                                    <span className='text-[11px] text-indigo-600 mt-0.5 block'>Has today's slots</span>
                                </div>
                            </div>

                            {/* Specialty Distribution Grid */}
                            {Array.isArray(diagnosticReport.specialtyBreakdown) && diagnosticReport.specialtyBreakdown.length > 0 && (
                                <div className='bg-white p-5 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <h4 className='text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-3'>
                                        Specialty Online Availability Breakdown
                                    </h4>
                                    <div className='flex flex-wrap gap-2'>
                                        {diagnosticReport.specialtyBreakdown.map((item) => (
                                            <div
                                                key={item._id}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                                                    item.onlineApproved > 0
                                                        ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                                                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                                                }`}
                                            >
                                                <span>{item._id || 'General Physician'}</span>
                                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                                                    item.onlineApproved > 0 ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
                                                }`}>
                                                    {item.onlineApproved} / {item.total}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Doctor Exclusion & Eligibility Analysis Table */}
                            <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                                <div className='p-4 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50/60'>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Doctor Exclusion & Online Eligibility Analysis</h3>
                                        <p className='text-xs text-gray-500 mt-0.5'>
                                            Detailed breakdown of eligibility and exact exclusion reasons per doctor
                                        </p>
                                    </div>

                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <input
                                            type='text'
                                            placeholder='Filter by doctor or specialty...'
                                            value={diagnosticSearch}
                                            onChange={(e) => setDiagnosticSearch(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600 w-full sm:w-48'
                                        />
                                        <select
                                            value={diagnosticExclusionFilter}
                                            onChange={(e) => setDiagnosticExclusionFilter(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-2.5 py-1.5 outline-none focus:border-purple-600'
                                        >
                                            <option value='all'>All Doctors</option>
                                            <option value='eligible'>Eligible Only</option>
                                            <option value='excluded'>Excluded Only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className='overflow-x-auto max-h-[500px] overflow-y-auto'>
                                    <table className='w-full text-left text-xs'>
                                        <thead className='bg-gray-100/80 text-gray-600 font-bold sticky top-0 z-10'>
                                            <tr>
                                                <th className='py-2.5 px-3.5'>Doctor</th>
                                                <th className='py-2.5 px-3.5'>Specialty</th>
                                                <th className='py-2.5 px-3.5'>Reg. Number</th>
                                                <th className='py-2.5 px-3.5'>NMC Verified</th>
                                                <th className='py-2.5 px-3.5'>Online Permission</th>
                                                <th className='py-2.5 px-3.5'>Consent</th>
                                                <th className='py-2.5 px-3.5'>Live Status</th>
                                                <th className='py-2.5 px-3.5'>Status / Exclusion Reasons</th>
                                            </tr>
                                        </thead>
                                        <tbody className='divide-y divide-gray-100'>
                                            {(diagnosticReport.doctorExclusions || [])
                                                .filter((d) => {
                                                    const matchesSearch = !diagnosticSearch.trim() ||
                                                        d.name.toLowerCase().includes(diagnosticSearch.toLowerCase()) ||
                                                        (d.speciality && d.speciality.toLowerCase().includes(diagnosticSearch.toLowerCase())) ||
                                                        (d.registrationNumber && d.registrationNumber.toLowerCase().includes(diagnosticSearch.toLowerCase()))
                                                    if (!matchesSearch) return false
                                                    if (diagnosticExclusionFilter === 'eligible') return d.isEligible
                                                    if (diagnosticExclusionFilter === 'excluded') return !d.isEligible
                                                    return true
                                                })
                                                .map((doc) => (
                                                    <tr key={doc.doctorId} className='hover:bg-gray-50/80 transition'>
                                                        <td className='py-2.5 px-3.5'>
                                                            <div className='font-bold text-gray-900'>{doc.name}</div>
                                                            <div className='text-[10px] text-gray-400'>{doc.email}</div>
                                                        </td>
                                                        <td className='py-2.5 px-3.5 font-medium text-gray-700'>{doc.speciality}</td>
                                                        <td className='py-2.5 px-3.5 font-mono text-[11px] text-gray-600'>{doc.registrationNumber || 'N/A'}</td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                            }`}>
                                                                {doc.verificationStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.onlineApproved ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
                                                            }`}>
                                                                {doc.onlineApproved ? 'Approved' : 'Disabled'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.consentGiven ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-800'
                                                            }`}>
                                                                {doc.consentGiven ? 'Consented' : 'Missing'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.liveAvailabilityStatus === 'online_now' ? 'bg-emerald-100 text-emerald-800' :
                                                                doc.liveAvailabilityStatus === 'available_today' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {doc.liveAvailabilityStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            {doc.isEligible ? (
                                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200'>
                                                                    <Check className='w-3 h-3 text-emerald-600' />
                                                                    Eligible & Ready
                                                                </span>
                                                            ) : (
                                                                <div className='flex flex-col gap-1'>
                                                                    {(doc.exclusionReasons || []).map((reason, idx) => (
                                                                        <span
                                                                            key={idx}
                                                                            className='text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 inline-block'
                                                                        >
                                                                            {reason}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className='py-12 text-center text-gray-400 text-xs'>
                            Click Refresh to fetch diagnostic metrics.
                        </div>
                    )}
                </div>
            )}

            {/* Add Doctor Modal */}
            {showAddModal && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form
                        onSubmit={handleAddDoctorSubmit}
                        className='bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 max-h-[90vh] overflow-y-auto'
                    >
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div className='flex items-center gap-2'>
                                {newDoctor.serviceType === 'online_only' && (
                                    <span className='p-1.5 rounded-lg bg-blue-100 text-blue-700'>
                                        <Video className='w-4 h-4' />
                                    </span>
                                )}
                                <h3 className='text-base font-bold text-gray-900'>
                                    {newDoctor.serviceType === 'online_only'
                                        ? 'Add Online Consultation Doctor'
                                        : 'Add Doctor to System'}
                                </h3>
                            </div>
                            <button
                                type='button'
                                onClick={() => setShowAddModal(false)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-4 text-xs'>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Full Name</label>
                                <input
                                    type='text'
                                    value={newDoctor.name}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, name: e.target.value })}
                                    required
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Email Address</label>
                                <input
                                    type='email'
                                    value={newDoctor.email}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, email: e.target.value })}
                                    required
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Temporary Password</label>
                                <PasswordField
                                    id='add-doctor-password'
                                    value={newDoctor.password}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, password: e.target.value })}
                                    required
                                    minLength={8}
                                    placeholder='Temporary Password (min 8 chars)'
                                    autoComplete='new-password'
                                    className='px-3 py-2 border-gray-300 focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Speciality</label>
                                <select
                                    value={newDoctor.speciality}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, speciality: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    {MEDICAL_SPECIALTIES.map((sp) => (
                                        <option key={sp} value={sp}>
                                            {sp}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Degree</label>
                                <input
                                    type='text'
                                    value={newDoctor.degree}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, degree: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Experience</label>
                                <input
                                    type='text'
                                    value={newDoctor.experience}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, experience: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Registration Number</label>
                                <input
                                    type='text'
                                    value={newDoctor.registrationNumber || ''}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, registrationNumber: e.target.value })}
                                    placeholder='e.g. MCI-2024-1234'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Medical Council</label>
                                <input
                                    type='text'
                                    value={newDoctor.medicalCouncil || ''}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, medicalCouncil: e.target.value })}
                                    placeholder='e.g. Delhi Medical Council'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>
                                    {newDoctor.serviceType === 'online_only' ? 'Online Consultation Fee (₹)' : 'Consultation Fee (₹)'}
                                </label>
                                <input
                                    type='number'
                                    value={newDoctor.serviceType === 'online_only' ? (newDoctor.onlineFee || newDoctor.fees) : (newDoctor.offlineFee || newDoctor.fees)}
                                    onChange={(e) => {
                                        const val = e.target.value
                                        setNewDoctor({
                                            ...newDoctor,
                                            fees: val,
                                            onlineFee: newDoctor.serviceType === 'online_only' ? val : newDoctor.onlineFee,
                                            offlineFee: newDoctor.serviceType === 'online_only' ? newDoctor.offlineFee : val
                                        })
                                    }}
                                    min={0}
                                    required
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Slot Duration</label>
                                <select
                                    value={newDoctor.slotDuration || 30}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, slotDuration: Number(e.target.value) })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600 bg-white'
                                >
                                    <option value={15}>15 Minutes</option>
                                    <option value={20}>20 Minutes</option>
                                    <option value={30}>30 Minutes</option>
                                    <option value={45}>45 Minutes</option>
                                    <option value={60}>60 Minutes</option>
                                </select>
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Phone</label>
                                <input
                                    type='tel'
                                    value={newDoctor.phone}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, phone: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>City</label>
                                <input
                                    type='text'
                                    value={newDoctor.city || ''}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, city: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>State</label>
                                <select
                                    value={newDoctor.state || ''}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, state: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    <option value=''>Select State</option>
                                    {INDIAN_STATES_AND_UTS.map((st) => (
                                        <option key={st} value={st}>
                                            {st}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className='sm:col-span-2'>
                                <label className='block font-semibold text-gray-700 mb-1'>Practice / Consultation Mode</label>
                                <select
                                    value={newDoctor.serviceType || 'both'}
                                    onChange={(e) => {
                                        const st = e.target.value
                                        setNewDoctor({
                                            ...newDoctor,
                                            serviceType: st,
                                            isOnlineOnly: st === 'online_only',
                                            onlineEnabled: st === 'online_only' ? true : newDoctor.onlineEnabled,
                                            offlineEnabled: st === 'online_only' ? false : newDoctor.offlineEnabled
                                        })
                                    }}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600 bg-white font-medium text-gray-800'
                                >
                                    <option value='both'>Both Clinic Visit and Online Consultation</option>
                                    <option value='online_only'>Online Consultation Only (Nationwide Practice)</option>
                                    <option value='offline_only'>Clinic Visit Only</option>
                                </select>
                                {newDoctor.serviceType === 'online_only' && (
                                    <p className='text-xs text-emerald-700 mt-1.5 font-medium bg-emerald-50 p-2 rounded-lg border border-emerald-200'>
                                        ✓ Online Consultation Only: Clinic address and hospital affiliation are optional. Doctor will be displayed to patients nationwide in the Online Consultation Marketplace.
                                    </p>
                                )}
                            </div>
                            <div className='sm:col-span-2'>
                                <label className='block font-semibold text-gray-700 mb-1'>Languages Spoken</label>
                                <input
                                    type='text'
                                    value={newDoctor.languages || ''}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, languages: e.target.value })}
                                    placeholder='English, Hindi, Bengali, Punjabi, Tamil...'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div className='sm:col-span-2'>
                                <label className='block font-semibold text-gray-700 mb-1'>
                                    Practicing Hospital {newDoctor.serviceType === 'online_only' ? '(Optional)' : ''}
                                </label>
                                <select
                                    value={newDoctor.hospitalId}
                                    onChange={(e) => setNewDoctor({ ...newDoctor, hospitalId: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    <option value=''>No Hospital Affiliation (Independent Clinic)</option>
                                    {hospitals.map((h) => (
                                        <option key={h._id} value={h._id}>
                                            {h.name} ({[h.city, h.state].filter(Boolean).join(', ') || 'India'})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className='sm:col-span-2 p-3 bg-slate-50 border border-gray-200 rounded-2xl flex flex-col gap-2.5'>
                                <span className='font-bold text-gray-800 text-[11px] uppercase tracking-wider'>Consultation Modes & Booking</span>
                                <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                                    <label className='flex items-center gap-2 cursor-pointer'>
                                        <input
                                            type='checkbox'
                                            checked={newDoctor.offlineEnabled !== false}
                                            onChange={(e) => setNewDoctor({ ...newDoctor, offlineEnabled: e.target.checked })}
                                            className='w-4 h-4 accent-purple-700'
                                        />
                                        <span className='text-gray-700 font-medium'>Offline Clinic Visit</span>
                                    </label>
                                    <label className='flex items-center gap-2 cursor-pointer'>
                                        <input
                                            type='checkbox'
                                            checked={newDoctor.allowPayAtClinic !== false}
                                            onChange={(e) => setNewDoctor({ ...newDoctor, allowPayAtClinic: e.target.checked })}
                                            className='w-4 h-4 accent-purple-700'
                                        />
                                        <span className='text-gray-700 font-medium'>Allow Pay at Clinic</span>
                                    </label>
                                    <label className='flex items-center gap-2 cursor-pointer'>
                                        <input
                                            type='checkbox'
                                            checked={Boolean(newDoctor.onlineEnabled)}
                                            onChange={(e) => setNewDoctor({ ...newDoctor, onlineEnabled: e.target.checked })}
                                            className='w-4 h-4 accent-purple-700'
                                        />
                                        <span className='text-gray-700 font-medium'>Online Video Consultation</span>
                                    </label>
                                    {newDoctor.onlineEnabled && (
                                        <div>
                                            <input
                                                type='number'
                                                value={newDoctor.onlineFee || newDoctor.fees}
                                                onChange={(e) => setNewDoctor({ ...newDoctor, onlineFee: e.target.value })}
                                                placeholder='Online Fee (₹)'
                                                min={0}
                                                className='w-full border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600'
                                            />
                                        </div>
                                    )}
                                </div>
                                <div className='pt-2 border-t border-gray-200/80 flex items-center justify-between'>
                                    <span className='font-semibold text-gray-700'>Accepting Appointments Immediately</span>
                                    <input
                                        type='checkbox'
                                        checked={newDoctor.available !== false}
                                        onChange={(e) => setNewDoctor({ ...newDoctor, available: e.target.checked })}
                                        className='w-4 h-4 accent-emerald-600 cursor-pointer'
                                    />
                                </div>
                            </div>
                        </div>

                        <div className='mt-6 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setShowAddModal(false)}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={submittingDoctor}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-purple-700 hover:bg-purple-800 text-white shadow-xs disabled:opacity-50'
                            >
                                {submittingDoctor ? 'Adding...' : 'Add Doctor'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            


            {/* TAB 4: ONLINE DOCTOR DIAGNOSTIC REPORT */}
            {activeTab === 'diagnostic' && (
                <div className='flex flex-col gap-6'>
                    {loadingDiagnostic ? (
                        <div className='py-16 text-center text-gray-400'>
                            <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            Loading online doctor diagnostic metrics...
                        </div>
                    ) : diagnosticReport ? (
                        <>
                            {/* Diagnostic Status Banner */}
                            {diagnosticReport.metrics?.eligibleOnlineCount === 0 ? (
                                <div className='p-5 rounded-3xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <AlertCircle className='w-7 h-7 text-rose-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                No approved doctors are currently available for online consultation.
                                            </h3>
                                            <p className='text-xs text-rose-700 mt-0.5'>
                                                Patients visiting the Online Doctors section will see 0 available doctors. Please onboard or activate eligible verified doctors below.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowAddOnlineModal(true)}
                                        className='bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition inline-flex items-center gap-2 shrink-0 cursor-pointer'
                                    >
                                        <Plus className='w-4 h-4' />
                                        Add Online Doctor
                                    </button>
                                </div>
                            ) : (
                                <div className='p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <CheckCircle2 className='w-7 h-7 text-emerald-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                {diagnosticReport.summaryMessage || 'Online doctor consultation system operational.'}
                                            </h3>
                                            <p className='text-xs text-emerald-800 mt-0.5'>
                                                {diagnosticReport.metrics?.onlineNowDoctors} doctors currently online now • {diagnosticReport.metrics?.availableTodayDoctors} available for today's video consultations across India.
                                            </p>
                                        </div>
                                    </div>
                                    <div className='flex items-center gap-2 shrink-0'>
                                        <button
                                            onClick={fetchDiagnostic}
                                            className='bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer'
                                        >
                                            Refresh Diagnostic
                                        </button>
                                        <button
                                            onClick={() => setShowAddOnlineModal(true)}
                                            className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer'
                                        >
                                            <Plus className='w-3.5 h-3.5' />
                                            Add Online Doctor
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Diagnostic KPI Metric Cards */}
                            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5'>
                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-gray-500 uppercase tracking-wider block'>Total Doctors</span>
                                    <span className='text-xl sm:text-2xl font-black text-gray-900 mt-1 block'>{diagnosticReport.metrics?.totalDoctors || 0}</span>
                                    <span className='text-[11px] text-gray-400 mt-0.5 block'>In database</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider block'>Professionally Verified</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-700 mt-1 block'>{diagnosticReport.metrics?.verifiedDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-600 mt-0.5 block'>NMC / Council verified</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-blue-700 uppercase tracking-wider block'>Online Permission</span>
                                    <span className='text-xl sm:text-2xl font-black text-blue-700 mt-1 block'>{diagnosticReport.metrics?.onlinePermissionApproved || 0}</span>
                                    <span className='text-[11px] text-blue-600 mt-0.5 block'>Admin approved</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-purple-700 uppercase tracking-wider block'>Consent Recorded</span>
                                    <span className='text-xl sm:text-2xl font-black text-purple-700 mt-1 block'>{diagnosticReport.metrics?.consentedDoctors || 0}</span>
                                    <span className='text-[11px] text-purple-600 mt-0.5 block'>Telemedicine consent</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-600 uppercase tracking-wider block'>Online Now</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-600 mt-1 block'>{diagnosticReport.metrics?.onlineNowDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-500 mt-0.5 block'>Active live status</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-indigo-700 uppercase tracking-wider block'>Available Today</span>
                                    <span className='text-xl sm:text-2xl font-black text-indigo-700 mt-1 block'>{diagnosticReport.metrics?.availableTodayDoctors || 0}</span>
                                    <span className='text-[11px] text-indigo-600 mt-0.5 block'>Has today's slots</span>
                                </div>
                            </div>

                            {/* Specialty Distribution Grid */}
                            {Array.isArray(diagnosticReport.specialtyBreakdown) && diagnosticReport.specialtyBreakdown.length > 0 && (
                                <div className='bg-white p-5 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <h4 className='text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-3'>
                                        Specialty Online Availability Breakdown
                                    </h4>
                                    <div className='flex flex-wrap gap-2'>
                                        {diagnosticReport.specialtyBreakdown.map((item) => (
                                            <div
                                                key={item._id}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                                                    item.onlineApproved > 0
                                                        ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                                                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                                                }`}
                                            >
                                                <span>{item._id || 'General Physician'}</span>
                                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                                                    item.onlineApproved > 0 ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
                                                }`}>
                                                    {item.onlineApproved} / {item.total}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Doctor Exclusion & Eligibility Analysis Table */}
                            <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                                <div className='p-4 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50/60'>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Doctor Exclusion & Online Eligibility Analysis</h3>
                                        <p className='text-xs text-gray-500 mt-0.5'>
                                            Detailed breakdown of eligibility and exact exclusion reasons per doctor
                                        </p>
                                    </div>

                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <input
                                            type='text'
                                            placeholder='Filter by doctor or specialty...'
                                            value={diagnosticSearch}
                                            onChange={(e) => setDiagnosticSearch(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600 w-full sm:w-48'
                                        />
                                        <select
                                            value={diagnosticExclusionFilter}
                                            onChange={(e) => setDiagnosticExclusionFilter(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-2.5 py-1.5 outline-none focus:border-purple-600'
                                        >
                                            <option value='all'>All Doctors</option>
                                            <option value='eligible'>Eligible Only</option>
                                            <option value='excluded'>Excluded Only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className='overflow-x-auto max-h-[500px] overflow-y-auto'>
                                    <table className='w-full text-left text-xs'>
                                        <thead className='bg-gray-100/80 text-gray-600 font-bold sticky top-0 z-10'>
                                            <tr>
                                                <th className='py-2.5 px-3.5'>Doctor</th>
                                                <th className='py-2.5 px-3.5'>Specialty</th>
                                                <th className='py-2.5 px-3.5'>Reg. Number</th>
                                                <th className='py-2.5 px-3.5'>NMC Verified</th>
                                                <th className='py-2.5 px-3.5'>Online Permission</th>
                                                <th className='py-2.5 px-3.5'>Consent</th>
                                                <th className='py-2.5 px-3.5'>Live Status</th>
                                                <th className='py-2.5 px-3.5'>Status / Exclusion Reasons</th>
                                            </tr>
                                        </thead>
                                        <tbody className='divide-y divide-gray-100'>
                                            {(diagnosticReport.doctorExclusions || [])
                                                .filter((d) => {
                                                    const matchesSearch = !diagnosticSearch.trim() ||
                                                        d.name.toLowerCase().includes(diagnosticSearch.toLowerCase()) ||
                                                        (d.speciality && d.speciality.toLowerCase().includes(diagnosticSearch.toLowerCase())) ||
                                                        (d.registrationNumber && d.registrationNumber.toLowerCase().includes(diagnosticSearch.toLowerCase()))
                                                    if (!matchesSearch) return false
                                                    if (diagnosticExclusionFilter === 'eligible') return d.isEligible
                                                    if (diagnosticExclusionFilter === 'excluded') return !d.isEligible
                                                    return true
                                                })
                                                .map((doc) => (
                                                    <tr key={doc.doctorId} className='hover:bg-gray-50/80 transition'>
                                                        <td className='py-2.5 px-3.5'>
                                                            <div className='font-bold text-gray-900'>{doc.name}</div>
                                                            <div className='text-[10px] text-gray-400'>{doc.email}</div>
                                                        </td>
                                                        <td className='py-2.5 px-3.5 font-medium text-gray-700'>{doc.speciality}</td>
                                                        <td className='py-2.5 px-3.5 font-mono text-[11px] text-gray-600'>{doc.registrationNumber || 'N/A'}</td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                            }`}>
                                                                {doc.verificationStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.onlineApproved ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
                                                            }`}>
                                                                {doc.onlineApproved ? 'Approved' : 'Disabled'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.consentGiven ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-800'
                                                            }`}>
                                                                {doc.consentGiven ? 'Consented' : 'Missing'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.liveAvailabilityStatus === 'online_now' ? 'bg-emerald-100 text-emerald-800' :
                                                                doc.liveAvailabilityStatus === 'available_today' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {doc.liveAvailabilityStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            {doc.isEligible ? (
                                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200'>
                                                                    <Check className='w-3 h-3 text-emerald-600' />
                                                                    Eligible & Ready
                                                                </span>
                                                            ) : (
                                                                <div className='flex flex-col gap-1'>
                                                                    {(doc.exclusionReasons || []).map((reason, idx) => (
                                                                        <span
                                                                            key={idx}
                                                                            className='text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 inline-block'
                                                                        >
                                                                            {reason}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className='py-12 text-center text-gray-400 text-xs'>
                            Click Refresh to fetch diagnostic metrics.
                        </div>
                    )}
                </div>
            )}

            {/* Edit Doctor Modal */}
            {editDoctorItem && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form
                        onSubmit={handleEditDoctorSubmit}
                        className='bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 max-h-[90vh] overflow-y-auto'
                    >
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <h3 className='text-base font-bold text-gray-900'>Edit Doctor & Verification Status</h3>
                            <button
                                type='button'
                                onClick={() => setEditDoctorItem(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-4 text-xs'>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Full Name</label>
                                <input
                                    type='text'
                                    value={editDoctorItem.name}
                                    onChange={(e) => setEditDoctorItem({ ...editDoctorItem, name: e.target.value })}
                                    required
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Speciality</label>
                                <select
                                    value={editDoctorItem.speciality}
                                    onChange={(e) => setEditDoctorItem({ ...editDoctorItem, speciality: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    {MEDICAL_SPECIALTIES.map((sp) => (
                                        <option key={sp} value={sp}>
                                            {sp}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Degree</label>
                                <input
                                    type='text'
                                    value={editDoctorItem.degree || ''}
                                    onChange={(e) => setEditDoctorItem({ ...editDoctorItem, degree: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Experience</label>
                                <input
                                    type='text'
                                    value={editDoctorItem.experience || ''}
                                    onChange={(e) => setEditDoctorItem({ ...editDoctorItem, experience: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Registration Number</label>
                                <input
                                    type='text'
                                    value={editDoctorItem.registrationNumber || ''}
                                    onChange={(e) => setEditDoctorItem({ ...editDoctorItem, registrationNumber: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Medical Council</label>
                                <input
                                    type='text'
                                    value={editDoctorItem.medicalCouncil || ''}
                                    onChange={(e) => setEditDoctorItem({ ...editDoctorItem, medicalCouncil: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Verification Status</label>
                                <select
                                    value={editDoctorItem.verificationStatus}
                                    onChange={(e) => setEditDoctorItem({ ...editDoctorItem, verificationStatus: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    {Object.keys(VERIFICATION_BADGE_CONFIG).map((st) => (
                                        <option key={st} value={st}>
                                            {st}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Booking Status</label>
                                <select
                                    value={editDoctorItem.bookingStatus || 'accepting'}
                                    onChange={(e) => {
                                        const val = e.target.value
                                        setEditDoctorItem({
                                            ...editDoctorItem,
                                            bookingStatus: val,
                                            available: val === 'accepting'
                                        })
                                    }}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    {Object.entries(BOOKING_AVAILABILITY_CONFIG).map(([key, cfg]) => (
                                        <option key={key} value={key}>
                                            {cfg.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Offline Fee (₹)</label>
                                <input
                                    type='number'
                                    value={editDoctorItem.consultationModes?.offline?.fee ?? editDoctorItem.fees ?? 500}
                                    onChange={(e) => {
                                        const f = Number(e.target.value)
                                        setEditDoctorItem({
                                            ...editDoctorItem,
                                            fees: f,
                                            consultationModes: {
                                                ...editDoctorItem.consultationModes,
                                                offline: {
                                                    ...(editDoctorItem.consultationModes?.offline || {}),
                                                    fee: f
                                                }
                                            }
                                        })
                                    }}
                                    min={0}
                                    required
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>State</label>
                                <select
                                    value={editDoctorItem.state || ''}
                                    onChange={(e) => setEditDoctorItem({ ...editDoctorItem, state: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    <option value=''>Inherit from Hospital</option>
                                    {INDIAN_STATES_AND_UTS.map((st) => (
                                        <option key={st} value={st}>
                                            {st}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>City</label>
                                <input
                                    type='text'
                                    value={editDoctorItem.city || ''}
                                    onChange={(e) => setEditDoctorItem({ ...editDoctorItem, city: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>PIN Code</label>
                                <input
                                    type='text'
                                    maxLength={6}
                                    value={editDoctorItem.pinCode || ''}
                                    onChange={(e) => setEditDoctorItem({ ...editDoctorItem, pinCode: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>
                            <div className='sm:col-span-2'>
                                <label className='block font-semibold text-gray-700 mb-1'>Hospital</label>
                                <select
                                    value={editDoctorItem.hospitalId?._id || editDoctorItem.hospitalId || ''}
                                    onChange={(e) => setEditDoctorItem({ ...editDoctorItem, hospitalId: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    <option value=''>No Hospital Affiliation</option>
                                    {hospitals.map((h) => (
                                        <option key={h._id} value={h._id}>
                                            {h.name} ({[h.city, h.state].filter(Boolean).join(', ') || 'India'})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className='sm:col-span-2 p-3 bg-slate-50 border border-gray-200 rounded-2xl flex flex-col gap-2.5'>
                                <span className='font-bold text-gray-800 text-[11px] uppercase tracking-wider'>Consultation Modes & Booking</span>
                                <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                                    <label className='flex items-center gap-2 cursor-pointer'>
                                        <input
                                            type='checkbox'
                                            checked={editDoctorItem.consultationModes?.offline?.enabled !== false}
                                            onChange={(e) => setEditDoctorItem({
                                                ...editDoctorItem,
                                                consultationModes: {
                                                    ...editDoctorItem.consultationModes,
                                                    offline: {
                                                        ...(editDoctorItem.consultationModes?.offline || {}),
                                                        enabled: e.target.checked
                                                    }
                                                }
                                            })}
                                            className='w-4 h-4 accent-purple-700'
                                        />
                                        <span className='text-gray-700 font-medium'>Offline Clinic Visit</span>
                                    </label>
                                    <label className='flex items-center gap-2 cursor-pointer'>
                                        <input
                                            type='checkbox'
                                            checked={editDoctorItem.consultationModes?.offline?.allowPayAtClinic !== false}
                                            onChange={(e) => setEditDoctorItem({
                                                ...editDoctorItem,
                                                consultationModes: {
                                                    ...editDoctorItem.consultationModes,
                                                    offline: {
                                                        ...(editDoctorItem.consultationModes?.offline || {}),
                                                        allowPayAtClinic: e.target.checked
                                                    }
                                                }
                                            })}
                                            className='w-4 h-4 accent-purple-700'
                                        />
                                        <span className='text-gray-700 font-medium'>Allow Pay at Clinic</span>
                                    </label>
                                    <label className='flex items-center gap-2 cursor-pointer'>
                                        <input
                                            type='checkbox'
                                            checked={Boolean(editDoctorItem.consultationModes?.online?.enabled)}
                                            onChange={(e) => setEditDoctorItem({
                                                ...editDoctorItem,
                                                consultationModes: {
                                                    ...editDoctorItem.consultationModes,
                                                    online: {
                                                        ...(editDoctorItem.consultationModes?.online || {}),
                                                        enabled: e.target.checked,
                                                        fee: editDoctorItem.consultationModes?.online?.fee || editDoctorItem.fees || 500
                                                    }
                                                }
                                            })}
                                            className='w-4 h-4 accent-purple-700'
                                        />
                                        <span className='text-gray-700 font-medium'>Online Video Consultation</span>
                                    </label>
                                    {editDoctorItem.consultationModes?.online?.enabled && (
                                        <div>
                                            <input
                                                type='number'
                                                value={editDoctorItem.consultationModes?.online?.fee ?? editDoctorItem.fees ?? 500}
                                                onChange={(e) => setEditDoctorItem({
                                                    ...editDoctorItem,
                                                    consultationModes: {
                                                        ...editDoctorItem.consultationModes,
                                                        online: {
                                                            ...(editDoctorItem.consultationModes?.online || {}),
                                                            fee: Number(e.target.value)
                                                        }
                                                    }
                                                })}
                                                placeholder='Online Fee (₹)'
                                                min={0}
                                                className='w-full border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600'
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className='sm:col-span-2 flex items-center justify-between bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5'>
                                <span className='font-semibold text-gray-700'>Accepting Patient Bookings (Available)</span>
                                <input
                                    type='checkbox'
                                    checked={editDoctorItem.available !== false && editDoctorItem.bookingStatus === 'accepting'}
                                    onChange={(e) => {
                                        const checked = e.target.checked
                                        setEditDoctorItem({
                                            ...editDoctorItem,
                                            available: checked,
                                            bookingStatus: checked ? 'accepting' : 'temporarily_unavailable'
                                        })
                                    }}
                                    className='w-4 h-4 accent-purple-700 cursor-pointer'
                                />
                            </div>
                        </div>

                        <div className='mt-6 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setEditDoctorItem(null)}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={savingEdit}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-purple-700 hover:bg-purple-800 text-white shadow-xs disabled:opacity-50'
                            >
                                {savingEdit ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            


            {/* TAB 4: ONLINE DOCTOR DIAGNOSTIC REPORT */}
            {activeTab === 'diagnostic' && (
                <div className='flex flex-col gap-6'>
                    {loadingDiagnostic ? (
                        <div className='py-16 text-center text-gray-400'>
                            <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            Loading online doctor diagnostic metrics...
                        </div>
                    ) : diagnosticReport ? (
                        <>
                            {/* Diagnostic Status Banner */}
                            {diagnosticReport.metrics?.eligibleOnlineCount === 0 ? (
                                <div className='p-5 rounded-3xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <AlertCircle className='w-7 h-7 text-rose-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                No approved doctors are currently available for online consultation.
                                            </h3>
                                            <p className='text-xs text-rose-700 mt-0.5'>
                                                Patients visiting the Online Doctors section will see 0 available doctors. Please onboard or activate eligible verified doctors below.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowAddOnlineModal(true)}
                                        className='bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition inline-flex items-center gap-2 shrink-0 cursor-pointer'
                                    >
                                        <Plus className='w-4 h-4' />
                                        Add Online Doctor
                                    </button>
                                </div>
                            ) : (
                                <div className='p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <CheckCircle2 className='w-7 h-7 text-emerald-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                {diagnosticReport.summaryMessage || 'Online doctor consultation system operational.'}
                                            </h3>
                                            <p className='text-xs text-emerald-800 mt-0.5'>
                                                {diagnosticReport.metrics?.onlineNowDoctors} doctors currently online now • {diagnosticReport.metrics?.availableTodayDoctors} available for today's video consultations across India.
                                            </p>
                                        </div>
                                    </div>
                                    <div className='flex items-center gap-2 shrink-0'>
                                        <button
                                            onClick={fetchDiagnostic}
                                            className='bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer'
                                        >
                                            Refresh Diagnostic
                                        </button>
                                        <button
                                            onClick={() => setShowAddOnlineModal(true)}
                                            className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer'
                                        >
                                            <Plus className='w-3.5 h-3.5' />
                                            Add Online Doctor
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Diagnostic KPI Metric Cards */}
                            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5'>
                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-gray-500 uppercase tracking-wider block'>Total Doctors</span>
                                    <span className='text-xl sm:text-2xl font-black text-gray-900 mt-1 block'>{diagnosticReport.metrics?.totalDoctors || 0}</span>
                                    <span className='text-[11px] text-gray-400 mt-0.5 block'>In database</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider block'>Professionally Verified</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-700 mt-1 block'>{diagnosticReport.metrics?.verifiedDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-600 mt-0.5 block'>NMC / Council verified</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-blue-700 uppercase tracking-wider block'>Online Permission</span>
                                    <span className='text-xl sm:text-2xl font-black text-blue-700 mt-1 block'>{diagnosticReport.metrics?.onlinePermissionApproved || 0}</span>
                                    <span className='text-[11px] text-blue-600 mt-0.5 block'>Admin approved</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-purple-700 uppercase tracking-wider block'>Consent Recorded</span>
                                    <span className='text-xl sm:text-2xl font-black text-purple-700 mt-1 block'>{diagnosticReport.metrics?.consentedDoctors || 0}</span>
                                    <span className='text-[11px] text-purple-600 mt-0.5 block'>Telemedicine consent</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-600 uppercase tracking-wider block'>Online Now</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-600 mt-1 block'>{diagnosticReport.metrics?.onlineNowDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-500 mt-0.5 block'>Active live status</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-indigo-700 uppercase tracking-wider block'>Available Today</span>
                                    <span className='text-xl sm:text-2xl font-black text-indigo-700 mt-1 block'>{diagnosticReport.metrics?.availableTodayDoctors || 0}</span>
                                    <span className='text-[11px] text-indigo-600 mt-0.5 block'>Has today's slots</span>
                                </div>
                            </div>

                            {/* Specialty Distribution Grid */}
                            {Array.isArray(diagnosticReport.specialtyBreakdown) && diagnosticReport.specialtyBreakdown.length > 0 && (
                                <div className='bg-white p-5 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <h4 className='text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-3'>
                                        Specialty Online Availability Breakdown
                                    </h4>
                                    <div className='flex flex-wrap gap-2'>
                                        {diagnosticReport.specialtyBreakdown.map((item) => (
                                            <div
                                                key={item._id}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                                                    item.onlineApproved > 0
                                                        ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                                                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                                                }`}
                                            >
                                                <span>{item._id || 'General Physician'}</span>
                                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                                                    item.onlineApproved > 0 ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
                                                }`}>
                                                    {item.onlineApproved} / {item.total}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Doctor Exclusion & Eligibility Analysis Table */}
                            <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                                <div className='p-4 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50/60'>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Doctor Exclusion & Online Eligibility Analysis</h3>
                                        <p className='text-xs text-gray-500 mt-0.5'>
                                            Detailed breakdown of eligibility and exact exclusion reasons per doctor
                                        </p>
                                    </div>

                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <input
                                            type='text'
                                            placeholder='Filter by doctor or specialty...'
                                            value={diagnosticSearch}
                                            onChange={(e) => setDiagnosticSearch(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600 w-full sm:w-48'
                                        />
                                        <select
                                            value={diagnosticExclusionFilter}
                                            onChange={(e) => setDiagnosticExclusionFilter(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-2.5 py-1.5 outline-none focus:border-purple-600'
                                        >
                                            <option value='all'>All Doctors</option>
                                            <option value='eligible'>Eligible Only</option>
                                            <option value='excluded'>Excluded Only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className='overflow-x-auto max-h-[500px] overflow-y-auto'>
                                    <table className='w-full text-left text-xs'>
                                        <thead className='bg-gray-100/80 text-gray-600 font-bold sticky top-0 z-10'>
                                            <tr>
                                                <th className='py-2.5 px-3.5'>Doctor</th>
                                                <th className='py-2.5 px-3.5'>Specialty</th>
                                                <th className='py-2.5 px-3.5'>Reg. Number</th>
                                                <th className='py-2.5 px-3.5'>NMC Verified</th>
                                                <th className='py-2.5 px-3.5'>Online Permission</th>
                                                <th className='py-2.5 px-3.5'>Consent</th>
                                                <th className='py-2.5 px-3.5'>Live Status</th>
                                                <th className='py-2.5 px-3.5'>Status / Exclusion Reasons</th>
                                            </tr>
                                        </thead>
                                        <tbody className='divide-y divide-gray-100'>
                                            {(diagnosticReport.doctorExclusions || [])
                                                .filter((d) => {
                                                    const matchesSearch = !diagnosticSearch.trim() ||
                                                        d.name.toLowerCase().includes(diagnosticSearch.toLowerCase()) ||
                                                        (d.speciality && d.speciality.toLowerCase().includes(diagnosticSearch.toLowerCase())) ||
                                                        (d.registrationNumber && d.registrationNumber.toLowerCase().includes(diagnosticSearch.toLowerCase()))
                                                    if (!matchesSearch) return false
                                                    if (diagnosticExclusionFilter === 'eligible') return d.isEligible
                                                    if (diagnosticExclusionFilter === 'excluded') return !d.isEligible
                                                    return true
                                                })
                                                .map((doc) => (
                                                    <tr key={doc.doctorId} className='hover:bg-gray-50/80 transition'>
                                                        <td className='py-2.5 px-3.5'>
                                                            <div className='font-bold text-gray-900'>{doc.name}</div>
                                                            <div className='text-[10px] text-gray-400'>{doc.email}</div>
                                                        </td>
                                                        <td className='py-2.5 px-3.5 font-medium text-gray-700'>{doc.speciality}</td>
                                                        <td className='py-2.5 px-3.5 font-mono text-[11px] text-gray-600'>{doc.registrationNumber || 'N/A'}</td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                            }`}>
                                                                {doc.verificationStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.onlineApproved ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
                                                            }`}>
                                                                {doc.onlineApproved ? 'Approved' : 'Disabled'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.consentGiven ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-800'
                                                            }`}>
                                                                {doc.consentGiven ? 'Consented' : 'Missing'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.liveAvailabilityStatus === 'online_now' ? 'bg-emerald-100 text-emerald-800' :
                                                                doc.liveAvailabilityStatus === 'available_today' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {doc.liveAvailabilityStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            {doc.isEligible ? (
                                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200'>
                                                                    <Check className='w-3 h-3 text-emerald-600' />
                                                                    Eligible & Ready
                                                                </span>
                                                            ) : (
                                                                <div className='flex flex-col gap-1'>
                                                                    {(doc.exclusionReasons || []).map((reason, idx) => (
                                                                        <span
                                                                            key={idx}
                                                                            className='text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 inline-block'
                                                                        >
                                                                            {reason}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className='py-12 text-center text-gray-400 text-xs'>
                            Click Refresh to fetch diagnostic metrics.
                        </div>
                    )}
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteConfirmDoc && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200'>
                        <h3 className='text-base font-bold text-gray-900'>Remove Doctor?</h3>
                        <p className='text-xs text-gray-600 mt-2 leading-relaxed'>
                            Are you sure you want to remove <strong>{deleteConfirmDoc.name}</strong> from the platform?
                        </p>
                        <div className='mt-6 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setDeleteConfirmDoc(null)}
                                disabled={deletingDoc}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='button'
                                onClick={() => handleDeleteDoctor(deleteConfirmDoc._id)}
                                disabled={deletingDoc}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50'
                            >
                                {deletingDoc ? 'Removing...' : 'Remove Doctor'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            


            {/* TAB 4: ONLINE DOCTOR DIAGNOSTIC REPORT */}
            {activeTab === 'diagnostic' && (
                <div className='flex flex-col gap-6'>
                    {loadingDiagnostic ? (
                        <div className='py-16 text-center text-gray-400'>
                            <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            Loading online doctor diagnostic metrics...
                        </div>
                    ) : diagnosticReport ? (
                        <>
                            {/* Diagnostic Status Banner */}
                            {diagnosticReport.metrics?.eligibleOnlineCount === 0 ? (
                                <div className='p-5 rounded-3xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <AlertCircle className='w-7 h-7 text-rose-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                No approved doctors are currently available for online consultation.
                                            </h3>
                                            <p className='text-xs text-rose-700 mt-0.5'>
                                                Patients visiting the Online Doctors section will see 0 available doctors. Please onboard or activate eligible verified doctors below.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowAddOnlineModal(true)}
                                        className='bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition inline-flex items-center gap-2 shrink-0 cursor-pointer'
                                    >
                                        <Plus className='w-4 h-4' />
                                        Add Online Doctor
                                    </button>
                                </div>
                            ) : (
                                <div className='p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <CheckCircle2 className='w-7 h-7 text-emerald-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                {diagnosticReport.summaryMessage || 'Online doctor consultation system operational.'}
                                            </h3>
                                            <p className='text-xs text-emerald-800 mt-0.5'>
                                                {diagnosticReport.metrics?.onlineNowDoctors} doctors currently online now • {diagnosticReport.metrics?.availableTodayDoctors} available for today's video consultations across India.
                                            </p>
                                        </div>
                                    </div>
                                    <div className='flex items-center gap-2 shrink-0'>
                                        <button
                                            onClick={fetchDiagnostic}
                                            className='bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer'
                                        >
                                            Refresh Diagnostic
                                        </button>
                                        <button
                                            onClick={() => setShowAddOnlineModal(true)}
                                            className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer'
                                        >
                                            <Plus className='w-3.5 h-3.5' />
                                            Add Online Doctor
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Diagnostic KPI Metric Cards */}
                            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5'>
                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-gray-500 uppercase tracking-wider block'>Total Doctors</span>
                                    <span className='text-xl sm:text-2xl font-black text-gray-900 mt-1 block'>{diagnosticReport.metrics?.totalDoctors || 0}</span>
                                    <span className='text-[11px] text-gray-400 mt-0.5 block'>In database</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider block'>Professionally Verified</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-700 mt-1 block'>{diagnosticReport.metrics?.verifiedDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-600 mt-0.5 block'>NMC / Council verified</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-blue-700 uppercase tracking-wider block'>Online Permission</span>
                                    <span className='text-xl sm:text-2xl font-black text-blue-700 mt-1 block'>{diagnosticReport.metrics?.onlinePermissionApproved || 0}</span>
                                    <span className='text-[11px] text-blue-600 mt-0.5 block'>Admin approved</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-purple-700 uppercase tracking-wider block'>Consent Recorded</span>
                                    <span className='text-xl sm:text-2xl font-black text-purple-700 mt-1 block'>{diagnosticReport.metrics?.consentedDoctors || 0}</span>
                                    <span className='text-[11px] text-purple-600 mt-0.5 block'>Telemedicine consent</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-600 uppercase tracking-wider block'>Online Now</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-600 mt-1 block'>{diagnosticReport.metrics?.onlineNowDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-500 mt-0.5 block'>Active live status</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-indigo-700 uppercase tracking-wider block'>Available Today</span>
                                    <span className='text-xl sm:text-2xl font-black text-indigo-700 mt-1 block'>{diagnosticReport.metrics?.availableTodayDoctors || 0}</span>
                                    <span className='text-[11px] text-indigo-600 mt-0.5 block'>Has today's slots</span>
                                </div>
                            </div>

                            {/* Specialty Distribution Grid */}
                            {Array.isArray(diagnosticReport.specialtyBreakdown) && diagnosticReport.specialtyBreakdown.length > 0 && (
                                <div className='bg-white p-5 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <h4 className='text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-3'>
                                        Specialty Online Availability Breakdown
                                    </h4>
                                    <div className='flex flex-wrap gap-2'>
                                        {diagnosticReport.specialtyBreakdown.map((item) => (
                                            <div
                                                key={item._id}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                                                    item.onlineApproved > 0
                                                        ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                                                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                                                }`}
                                            >
                                                <span>{item._id || 'General Physician'}</span>
                                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                                                    item.onlineApproved > 0 ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
                                                }`}>
                                                    {item.onlineApproved} / {item.total}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Doctor Exclusion & Eligibility Analysis Table */}
                            <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                                <div className='p-4 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50/60'>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Doctor Exclusion & Online Eligibility Analysis</h3>
                                        <p className='text-xs text-gray-500 mt-0.5'>
                                            Detailed breakdown of eligibility and exact exclusion reasons per doctor
                                        </p>
                                    </div>

                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <input
                                            type='text'
                                            placeholder='Filter by doctor or specialty...'
                                            value={diagnosticSearch}
                                            onChange={(e) => setDiagnosticSearch(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600 w-full sm:w-48'
                                        />
                                        <select
                                            value={diagnosticExclusionFilter}
                                            onChange={(e) => setDiagnosticExclusionFilter(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-2.5 py-1.5 outline-none focus:border-purple-600'
                                        >
                                            <option value='all'>All Doctors</option>
                                            <option value='eligible'>Eligible Only</option>
                                            <option value='excluded'>Excluded Only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className='overflow-x-auto max-h-[500px] overflow-y-auto'>
                                    <table className='w-full text-left text-xs'>
                                        <thead className='bg-gray-100/80 text-gray-600 font-bold sticky top-0 z-10'>
                                            <tr>
                                                <th className='py-2.5 px-3.5'>Doctor</th>
                                                <th className='py-2.5 px-3.5'>Specialty</th>
                                                <th className='py-2.5 px-3.5'>Reg. Number</th>
                                                <th className='py-2.5 px-3.5'>NMC Verified</th>
                                                <th className='py-2.5 px-3.5'>Online Permission</th>
                                                <th className='py-2.5 px-3.5'>Consent</th>
                                                <th className='py-2.5 px-3.5'>Live Status</th>
                                                <th className='py-2.5 px-3.5'>Status / Exclusion Reasons</th>
                                            </tr>
                                        </thead>
                                        <tbody className='divide-y divide-gray-100'>
                                            {(diagnosticReport.doctorExclusions || [])
                                                .filter((d) => {
                                                    const matchesSearch = !diagnosticSearch.trim() ||
                                                        d.name.toLowerCase().includes(diagnosticSearch.toLowerCase()) ||
                                                        (d.speciality && d.speciality.toLowerCase().includes(diagnosticSearch.toLowerCase())) ||
                                                        (d.registrationNumber && d.registrationNumber.toLowerCase().includes(diagnosticSearch.toLowerCase()))
                                                    if (!matchesSearch) return false
                                                    if (diagnosticExclusionFilter === 'eligible') return d.isEligible
                                                    if (diagnosticExclusionFilter === 'excluded') return !d.isEligible
                                                    return true
                                                })
                                                .map((doc) => (
                                                    <tr key={doc.doctorId} className='hover:bg-gray-50/80 transition'>
                                                        <td className='py-2.5 px-3.5'>
                                                            <div className='font-bold text-gray-900'>{doc.name}</div>
                                                            <div className='text-[10px] text-gray-400'>{doc.email}</div>
                                                        </td>
                                                        <td className='py-2.5 px-3.5 font-medium text-gray-700'>{doc.speciality}</td>
                                                        <td className='py-2.5 px-3.5 font-mono text-[11px] text-gray-600'>{doc.registrationNumber || 'N/A'}</td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                            }`}>
                                                                {doc.verificationStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.onlineApproved ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
                                                            }`}>
                                                                {doc.onlineApproved ? 'Approved' : 'Disabled'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.consentGiven ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-800'
                                                            }`}>
                                                                {doc.consentGiven ? 'Consented' : 'Missing'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.liveAvailabilityStatus === 'online_now' ? 'bg-emerald-100 text-emerald-800' :
                                                                doc.liveAvailabilityStatus === 'available_today' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {doc.liveAvailabilityStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            {doc.isEligible ? (
                                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200'>
                                                                    <Check className='w-3 h-3 text-emerald-600' />
                                                                    Eligible & Ready
                                                                </span>
                                                            ) : (
                                                                <div className='flex flex-col gap-1'>
                                                                    {(doc.exclusionReasons || []).map((reason, idx) => (
                                                                        <span
                                                                            key={idx}
                                                                            className='text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 inline-block'
                                                                        >
                                                                            {reason}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className='py-12 text-center text-gray-400 text-xs'>
                            Click Refresh to fetch diagnostic metrics.
                        </div>
                    )}
                </div>
            )}

            {/* CSV Bulk Import Doctors Modal */}
            {showCsvModal && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 max-h-[90vh] overflow-y-auto'>
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div>
                                <h3 className='text-base font-bold text-gray-900'>Bulk CSV Import — Doctors</h3>
                                <p className='text-xs text-gray-500'>Unverified rows default to Pending Verification unless verified source is provided.</p>
                            </div>
                            <button
                                type='button'
                                onClick={() => setShowCsvModal(false)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <textarea
                            value={csvText}
                            onChange={(e) => setCsvText(e.target.value)}
                            rows={8}
                            className='w-full mt-4 p-3 border border-gray-300 rounded-2xl font-mono text-[11px] bg-gray-50 outline-none focus:border-purple-600'
                        />

                        {csvResult && (
                            <div className='mt-3 p-3 rounded-xl bg-slate-50 border border-gray-200 text-xs'>
                                <p className='font-semibold text-gray-900'>{csvResult.message}</p>
                                {csvResult.errors?.length > 0 && (
                                    <ul className='mt-1.5 text-rose-600 list-disc pl-4 space-y-0.5'>
                                        {csvResult.errors.slice(0, 6).map((err, i) => (
                                            <li key={i}>{err}</li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}

                        <div className='mt-5 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => handleCsvImport(true)}
                                disabled={importingCsv}
                                className='px-4 py-2 rounded-full text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700'
                            >
                                Dry Run Validate
                            </button>
                            <button
                                type='button'
                                onClick={() => handleCsvImport(false)}
                                disabled={importingCsv}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-purple-700 hover:bg-purple-800 text-white disabled:opacity-50'
                            >
                                {importingCsv ? 'Importing...' : 'Commit Import'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            


            {/* TAB 4: ONLINE DOCTOR DIAGNOSTIC REPORT */}
            {activeTab === 'diagnostic' && (
                <div className='flex flex-col gap-6'>
                    {loadingDiagnostic ? (
                        <div className='py-16 text-center text-gray-400'>
                            <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            Loading online doctor diagnostic metrics...
                        </div>
                    ) : diagnosticReport ? (
                        <>
                            {/* Diagnostic Status Banner */}
                            {diagnosticReport.metrics?.eligibleOnlineCount === 0 ? (
                                <div className='p-5 rounded-3xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <AlertCircle className='w-7 h-7 text-rose-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                No approved doctors are currently available for online consultation.
                                            </h3>
                                            <p className='text-xs text-rose-700 mt-0.5'>
                                                Patients visiting the Online Doctors section will see 0 available doctors. Please onboard or activate eligible verified doctors below.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowAddOnlineModal(true)}
                                        className='bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition inline-flex items-center gap-2 shrink-0 cursor-pointer'
                                    >
                                        <Plus className='w-4 h-4' />
                                        Add Online Doctor
                                    </button>
                                </div>
                            ) : (
                                <div className='p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <CheckCircle2 className='w-7 h-7 text-emerald-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                {diagnosticReport.summaryMessage || 'Online doctor consultation system operational.'}
                                            </h3>
                                            <p className='text-xs text-emerald-800 mt-0.5'>
                                                {diagnosticReport.metrics?.onlineNowDoctors} doctors currently online now • {diagnosticReport.metrics?.availableTodayDoctors} available for today's video consultations across India.
                                            </p>
                                        </div>
                                    </div>
                                    <div className='flex items-center gap-2 shrink-0'>
                                        <button
                                            onClick={fetchDiagnostic}
                                            className='bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer'
                                        >
                                            Refresh Diagnostic
                                        </button>
                                        <button
                                            onClick={() => setShowAddOnlineModal(true)}
                                            className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer'
                                        >
                                            <Plus className='w-3.5 h-3.5' />
                                            Add Online Doctor
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Diagnostic KPI Metric Cards */}
                            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5'>
                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-gray-500 uppercase tracking-wider block'>Total Doctors</span>
                                    <span className='text-xl sm:text-2xl font-black text-gray-900 mt-1 block'>{diagnosticReport.metrics?.totalDoctors || 0}</span>
                                    <span className='text-[11px] text-gray-400 mt-0.5 block'>In database</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider block'>Professionally Verified</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-700 mt-1 block'>{diagnosticReport.metrics?.verifiedDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-600 mt-0.5 block'>NMC / Council verified</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-blue-700 uppercase tracking-wider block'>Online Permission</span>
                                    <span className='text-xl sm:text-2xl font-black text-blue-700 mt-1 block'>{diagnosticReport.metrics?.onlinePermissionApproved || 0}</span>
                                    <span className='text-[11px] text-blue-600 mt-0.5 block'>Admin approved</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-purple-700 uppercase tracking-wider block'>Consent Recorded</span>
                                    <span className='text-xl sm:text-2xl font-black text-purple-700 mt-1 block'>{diagnosticReport.metrics?.consentedDoctors || 0}</span>
                                    <span className='text-[11px] text-purple-600 mt-0.5 block'>Telemedicine consent</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-600 uppercase tracking-wider block'>Online Now</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-600 mt-1 block'>{diagnosticReport.metrics?.onlineNowDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-500 mt-0.5 block'>Active live status</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-indigo-700 uppercase tracking-wider block'>Available Today</span>
                                    <span className='text-xl sm:text-2xl font-black text-indigo-700 mt-1 block'>{diagnosticReport.metrics?.availableTodayDoctors || 0}</span>
                                    <span className='text-[11px] text-indigo-600 mt-0.5 block'>Has today's slots</span>
                                </div>
                            </div>

                            {/* Specialty Distribution Grid */}
                            {Array.isArray(diagnosticReport.specialtyBreakdown) && diagnosticReport.specialtyBreakdown.length > 0 && (
                                <div className='bg-white p-5 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <h4 className='text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-3'>
                                        Specialty Online Availability Breakdown
                                    </h4>
                                    <div className='flex flex-wrap gap-2'>
                                        {diagnosticReport.specialtyBreakdown.map((item) => (
                                            <div
                                                key={item._id}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                                                    item.onlineApproved > 0
                                                        ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                                                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                                                }`}
                                            >
                                                <span>{item._id || 'General Physician'}</span>
                                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                                                    item.onlineApproved > 0 ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
                                                }`}>
                                                    {item.onlineApproved} / {item.total}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Doctor Exclusion & Eligibility Analysis Table */}
                            <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                                <div className='p-4 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50/60'>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Doctor Exclusion & Online Eligibility Analysis</h3>
                                        <p className='text-xs text-gray-500 mt-0.5'>
                                            Detailed breakdown of eligibility and exact exclusion reasons per doctor
                                        </p>
                                    </div>

                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <input
                                            type='text'
                                            placeholder='Filter by doctor or specialty...'
                                            value={diagnosticSearch}
                                            onChange={(e) => setDiagnosticSearch(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600 w-full sm:w-48'
                                        />
                                        <select
                                            value={diagnosticExclusionFilter}
                                            onChange={(e) => setDiagnosticExclusionFilter(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-2.5 py-1.5 outline-none focus:border-purple-600'
                                        >
                                            <option value='all'>All Doctors</option>
                                            <option value='eligible'>Eligible Only</option>
                                            <option value='excluded'>Excluded Only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className='overflow-x-auto max-h-[500px] overflow-y-auto'>
                                    <table className='w-full text-left text-xs'>
                                        <thead className='bg-gray-100/80 text-gray-600 font-bold sticky top-0 z-10'>
                                            <tr>
                                                <th className='py-2.5 px-3.5'>Doctor</th>
                                                <th className='py-2.5 px-3.5'>Specialty</th>
                                                <th className='py-2.5 px-3.5'>Reg. Number</th>
                                                <th className='py-2.5 px-3.5'>NMC Verified</th>
                                                <th className='py-2.5 px-3.5'>Online Permission</th>
                                                <th className='py-2.5 px-3.5'>Consent</th>
                                                <th className='py-2.5 px-3.5'>Live Status</th>
                                                <th className='py-2.5 px-3.5'>Status / Exclusion Reasons</th>
                                            </tr>
                                        </thead>
                                        <tbody className='divide-y divide-gray-100'>
                                            {(diagnosticReport.doctorExclusions || [])
                                                .filter((d) => {
                                                    const matchesSearch = !diagnosticSearch.trim() ||
                                                        d.name.toLowerCase().includes(diagnosticSearch.toLowerCase()) ||
                                                        (d.speciality && d.speciality.toLowerCase().includes(diagnosticSearch.toLowerCase())) ||
                                                        (d.registrationNumber && d.registrationNumber.toLowerCase().includes(diagnosticSearch.toLowerCase()))
                                                    if (!matchesSearch) return false
                                                    if (diagnosticExclusionFilter === 'eligible') return d.isEligible
                                                    if (diagnosticExclusionFilter === 'excluded') return !d.isEligible
                                                    return true
                                                })
                                                .map((doc) => (
                                                    <tr key={doc.doctorId} className='hover:bg-gray-50/80 transition'>
                                                        <td className='py-2.5 px-3.5'>
                                                            <div className='font-bold text-gray-900'>{doc.name}</div>
                                                            <div className='text-[10px] text-gray-400'>{doc.email}</div>
                                                        </td>
                                                        <td className='py-2.5 px-3.5 font-medium text-gray-700'>{doc.speciality}</td>
                                                        <td className='py-2.5 px-3.5 font-mono text-[11px] text-gray-600'>{doc.registrationNumber || 'N/A'}</td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                            }`}>
                                                                {doc.verificationStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.onlineApproved ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
                                                            }`}>
                                                                {doc.onlineApproved ? 'Approved' : 'Disabled'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.consentGiven ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-800'
                                                            }`}>
                                                                {doc.consentGiven ? 'Consented' : 'Missing'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.liveAvailabilityStatus === 'online_now' ? 'bg-emerald-100 text-emerald-800' :
                                                                doc.liveAvailabilityStatus === 'available_today' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {doc.liveAvailabilityStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            {doc.isEligible ? (
                                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200'>
                                                                    <Check className='w-3 h-3 text-emerald-600' />
                                                                    Eligible & Ready
                                                                </span>
                                                            ) : (
                                                                <div className='flex flex-col gap-1'>
                                                                    {(doc.exclusionReasons || []).map((reason, idx) => (
                                                                        <span
                                                                            key={idx}
                                                                            className='text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 inline-block'
                                                                        >
                                                                            {reason}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className='py-12 text-center text-gray-400 text-xs'>
                            Click Refresh to fetch diagnostic metrics.
                        </div>
                    )}
                </div>
            )}

            {/* Specialties Manager Modal */}
            {showSpecModal && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 max-h-[85vh] flex flex-col'>
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <h3 className='text-base font-bold text-gray-900'>Manage Medical Specialties</h3>
                            <button
                                type='button'
                                onClick={() => setShowSpecModal(false)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <form onSubmit={handleAddSpecialty} className='flex gap-2 mt-4'>
                            <input
                                type='text'
                                value={newSpecName}
                                onChange={(e) => setNewSpecName(e.target.value)}
                                placeholder='New medical specialty name...'
                                className='flex-1 border border-gray-300 rounded-xl px-3 py-2 text-xs outline-none focus:border-purple-600'
                            />
                            <button
                                type='submit'
                                disabled={savingSpec}
                                className='px-4 py-2 rounded-xl bg-purple-700 text-white text-xs font-semibold disabled:opacity-50'
                            >
                                Add
                            </button>
                        </form>

                        <div className='mt-4 overflow-y-auto divide-y divide-gray-100 flex-1'>
                            {specialtiesList.map((spec) => (
                                <div key={spec._id} className='py-2.5 flex items-center justify-between text-xs'>
                                    <div>
                                        <p className='font-semibold text-gray-900'>{spec.name}</p>
                                        <span className='text-[10px] text-gray-400'>
                                            {spec.doctorCount || 0} doctors
                                        </span>
                                    </div>
                                    <button
                                        type='button'
                                        onClick={() => handleToggleSpecialtyActive(spec)}
                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                                            spec.active
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : 'bg-gray-100 text-gray-500'
                                        }`}
                                    >
                                        {spec.active ? 'Active' : 'Hidden'}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            

            {/* Add Online Consultation Doctor Modal */}
            {showAddOnlineModal && (
                <div className='fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200'>
                    <div className='bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 relative my-8'>
                        <button
                            type='button'
                            onClick={() => setShowAddOnlineModal(false)}
                            className='absolute top-5 right-5 text-gray-400 hover:text-gray-600 p-1.5 rounded-full hover:bg-gray-100 transition'
                        >
                            <X className='w-5 h-5' />
                        </button>

                        <div className='flex items-center gap-3 mb-5'>
                            <div className='w-10 h-10 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center'>
                                <Video className='w-5 h-5' />
                            </div>
                            <div>
                                <h3 className='text-lg font-bold text-gray-900'>Add Online Consultation Doctor</h3>
                                <p className='text-xs text-gray-500'>Register and immediately activate verified telemedicine doctor</p>
                            </div>
                        </div>

                        <form onSubmit={handleAddOnlineDoctorSubmit} className='flex flex-col gap-4 text-xs'>
                            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                                <div>
                                    <label className='block font-bold text-gray-700 mb-1'>Full Name *</label>
                                    <input
                                        type='text'
                                        required
                                        placeholder='Dr. Sarah Jenkins'
                                        value={newOnlineDoctor.name}
                                        onChange={(e) => setNewOnlineDoctor({ ...newOnlineDoctor, name: e.target.value })}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-blue-600 font-medium'
                                    />
                                </div>
                                <div>
                                    <label className='block font-bold text-gray-700 mb-1'>Email Address *</label>
                                    <input
                                        type='email'
                                        required
                                        placeholder='doctor@prescripto.in'
                                        value={newOnlineDoctor.email}
                                        onChange={(e) => setNewOnlineDoctor({ ...newOnlineDoctor, email: e.target.value })}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-blue-600 font-medium'
                                    />
                                </div>
                            </div>

                            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                                <div>
                                    <label className='block font-bold text-gray-700 mb-1'>Temporary Password *</label>
                                    <PasswordField
                                        required
                                        placeholder='Min 8 characters'
                                        value={newOnlineDoctor.password}
                                        onChange={(e) => setNewOnlineDoctor({ ...newOnlineDoctor, password: e.target.value })}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-blue-600 font-medium'
                                    />
                                </div>
                                <div>
                                    <label className='block font-bold text-gray-700 mb-1'>Speciality *</label>
                                    <select
                                        value={newOnlineDoctor.speciality}
                                        onChange={(e) => setNewOnlineDoctor({ ...newOnlineDoctor, speciality: e.target.value })}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-blue-600 font-medium'
                                    >
                                        {MEDICAL_SPECIALTIES.map(s => (
                                            <option key={s} value={s}>{s}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
                                <div>
                                    <label className='block font-bold text-gray-700 mb-1'>Degree / Qualification</label>
                                    <input
                                        type='text'
                                        placeholder='MBBS, MD'
                                        value={newOnlineDoctor.degree}
                                        onChange={(e) => setNewOnlineDoctor({ ...newOnlineDoctor, degree: e.target.value })}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-blue-600 font-medium'
                                    />
                                </div>
                                <div>
                                    <label className='block font-bold text-gray-700 mb-1'>Registration Number</label>
                                    <input
                                        type='text'
                                        placeholder='NMC/DE/2018/...'
                                        value={newOnlineDoctor.registrationNumber}
                                        onChange={(e) => setNewOnlineDoctor({ ...newOnlineDoctor, registrationNumber: e.target.value })}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-blue-600 font-medium'
                                    />
                                </div>
                                <div>
                                    <label className='block font-bold text-gray-700 mb-1'>Online Fee ({currencySymbol})</label>
                                    <input
                                        type='number'
                                        min='0'
                                        step='50'
                                        value={newOnlineDoctor.fees}
                                        onChange={(e) => setNewOnlineDoctor({ ...newOnlineDoctor, fees: Number(e.target.value) })}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-blue-600 font-medium'
                                    />
                                </div>
                            </div>

                            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                                <div>
                                    <label className='block font-bold text-gray-700 mb-1'>Experience</label>
                                    <input
                                        type='text'
                                        placeholder='5 Years'
                                        value={newOnlineDoctor.experience}
                                        onChange={(e) => setNewOnlineDoctor({ ...newOnlineDoctor, experience: e.target.value })}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-blue-600 font-medium'
                                    />
                                </div>
                                <div>
                                    <label className='block font-bold text-gray-700 mb-1'>Languages Spoken</label>
                                    <input
                                        type='text'
                                        placeholder='English, Hindi'
                                        value={newOnlineDoctor.languages}
                                        onChange={(e) => setNewOnlineDoctor({ ...newOnlineDoctor, languages: e.target.value })}
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-blue-600 font-medium'
                                    />
                                </div>
                            </div>

                            <div>
                                <label className='block font-bold text-gray-700 mb-1'>Service Type</label>
                                <select
                                    value={newOnlineDoctor.serviceType}
                                    onChange={(e) => setNewOnlineDoctor({ ...newOnlineDoctor, serviceType: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-blue-600 font-medium'
                                >
                                    <option value='online_only'>Online Practice Only (Nationwide Teleconsultation)</option>
                                    <option value='both'>Both Online Video + Offline In-Person Visits</option>
                                </select>
                            </div>

                            <div className='p-3 bg-blue-50/80 border border-blue-200 rounded-2xl flex items-start gap-2.5'>
                                <input
                                    type='checkbox'
                                    id='adminConsentCheck'
                                    checked={newOnlineDoctor.onlineConsentGiven}
                                    onChange={(e) => setNewOnlineDoctor({ ...newOnlineDoctor, onlineConsentGiven: e.target.checked })}
                                    className='mt-0.5 text-blue-600 rounded border-gray-300'
                                />
                                <label htmlFor='adminConsentCheck' className='text-[11px] text-blue-900 leading-snug cursor-pointer'>
                                    <strong>Telemedicine Consent Verified:</strong> The doctor has consented to deliver verified online medical teleconsultations under the NMC guidelines.
                                </label>
                            </div>

                            <div className='flex items-center justify-end gap-2 pt-2 border-t border-gray-100'>
                                <button
                                    type='button'
                                    onClick={() => setShowAddOnlineModal(false)}
                                    className='px-4 py-2 rounded-xl border border-gray-300 text-gray-700 hover:bg-gray-50 font-bold transition'
                                >
                                    Cancel
                                </button>
                                <button
                                    type='submit'
                                    disabled={submittingOnlineDoctor}
                                    className='px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md transition disabled:opacity-50 cursor-pointer'
                                >
                                    {submittingOnlineDoctor ? 'Adding Doctor...' : 'Add & Activate Online Doctor'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}



            {/* TAB 4: ONLINE DOCTOR DIAGNOSTIC REPORT */}
            {activeTab === 'diagnostic' && (
                <div className='flex flex-col gap-6'>
                    {loadingDiagnostic ? (
                        <div className='py-16 text-center text-gray-400'>
                            <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                            Loading online doctor diagnostic metrics...
                        </div>
                    ) : diagnosticReport ? (
                        <>
                            {/* Diagnostic Status Banner */}
                            {diagnosticReport.metrics?.eligibleOnlineCount === 0 ? (
                                <div className='p-5 rounded-3xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <AlertCircle className='w-7 h-7 text-rose-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                No approved doctors are currently available for online consultation.
                                            </h3>
                                            <p className='text-xs text-rose-700 mt-0.5'>
                                                Patients visiting the Online Doctors section will see 0 available doctors. Please onboard or activate eligible verified doctors below.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowAddOnlineModal(true)}
                                        className='bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition inline-flex items-center gap-2 shrink-0 cursor-pointer'
                                    >
                                        <Plus className='w-4 h-4' />
                                        Add Online Doctor
                                    </button>
                                </div>
                            ) : (
                                <div className='p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                                    <div className='flex items-center gap-3'>
                                        <CheckCircle2 className='w-7 h-7 text-emerald-600 shrink-0' />
                                        <div>
                                            <h3 className='font-bold text-sm sm:text-base'>
                                                {diagnosticReport.summaryMessage || 'Online doctor consultation system operational.'}
                                            </h3>
                                            <p className='text-xs text-emerald-800 mt-0.5'>
                                                {diagnosticReport.metrics?.onlineNowDoctors} doctors currently online now • {diagnosticReport.metrics?.availableTodayDoctors} available for today's video consultations across India.
                                            </p>
                                        </div>
                                    </div>
                                    <div className='flex items-center gap-2 shrink-0'>
                                        <button
                                            onClick={fetchDiagnostic}
                                            className='bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer'
                                        >
                                            Refresh Diagnostic
                                        </button>
                                        <button
                                            onClick={() => setShowAddOnlineModal(true)}
                                            className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer'
                                        >
                                            <Plus className='w-3.5 h-3.5' />
                                            Add Online Doctor
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Diagnostic KPI Metric Cards */}
                            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5'>
                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-gray-500 uppercase tracking-wider block'>Total Doctors</span>
                                    <span className='text-xl sm:text-2xl font-black text-gray-900 mt-1 block'>{diagnosticReport.metrics?.totalDoctors || 0}</span>
                                    <span className='text-[11px] text-gray-400 mt-0.5 block'>In database</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider block'>Professionally Verified</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-700 mt-1 block'>{diagnosticReport.metrics?.verifiedDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-600 mt-0.5 block'>NMC / Council verified</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-blue-700 uppercase tracking-wider block'>Online Permission</span>
                                    <span className='text-xl sm:text-2xl font-black text-blue-700 mt-1 block'>{diagnosticReport.metrics?.onlinePermissionApproved || 0}</span>
                                    <span className='text-[11px] text-blue-600 mt-0.5 block'>Admin approved</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-purple-700 uppercase tracking-wider block'>Consent Recorded</span>
                                    <span className='text-xl sm:text-2xl font-black text-purple-700 mt-1 block'>{diagnosticReport.metrics?.consentedDoctors || 0}</span>
                                    <span className='text-[11px] text-purple-600 mt-0.5 block'>Telemedicine consent</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-emerald-600 uppercase tracking-wider block'>Online Now</span>
                                    <span className='text-xl sm:text-2xl font-black text-emerald-600 mt-1 block'>{diagnosticReport.metrics?.onlineNowDoctors || 0}</span>
                                    <span className='text-[11px] text-emerald-500 mt-0.5 block'>Active live status</span>
                                </div>

                                <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <span className='text-[10px] font-bold text-indigo-700 uppercase tracking-wider block'>Available Today</span>
                                    <span className='text-xl sm:text-2xl font-black text-indigo-700 mt-1 block'>{diagnosticReport.metrics?.availableTodayDoctors || 0}</span>
                                    <span className='text-[11px] text-indigo-600 mt-0.5 block'>Has today's slots</span>
                                </div>
                            </div>

                            {/* Specialty Distribution Grid */}
                            {Array.isArray(diagnosticReport.specialtyBreakdown) && diagnosticReport.specialtyBreakdown.length > 0 && (
                                <div className='bg-white p-5 rounded-2xl border border-gray-200/90 shadow-2xs'>
                                    <h4 className='text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-3'>
                                        Specialty Online Availability Breakdown
                                    </h4>
                                    <div className='flex flex-wrap gap-2'>
                                        {diagnosticReport.specialtyBreakdown.map((item) => (
                                            <div
                                                key={item._id}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                                                    item.onlineApproved > 0
                                                        ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                                                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                                                }`}
                                            >
                                                <span>{item._id || 'General Physician'}</span>
                                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                                                    item.onlineApproved > 0 ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
                                                }`}>
                                                    {item.onlineApproved} / {item.total}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Doctor Exclusion & Eligibility Analysis Table */}
                            <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                                <div className='p-4 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50/60'>
                                    <div>
                                        <h3 className='font-bold text-sm text-gray-900'>Doctor Exclusion & Online Eligibility Analysis</h3>
                                        <p className='text-xs text-gray-500 mt-0.5'>
                                            Detailed breakdown of eligibility and exact exclusion reasons per doctor
                                        </p>
                                    </div>

                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <input
                                            type='text'
                                            placeholder='Filter by doctor or specialty...'
                                            value={diagnosticSearch}
                                            onChange={(e) => setDiagnosticSearch(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-purple-600 w-full sm:w-48'
                                        />
                                        <select
                                            value={diagnosticExclusionFilter}
                                            onChange={(e) => setDiagnosticExclusionFilter(e.target.value)}
                                            className='text-xs border border-gray-300 rounded-xl px-2.5 py-1.5 outline-none focus:border-purple-600'
                                        >
                                            <option value='all'>All Doctors</option>
                                            <option value='eligible'>Eligible Only</option>
                                            <option value='excluded'>Excluded Only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className='overflow-x-auto max-h-[500px] overflow-y-auto'>
                                    <table className='w-full text-left text-xs'>
                                        <thead className='bg-gray-100/80 text-gray-600 font-bold sticky top-0 z-10'>
                                            <tr>
                                                <th className='py-2.5 px-3.5'>Doctor</th>
                                                <th className='py-2.5 px-3.5'>Specialty</th>
                                                <th className='py-2.5 px-3.5'>Reg. Number</th>
                                                <th className='py-2.5 px-3.5'>NMC Verified</th>
                                                <th className='py-2.5 px-3.5'>Online Permission</th>
                                                <th className='py-2.5 px-3.5'>Consent</th>
                                                <th className='py-2.5 px-3.5'>Live Status</th>
                                                <th className='py-2.5 px-3.5'>Status / Exclusion Reasons</th>
                                            </tr>
                                        </thead>
                                        <tbody className='divide-y divide-gray-100'>
                                            {(diagnosticReport.doctorExclusions || [])
                                                .filter((d) => {
                                                    const matchesSearch = !diagnosticSearch.trim() ||
                                                        d.name.toLowerCase().includes(diagnosticSearch.toLowerCase()) ||
                                                        (d.speciality && d.speciality.toLowerCase().includes(diagnosticSearch.toLowerCase())) ||
                                                        (d.registrationNumber && d.registrationNumber.toLowerCase().includes(diagnosticSearch.toLowerCase()))
                                                    if (!matchesSearch) return false
                                                    if (diagnosticExclusionFilter === 'eligible') return d.isEligible
                                                    if (diagnosticExclusionFilter === 'excluded') return !d.isEligible
                                                    return true
                                                })
                                                .map((doc) => (
                                                    <tr key={doc.doctorId} className='hover:bg-gray-50/80 transition'>
                                                        <td className='py-2.5 px-3.5'>
                                                            <div className='font-bold text-gray-900'>{doc.name}</div>
                                                            <div className='text-[10px] text-gray-400'>{doc.email}</div>
                                                        </td>
                                                        <td className='py-2.5 px-3.5 font-medium text-gray-700'>{doc.speciality}</td>
                                                        <td className='py-2.5 px-3.5 font-mono text-[11px] text-gray-600'>{doc.registrationNumber || 'N/A'}</td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                            }`}>
                                                                {doc.verificationStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.onlineApproved ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
                                                            }`}>
                                                                {doc.onlineApproved ? 'Approved' : 'Disabled'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.consentGiven ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-800'
                                                            }`}>
                                                                {doc.consentGiven ? 'Consented' : 'Missing'}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                doc.liveAvailabilityStatus === 'online_now' ? 'bg-emerald-100 text-emerald-800' :
                                                                doc.liveAvailabilityStatus === 'available_today' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {doc.liveAvailabilityStatus}
                                                            </span>
                                                        </td>
                                                        <td className='py-2.5 px-3.5'>
                                                            {doc.isEligible ? (
                                                                <span className='inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200'>
                                                                    <Check className='w-3 h-3 text-emerald-600' />
                                                                    Eligible & Ready
                                                                </span>
                                                            ) : (
                                                                <div className='flex flex-col gap-1'>
                                                                    {(doc.exclusionReasons || []).map((reason, idx) => (
                                                                        <span
                                                                            key={idx}
                                                                            className='text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 inline-block'
                                                                        >
                                                                            {reason}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className='py-12 text-center text-gray-400 text-xs'>
                            Click Refresh to fetch diagnostic metrics.
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

export default AdminDoctors
