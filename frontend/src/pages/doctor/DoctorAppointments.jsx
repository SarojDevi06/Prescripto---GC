import React, { useContext, useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { toast } from 'react-toastify'
import { notifySuccess, notifyError, formatToastDate, formatToastTime } from '../../utils/toastHelper'
import {
    Search,
    Filter,
    Phone,
    X,
    ChevronLeft,
    ChevronRight,
    Video,
    Building2,
    FileText,
    CheckCircle,
    History,
    Play,
    CheckCheck,
    UserX,
    AlertCircle,
    CalendarX,
    HelpCircle
} from 'lucide-react'

const DoctorAppointments = () => {
    const navigate = useNavigate()
    const { backendUrl, dToken, doctorProfile, currencySymbol } = useContext(AppContext)

    const [appointments, setAppointments] = useState([])
    const [loading, setLoading] = useState(true)
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [totalAppointments, setTotalAppointments] = useState(0)

    // Filters
    const [statusFilter, setStatusFilter] = useState('')
    const [dateFilter, setDateFilter] = useState('')
    const [searchQuery, setSearchQuery] = useState('')

    // Status Change Modal State
    const [statusModalAppt, setStatusModalAppt] = useState(null)
    const [selectedNewStatus, setSelectedNewStatus] = useState('')
    const [statusNote, setStatusNote] = useState('')
    const [updatingStatus, setUpdatingStatus] = useState(false)

    // Reschedule Modal State
    const [rescheduleModalAppt, setRescheduleModalAppt] = useState(null)
    const [rescheduleDate, setRescheduleDate] = useState('')
    const [rescheduleSlots, setRescheduleSlots] = useState([])
    const [loadingSlots, setLoadingSlots] = useState(false)
    const [rescheduleTime, setRescheduleTime] = useState('')
    const [rescheduling, setRescheduling] = useState(false)

    // Patient Details Modal
    const [selectedPatient, setSelectedPatient] = useState(null)

    // Doctor Prescription Modal State
    const [prescriptionModalAppt, setPrescriptionModalAppt] = useState(null)
    const [prescriptionForm, setPrescriptionForm] = useState({
        diagnosis: '',
        medicines: [{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }],
        testsRecommended: '',
        advice: '',
        safetyNotes: ''
    })
    const [savingPrescription, setSavingPrescription] = useState(false)

    // Attendance Action Modals
    const [completeConfirmAppt, setCompleteConfirmAppt] = useState(null)
    const [noShowAppt, setNoShowAppt] = useState(null)
    const [noShowReason, setNoShowReason] = useState('')
    const [clinicUnavailableAppt, setClinicUnavailableAppt] = useState(null)
    const [unavailableReason, setUnavailableReason] = useState('')
    const [historyModalAppt, setHistoryModalAppt] = useState(null)
    const [actionSubmitting, setActionSubmitting] = useState(false)

    const fetchAppointments = useCallback(async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            params.set('page', page)
            if (statusFilter) params.set('status', statusFilter)
            if (dateFilter) params.set('date', dateFilter)
            if (searchQuery) params.set('search', searchQuery.trim())

            const { data } = await axios.get(
                `${backendUrl}/api/doctor/appointments?${params.toString()}`,
                { headers: { token: dToken } }
            )

            if (data.success) {
                setAppointments(data.appointments || [])
                setTotalPages(data.pages || 1)
                setTotalAppointments(data.total || 0)
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Fetch appointments error:', error)
            toast.error(error.response?.data?.message || 'Failed to load doctor appointments')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, dToken, page, statusFilter, dateFilter, searchQuery])

    useEffect(() => {
        fetchAppointments()
    }, [fetchAppointments])

    // Open Status Change Modal
    const openStatusModal = (appt, initialStatus) => {
        setStatusModalAppt(appt)
        setSelectedNewStatus(initialStatus || 'Confirmed')
        setStatusNote('')
    }

    // Submit Status Update
    const handleStatusSubmit = async (e) => {
        e.preventDefault()
        if (!statusModalAppt || !selectedNewStatus) return

        setUpdatingStatus(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/appointments/${statusModalAppt._id}/status`,
                {
                    status: selectedNewStatus,
                    note: statusNote.trim()
                },
                { headers: { token: dToken } }
            )

            if (data.success) {
                const patientName = statusModalAppt.userId?.name || 'Patient'
                const whenText = `${formatToastDate(statusModalAppt.date)} at ${formatToastTime(statusModalAppt.time)}`
                if (selectedNewStatus === 'Confirmed') {
                    notifySuccess(`${patientName} • ${whenText}`, 'Booking Confirmed!')
                } else {
                    notifySuccess(`${patientName} marked as ${selectedNewStatus}`, 'Appointment Updated')
                }
                setStatusModalAppt(null)
                fetchAppointments()
            } else {
                notifyError(data.message, 'Failed to update status')
            }
        } catch (error) {
            console.error('Status update error:', error)
            notifyError(error, 'Failed to update status')
        } finally {
            setUpdatingStatus(false)
        }
    }

    // Mark Patient Checked-In (Clinic Visits)
    const handleCheckIn = async (apptId) => {
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/appointments/${apptId}/check-in`,
                {},
                { headers: { token: dToken } }
            )
            if (data.success) {
                toast.success('Patient checked in at clinic!')
                fetchAppointments()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Check-in error:', error)
            toast.error(error.response?.data?.message || 'Failed to check in patient')
        }
    }

    // Start Consultation
    const handleStartConsultation = async (apptId) => {
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/appointments/${apptId}/start-consultation`,
                {},
                { headers: { token: dToken } }
            )
            if (data.success) {
                toast.success('Consultation started (In Progress)')
                fetchAppointments()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Start consultation error:', error)
            toast.error(error.response?.data?.message || 'Failed to start consultation')
        }
    }

    // Complete Consultation (requires explicit confirmation)
    const handleConfirmComplete = async () => {
        if (!completeConfirmAppt) return
        setActionSubmitting(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/appointments/${completeConfirmAppt._id}/complete`,
                { confirmed: true },
                { headers: { token: dToken } }
            )
            if (data.success) {
                toast.success('Consultation marked as Completed!')
                setCompleteConfirmAppt(null)
                fetchAppointments()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Complete consultation error:', error)
            toast.error(error.response?.data?.message || 'Failed to complete consultation')
        } finally {
            setActionSubmitting(false)
        }
    }

    // Mark Patient as No-Show
    const handleNoShowSubmit = async (e) => {
        e.preventDefault()
        if (!noShowAppt) return
        setActionSubmitting(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/appointments/${noShowAppt._id}/no-show`,
                { note: noShowReason.trim() },
                { headers: { token: dToken } }
            )
            if (data.success) {
                toast.success('Patient marked as No-Show')
                setNoShowAppt(null)
                setNoShowReason('')
                fetchAppointments()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('No-show error:', error)
            toast.error(error.response?.data?.message || 'Failed to mark patient as no-show')
        } finally {
            setActionSubmitting(false)
        }
    }

    // Mark Doctor/Clinic Unavailable
    const handleDoctorUnavailableSubmit = async (e) => {
        e.preventDefault()
        if (!clinicUnavailableAppt) return
        setActionSubmitting(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/appointments/${clinicUnavailableAppt._id}/doctor-unavailable`,
                { note: unavailableReason.trim() },
                { headers: { token: dToken } }
            )
            if (data.success) {
                toast.success('Doctor/clinic marked unavailable. Patient notified.')
                setClinicUnavailableAppt(null)
                setUnavailableReason('')
                fetchAppointments()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Doctor unavailable error:', error)
            toast.error(error.response?.data?.message || 'Failed to mark doctor unavailable')
        } finally {
            setActionSubmitting(false)
        }
    }

    // Prescription Handlers
    const openPrescriptionModal = (appt) => {
        setPrescriptionModalAppt(appt)
        setPrescriptionForm({
            diagnosis: '',
            medicines: [{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }],
            testsRecommended: '',
            advice: '',
            safetyNotes: 'Verified clinical prescription issued by authorized doctor.'
        })
    }

    const handleAddMedicine = () => {
        setPrescriptionForm((prev) => ({
            ...prev,
            medicines: [
                ...prev.medicines,
                { name: '', dosage: '', frequency: '', duration: '', instructions: '' }
            ]
        }))
    }

    const handleMedicineChange = (index, field, value) => {
        setPrescriptionForm((prev) => {
            const copy = [...prev.medicines]
            copy[index] = { ...copy[index], [field]: value }
            return { ...prev, medicines: copy }
        })
    }

    const handleSavePrescription = async (e) => {
        e.preventDefault()
        if (!prescriptionModalAppt) return
        setSavingPrescription(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/doctor/appointments/${prescriptionModalAppt._id}/prescription`,
                {
                    diagnosis: prescriptionForm.diagnosis,
                    medicines: prescriptionForm.medicines.filter((m) => m.name.trim()),
                    testsRecommended: prescriptionForm.testsRecommended
                        ? prescriptionForm.testsRecommended.split(',').map((t) => t.trim())
                        : [],
                    advice: prescriptionForm.advice,
                    safetyNotes: prescriptionForm.safetyNotes
                },
                { headers: { token: dToken } }
            )

            if (data.success) {
                toast.success('Digital prescription issued successfully!')
                setPrescriptionModalAppt(null)
                fetchAppointments()
            } else {
                toast.error(data.message || 'Failed to issue prescription')
            }
        } catch (error) {
            console.error('Prescription issue error:', error)
            toast.error(error.response?.data?.message || 'Failed to issue prescription')
        } finally {
            setSavingPrescription(false)
        }
    }

    const openRescheduleModal = (appt) => {
        const today = new Date().toISOString().split('T')[0]
        setRescheduleModalAppt(appt)
        setRescheduleDate(appt.date >= today ? appt.date : today)
        setRescheduleTime('')
        setRescheduleSlots([])
    }

    useEffect(() => {
        const loadSlots = async () => {
            if (!rescheduleModalAppt || !rescheduleDate || !doctorProfile?._id) return
            setLoadingSlots(true)
            setRescheduleTime('')
            try {
                const { data } = await axios.get(
                    `${backendUrl}/api/doctor/${doctorProfile._id}/slots?date=${rescheduleDate}`
                )
                if (data.success) {
                    setRescheduleSlots(data.slots || [])
                } else {
                    setRescheduleSlots([])
                    notifyError(data.message, 'Unable to load available time slots')
                }
            } catch (error) {
                console.error('Slots load error:', error)
                setRescheduleSlots([])
                notifyError(error, 'Unable to load available time slots')
            } finally {
                setLoadingSlots(false)
            }
        }
        loadSlots()
    }, [backendUrl, rescheduleModalAppt, rescheduleDate, doctorProfile])

    const handleRescheduleSubmit = async (e) => {
        e.preventDefault()
        if (!rescheduleModalAppt || !rescheduleDate || !rescheduleTime) return
        setRescheduling(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/appointments/${rescheduleModalAppt._id}/reschedule`,
                { date: rescheduleDate, time: rescheduleTime },
                { headers: { token: dToken } }
            )
            if (data.success) {
                notifySuccess(
                    `${rescheduleModalAppt.userId?.name || 'Patient'} moved to ${formatToastDate(rescheduleDate)} at ${formatToastTime(rescheduleTime)}`,
                    'Appointment Rescheduled'
                )
                setRescheduleModalAppt(null)
                fetchAppointments()
            } else {
                notifyError(data.message, 'Failed to reschedule appointment')
            }
        } catch (error) {
            console.error('Doctor reschedule error:', error)
            notifyError(error, 'Failed to reschedule appointment')
        } finally {
            setRescheduling(false)
        }
    }

    // Status Pill Colors
    const statusBadges = {
        Upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
        Pending: 'bg-amber-50 text-amber-700 border-amber-200',
        Confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        'Awaiting Attendance Confirmation': 'bg-amber-50 text-amber-800 border-amber-300',
        'Checked In': 'bg-indigo-50 text-indigo-700 border-indigo-200',
        'In Progress': 'bg-purple-50 text-purple-700 border-purple-200',
        Completed: 'bg-emerald-600 text-white border-emerald-700',
        'Patient No-Show': 'bg-rose-50 text-rose-700 border-rose-200',
        'Doctor/Clinic No-Show': 'bg-orange-50 text-orange-700 border-orange-200',
        Cancelled: 'bg-gray-100 text-gray-700 border-gray-300',
        Rejected: 'bg-gray-100 text-gray-700 border-gray-300',
        'No-Show': 'bg-rose-50 text-rose-700 border-rose-200',
        Disputed: 'bg-amber-100 text-amber-900 border-amber-400'
    }

    return (
        <div className='flex flex-col gap-6'>
            {/* Header */}
            <div>
                <h1 className='text-2xl font-bold text-gray-900'>Patient Appointments</h1>
                <p className='text-xs text-gray-500 mt-1'>
                    Manage your complete appointment schedule, update visit statuses and review patient medical notes.
                </p>
            </div>

            {/* Filter & Search Bar */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between'>
                <div className='relative w-full md:max-w-xs'>
                    <Search className='w-4 h-4 text-gray-400 absolute left-3 top-3' />
                    <input
                        type='text'
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value)
                            setPage(1)
                        }}
                        placeholder='Search patient by name...'
                        className='w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-emerald-600 focus:bg-white'
                    />
                </div>

                <div className='flex items-center gap-2 w-full md:w-auto'>
                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value)
                            setPage(1)
                        }}
                        className='py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-emerald-600'
                    >
                        <option value=''>All Statuses</option>
                        <option value='Upcoming'>Upcoming</option>
                        <option value='Confirmed'>Confirmed</option>
                        <option value='Awaiting Attendance Confirmation'>Awaiting Attendance Confirmation</option>
                        <option value='Checked In'>Checked In</option>
                        <option value='In Progress'>In Progress</option>
                        <option value='Completed'>Completed</option>
                        <option value='Patient No-Show'>Patient No-Show</option>
                        <option value='Doctor/Clinic No-Show'>Doctor/Clinic Unavailable</option>
                        <option value='Cancelled'>Cancelled</option>
                        <option value='Disputed'>Disputed / Under Review</option>
                        <option value='Pending'>Pending</option>
                    </select>

                    <input
                        type='date'
                        value={dateFilter}
                        onChange={(e) => {
                            setDateFilter(e.target.value)
                            setPage(1)
                        }}
                        className='py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-emerald-600'
                    />

                    {(statusFilter || dateFilter || searchQuery) && (
                        <button
                            onClick={() => {
                                setStatusFilter('')
                                setDateFilter('')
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

            {/* Appointments Table */}
            <div className='bg-white border border-gray-200/90 rounded-2xl shadow-xs overflow-hidden'>
                <div className='overflow-x-auto'>
                    <table className='w-full text-left text-xs'>
                        <thead className='bg-slate-50 border-b border-gray-200/80 text-gray-500 font-bold uppercase tracking-wider text-[11px]'>
                            <tr>
                                <th className='py-3.5 px-4'>#</th>
                                <th className='py-3.5 px-4'>Patient</th>
                                <th className='py-3.5 px-4'>Date & Slot</th>
                                <th className='py-3.5 px-4'>Reason</th>
                                <th className='py-3.5 px-4'>Status</th>
                                <th className='py-3.5 px-4'>Payment</th>
                                <th className='py-3.5 px-4 text-right'>Action</th>
                            </tr>
                        </thead>

                        <tbody className='divide-y divide-gray-100'>
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className='py-12 text-center text-gray-400'>
                                        Loading appointments...
                                    </td>
                                </tr>
                            ) : appointments.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className='py-12 text-center text-gray-400'>
                                        No appointments found for the selected filter.
                                    </td>
                                </tr>
                            ) : (
                                appointments.map((appt, idx) => {
                                    const patient = appt.userId || {}
                                    return (
                                        <tr key={appt._id} className='hover:bg-slate-50/50 transition'>
                                            <td className='py-3.5 px-4 text-gray-400 font-medium'>
                                                {(page - 1) * 10 + idx + 1}
                                            </td>

                                            <td className='py-3.5 px-4'>
                                                <button
                                                    onClick={() => setSelectedPatient(patient)}
                                                    className='text-left font-bold text-gray-900 hover:text-emerald-700 transition flex items-center gap-1.5'
                                                >
                                                    {patient.name || 'Anonymous Patient'}
                                                </button>
                                                <div className='flex items-center gap-2 mt-0.5 flex-wrap'>
                                                    {appt.consultationType === 'online' ? (
                                                        <span className='inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded'>
                                                            <Video className='w-2.5 h-2.5 text-blue-600' /> Video
                                                        </span>
                                                    ) : (
                                                        <span className='inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded'>
                                                            <Building2 className='w-2.5 h-2.5 text-emerald-600' /> Clinic
                                                        </span>
                                                    )}
                                                    <span className='text-[10px] text-gray-400'>
                                                        {patient.phone || patient.email || 'No contact'}
                                                    </span>
                                                </div>
                                            </td>

                                            <td className='py-3.5 px-4'>
                                                <p className='font-semibold text-gray-800'>{appt.date}</p>
                                                <span className='text-[11px] text-emerald-700 font-medium'>
                                                    {appt.time}
                                                </span>
                                            </td>

                                            <td className='py-3.5 px-4 max-w-xs truncate text-gray-600'>
                                                {appt.reason || 'Routine consultation'}
                                            </td>

                                            <td className='py-3.5 px-4'>
                                                <span
                                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${
                                                        statusBadges[appt.status] || 'bg-gray-100 text-gray-700'
                                                    }`}
                                                >
                                                    {appt.status}
                                                </span>
                                            </td>

                                            <td className='py-3.5 px-4 font-semibold text-gray-800'>
                                                {appt.payAtClinic ? (
                                                    <span className='text-emerald-700 text-[11px] font-bold block'>
                                                        Pay at Clinic ({currencySymbol}{appt.amount})
                                                    </span>
                                                ) : appt.paymentStatus === 'Paid' ? (
                                                    <span className='text-emerald-600'>
                                                        Paid ({currencySymbol}{appt.amount})
                                                    </span>
                                                ) : (
                                                    <span className='text-gray-400'>
                                                        Unpaid ({currencySymbol}{appt.amount})
                                                    </span>
                                                )}
                                            </td>

                                            <td className='py-3.5 px-4 text-right'>
                                                <div className='flex items-center justify-end gap-1.5 flex-wrap'>
                                                    {/* Video Call Join (Online consultations) */}
                                                    {appt.consultationType === 'online' && ['Upcoming', 'Pending', 'Confirmed', 'Checked In', 'In Progress', 'Awaiting Attendance Confirmation'].includes(appt.status) && (
                                                        <button
                                                            onClick={() => navigate(`/consultation/video/${appt._id}`)}
                                                            className='px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1 shadow-2xs'
                                                            title='Join Online Video Room'
                                                        >
                                                            <Video className='w-3 h-3' />
                                                            Join Video
                                                        </button>
                                                    )}

                                                    {/* Check-In (Offline Clinic Visits) */}
                                                    {appt.consultationType !== 'online' && ['Confirmed', 'Upcoming', 'Pending', 'Awaiting Attendance Confirmation'].includes(appt.status) && !appt.checkInTime && appt.status !== 'Checked In' && appt.status !== 'In Progress' && (
                                                        <button
                                                            onClick={() => handleCheckIn(appt._id)}
                                                            className='px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-primary text-xs font-semibold'
                                                            title='Mark Patient Checked In at Clinic'
                                                        >
                                                            Check In
                                                        </button>
                                                    )}

                                                    {/* Start Consultation */}
                                                    {['Confirmed', 'Checked In'].includes(appt.status) && appt.status !== 'In Progress' && (
                                                        <button
                                                            onClick={() => handleStartConsultation(appt._id)}
                                                            className='px-2.5 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold inline-flex items-center gap-1'
                                                            title='Start Consultation (In Progress)'
                                                        >
                                                            <Play className='w-3 h-3' />
                                                            Start
                                                        </button>
                                                    )}

                                                    {/* Mark Completed (Confirmation required) */}
                                                    {['Confirmed', 'Checked In', 'In Progress', 'Awaiting Attendance Confirmation'].includes(appt.status) && (
                                                        <button
                                                            onClick={() => setCompleteConfirmAppt(appt)}
                                                            className='px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 shadow-2xs'
                                                            title='Mark Consultation Completed (Requires Confirmation)'
                                                        >
                                                            <CheckCheck className='w-3.5 h-3.5' />
                                                            Complete
                                                        </button>
                                                    )}

                                                    {/* Mark Patient No-Show */}
                                                    {['Confirmed', 'Checked In', 'In Progress', 'Awaiting Attendance Confirmation', 'Pending', 'Upcoming'].includes(appt.status) && (
                                                        <button
                                                            onClick={() => {
                                                                setNoShowAppt(appt)
                                                                setNoShowReason('')
                                                            }}
                                                            className='px-2 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1'
                                                            title='Mark Patient as No-Show'
                                                        >
                                                            <UserX className='w-3 h-3' />
                                                            No-Show
                                                        </button>
                                                    )}

                                                    {/* Mark Doctor/Clinic Unavailable */}
                                                    {['Confirmed', 'Awaiting Attendance Confirmation', 'Pending', 'Upcoming'].includes(appt.status) && (
                                                        <button
                                                            onClick={() => {
                                                                setClinicUnavailableAppt(appt)
                                                                setUnavailableReason('')
                                                            }}
                                                            className='px-2 py-1.5 rounded-lg border border-orange-200 text-orange-700 hover:bg-orange-50 text-xs font-semibold inline-flex items-center gap-1'
                                                            title='Mark Doctor / Clinic Unavailable'
                                                        >
                                                            <Building2 className='w-3 h-3' />
                                                            Unavailable
                                                        </button>
                                                    )}

                                                    {/* Prescription Rx */}
                                                    {['Confirmed', 'Checked In', 'In Progress', 'Completed'].includes(appt.status) && (
                                                        <button
                                                            onClick={() => openPrescriptionModal(appt)}
                                                            className='px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 border border-emerald-200'
                                                            title='Issue Digital Prescription'
                                                        >
                                                            <FileText className='w-3 h-3 text-emerald-600' />
                                                            Rx
                                                        </button>
                                                    )}

                                                    {/* Reschedule */}
                                                    {['Pending', 'Upcoming', 'Confirmed'].includes(appt.status) && (
                                                        <button
                                                            onClick={() => openRescheduleModal(appt)}
                                                            className='px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-gray-700 text-xs font-semibold transition'
                                                        >
                                                            Reschedule
                                                        </button>
                                                    )}

                                                    {/* Audit History */}
                                                    <button
                                                        onClick={() => setHistoryModalAppt(appt)}
                                                        className='p-1.5 rounded-lg border border-gray-200 hover:bg-gray-100 text-gray-500'
                                                        title='View Status History & Audit Log'
                                                    >
                                                        <History className='w-3.5 h-3.5' />
                                                    </button>

                                                    <button
                                                        onClick={() => openStatusModal(appt, appt.status)}
                                                        className='px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-gray-700 text-xs font-semibold transition'
                                                    >
                                                        Status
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

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className='p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600'>
                        <span>Total: {totalAppointments} appointments</span>
                        <div className='flex items-center gap-2'>
                            <button
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                                className='p-1.5 rounded-lg border border-gray-200 disabled:opacity-40'
                            >
                                <ChevronLeft className='w-4 h-4' />
                            </button>
                            <span className='font-bold text-gray-800'>
                                Page {page} of {totalPages}
                            </span>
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

            {/* Manage Status Modal */}
            {statusModalAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form
                        onSubmit={handleStatusSubmit}
                        className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200'
                    >
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div>
                                <h3 className='text-base font-bold text-gray-900'>Update Appointment Status</h3>
                                <p className='text-xs text-gray-500'>
                                    Patient: {statusModalAppt.userId?.name || 'Patient'}
                                </p>
                            </div>
                            <button
                                type='button'
                                onClick={() => setStatusModalAppt(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 flex flex-col gap-3 text-xs'>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>New Status</label>
                                <select
                                    value={selectedNewStatus}
                                    onChange={(e) => setSelectedNewStatus(e.target.value)}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600 text-gray-800'
                                >
                                    <option value='Confirmed'>Confirmed (Accept request)</option>
                                    <option value='Rejected'>Rejected (Cannot accept)</option>
                                    <option value='Completed'>Completed (Consultation finished)</option>
                                    <option value='Cancelled'>Cancelled (Doctor cancelled)</option>
                                    <option value='No-Show'>No-Show (Patient missed appointment)</option>
                                </select>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>
                                    Doctor Note / Reason (Optional)
                                </label>
                                <textarea
                                    value={statusNote}
                                    onChange={(e) => setStatusNote(e.target.value)}
                                    placeholder='Add note visible to patient in appointment history...'
                                    maxLength={300}
                                    rows={3}
                                    className='w-full border border-gray-300 rounded-xl p-3 outline-none focus:border-emerald-600 resize-none'
                                ></textarea>
                            </div>
                        </div>

                        <div className='mt-5 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setStatusModalAppt(null)}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={updatingStatus}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50'
                            >
                                {updatingStatus ? 'Updating...' : 'Save Status'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Patient Profile Modal */}
            {selectedPatient && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-200'>
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <h3 className='text-sm font-bold text-gray-900'>Patient Details</h3>
                            <button
                                onClick={() => setSelectedPatient(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-4 h-4' />
                            </button>
                        </div>

                        <div className='mt-4 flex flex-col items-center text-center'>
                            <div className='w-16 h-16 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-primary font-bold text-xl mb-2'>
                                {selectedPatient.name ? selectedPatient.name.charAt(0) : 'P'}
                            </div>
                            <h4 className='font-bold text-gray-900 text-base'>{selectedPatient.name}</h4>
                            <p className='text-xs text-gray-500'>{selectedPatient.email}</p>
                        </div>

                        <div className='mt-4 pt-3 border-t border-gray-100 flex flex-col gap-2 text-xs text-gray-700'>
                            <div className='flex justify-between py-1'>
                                <span className='text-gray-400'>Phone</span>
                                <span className='font-semibold'>{selectedPatient.phone || 'Not provided'}</span>
                            </div>
                            <div className='flex justify-between py-1'>
                                <span className='text-gray-400'>Gender</span>
                                <span className='font-semibold'>{selectedPatient.gender || 'Not specified'}</span>
                            </div>
                            <div className='flex justify-between py-1'>
                                <span className='text-gray-400'>Date of Birth</span>
                                <span className='font-semibold'>{selectedPatient.dob || 'Not specified'}</span>
                            </div>
                        </div>

                        <button
                            onClick={() => setSelectedPatient(null)}
                            className='mt-5 w-full bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold py-2.5 rounded-xl transition'
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
            {/* Reschedule Modal */}
            {rescheduleModalAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form
                        onSubmit={handleRescheduleSubmit}
                        className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200'
                    >
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div>
                                <h3 className='text-base font-bold text-gray-900'>Reschedule Appointment</h3>
                                <p className='text-xs text-gray-500'>
                                    Patient: {rescheduleModalAppt.userId?.name || 'Patient'}
                                </p>
                            </div>
                            <button
                                type='button'
                                onClick={() => setRescheduleModalAppt(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 flex flex-col gap-3 text-xs'>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>New Date</label>
                                <input
                                    type='date'
                                    value={rescheduleDate}
                                    min={new Date().toISOString().split('T')[0]}
                                    onChange={(e) => setRescheduleDate(e.target.value)}
                                    required
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Available Time Slots</label>
                                {loadingSlots ? (
                                    <p className='text-xs text-gray-400 py-3'>Loading slots...</p>
                                ) : rescheduleSlots.length === 0 ? (
                                    <p className='text-xs text-gray-500 py-3 bg-gray-50 rounded-xl text-center'>
                                        No slots available on this date.
                                    </p>
                                ) : (
                                    <div className='grid grid-cols-4 gap-2 max-h-40 overflow-y-auto p-1'>
                                        {rescheduleSlots.map((slot) => (
                                            <button
                                                key={slot.time}
                                                type='button'
                                                disabled={!slot.available}
                                                onClick={() => setRescheduleTime(slot.time)}
                                                className={`py-2 px-1 rounded-lg font-semibold transition ${
                                                    !slot.available
                                                        ? 'bg-gray-100 text-gray-300 line-through cursor-not-allowed'
                                                        : rescheduleTime === slot.time
                                                        ? 'bg-emerald-600 text-white'
                                                        : 'bg-gray-50 text-gray-700 hover:bg-emerald-50 border border-gray-200'
                                                }`}
                                            >
                                                {slot.time}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className='mt-5 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setRescheduleModalAppt(null)}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={rescheduling || !rescheduleTime}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50'
                            >
                                {rescheduling ? 'Saving...' : 'Confirm Reschedule'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
            {/* Confirmation Modal Before Marking Completed */}
            {completeConfirmAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-200'>
                        <div className='flex items-center gap-3 text-emerald-700 pb-3 border-b border-gray-100'>
                            <div className='p-2 rounded-xl bg-emerald-50'>
                                <CheckCheck className='w-6 h-6 text-emerald-600' />
                            </div>
                            <div>
                                <h3 className='text-base font-bold text-gray-900'>Confirm Consultation Completed</h3>
                                <p className='text-xs text-gray-500'>Attendance & Medical Record</p>
                            </div>
                        </div>

                        <div className='mt-4 text-xs text-gray-600 space-y-2 leading-relaxed'>
                            <p>
                                Are you sure you want to mark this consultation as officially <strong>Completed</strong>?
                            </p>
                            <div className='p-3 bg-gray-50 rounded-xl border border-gray-200 text-gray-700'>
                                <p><strong>Patient:</strong> {completeConfirmAppt.userId?.name || 'Patient'}</p>
                                <p><strong>Scheduled Slot:</strong> {completeConfirmAppt.date} at {completeConfirmAppt.time}</p>
                                <p><strong>Mode:</strong> {completeConfirmAppt.consultationType === 'online' ? 'Online Video' : 'Clinic Visit'}</p>
                            </div>
                            <p className='text-[11px] text-gray-500'>
                                This action will record your attendance, conclude the active consultation queue, and update the patient dashboard.
                            </p>
                        </div>

                        <div className='mt-6 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setCompleteConfirmAppt(null)}
                                className='px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='button'
                                onClick={handleConfirmComplete}
                                disabled={actionSubmitting}
                                className='px-5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50'
                            >
                                {actionSubmitting ? 'Confirming...' : 'Yes, Mark Completed'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Mark Patient No-Show Modal */}
            {noShowAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form onSubmit={handleNoShowSubmit} className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-200'>
                        <div className='flex items-center gap-3 text-rose-700 pb-3 border-b border-gray-100'>
                            <div className='p-2 rounded-xl bg-rose-50'>
                                <UserX className='w-6 h-6 text-rose-600' />
                            </div>
                            <div>
                                <h3 className='text-base font-bold text-gray-900'>Mark Patient as No-Show</h3>
                                <p className='text-xs text-gray-500'>Patient did not attend consultation</p>
                            </div>
                        </div>

                        <div className='mt-4 text-xs text-gray-600 space-y-3'>
                            <div className='p-3 bg-gray-50 rounded-xl border border-gray-200 text-gray-700'>
                                <p><strong>Patient:</strong> {noShowAppt.userId?.name || 'Patient'}</p>
                                <p><strong>Scheduled Slot:</strong> {noShowAppt.date} at {noShowAppt.time}</p>
                                {noShowAppt.consultationType === 'online' && (
                                    <p className='mt-1 text-blue-700'>
                                        {noShowAppt.patientJoinedAt ? '⚠️ Patient entered the video room at some point.' : 'ℹ️ Patient did not join the video session.'}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Reason / Note (Optional)</label>
                                <textarea
                                    rows={3}
                                    value={noShowReason}
                                    onChange={(e) => setNoShowReason(e.target.value)}
                                    placeholder='e.g., Patient did not answer calls, not present at clinic after 20 mins grace period'
                                    className='w-full border border-gray-300 rounded-xl p-2.5 outline-none focus:border-rose-500 text-xs resize-none'
                                />
                            </div>
                        </div>

                        <div className='mt-6 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setNoShowAppt(null)}
                                className='px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={actionSubmitting}
                                className='px-5 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-xs disabled:opacity-50'
                            >
                                {actionSubmitting ? 'Marking...' : 'Mark Patient No-Show'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Mark Doctor/Clinic Unavailable Modal */}
            {clinicUnavailableAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form onSubmit={handleDoctorUnavailableSubmit} className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-200'>
                        <div className='flex items-center gap-3 text-orange-700 pb-3 border-b border-gray-100'>
                            <div className='p-2 rounded-xl bg-orange-50'>
                                <Building2 className='w-6 h-6 text-orange-600' />
                            </div>
                            <div>
                                <h3 className='text-base font-bold text-gray-900'>Doctor / Clinic Unavailable</h3>
                                <p className='text-xs text-gray-500'>Flag doctor no-show or clinic emergency</p>
                            </div>
                        </div>

                        <div className='mt-4 text-xs text-gray-600 space-y-3'>
                            <div className='p-3 bg-orange-50 rounded-xl border border-orange-200 text-orange-950'>
                                <p><strong>Patient:</strong> {clinicUnavailableAppt.userId?.name || 'Patient'}</p>
                                <p><strong>Slot:</strong> {clinicUnavailableAppt.date} at {clinicUnavailableAppt.time}</p>
                                <p className='mt-1 text-[11px] text-orange-800 leading-relaxed'>
                                    Marking this status will notify the patient immediately and flag paid appointments for administrative refund processing or rescheduling.
                                </p>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Reason for Unavailability *</label>
                                <textarea
                                    rows={3}
                                    value={unavailableReason}
                                    onChange={(e) => setUnavailableReason(e.target.value)}
                                    required
                                    placeholder='e.g., Medical emergency at hospital, power outage at clinic'
                                    className='w-full border border-gray-300 rounded-xl p-2.5 outline-none focus:border-orange-500 text-xs resize-none'
                                />
                            </div>
                        </div>

                        <div className='mt-6 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setClinicUnavailableAppt(null)}
                                className='px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={actionSubmitting}
                                className='px-5 py-2 rounded-xl text-xs font-semibold bg-orange-600 hover:bg-orange-700 text-white shadow-xs disabled:opacity-50'
                            >
                                {actionSubmitting ? 'Submitting...' : 'Confirm Unavailability'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Appointment Status History & Audit Log Modal */}
            {historyModalAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-200'>
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div className='flex items-center gap-2.5'>
                                <History className='w-5 h-5 text-primary' />
                                <div>
                                    <h3 className='text-base font-bold text-gray-900'>Appointment Status & Audit Trail</h3>
                                    <p className='text-xs text-gray-500'>
                                        Patient: {historyModalAppt.userId?.name} • {historyModalAppt.date}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setHistoryModalAppt(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 space-y-3'>
                            {(!historyModalAppt.statusHistory || historyModalAppt.statusHistory.length === 0) ? (
                                <div className='py-8 text-center text-xs text-gray-400'>
                                    No status changes recorded for this appointment.
                                </div>
                            ) : (
                                <div className='space-y-3'>
                                    {historyModalAppt.statusHistory.map((item, idx) => (
                                        <div key={idx} className='p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs'>
                                            <div className='flex items-center justify-between font-semibold'>
                                                <span className='text-primary'>
                                                    {item.previousStatus ? `${item.previousStatus} ➔ ` : ''}{item.newStatus}
                                                </span>
                                                <span className='text-[10px] text-gray-400'>
                                                    {new Date(item.changedAt).toLocaleString()}
                                                </span>
                                            </div>
                                            <div className='mt-1 text-[11px] text-gray-600 flex items-center justify-between'>
                                                <span>Changed by: <strong>{item.changedBy?.name || item.changedBy?.role || 'System'}</strong> ({item.changedBy?.role})</span>
                                                {item.attendanceEvent && <span className='text-gray-400 text-[10px] uppercase font-mono'>{item.attendanceEvent}</span>}
                                            </div>
                                            {item.reason && (
                                                <p className='mt-1.5 text-[11px] text-gray-700 bg-white p-2 rounded-lg border border-gray-100'>
                                                    <strong>Reason:</strong> {item.reason}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className='mt-5 pt-3 border-t border-gray-100 flex justify-end'>
                            <button
                                onClick={() => setHistoryModalAppt(null)}
                                className='px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {prescriptionModalAppt && (
                <div className='fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto'>
                    <form
                        onSubmit={handleSavePrescription}
                        className='bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 my-8 max-h-[90vh] overflow-y-auto'
                    >
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div>
                                <h3 className='text-base font-bold text-gray-900'>Issue Digital Prescription</h3>
                                <p className='text-xs text-gray-500'>
                                    Patient: <span className='font-semibold text-emerald-700'>{prescriptionModalAppt.userId?.name || 'Patient'}</span> • {prescriptionModalAppt.date}
                                </p>
                            </div>
                            <button
                                type='button'
                                onClick={() => setPrescriptionModalAppt(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 space-y-4 text-xs'>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Clinical Diagnosis *</label>
                                <input
                                    type='text'
                                    value={prescriptionForm.diagnosis}
                                    onChange={(e) => setPrescriptionForm({ ...prescriptionForm, diagnosis: e.target.value })}
                                    required
                                    placeholder='e.g., Acute Pharyngitis, Migraine with aura'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600'
                                />
                            </div>

                            {/* Medicines List */}
                            <div>
                                <div className='flex items-center justify-between mb-2'>
                                    <label className='font-semibold text-gray-700'>Prescribed Medicines</label>
                                    <button
                                        type='button'
                                        onClick={handleAddMedicine}
                                        className='text-emerald-700 hover:text-emerald-800 font-semibold text-[11px]'
                                    >
                                        + Add Medicine
                                    </button>
                                </div>

                                <div className='space-y-2'>
                                    {prescriptionForm.medicines.map((med, idx) => (
                                        <div key={idx} className='grid grid-cols-2 sm:grid-cols-5 gap-2 bg-gray-50 p-2.5 rounded-xl border border-gray-200'>
                                            <input
                                                type='text'
                                                placeholder='Name (Amoxicillin)'
                                                value={med.name}
                                                onChange={(e) => handleMedicineChange(idx, 'name', e.target.value)}
                                                className='border border-gray-300 rounded-lg px-2 py-1 outline-none text-gray-800 bg-white'
                                            />
                                            <input
                                                type='text'
                                                placeholder='Dosage (500mg)'
                                                value={med.dosage}
                                                onChange={(e) => handleMedicineChange(idx, 'dosage', e.target.value)}
                                                className='border border-gray-300 rounded-lg px-2 py-1 outline-none text-gray-800 bg-white'
                                            />
                                            <input
                                                type='text'
                                                placeholder='Freq (1-0-1)'
                                                value={med.frequency}
                                                onChange={(e) => handleMedicineChange(idx, 'frequency', e.target.value)}
                                                className='border border-gray-300 rounded-lg px-2 py-1 outline-none text-gray-800 bg-white'
                                            />
                                            <input
                                                type='text'
                                                placeholder='Dur (5 Days)'
                                                value={med.duration}
                                                onChange={(e) => handleMedicineChange(idx, 'duration', e.target.value)}
                                                className='border border-gray-300 rounded-lg px-2 py-1 outline-none text-gray-800 bg-white'
                                            />
                                            <input
                                                type='text'
                                                placeholder='Instructions'
                                                value={med.instructions}
                                                onChange={(e) => handleMedicineChange(idx, 'instructions', e.target.value)}
                                                className='border border-gray-300 rounded-lg px-2 py-1 outline-none text-gray-800 bg-white'
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Recommended Clinical Tests (Comma-separated)</label>
                                <input
                                    type='text'
                                    value={prescriptionForm.testsRecommended}
                                    onChange={(e) => setPrescriptionForm({ ...prescriptionForm, testsRecommended: e.target.value })}
                                    placeholder='e.g., Complete Blood Count, Liver Function Test'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Advice & Lifestyle Precautions</label>
                                <textarea
                                    value={prescriptionForm.advice}
                                    onChange={(e) => setPrescriptionForm({ ...prescriptionForm, advice: e.target.value })}
                                    rows={2}
                                    placeholder='e.g., Drink warm fluids, avoid heavy lifting, follow up after 5 days if fever persists'
                                    className='w-full border border-gray-300 rounded-xl p-2.5 outline-none focus:border-emerald-600 resize-none'
                                />
                            </div>
                        </div>

                        <div className='mt-5 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setPrescriptionModalAppt(null)}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={savingPrescription}
                                className='px-6 py-2 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50'
                            >
                                {savingPrescription ? 'Saving...' : 'Issue Prescription'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    )
}

export default DoctorAppointments
