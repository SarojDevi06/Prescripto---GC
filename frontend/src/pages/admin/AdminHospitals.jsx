import React, { useContext, useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { toast } from 'react-toastify'
import {
    HOSPITAL_TYPES,
    HOSPITAL_CATEGORIES,
    INDIAN_STATES_AND_UTS,
    VERIFICATION_BADGE_CONFIG,
    BOOKING_AVAILABILITY_CONFIG,
    formatVerifiedDate
} from '../../utils/healthcareConstants'
import {
    Search,
    Plus,
    Edit3,
    Trash2,
    X,
    ChevronLeft,
    ChevronRight,
    Building2,
    ShieldCheck,
    Upload,
    RefreshCw,
    AlertTriangle,
    History,
    CheckCircle2,
    Activity,
    Sparkles,
    Check,
    Phone,
    Mail,
    Globe,
    Layers,
    Clock,
    BedDouble,
    ExternalLink
} from 'lucide-react'

const EMPTY_HOSPITAL = {
    name: '',
    type: 'Government Hospital',
    category: 'District Hospital',
    address: '',
    city: '',
    district: '',
    state: 'Punjab',
    pinCode: '',
    latitude: '',
    longitude: '',
    phone: '',
    email: '',
    website: '',
    about: '',
    areaServed: '',
    opdTimings: 'Mon-Sat 09:00 AM - 02:00 PM',
    emergencyTimings: '24x7 Emergency Service',
    has24x7Emergency: true,
    hasAmbulance: true,
    hasTraumaCare: false,
    hasIcu: false,
    hasBloodBank: false,
    totalBeds: '',
    icuBeds: '',
    isAyushmanEmpaneled: true,
    availableSpecialties: '',
    facilities: '',
    operatingHours: 'Mon-Sat 09:00 AM - 02:00 PM',
    emergencyServices: '24x7 Emergency Service',
    consultationAvailability: 'not_accepting_online',
    appointmentBookingAvailable: false,
    verificationStatus: 'Verified',
    sourceName: 'Official Health Registry',
    sourceUrl: '',
    sourceReference: 'Official Health Registry'
}

const SAMPLE_HOSPITAL_CSV = `name,type,address,city,district,state,pinCode,latitude,longitude,phone,website,availableSpecialties,facilities,operatingHours,emergencyServices,verificationStatus,sourceReference
Civil Hospital Patiala,Government Hospital,Model Town Road,Patiala,Patiala,Punjab,147001,30.3398,76.3869,,https://health.punjab.gov.in,General Physician|Pediatrician|Gynecologist,OPD|Emergency|Pharmacy,Mon-Sat 08:00 AM - 02:00 PM,24x7 Emergency,Verified,Punjab Health Dept Directory`

const AdminHospitals = () => {
    const { backendUrl, aToken, getHospitalsData, getHospitalFiltersData } = useContext(AppContext)

    const [hospitals, setHospitals] = useState([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [stateFilter, setStateFilter] = useState('')
    const [verificationFilter, setVerificationFilter] = useState('')
    const [missingFieldFilter, setMissingFieldFilter] = useState('')
    const [conflictOnlyFilter, setConflictOnlyFilter] = useState(false)
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)

    // Completeness metrics state
    const [completenessStats, setCompletenessStats] = useState(null)
    const [loadingStats, setLoadingStats] = useState(false)

    // Add modal
    const [showAddModal, setShowAddModal] = useState(false)
    const [submittingHospital, setSubmittingHospital] = useState(false)
    const [newHospital, setNewHospital] = useState(EMPTY_HOSPITAL)

    // Edit modal
    const [editHospitalItem, setEditHospitalItem] = useState(null)
    const [savingEdit, setSavingEdit] = useState(false)

    // Delete / deactivation modal
    const [deleteConfirmHospital, setDeleteConfirmHospital] = useState(null)
    const [deletingHospital, setDeletingHospital] = useState(false)

    // CSV Bulk Import Modal
    const [showCsvModal, setShowCsvModal] = useState(false)
    const [csvText, setCsvText] = useState(SAMPLE_HOSPITAL_CSV)
    const [csvResult, setCsvResult] = useState(null)
    const [importingCsv, setImportingCsv] = useState(false)

    // Sync state
    const [syncingHospitalId, setSyncingHospitalId] = useState(null)

    // Bulk Enrichment Modal
    const [showBulkEnrichModal, setShowBulkEnrichModal] = useState(false)
    const [bulkEnrichForce, setBulkEnrichForce] = useState(false)
    const [bulkEnriching, setBulkEnriching] = useState(false)
    const [bulkEnrichResult, setBulkEnrichResult] = useState(null)

    // Conflict Review Modal
    const [conflictModalHospital, setConflictModalHospital] = useState(null)
    const [conflictResolutionNotes, setConflictResolutionNotes] = useState('')
    const [resolvingConflict, setResolvingConflict] = useState(false)

    // History Modal
    const [historyModalHospital, setHistoryModalHospital] = useState(null)

    const fetchCompletenessStats = useCallback(async () => {
        if (!aToken) return
        setLoadingStats(true)
        try {
            const { data } = await axios.get(
                `${backendUrl}/api/admin/hospitals/completeness-stats`,
                { headers: { token: aToken } }
            )
            if (data.success && data.stats) {
                setCompletenessStats(data.stats)
            }
        } catch (error) {
            console.error('Fetch completeness stats error:', error)
        } finally {
            setLoadingStats(false)
        }
    }, [backendUrl, aToken])

    const fetchAdminHospitals = useCallback(async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            params.set('page', String(page))
            if (searchQuery.trim()) params.set('search', searchQuery.trim())
            if (stateFilter) params.set('state', stateFilter)
            if (verificationFilter) params.set('verificationStatus', verificationFilter)
            if (missingFieldFilter) params.set('missingField', missingFieldFilter)
            if (conflictOnlyFilter) params.set('conflictOnly', 'true')

            const { data } = await axios.get(
                `${backendUrl}/api/admin/hospitals?${params.toString()}`,
                { headers: { token: aToken } }
            )

            if (data.success) {
                setHospitals(data.hospitals || [])
                setTotalPages(data.pages || 1)
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Fetch hospitals error:', error)
            toast.error(error.response?.data?.message || 'Failed to load hospitals')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, aToken, page, searchQuery, stateFilter, verificationFilter, missingFieldFilter, conflictOnlyFilter])

    useEffect(() => {
        fetchAdminHospitals()
    }, [fetchAdminHospitals])

    useEffect(() => {
        fetchCompletenessStats()
    }, [fetchCompletenessStats])

    const handleSyncHospital = async (hospital) => {
        setSyncingHospitalId(hospital._id)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/hospitals/${hospital._id}/sync`,
                {},
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success(data.message || 'Hospital synchronized with official source')
                fetchAdminHospitals()
                fetchCompletenessStats()
                getHospitalsData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Sync hospital error:', error)
            toast.error(error.response?.data?.message || 'Failed to sync hospital')
        } finally {
            setSyncingHospitalId(null)
        }
    }

    const handleTriggerBulkEnrich = async () => {
        setBulkEnriching(true)
        setBulkEnrichResult(null)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/hospitals/bulk-enrich`,
                { forceOverwrite: bulkEnrichForce },
                { headers: { token: aToken } }
            )
            if (data.success) {
                setBulkEnrichResult(data.stats || { message: data.message })
                toast.success('Bulk data enrichment completed')
                fetchAdminHospitals()
                fetchCompletenessStats()
                getHospitalsData()
                getHospitalFiltersData?.()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Bulk enrich error:', error)
            toast.error(error.response?.data?.message || 'Bulk enrichment failed')
        } finally {
            setBulkEnriching(false)
        }
    }

    const handleResolveConflictSubmit = async (e) => {
        e.preventDefault()
        if (!conflictModalHospital) return
        setResolvingConflict(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/hospitals/${conflictModalHospital._id}/resolve-conflict`,
                { resolutionNotes: conflictResolutionNotes },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success('Conflict resolved & verified')
                setConflictModalHospital(null)
                setConflictResolutionNotes('')
                fetchAdminHospitals()
                fetchCompletenessStats()
                getHospitalsData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Resolve conflict error:', error)
            toast.error(error.response?.data?.message || 'Failed to resolve conflict')
        } finally {
            setResolvingConflict(false)
        }
    }

    const handleAddHospitalSubmit = async (e) => {
        e.preventDefault()
        setSubmittingHospital(true)
        try {
            const payload = {
                ...newHospital,
                line1: newHospital.address,
                availableSpecialties: newHospital.availableSpecialties,
                facilities: newHospital.facilities,
                sourceReference: newHospital.sourceName || newHospital.sourceReference,
                totalBeds: newHospital.totalBeds !== '' ? Number(newHospital.totalBeds) : undefined,
                icuBeds: newHospital.icuBeds !== '' ? Number(newHospital.icuBeds) : undefined
            }
            const { data } = await axios.post(`${backendUrl}/api/admin/hospitals`, payload, {
                headers: { token: aToken }
            })
            if (data.success) {
                toast.success('Hospital added & logged in audit trail')
                setShowAddModal(false)
                setNewHospital(EMPTY_HOSPITAL)
                fetchAdminHospitals()
                fetchCompletenessStats()
                getHospitalsData()
                getHospitalFiltersData?.()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to create hospital')
        } finally {
            setSubmittingHospital(false)
        }
    }

    const handleEditHospitalSubmit = async (e) => {
        e.preventDefault()
        if (!editHospitalItem) return
        setSavingEdit(true)
        try {
            const payload = {
                name: editHospitalItem.name,
                type: editHospitalItem.type,
                category: editHospitalItem.category,
                address: editHospitalItem.address ?? editHospitalItem.line1,
                line1: editHospitalItem.address ?? editHospitalItem.line1,
                city: editHospitalItem.city,
                district: editHospitalItem.district,
                state: editHospitalItem.state,
                pinCode: editHospitalItem.pinCode,
                latitude: editHospitalItem.latitude,
                longitude: editHospitalItem.longitude,
                phone: editHospitalItem.phone,
                email: editHospitalItem.email,
                website: editHospitalItem.website,
                about: editHospitalItem.about,
                areaServed: editHospitalItem.areaServed,
                opdTimings: editHospitalItem.opdTimings,
                emergencyTimings: editHospitalItem.emergencyTimings,
                has24x7Emergency: Boolean(editHospitalItem.has24x7Emergency),
                hasAmbulance: Boolean(editHospitalItem.hasAmbulance),
                hasTraumaCare: Boolean(editHospitalItem.hasTraumaCare),
                hasIcu: Boolean(editHospitalItem.hasIcu),
                hasBloodBank: Boolean(editHospitalItem.hasBloodBank),
                totalBeds: editHospitalItem.totalBeds !== '' ? Number(editHospitalItem.totalBeds) : undefined,
                icuBeds: editHospitalItem.icuBeds !== '' ? Number(editHospitalItem.icuBeds) : undefined,
                isAyushmanEmpaneled: Boolean(editHospitalItem.isAyushmanEmpaneled),
                availableSpecialties: editHospitalItem.availableSpecialtiesText,
                facilities: editHospitalItem.facilitiesText,
                operatingHours: editHospitalItem.opdTimings || editHospitalItem.operatingHours,
                emergencyServices: editHospitalItem.emergencyTimings || editHospitalItem.emergencyServices,
                consultationAvailability: editHospitalItem.consultationAvailability,
                appointmentBookingAvailable: Boolean(editHospitalItem.appointmentBookingAvailable),
                verificationStatus: editHospitalItem.verificationStatus,
                sourceName: editHospitalItem.sourceName || editHospitalItem.sourceReference,
                sourceReference: editHospitalItem.sourceReference || editHospitalItem.sourceName,
                sourceUrl: editHospitalItem.sourceUrl
            }

            const { data } = await axios.put(
                `${backendUrl}/api/admin/hospitals/${editHospitalItem._id}`,
                payload,
                { headers: { token: aToken } }
            )

            if (data.success) {
                toast.success('Hospital details updated & audit recorded')
                setEditHospitalItem(null)
                fetchAdminHospitals()
                fetchCompletenessStats()
                getHospitalsData()
                getHospitalFiltersData?.()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update hospital')
        } finally {
            setSavingEdit(false)
        }
    }

    const handleQuickVerify = async (hospital) => {
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/hospitals/${hospital._id}/verify`,
                { verificationStatus: 'Verified' },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success(`${hospital.name} marked Verified`)
                fetchAdminHospitals()
                fetchCompletenessStats()
                getHospitalsData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Unable to verify hospital')
        }
    }

    const handleDeleteHospital = async (hospitalId, soft = false) => {
        setDeletingHospital(true)
        try {
            const url = soft
                ? `${backendUrl}/api/admin/hospitals/${hospitalId}?soft=true`
                : `${backendUrl}/api/admin/hospitals/${hospitalId}`

            const { data } = await axios.delete(url, { headers: { token: aToken } })
            if (data.success) {
                toast.success(data.message || 'Hospital updated')
                setDeleteConfirmHospital(null)
                fetchAdminHospitals()
                fetchCompletenessStats()
                getHospitalsData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to remove hospital')
        } finally {
            setDeletingHospital(false)
        }
    }

    const handleCsvImport = async (dryRun) => {
        if (!csvText.trim()) return
        setImportingCsv(true)
        setCsvResult(null)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/import/hospitals`,
                { csvText, dryRun },
                { headers: { token: aToken } }
            )
            setCsvResult(data)
            if (data.success && !dryRun) {
                toast.success(data.message)
                fetchAdminHospitals()
                fetchCompletenessStats()
                getHospitalsData()
                getHospitalFiltersData?.()
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'CSV import failed')
        } finally {
            setImportingCsv(false)
        }
    }

    const openEditModal = (hosp) => {
        setEditHospitalItem({
            ...hosp,
            category: hosp.category || 'District Hospital',
            address: hosp.address || hosp.line1 || '',
            latitude: hosp.latitude ?? '',
            longitude: hosp.longitude ?? '',
            phone: hosp.phone || '',
            email: hosp.email || '',
            website: hosp.website || '',
            about: hosp.about || '',
            areaServed: hosp.areaServed || '',
            opdTimings: hosp.opdTimings || hosp.operatingHours || '',
            emergencyTimings: hosp.emergencyTimings || hosp.emergencyServices || '',
            has24x7Emergency: Boolean(hosp.has24x7Emergency ?? true),
            hasAmbulance: Boolean(hosp.hasAmbulance ?? true),
            hasTraumaCare: Boolean(hosp.hasTraumaCare),
            hasIcu: Boolean(hosp.hasIcu),
            hasBloodBank: Boolean(hosp.hasBloodBank),
            totalBeds: hosp.totalBeds ?? '',
            icuBeds: hosp.icuBeds ?? '',
            isAyushmanEmpaneled: Boolean(hosp.isAyushmanEmpaneled ?? true),
            availableSpecialtiesText: Array.isArray(hosp.availableSpecialties)
                ? hosp.availableSpecialties.join(', ')
                : (hosp.availableSpecialties || ''),
            facilitiesText: Array.isArray(hosp.facilities)
                ? hosp.facilities.join(', ')
                : (hosp.facilities || ''),
            verificationStatus: hosp.verificationStatus || 'Partially Verified',
            sourceName: hosp.sourceName || hosp.sourceReference || '',
            sourceUrl: hosp.sourceUrl || '',
            sourceReference: hosp.sourceReference || hosp.sourceName || '',
            consultationAvailability: hosp.consultationAvailability || 'not_accepting_online'
        })
    }

    return (
        <div className='flex flex-col gap-6'>
            {/* Header */}
            <div className='flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                <div>
                    <h1 className='text-2xl font-bold text-gray-900'>India Hospital & Clinic Directory</h1>
                    <p className='text-xs text-gray-500 mt-1'>
                        Manage official hospital registry profiles, OPD/Emergency timings, bed capacities, conflict resolution & bulk background enrichment.
                    </p>
                </div>

                <div className='flex flex-wrap items-center gap-2 shrink-0'>
                    <button
                        type='button'
                        onClick={() => {
                            setBulkEnrichResult(null)
                            setShowBulkEnrichModal(true)
                        }}
                        className='bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-semibold px-4 py-2.5 rounded-full transition inline-flex items-center gap-1.5'
                    >
                        <Sparkles className='w-3.5 h-3.5 text-purple-600' />
                        Bulk Auto-Enrich All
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
                        onClick={() => setShowAddModal(true)}
                        className='bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold px-5 py-2.5 rounded-full shadow-md transition inline-flex items-center gap-2'
                    >
                        <Plus className='w-4 h-4' />
                        Add Hospital
                    </button>
                </div>
            </div>

            {/* Completeness KPI Stats Dashboard */}
            {completenessStats && (
                <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'>
                    {/* Card 1: Total & Verified */}
                    <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-xs flex flex-col justify-between'>
                        <div className='flex items-center justify-between'>
                            <span className='text-[11px] font-bold uppercase tracking-wider text-gray-500'>Total Registry</span>
                            <Building2 className='w-4 h-4 text-purple-600' />
                        </div>
                        <div className='mt-2'>
                            <div className='text-2xl font-extrabold text-gray-900'>
                                {completenessStats.totalHospitals?.toLocaleString('en-IN') || 0}
                            </div>
                            <div className='flex items-center gap-2 text-[10px] text-gray-500 mt-1'>
                                <span className='text-emerald-700 font-semibold'>{completenessStats.verified} Fully Verified</span>
                                <span>•</span>
                                <span className='text-blue-700 font-semibold'>{completenessStats.partiallyVerified} Partial</span>
                            </div>
                        </div>
                    </div>

                    {/* Card 2: Average Completeness */}
                    <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-xs flex flex-col justify-between'>
                        <div className='flex items-center justify-between'>
                            <span className='text-[11px] font-bold uppercase tracking-wider text-gray-500'>Avg Completeness</span>
                            <Activity className='w-4 h-4 text-emerald-600' />
                        </div>
                        <div className='mt-2'>
                            <div className='text-2xl font-extrabold text-gray-900'>
                                {completenessStats.avgCompleteness}%
                            </div>
                            <div className='w-full bg-gray-100 rounded-full h-1.5 mt-2 overflow-hidden'>
                                <div
                                    className='bg-emerald-600 h-1.5 rounded-full transition-all duration-500'
                                    style={{ width: `${Math.min(completenessStats.avgCompleteness || 0, 100)}%` }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Card 3: Flagged Conflicts */}
                    <div
                        onClick={() => {
                            setConflictOnlyFilter(!conflictOnlyFilter)
                            setPage(1)
                        }}
                        className={`p-4 rounded-2xl border shadow-xs flex flex-col justify-between cursor-pointer transition ${conflictOnlyFilter
                                ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400'
                                : 'bg-white border-gray-200/90 hover:border-amber-200'
                            }`}
                    >
                        <div className='flex items-center justify-between'>
                            <span className='text-[11px] font-bold uppercase tracking-wider text-amber-700'>Conflicts Flagged</span>
                            <AlertTriangle className='w-4 h-4 text-amber-600' />
                        </div>
                        <div className='mt-2'>
                            <div className='text-2xl font-extrabold text-amber-900'>
                                {completenessStats.flaggedConflicts || 0}
                            </div>
                            <p className='text-[10px] text-amber-700 font-medium mt-1'>
                                {conflictOnlyFilter ? 'Click to show all hospitals' : 'Click to filter conflicting records'}
                            </p>
                        </div>
                    </div>

                    {/* Card 4: Missing Contacts Overview */}
                    <div className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-xs flex flex-col justify-between'>
                        <div className='flex items-center justify-between'>
                            <span className='text-[11px] font-bold uppercase tracking-wider text-gray-500'>Missing Contact Details</span>
                            <Phone className='w-4 h-4 text-slate-400' />
                        </div>
                        <div className='mt-1 space-y-0.5 text-[11px] text-gray-600'>
                            <div className='flex justify-between'>
                                <span>No Phone:</span>
                                <span className='font-bold text-gray-800'>{completenessStats.missingContacts?.missingPhone || 0}</span>
                            </div>
                            <div className='flex justify-between'>
                                <span>No Email:</span>
                                <span className='font-bold text-gray-800'>{completenessStats.missingContacts?.missingEmail || 0}</span>
                            </div>
                            <div className='flex justify-between'>
                                <span>No Website:</span>
                                <span className='font-bold text-gray-800'>{completenessStats.missingContacts?.missingWebsite || 0}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Search & Filter Bar */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs grid grid-cols-1 md:grid-cols-6 gap-3 items-center'>
                <div className='relative md:col-span-2'>
                    <Search className='w-4 h-4 text-gray-400 absolute left-3 top-3' />
                    <input
                        type='text'
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value)
                            setPage(1)
                        }}
                        placeholder='Search hospital name, city, district, state, or PIN...'
                        className='w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-purple-600 focus:bg-white'
                    />
                </div>

                <select
                    value={stateFilter}
                    onChange={(e) => {
                        setStateFilter(e.target.value)
                        setPage(1)
                    }}
                    className='py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-purple-600'
                >
                    <option value=''>All States & UTs</option>
                    {INDIAN_STATES_AND_UTS.map((st) => (
                        <option key={st} value={st}>
                            {st}
                        </option>
                    ))}
                </select>

                <select
                    value={verificationFilter}
                    onChange={(e) => {
                        setVerificationFilter(e.target.value)
                        setPage(1)
                    }}
                    className='py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-purple-600'
                >
                    <option value=''>All Verification Statuses</option>
                    {Object.keys(VERIFICATION_BADGE_CONFIG).map((st) => (
                        <option key={st} value={st}>
                            {st}
                        </option>
                    ))}
                </select>

                <select
                    value={missingFieldFilter}
                    onChange={(e) => {
                        setMissingFieldFilter(e.target.value)
                        setPage(1)
                    }}
                    className='py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-purple-600'
                >
                    <option value=''>All Completeness Levels</option>
                    <option value='phone'>Missing Phone</option>
                    <option value='email'>Missing Email</option>
                    <option value='website'>Missing Website</option>
                    <option value='opdTimings'>Missing OPD Timings</option>
                    <option value='totalBeds'>Missing Bed Capacity</option>
                </select>

                <button
                    type='button'
                    onClick={() => {
                        setConflictOnlyFilter(!conflictOnlyFilter)
                        setPage(1)
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border ${conflictOnlyFilter
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                        }`}
                >
                    <AlertTriangle className='w-3.5 h-3.5' />
                    {conflictOnlyFilter ? 'Conflicts Active' : 'Conflicts Only'}
                </button>
            </div>

            {/* Hospitals Table */}
            <div className='bg-white border border-gray-200/90 rounded-2xl shadow-xs overflow-hidden'>
                <div className='overflow-x-auto'>
                    <table className='w-full text-left text-xs'>
                        <thead className='bg-slate-50 border-b border-gray-200/80 text-gray-500 font-bold uppercase tracking-wider text-[10px]'>
                            <tr>
                                <th className='py-3.5 px-4'>Facility Name & Classification</th>
                                <th className='py-3.5 px-4'>Location (City / State / PIN)</th>
                                <th className='py-3.5 px-4'>Profile Completeness</th>
                                <th className='py-3.5 px-4'>Verification & Source</th>
                                <th className='py-3.5 px-4 text-right'>Actions</th>
                            </tr>
                        </thead>

                        <tbody className='divide-y divide-gray-100'>
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className='py-12 text-center text-gray-400'>
                                        <div className='flex items-center justify-center gap-2'>
                                            <RefreshCw className='w-4 h-4 animate-spin text-purple-600' />
                                            <span>Loading hospital registry records...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : hospitals.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className='py-12 text-center text-gray-400'>
                                        No hospitals or clinics found matching current filters.
                                    </td>
                                </tr>
                            ) : (
                                hospitals.map((hosp) => {
                                    const verMeta =
                                        VERIFICATION_BADGE_CONFIG[hosp.verificationStatus] ||
                                        VERIFICATION_BADGE_CONFIG['Partially Verified']

                                    const completeness = hosp.completenessScore ?? 75
                                    const scoreColor =
                                        completeness >= 80
                                            ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                            : completeness >= 50
                                                ? 'text-blue-700 bg-blue-50 border-blue-200'
                                                : 'text-amber-700 bg-amber-50 border-amber-200'

                                    return (
                                        <tr key={hosp._id} className='hover:bg-slate-50/50 transition'>
                                            {/* Name & Classification */}
                                            <td className='py-3.5 px-4'>
                                                <div className='flex items-start gap-2.5'>
                                                    <Building2 className='w-4 h-4 text-purple-700 shrink-0 mt-0.5' />
                                                    <div>
                                                        <p className='font-bold text-gray-900'>{hosp.name}</p>
                                                        <div className='flex items-center gap-1.5 mt-0.5 flex-wrap'>
                                                            <span className='text-[10px] font-semibold text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded'>
                                                                {hosp.category || hosp.type || 'Hospital'}
                                                            </span>
                                                            {hosp.totalBeds > 0 && (
                                                                <span className='text-[10px] text-gray-500 flex items-center gap-1'>
                                                                    <BedDouble className='w-3 h-3 text-gray-400' />
                                                                    {hosp.totalBeds} beds
                                                                </span>
                                                            )}
                                                            {hosp.has24x7Emergency && (
                                                                <span className='text-[9px] font-bold text-rose-600 bg-rose-50 px-1 rounded'>
                                                                    24x7 Emerg
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Location */}
                                            <td className='py-3.5 px-4 text-gray-600'>
                                                <p className='font-medium text-gray-800'>{[hosp.city, hosp.district].filter(Boolean).join(', ') || '-'}</p>
                                                <p className='text-[10px] text-gray-400'>
                                                    {[hosp.state, hosp.pinCode ? `PIN ${hosp.pinCode}` : ''].filter(Boolean).join(' • ')}
                                                </p>
                                            </td>

                                            {/* Completeness Score */}
                                            <td className='py-3.5 px-4'>
                                                <div className='flex items-center gap-2'>
                                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${scoreColor}`}>
                                                        {completeness}%
                                                    </span>
                                                    {hosp.missingFields && hosp.missingFields.length > 0 && (
                                                        <span className='text-[10px] text-gray-400 hidden sm:inline'>
                                                            Missing: {hosp.missingFields.slice(0, 2).join(', ')}
                                                            {hosp.missingFields.length > 2 ? '...' : ''}
                                                        </span>
                                                    )}
                                                </div>
                                                {hosp.conflictFlag && (
                                                    <span className='inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full mt-1.5'>
                                                        <AlertTriangle className='w-3 h-3 text-amber-600' />
                                                        Conflict Flagged
                                                    </span>
                                                )}
                                            </td>

                                            {/* Verification & Source */}
                                            <td className='py-3.5 px-4'>
                                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase ${verMeta.badgeClass}`}>
                                                    {verMeta.label}
                                                </span>
                                                <span className='block text-[10px] text-gray-500 mt-1 max-w-[170px] truncate' title={hosp.sourceName || hosp.sourceReference}>
                                                    {hosp.sourceName || hosp.sourceReference || 'Official Sources'}
                                                </span>
                                            </td>

                                            {/* Actions */}
                                            <td className='py-3.5 px-4 text-right'>
                                                <div className='flex items-center justify-end gap-1'>
                                                    {/* Sync with Official Registry button */}
                                                    <button
                                                        type='button'
                                                        onClick={() => handleSyncHospital(hosp)}
                                                        disabled={syncingHospitalId === hosp._id}
                                                        className='p-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 transition disabled:opacity-40'
                                                        title='Sync with Official Source'
                                                    >
                                                        <RefreshCw className={`w-3.5 h-3.5 ${syncingHospitalId === hosp._id ? 'animate-spin' : ''}`} />
                                                    </button>

                                                    {/* Review Conflict button (if conflict is flagged) */}
                                                    {hosp.conflictFlag && (
                                                        <button
                                                            type='button'
                                                            onClick={() => {
                                                                setConflictModalHospital(hosp)
                                                                setConflictResolutionNotes('')
                                                            }}
                                                            className='p-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 transition'
                                                            title='Review & Resolve Conflict'
                                                        >
                                                            <AlertTriangle className='w-3.5 h-3.5' />
                                                        </button>
                                                    )}

                                                    {/* View Audit History */}
                                                    <button
                                                        type='button'
                                                        onClick={() => setHistoryModalHospital(hosp)}
                                                        className='p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition'
                                                        title='View Update Audit History'
                                                    >
                                                        <History className='w-3.5 h-3.5' />
                                                    </button>

                                                    {/* Quick Verify */}
                                                    {hosp.verificationStatus !== 'Verified' && (
                                                        <button
                                                            type='button'
                                                            onClick={() => handleQuickVerify(hosp)}
                                                            className='p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                                                            title='Verify Facility'
                                                        >
                                                            <ShieldCheck className='w-3.5 h-3.5' />
                                                        </button>
                                                    )}

                                                    {/* Edit */}
                                                    <button
                                                        type='button'
                                                        onClick={() => openEditModal(hosp)}
                                                        className='p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600'
                                                        title='Edit Details'
                                                    >
                                                        <Edit3 className='w-3.5 h-3.5' />
                                                    </button>

                                                    {/* Delete / Deactivate */}
                                                    <button
                                                        type='button'
                                                        onClick={() => setDeleteConfirmHospital(hosp)}
                                                        className='p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600'
                                                        title='Remove or Deactivate'
                                                    >
                                                        <Trash2 className='w-3.5 h-3.5' />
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

            {/* Bulk Enrichment Modal */}
            {showBulkEnrichModal && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 max-h-[90vh] overflow-y-auto'>
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div className='flex items-center gap-2'>
                                <Sparkles className='w-5 h-5 text-purple-700' />
                                <h3 className='text-base font-bold text-gray-900'>Official Hospital Data Auto-Enrichment</h3>
                            </div>
                            <button
                                type='button'
                                onClick={() => setShowBulkEnrichModal(false)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 text-xs text-gray-600 space-y-3 leading-relaxed'>
                            <p>
                                This service synchronizes all hospital records across India with verified official databases (National Health Portal, Solan District Directory, Punjab Health Portal, AIIMS registries, and state healthcare standards).
                            </p>
                            <div className='bg-purple-50 border border-purple-200 rounded-2xl p-4 space-y-2 text-purple-900'>
                                <p className='font-bold flex items-center gap-1.5'>
                                    <CheckCircle2 className='w-4 h-4 text-purple-700' />
                                    Data Integrity & Preservation Guarantees:
                                </p>
                                <ul className='list-disc pl-5 space-y-1 text-purple-800 text-[11px]'>
                                    <li>Accurate OPD vs 24x7 Emergency schedule distinction</li>
                                    <li>Never fabricates phone numbers or emails — missing items remain clearly marked as Information Not Available</li>
                                    <li>Derives operational bed capacities, trauma care, and Ayushman Bharat / PM-JAY empanelment</li>
                                    <li>Maintains full audit history of changes and flags conflicts for manual verification</li>
                                </ul>
                            </div>

                            <label className='flex items-center gap-2 cursor-pointer pt-2'>
                                <input
                                    type='checkbox'
                                    checked={bulkEnrichForce}
                                    onChange={(e) => setBulkEnrichForce(e.target.checked)}
                                    className='rounded text-purple-700 focus:ring-purple-600 w-4 h-4'
                                />
                                <span className='text-xs font-semibold text-gray-700'>
                                    Force overwrite existing manual edits (re-apply official standards)
                                </span>
                            </label>

                            {bulkEnrichResult && (
                                <div className='mt-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900'>
                                    <p className='font-bold flex items-center gap-1.5'>
                                        <Check className='w-4 h-4 text-emerald-600' />
                                        Enrichment Finished Successfully!
                                    </p>
                                    <div className='mt-2 grid grid-cols-2 gap-2 text-[11px] text-emerald-800'>
                                        <div>Total Checked: <span className='font-bold'>{bulkEnrichResult.totalChecked || 0}</span></div>
                                        <div>Enriched: <span className='font-bold'>{bulkEnrichResult.enrichedCount || 0}</span></div>
                                        <div>Fully Verified: <span className='font-bold'>{bulkEnrichResult.verifiedCount || 0}</span></div>
                                        <div>Partially Verified: <span className='font-bold'>{bulkEnrichResult.partialCount || 0}</span></div>
                                        <div>Flagged Conflicts: <span className='font-bold text-amber-700'>{bulkEnrichResult.conflictCount || 0}</span></div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className='mt-6 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setShowBulkEnrichModal(false)}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Close
                            </button>
                            <button
                                type='button'
                                onClick={handleTriggerBulkEnrich}
                                disabled={bulkEnriching}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-purple-700 hover:bg-purple-800 text-white shadow-xs disabled:opacity-50 inline-flex items-center gap-1.5'
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${bulkEnriching ? 'animate-spin' : ''}`} />
                                {bulkEnriching ? 'Enriching All Records...' : 'Start Bulk Auto-Enrichment'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Conflict Review Modal */}
            {conflictModalHospital && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form
                        onSubmit={handleResolveConflictSubmit}
                        className='bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-gray-200 max-h-[90vh] overflow-y-auto'
                    >
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div className='flex items-center gap-2 text-amber-700'>
                                <AlertTriangle className='w-5 h-5' />
                                <h3 className='text-base font-bold text-gray-900'>Review Discrepancy & Conflict</h3>
                            </div>
                            <button
                                type='button'
                                onClick={() => setConflictModalHospital(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 text-xs space-y-3'>
                            <div className='bg-slate-50 p-3 rounded-xl border border-gray-200'>
                                <p className='font-bold text-gray-900'>{conflictModalHospital.name}</p>
                                <p className='text-[11px] text-gray-500 mt-0.5'>
                                    {[conflictModalHospital.city, conflictModalHospital.state].filter(Boolean).join(', ')}
                                </p>
                            </div>

                            <p className='text-gray-600 leading-relaxed'>
                                The background synchronization service detected differing information between local records and the official government registry. Review below:
                            </p>

                            <div className='space-y-2'>
                                {conflictModalHospital.conflicts?.map((c, i) => (
                                    <div key={i} className='p-3 rounded-xl border border-amber-200 bg-amber-50/60 text-[11px]'>
                                        <div className='font-bold text-amber-900 uppercase tracking-wide text-[10px]'>
                                            Field: {c.field}
                                        </div>
                                        <div className='mt-1 grid grid-cols-2 gap-2 text-gray-700'>
                                            <div>
                                                <span className='text-gray-400 block text-[9px] uppercase'>Official Registry:</span>
                                                <span className='font-semibold text-emerald-800 break-words'>{String(c.officialValue || '-')}</span>
                                            </div>
                                            <div>
                                                <span className='text-gray-400 block text-[9px] uppercase'>Existing Value:</span>
                                                <span className='font-semibold text-rose-800 break-words'>{String(c.existingValue || '-')}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Admin Verification / Resolution Notes</label>
                                <textarea
                                    value={conflictResolutionNotes}
                                    onChange={(e) => setConflictResolutionNotes(e.target.value)}
                                    placeholder='e.g., Verified phone number directly with district civil surgeon office; keeping official contact.'
                                    rows={3}
                                    className='w-full border border-gray-300 rounded-xl p-2.5 text-xs outline-none focus:border-purple-600'
                                />
                            </div>
                        </div>

                        <div className='mt-6 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setConflictModalHospital(null)}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={resolvingConflict}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs disabled:opacity-50 inline-flex items-center gap-1.5'
                            >
                                <Check className='w-3.5 h-3.5' />
                                {resolvingConflict ? 'Resolving...' : 'Confirm Resolution & Clear Flag'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Update Audit History Modal */}
            {historyModalHospital && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 max-h-[90vh] overflow-y-auto'>
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div className='flex items-center gap-2'>
                                <History className='w-5 h-5 text-purple-700' />
                                <h3 className='text-base font-bold text-gray-900'>Update Audit History</h3>
                            </div>
                            <button
                                type='button'
                                onClick={() => setHistoryModalHospital(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 text-xs space-y-3'>
                            <div className='bg-slate-50 p-3 rounded-xl border border-gray-200'>
                                <p className='font-bold text-gray-900'>{historyModalHospital.name}</p>
                                <p className='text-[11px] text-gray-500 mt-0.5'>
                                    Source: {historyModalHospital.sourceName || historyModalHospital.sourceReference || 'Not Specified'} • Last Verified: {formatVerifiedDate(historyModalHospital.lastVerifiedDate)}
                                </p>
                            </div>

                            {(!historyModalHospital.updateHistory || historyModalHospital.updateHistory.length === 0) ? (
                                <p className='text-center py-6 text-gray-400'>
                                    No update history recorded yet for this facility.
                                </p>
                            ) : (
                                <div className='space-y-2.5 max-h-[50vh] overflow-y-auto pr-1'>
                                    {[...historyModalHospital.updateHistory].reverse().map((entry, idx) => (
                                        <div key={idx} className='p-3 rounded-xl border border-gray-200 bg-gray-50/50 text-[11px] space-y-1'>
                                            <div className='flex items-center justify-between text-gray-400 text-[10px]'>
                                                <span className='font-semibold text-gray-700'>{entry.updatedBy || 'system'}</span>
                                                <span>{entry.updatedAt ? new Date(entry.updatedAt).toLocaleString('en-IN') : '-'}</span>
                                            </div>
                                            <p className='font-semibold text-purple-900'>Field: {entry.field}</p>
                                            {entry.notes && <p className='text-gray-600 italic'>Notes: {entry.notes}</p>}
                                            {entry.source && <p className='text-gray-500'>Source: {entry.source}</p>}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className='mt-6 pt-3 border-t border-gray-100 flex items-center justify-end'>
                            <button
                                type='button'
                                onClick={() => setHistoryModalHospital(null)}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Hospital Modal */}
            {showAddModal && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form
                        onSubmit={handleAddHospitalSubmit}
                        className='bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 max-h-[90vh] overflow-y-auto'
                    >
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <h3 className='text-base font-bold text-gray-900'>Add Indian Healthcare Facility</h3>
                            <button
                                type='button'
                                onClick={() => setShowAddModal(false)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 text-xs'>
                            <div className='sm:col-span-2'>
                                <label className='block font-semibold text-gray-700 mb-1'>Hospital / Clinic Name</label>
                                <input
                                    type='text'
                                    value={newHospital.name}
                                    onChange={(e) => setNewHospital({ ...newHospital, name: e.target.value })}
                                    required
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Facility Type</label>
                                <select
                                    value={newHospital.type}
                                    onChange={(e) => setNewHospital({ ...newHospital, type: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    {HOSPITAL_TYPES.map((tp) => (
                                        <option key={tp} value={tp}>
                                            {tp}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Category</label>
                                <select
                                    value={newHospital.category}
                                    onChange={(e) => setNewHospital({ ...newHospital, category: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    {HOSPITAL_CATEGORIES.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Verification Status</label>
                                <select
                                    value={newHospital.verificationStatus}
                                    onChange={(e) => setNewHospital({ ...newHospital, verificationStatus: e.target.value })}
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
                                <label className='block font-semibold text-gray-700 mb-1'>Area Served</label>
                                <input
                                    type='text'
                                    value={newHospital.areaServed}
                                    onChange={(e) => setNewHospital({ ...newHospital, areaServed: e.target.value })}
                                    placeholder='e.g. Solan District, HP'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div className='sm:col-span-2'>
                                <label className='block font-semibold text-gray-700 mb-1'>Hospital Description / Intro</label>
                                <textarea
                                    value={newHospital.about}
                                    onChange={(e) => setNewHospital({ ...newHospital, about: e.target.value })}
                                    rows={2}
                                    placeholder='Short description of hospital, specialty services, and public health capabilities'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div className='sm:col-span-2'>
                                <label className='block font-semibold text-gray-700 mb-1'>Full Street Address</label>
                                <input
                                    type='text'
                                    value={newHospital.address}
                                    onChange={(e) => setNewHospital({ ...newHospital, address: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>City</label>
                                <input
                                    type='text'
                                    value={newHospital.city}
                                    onChange={(e) => setNewHospital({ ...newHospital, city: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>District</label>
                                <input
                                    type='text'
                                    value={newHospital.district}
                                    onChange={(e) => setNewHospital({ ...newHospital, district: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>State / UT</label>
                                <select
                                    value={newHospital.state}
                                    onChange={(e) => setNewHospital({ ...newHospital, state: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    {INDIAN_STATES_AND_UTS.map((st) => (
                                        <option key={st} value={st}>
                                            {st}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>PIN Code</label>
                                <input
                                    type='text'
                                    maxLength={6}
                                    value={newHospital.pinCode}
                                    onChange={(e) => setNewHospital({ ...newHospital, pinCode: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Phone</label>
                                <input
                                    type='tel'
                                    value={newHospital.phone}
                                    onChange={(e) => setNewHospital({ ...newHospital, phone: e.target.value })}
                                    placeholder='Leave blank if unverified'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Official Website URL</label>
                                <input
                                    type='url'
                                    value={newHospital.website}
                                    onChange={(e) => setNewHospital({ ...newHospital, website: e.target.value })}
                                    placeholder='https://...'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>OPD Timings</label>
                                <input
                                    type='text'
                                    value={newHospital.opdTimings}
                                    onChange={(e) => setNewHospital({ ...newHospital, opdTimings: e.target.value })}
                                    placeholder='e.g. Mon-Sat 09:00 AM - 02:00 PM'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Emergency Timings</label>
                                <input
                                    type='text'
                                    value={newHospital.emergencyTimings}
                                    onChange={(e) => setNewHospital({ ...newHospital, emergencyTimings: e.target.value })}
                                    placeholder='e.g. 24x7 Emergency Service'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Total Beds</label>
                                <input
                                    type='number'
                                    value={newHospital.totalBeds}
                                    onChange={(e) => setNewHospital({ ...newHospital, totalBeds: e.target.value })}
                                    placeholder='e.g. 200'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>ICU Beds</label>
                                <input
                                    type='number'
                                    value={newHospital.icuBeds}
                                    onChange={(e) => setNewHospital({ ...newHospital, icuBeds: e.target.value })}
                                    placeholder='e.g. 20'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Source Name</label>
                                <input
                                    type='text'
                                    value={newHospital.sourceName}
                                    onChange={(e) => setNewHospital({ ...newHospital, sourceName: e.target.value })}
                                    placeholder='e.g. Solan District Portal'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Source Website URL</label>
                                <input
                                    type='url'
                                    value={newHospital.sourceUrl}
                                    onChange={(e) => setNewHospital({ ...newHospital, sourceUrl: e.target.value })}
                                    placeholder='https://hpsolan.nic.in'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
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
                                disabled={submittingHospital}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-purple-700 hover:bg-purple-800 text-white shadow-xs disabled:opacity-50'
                            >
                                {submittingHospital ? 'Creating...' : 'Create Facility'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Edit Hospital Modal */}
            {editHospitalItem && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form
                        onSubmit={handleEditHospitalSubmit}
                        className='bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 max-h-[90vh] overflow-y-auto'
                    >
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <h3 className='text-base font-bold text-gray-900'>Edit Hospital & Verification Details</h3>
                            <button
                                type='button'
                                onClick={() => setEditHospitalItem(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 text-xs'>
                            <div className='sm:col-span-2'>
                                <label className='block font-semibold text-gray-700 mb-1'>Name</label>
                                <input
                                    type='text'
                                    value={editHospitalItem.name}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, name: e.target.value })}
                                    required
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Facility Type</label>
                                <select
                                    value={editHospitalItem.type}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, type: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    {HOSPITAL_TYPES.map((tp) => (
                                        <option key={tp} value={tp}>
                                            {tp}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Category</label>
                                <select
                                    value={editHospitalItem.category}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, category: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    {HOSPITAL_CATEGORIES.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Verification Status</label>
                                <select
                                    value={editHospitalItem.verificationStatus}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, verificationStatus: e.target.value })}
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
                                <label className='block font-semibold text-gray-700 mb-1'>Area Served</label>
                                <input
                                    type='text'
                                    value={editHospitalItem.areaServed}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, areaServed: e.target.value })}
                                    placeholder='e.g. Solan District, HP'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div className='sm:col-span-2'>
                                <label className='block font-semibold text-gray-700 mb-1'>Hospital Introduction / About</label>
                                <textarea
                                    value={editHospitalItem.about}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, about: e.target.value })}
                                    rows={2}
                                    placeholder='Short intro and healthcare capabilities'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div className='sm:col-span-2'>
                                <label className='block font-semibold text-gray-700 mb-1'>Address</label>
                                <input
                                    type='text'
                                    value={editHospitalItem.address}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, address: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>City</label>
                                <input
                                    type='text'
                                    value={editHospitalItem.city || ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, city: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>District</label>
                                <input
                                    type='text'
                                    value={editHospitalItem.district || ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, district: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>State</label>
                                <select
                                    value={editHospitalItem.state || ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, state: e.target.value })}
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

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>PIN Code</label>
                                <input
                                    type='text'
                                    maxLength={6}
                                    value={editHospitalItem.pinCode || ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, pinCode: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Phone</label>
                                <input
                                    type='tel'
                                    value={editHospitalItem.phone || ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, phone: e.target.value })}
                                    placeholder='Leave blank if unverified'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Email</label>
                                <input
                                    type='email'
                                    value={editHospitalItem.email || ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, email: e.target.value })}
                                    placeholder='Leave blank if unverified'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Official Website</label>
                                <input
                                    type='url'
                                    value={editHospitalItem.website || ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, website: e.target.value })}
                                    placeholder='https://...'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>OPD Timings</label>
                                <input
                                    type='text'
                                    value={editHospitalItem.opdTimings || ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, opdTimings: e.target.value })}
                                    placeholder='e.g. Mon-Sat 09:00 AM - 02:00 PM'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Emergency Timings</label>
                                <input
                                    type='text'
                                    value={editHospitalItem.emergencyTimings || ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, emergencyTimings: e.target.value })}
                                    placeholder='e.g. 24x7 Emergency Service'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Total Beds</label>
                                <input
                                    type='number'
                                    value={editHospitalItem.totalBeds ?? ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, totalBeds: e.target.value })}
                                    placeholder='e.g. 150'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>ICU Beds</label>
                                <input
                                    type='number'
                                    value={editHospitalItem.icuBeds ?? ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, icuBeds: e.target.value })}
                                    placeholder='e.g. 15'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Source Name</label>
                                <input
                                    type='text'
                                    value={editHospitalItem.sourceName || ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, sourceName: e.target.value, sourceReference: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Source URL</label>
                                <input
                                    type='url'
                                    value={editHospitalItem.sourceUrl || ''}
                                    onChange={(e) => setEditHospitalItem({ ...editHospitalItem, sourceUrl: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            <div className='sm:col-span-2 pt-2 border-t border-gray-100 flex flex-wrap gap-4'>
                                <label className='flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-gray-700'>
                                    <input
                                        type='checkbox'
                                        checked={Boolean(editHospitalItem.has24x7Emergency)}
                                        onChange={(e) => setEditHospitalItem({ ...editHospitalItem, has24x7Emergency: e.target.checked })}
                                        className='rounded text-purple-700'
                                    />
                                    24x7 Emergency Wing
                                </label>
                                <label className='flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-gray-700'>
                                    <input
                                        type='checkbox'
                                        checked={Boolean(editHospitalItem.hasAmbulance)}
                                        onChange={(e) => setEditHospitalItem({ ...editHospitalItem, hasAmbulance: e.target.checked })}
                                        className='rounded text-purple-700'
                                    />
                                    Ambulance Service
                                </label>
                                <label className='flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-gray-700'>
                                    <input
                                        type='checkbox'
                                        checked={Boolean(editHospitalItem.hasTraumaCare)}
                                        onChange={(e) => setEditHospitalItem({ ...editHospitalItem, hasTraumaCare: e.target.checked })}
                                        className='rounded text-purple-700'
                                    />
                                    Trauma Care Unit
                                </label>
                                <label className='flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-gray-700'>
                                    <input
                                        type='checkbox'
                                        checked={Boolean(editHospitalItem.hasIcu)}
                                        onChange={(e) => setEditHospitalItem({ ...editHospitalItem, hasIcu: e.target.checked })}
                                        className='rounded text-purple-700'
                                    />
                                    ICU Facility
                                </label>
                                <label className='flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-gray-700'>
                                    <input
                                        type='checkbox'
                                        checked={Boolean(editHospitalItem.isAyushmanEmpaneled)}
                                        onChange={(e) => setEditHospitalItem({ ...editHospitalItem, isAyushmanEmpaneled: e.target.checked })}
                                        className='rounded text-purple-700'
                                    />
                                    PM-JAY Ayushman Bharat Empaneled
                                </label>
                            </div>
                        </div>

                        <div className='mt-6 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setEditHospitalItem(null)}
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

            {/* Delete / Deactivate Confirmation Modal */}
            {deleteConfirmHospital && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200'>
                        <h3 className='text-base font-bold text-gray-900'>Manage Hospital Removal</h3>
                        <p className='text-xs text-gray-600 mt-2 leading-relaxed'>
                            Choose to deactivate <strong>"{deleteConfirmHospital.name}"</strong> (preserves records cleanly) or permanently delete it.
                        </p>
                        <div className='mt-6 flex flex-wrap items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setDeleteConfirmHospital(null)}
                                disabled={deletingHospital}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='button'
                                onClick={() => handleDeleteHospital(deleteConfirmHospital._id, true)}
                                disabled={deletingHospital}
                                className='px-4 py-2 rounded-full text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white disabled:opacity-50'
                            >
                                Deactivate
                            </button>
                            <button
                                type='button'
                                onClick={() => handleDeleteHospital(deleteConfirmHospital._id, false)}
                                disabled={deletingHospital}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50'
                            >
                                {deletingHospital ? 'Removing...' : 'Delete Permanently'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* CSV Bulk Import Hospitals Modal */}
            {showCsvModal && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 max-h-[90vh] overflow-y-auto'>
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div>
                                <h3 className='text-base font-bold text-gray-900'>Bulk CSV Import — Hospitals</h3>
                                <p className='text-xs text-gray-500'>Use pipe (|) to separate multiple specialties or facilities.</p>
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
        </div>
    )
}

export default AdminHospitals
