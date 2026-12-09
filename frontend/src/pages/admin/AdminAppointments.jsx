import React, { useContext, useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { toast } from 'react-toastify'
import {
    Search,
    Filter,
    ChevronLeft,
    ChevronRight,
    X,
    Video,
    Building2,
    AlertCircle,
    AlertTriangle,
    History,
    CheckCheck,
    BarChart2,
    FileText
} from 'lucide-react'

const AdminAppointments = () => {
    const { backendUrl, aToken, currencySymbol } = useContext(AppContext)

    const [appointments, setAppointments] = useState([])
    const [loading, setLoading] = useState(true)
    const [statusFilter, setStatusFilter] = useState('')
    const [dateFilter, setDateFilter] = useState('')
    const [searchQuery, setSearchQuery] = useState('')
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [totalAppointments, setTotalAppointments] = useState(0)

    // Quick filter tab
    const [quickTab, setQuickTab] = useState('all')

    // Cancel & Refund Modals
    const [cancelModalAppt, setCancelModalAppt] = useState(null)
    const [cancelReason, setCancelReason] = useState('')
    const [cancelling, setCancelling] = useState(false)
    const [refundingId, setRefundingId] = useState(null)
    const [refundConfirmAppt, setRefundConfirmAppt] = useState(null)

    // Dispute Resolution Modal State
    const [disputeModalAppt, setDisputeModalAppt] = useState(null)
    const [disputeResolution, setDisputeResolution] = useState('Completed')
    const [disputeAuditReason, setDisputeAuditReason] = useState('')
    const [isResolving, setIsResolving] = useState(false)

    // Status Correction Modal State
    const [statusModalAppt, setStatusModalAppt] = useState(null)
    const [newStatus, setNewStatus] = useState('Confirmed')
    const [statusAuditReason, setStatusAuditReason] = useState('')
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

    // Status History & Audit Log Modal
    const [historyModalAppt, setHistoryModalAppt] = useState(null)

    // Doctor Attendance Metrics Modal State
    const [showMetricsModal, setShowMetricsModal] = useState(false)
    const [metricsData, setMetricsData] = useState([])
    const [loadingMetrics, setLoadingMetrics] = useState(false)

    const fetchAdminAppointments = useCallback(async () => {
        if (!aToken) return
        setLoading(true)
        try {
            const params = new URLSearchParams()
            params.set('page', page)
            if (dateFilter) params.set('date', dateFilter)
            if (searchQuery) params.set('search', searchQuery.trim())

            if (quickTab === 'awaiting') {
                params.set('status', 'Awaiting Attendance Confirmation')
            } else if (quickTab === 'disputed') {
                params.set('disputed', 'true')
            } else if (quickTab === 'noshow') {
                params.set('status', 'Patient No-Show')
            } else if (quickTab === 'completed') {
                params.set('status', 'Completed')
            } else if (statusFilter) {
                params.set('status', statusFilter)
            }

            const { data } = await axios.get(
                `${backendUrl}/api/admin/appointments?${params.toString()}`,
                { headers: { token: aToken } }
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
            toast.error(error.response?.data?.message || 'Failed to load appointments')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, aToken, page, statusFilter, dateFilter, searchQuery, quickTab])

    useEffect(() => {
        fetchAdminAppointments()
    }, [fetchAdminAppointments])

    // Fetch Doctor Attendance Metrics
    const fetchDoctorMetrics = async () => {
        setLoadingMetrics(true)
        setShowMetricsModal(true)
        try {
            const { data } = await axios.get(
                `${backendUrl}/api/admin/appointments/monitoring/doctor-metrics`,
                { headers: { token: aToken } }
            )
            if (data.success) {
                setMetricsData(data.metrics || [])
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Doctor metrics error:', error)
            toast.error(error.response?.data?.message || 'Failed to load doctor metrics')
        } finally {
            setLoadingMetrics(false)
        }
    }

    // Resolve Dispute Submission
    const handleResolveDisputeSubmit = async (e) => {
        e.preventDefault()
        if (!disputeModalAppt) return

        if (!disputeAuditReason || disputeAuditReason.trim().length < 5) {
            return toast.warn('Please provide a detailed audit reason (at least 5 characters).')
        }

        setIsResolving(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/appointments/${disputeModalAppt._id}/resolve-dispute`,
                {
                    resolution: disputeResolution,
                    auditReason: disputeAuditReason.trim()
                },
                { headers: { token: aToken } }
            )

            if (data.success) {
                toast.success(data.message || 'Dispute successfully resolved')
                setDisputeModalAppt(null)
                setDisputeAuditReason('')
                fetchAdminAppointments()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Resolve dispute error:', error)
            toast.error(error.response?.data?.message || 'Failed to resolve dispute')
        } finally {
            setIsResolving(false)
        }
    }

    // Correct Status Submission
    const handleStatusCorrectionSubmit = async (e) => {
        e.preventDefault()
        if (!statusModalAppt) return

        if (!statusAuditReason || statusAuditReason.trim().length < 5) {
            return toast.warn('A mandatory audit reason (at least 5 characters) is required.')
        }

        setIsUpdatingStatus(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/appointments/${statusModalAppt._id}/status`,
                {
                    status: newStatus,
                    auditReason: statusAuditReason.trim()
                },
                { headers: { token: aToken } }
            )

            if (data.success) {
                toast.success(data.message || 'Appointment status corrected')
                setStatusModalAppt(null)
                setStatusAuditReason('')
                fetchAdminAppointments()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Status correction error:', error)
            toast.error(error.response?.data?.message || 'Failed to update status')
        } finally {
            setIsUpdatingStatus(false)
        }
    }

    // Cancel by Admin
    const handleCancelSubmit = async (e) => {
        e.preventDefault()
        if (!cancelModalAppt) return
        setCancelling(true)

        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/appointments/${cancelModalAppt._id}/cancel`,
                { note: cancelReason.trim() },
                { headers: { token: aToken } }
            )

            if (data.success) {
                toast.success('Appointment cancelled by administrator')
                setCancelModalAppt(null)
                fetchAdminAppointments()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Admin cancel error:', error)
            toast.error(error.response?.data?.message || 'Failed to cancel appointment')
        } finally {
            setCancelling(false)
        }
    }

    // Process Refund
    const handleProcessRefund = async (appointmentId) => {
        setRefundingId(appointmentId)

        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/appointments/${appointmentId}/refund`,
                {},
                { headers: { token: aToken } }
            )

            if (data.success) {
                toast.success('Refund marked as completed')
                setRefundConfirmAppt(null)
                fetchAdminAppointments()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Refund error:', error)
            toast.error(error.response?.data?.message || 'Failed to process refund')
        } finally {
            setRefundingId(null)
        }
    }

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
            <div className='flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                <div>
                    <h1 className='text-2xl font-bold text-gray-900'>System Appointments Master</h1>
                    <p className='text-xs text-gray-500 mt-1'>
                        Total Appointments: <strong>{totalAppointments}</strong> • Real-time attendance tracking, dispute resolution, and audit logs.
                    </p>
                </div>
                <button
                    onClick={fetchDoctorMetrics}
                    className='px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold inline-flex items-center gap-1.5 transition border border-purple-200 shadow-2xs'
                >
                    <BarChart2 className='w-4 h-4 text-purple-600' />
                    Doctor Attendance Metrics
                </button>
            </div>

            {/* Quick Status Tabs */}
            <div className='flex items-center gap-2 overflow-x-auto pb-1 text-xs'>
                {[
                    { id: 'all', label: 'All Appointments' },
                    { id: 'awaiting', label: 'Awaiting Confirmation' },
                    { id: 'disputed', label: 'Disputed / Complaints' },
                    { id: 'noshow', label: 'Patient No-Shows' },
                    { id: 'completed', label: 'Completed' }
                ].map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => {
                            setQuickTab(tab.id)
                            setPage(1)
                        }}
                        className={`px-3.5 py-2 rounded-xl font-medium whitespace-nowrap transition ${
                            quickTab === tab.id
                                ? 'bg-primary text-white shadow-xs font-semibold'
                                : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Filter Bar */}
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
                        placeholder='Search patient or doctor name...'
                        className='w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-purple-600 focus:bg-white'
                    />
                </div>

                <div className='flex items-center gap-2 w-full md:w-auto flex-wrap'>
                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value)
                            setQuickTab('all')
                            setPage(1)
                        }}
                        className='py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-purple-600'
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
                        className='py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-purple-600'
                    />

                    {(statusFilter || dateFilter || searchQuery || quickTab !== 'all') && (
                        <button
                            onClick={() => {
                                setStatusFilter('')
                                setDateFilter('')
                                setSearchQuery('')
                                setQuickTab('all')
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
                        <thead className='bg-slate-50 border-b border-gray-200/80 text-gray-500 font-bold uppercase tracking-wider text-[10px]'>
                            <tr>
                                <th className='py-3.5 px-4'>Patient</th>
                                <th className='py-3.5 px-4'>Doctor & Speciality</th>
                                <th className='py-3.5 px-4'>Date & Time</th>
                                <th className='py-3.5 px-4'>Amount</th>
                                <th className='py-3.5 px-4'>Payment Status</th>
                                <th className='py-3.5 px-4'>Status</th>
                                <th className='py-3.5 px-4 text-right'>Actions</th>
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
                                        No appointments found.
                                    </td>
                                </tr>
                            ) : (
                                appointments.map((appt) => {
                                    const patient = appt.userId || {}
                                    const doctor = appt.doctorId || {}
                                    const isCancelled = appt.status === 'Cancelled'
                                    const isPaid = appt.paymentStatus === 'Paid'
                                    const isRefundPending = appt.paymentStatus === 'Refund pending'

                                    return (
                                        <tr key={appt._id} className='hover:bg-slate-50/50 transition'>
                                            <td className='py-3.5 px-4'>
                                                <p className='font-bold text-gray-900'>{patient.name || 'Anonymous'}</p>
                                                <div className='flex items-center gap-1.5 mt-0.5'>
                                                    {appt.consultationType === 'online' ? (
                                                        <span className='inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded'>
                                                            <Video className='w-2.5 h-2.5 text-blue-600' /> Video
                                                        </span>
                                                    ) : (
                                                        <span className='inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded'>
                                                            <Building2 className='w-2.5 h-2.5 text-emerald-600' /> Clinic
                                                        </span>
                                                    )}
                                                    <span className='text-[10px] text-gray-400'>
                                                        {patient.email || patient.phone}
                                                    </span>
                                                </div>
                                            </td>

                                            <td className='py-3.5 px-4'>
                                                <p className='font-bold text-gray-900'>{doctor.name || 'Doctor'}</p>
                                                <span className='text-[10px] text-gray-400 block'>
                                                    {doctor.speciality}
                                                </span>
                                            </td>

                                            <td className='py-3.5 px-4'>
                                                <p className='font-semibold text-gray-800'>{appt.date}</p>
                                                <span className='text-[11px] text-purple-700 font-medium'>
                                                    {appt.time}
                                                </span>
                                            </td>

                                            <td className='py-3.5 px-4 font-bold text-gray-900'>
                                                {currencySymbol}{appt.amount}
                                            </td>

                                            <td className='py-3.5 px-4'>
                                                {isPaid ? (
                                                    <span className='text-emerald-700 font-semibold'>
                                                        Paid
                                                    </span>
                                                ) : isRefundPending ? (
                                                    <span className='text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded-md'>
                                                        Refund Pending
                                                    </span>
                                                ) : appt.paymentStatus === 'Refunded' ? (
                                                    <span className='text-purple-700 font-semibold'>
                                                        Refunded
                                                    </span>
                                                ) : (
                                                    <span className='text-gray-400'>Unpaid</span>
                                                )}
                                            </td>

                                            <td className='py-3.5 px-4'>
                                                <span
                                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${statusBadges[appt.status] || 'bg-gray-100 text-gray-700'
                                                        }`}
                                                >
                                                    {appt.status}
                                                </span>
                                                {appt.dispute?.isDisputed && appt.dispute?.resolutionStatus === 'pending' && (
                                                    <div className='mt-1 text-[10px] text-amber-900 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 flex items-center gap-1'>
                                                        <AlertTriangle className='w-2.5 h-2.5 text-amber-600 shrink-0' />
                                                        <span>Dispute Pending</span>
                                                    </div>
                                                )}
                                            </td>

                                            <td className='py-3.5 px-4 text-right'>
                                                <div className='flex items-center justify-end gap-1.5 flex-wrap'>
                                                    {/* Resolve Dispute if raised */}
                                                    {appt.dispute?.isDisputed && appt.dispute?.resolutionStatus === 'pending' && (
                                                        <button
                                                            onClick={() => {
                                                                setDisputeModalAppt(appt)
                                                                setDisputeResolution('Completed')
                                                                setDisputeAuditReason('')
                                                            }}
                                                            className='px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1 shadow-2xs'
                                                            title='Resolve Patient Attendance Dispute'
                                                        >
                                                            <AlertCircle className='w-3 h-3' />
                                                            Resolve
                                                        </button>
                                                    )}

                                                    {/* Audit History */}
                                                    <button
                                                        onClick={() => setHistoryModalAppt(appt)}
                                                        className='p-1.5 rounded-lg border border-gray-200 hover:bg-gray-100 text-gray-600'
                                                        title='View Full Status History & Audit Log'
                                                    >
                                                        <History className='w-3.5 h-3.5' />
                                                    </button>

                                                    {/* Correct Status */}
                                                    <button
                                                        onClick={() => {
                                                            setStatusModalAppt(appt)
                                                            setNewStatus(appt.status)
                                                            setStatusAuditReason('')
                                                        }}
                                                        className='px-2 py-1 rounded-lg border border-purple-200 hover:bg-purple-50 text-purple-700 text-xs font-semibold'
                                                        title='Correct Status with Audit Reason'
                                                    >
                                                        Status
                                                    </button>

                                                    {/* Process Refund if pending */}
                                                    {isRefundPending && (
                                                        <button
                                                            onClick={() => setRefundConfirmAppt(appt)}
                                                            disabled={refundingId === appt._id}
                                                            className='px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold'
                                                        >
                                                            Refund
                                                        </button>
                                                    )}

                                                    {/* Cancel by admin */}
                                                    {!isCancelled && appt.status !== 'Completed' && (
                                                        <button
                                                            onClick={() => {
                                                                setCancelModalAppt(appt)
                                                                setCancelReason('')
                                                            }}
                                                            className='px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold'
                                                        >
                                                            Cancel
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

                {/* Pagination */}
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

            {/* Cancel Modal */}
            {cancelModalAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form
                        onSubmit={handleCancelSubmit}
                        className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200'
                    >
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <h3 className='text-base font-bold text-gray-900'>Cancel Appointment (Admin)</h3>
                            <button
                                type='button'
                                onClick={() => setCancelModalAppt(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 text-xs'>
                            <label className='block font-semibold text-gray-700 mb-1'>
                                Reason for Cancellation (Sent to both patient & doctor)
                            </label>
                            <textarea
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                placeholder='State the reason for administrative cancellation...'
                                rows={3}
                                required
                                className='w-full border border-gray-300 rounded-xl p-3 outline-none focus:border-purple-600 resize-none'
                            ></textarea>
                        </div>

                        <div className='mt-5 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setCancelModalAppt(null)}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Dismiss
                            </button>
                            <button
                                type='submit'
                                disabled={cancelling}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-xs disabled:opacity-50'
                            >
                                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Dispute Resolution Modal */}
            {disputeModalAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form onSubmit={handleResolveDisputeSubmit} className='bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-200'>
                        <div className='flex items-center gap-3 text-amber-700 pb-3 border-b border-gray-100'>
                            <div className='p-2 rounded-xl bg-amber-50'>
                                <AlertTriangle className='w-6 h-6 text-amber-600' />
                            </div>
                            <div>
                                <h3 className='text-base font-bold text-gray-900'>Resolve Attendance Dispute</h3>
                                <p className='text-xs text-gray-500'>
                                    Ticket #{String(disputeModalAppt._id).slice(-6).toUpperCase()} • Patient vs Clinic Attendance
                                </p>
                            </div>
                        </div>

                        <div className='mt-4 text-xs space-y-3 text-gray-700'>
                            <div className='p-3 bg-amber-50/80 rounded-xl border border-amber-200'>
                                <p className='font-bold text-amber-950'>Reported by Patient:</p>
                                <p className='mt-1 text-gray-800'>
                                    <strong>Issue:</strong> {disputeModalAppt.dispute?.issueType || 'Attendance Disputed'}
                                </p>
                                {disputeModalAppt.dispute?.patientComment && (
                                    <p className='mt-1 text-gray-700 bg-white p-2 rounded-lg border border-amber-100'>
                                        "{disputeModalAppt.dispute.patientComment}"
                                    </p>
                                )}
                                <div className='mt-2 flex items-center justify-between text-[11px] text-gray-500'>
                                    <span>Patient: {disputeModalAppt.userId?.name}</span>
                                    <span>Doctor: {disputeModalAppt.doctorId?.name}</span>
                                </div>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Official Resolution Decision *</label>
                                <select
                                    value={disputeResolution}
                                    onChange={(e) => setDisputeResolution(e.target.value)}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-amber-500 font-medium'
                                >
                                    <option value='Completed'>Completed (Patient attended; verified by clinic notes)</option>
                                    <option value='Patient No-Show'>Patient No-Show (Confirmed patient did not attend)</option>
                                    <option value='Doctor/Clinic No-Show'>Doctor/Clinic Unavailable (Initiate full patient refund)</option>
                                    <option value='Cancelled'>Cancelled (Cancel and issue refund if paid)</option>
                                </select>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Audit Reason / Evidence Summary *</label>
                                <textarea
                                    rows={3}
                                    value={disputeAuditReason}
                                    onChange={(e) => setDisputeAuditReason(e.target.value)}
                                    required
                                    placeholder='Specify evidence verified (e.g. clinic sign-in sheet, CCTV, doctor call logs, WebRTC records)...'
                                    className='w-full border border-gray-300 rounded-xl p-2.5 outline-none focus:border-amber-500 resize-none text-xs'
                                />
                            </div>
                        </div>

                        <div className='mt-6 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setDisputeModalAppt(null)}
                                className='px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={isResolving}
                                className='px-5 py-2 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs disabled:opacity-50'
                            >
                                {isResolving ? 'Resolving...' : 'Confirm Resolution'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Status Correction Modal */}
            {statusModalAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <form onSubmit={handleStatusCorrectionSubmit} className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-200'>
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <h3 className='text-base font-bold text-gray-900'>Correct Appointment Status</h3>
                            <button
                                type='button'
                                onClick={() => setStatusModalAppt(null)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 text-xs space-y-3'>
                            <div className='p-3 bg-gray-50 rounded-xl border border-gray-200 text-gray-700'>
                                <p><strong>Patient:</strong> {statusModalAppt.userId?.name}</p>
                                <p><strong>Current Status:</strong> <span className='font-semibold text-purple-700'>{statusModalAppt.status}</span></p>
                                <p><strong>Date & Slot:</strong> {statusModalAppt.date} at {statusModalAppt.time}</p>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>New Status *</label>
                                <select
                                    value={newStatus}
                                    onChange={(e) => setNewStatus(e.target.value)}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                >
                                    <option value='Upcoming'>Upcoming</option>
                                    <option value='Confirmed'>Confirmed</option>
                                    <option value='Awaiting Attendance Confirmation'>Awaiting Attendance Confirmation</option>
                                    <option value='Checked In'>Checked In</option>
                                    <option value='In Progress'>In Progress</option>
                                    <option value='Completed'>Completed</option>
                                    <option value='Patient No-Show'>Patient No-Show</option>
                                    <option value='Doctor/Clinic No-Show'>Doctor/Clinic Unavailable</option>
                                    <option value='Cancelled'>Cancelled</option>
                                    <option value='Disputed'>Disputed</option>
                                </select>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Mandatory Audit Reason *</label>
                                <textarea
                                    rows={3}
                                    value={statusAuditReason}
                                    onChange={(e) => setStatusAuditReason(e.target.value)}
                                    required
                                    placeholder='Reason for administrative correction...'
                                    className='w-full border border-gray-300 rounded-xl p-2.5 outline-none focus:border-purple-600 resize-none text-xs'
                                />
                            </div>
                        </div>

                        <div className='mt-6 pt-3 border-t border-gray-100 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setStatusModalAppt(null)}
                                className='px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={isUpdatingStatus}
                                className='px-5 py-2 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white shadow-xs disabled:opacity-50'
                            >
                                {isUpdatingStatus ? 'Updating...' : 'Save Correction'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Status History & Audit Log Modal */}
            {historyModalAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-200'>
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div className='flex items-center gap-2.5'>
                                <History className='w-5 h-5 text-purple-600' />
                                <div>
                                    <h3 className='text-base font-bold text-gray-900'>Appointment Status & Audit Trail</h3>
                                    <p className='text-xs text-gray-500'>
                                        Patient: {historyModalAppt.userId?.name} • Doctor: {historyModalAppt.doctorId?.name}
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
                                    No status changes recorded for this appointment yet.
                                </div>
                            ) : (
                                <div className='space-y-3'>
                                    {historyModalAppt.statusHistory.map((item, idx) => (
                                        <div key={idx} className='p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs'>
                                            <div className='flex items-center justify-between font-semibold'>
                                                <span className='text-purple-700'>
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
                                                    <strong>Audit Note:</strong> {item.reason}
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

            {/* Doctor Attendance & Reliability Monitoring Modal */}
            {showMetricsModal && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-7 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-200'>
                        <div className='flex items-center justify-between pb-3 border-b border-gray-100'>
                            <div className='flex items-center gap-2'>
                                <BarChart2 className='w-5 h-5 text-purple-600' />
                                <div>
                                    <h3 className='text-base font-bold text-gray-900'>Doctor Attendance & Reliability Monitoring</h3>
                                    <p className='text-xs text-gray-500'>
                                        Track doctor no-show rates, unresolved appointments, and attendance disputes
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowMetricsModal(false)}
                                className='p-1 rounded-full hover:bg-gray-100 text-gray-400'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='mt-4 overflow-x-auto'>
                            {loadingMetrics ? (
                                <div className='py-12 text-center text-xs text-gray-400'>
                                    Loading attendance metrics...
                                </div>
                            ) : metricsData.length === 0 ? (
                                <div className='py-12 text-center text-xs text-gray-400'>
                                    No appointment attendance records found to analyze.
                                </div>
                            ) : (
                                <table className='w-full text-left text-xs'>
                                    <thead className='bg-slate-50 border-b border-gray-200 text-gray-500 font-bold uppercase text-[10px]'>
                                        <tr>
                                            <th className='py-2.5 px-3'>Doctor</th>
                                            <th className='py-2.5 px-3'>Total</th>
                                            <th className='py-2.5 px-3 text-emerald-700'>Completed</th>
                                            <th className='py-2.5 px-3 text-amber-700'>Awaiting</th>
                                            <th className='py-2.5 px-3 text-rose-700'>Doctor No-Show</th>
                                            <th className='py-2.5 px-3 text-purple-700'>Disputed</th>
                                        </tr>
                                    </thead>
                                    <tbody className='divide-y divide-gray-100'>
                                        {metricsData.map((row) => (
                                            <tr key={row.doctorId} className='hover:bg-slate-50/50'>
                                                <td className='py-2.5 px-3'>
                                                    <p className='font-bold text-gray-900'>{row.doctorName}</p>
                                                    <span className='text-[10px] text-gray-400'>{row.speciality}</span>
                                                </td>
                                                <td className='py-2.5 px-3 font-semibold text-gray-800'>{row.total}</td>
                                                <td className='py-2.5 px-3 text-emerald-700 font-semibold'>{row.completed}</td>
                                                <td className='py-2.5 px-3 text-amber-700 font-semibold'>{row.awaitingConfirmation}</td>
                                                <td className='py-2.5 px-3 text-rose-700 font-bold'>
                                                    {row.doctorNoShow > 0 ? (
                                                        <span className='bg-rose-50 text-rose-700 px-2 py-0.5 rounded'>
                                                            {row.doctorNoShow} alert
                                                        </span>
                                                    ) : 0}
                                                </td>
                                                <td className='py-2.5 px-3 text-purple-700 font-semibold'>{row.disputed}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        <div className='mt-5 pt-3 border-t border-gray-100 flex justify-end'>
                            <button
                                onClick={() => setShowMetricsModal(false)}
                                className='px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Refund Confirmation Modal */}
            {refundConfirmAppt && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200'>
                        <h3 className='text-base font-bold text-gray-900'>Confirm Refund Processed?</h3>
                        <p className='text-xs text-gray-600 mt-2 leading-relaxed'>
                            Mark the payment of <strong>{currencySymbol}{refundConfirmAppt.amount}</strong> for{' '}
                            <strong>{refundConfirmAppt.userId?.name || 'this patient'}</strong> as refunded?
                        </p>
                        <div className='mt-6 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setRefundConfirmAppt(null)}
                                disabled={refundingId === refundConfirmAppt._id}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='button'
                                onClick={() => handleProcessRefund(refundConfirmAppt._id)}
                                disabled={refundingId === refundConfirmAppt._id}
                                className='px-5 py-2 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50'
                            >
                                {refundingId === refundConfirmAppt._id ? 'Updating...' : 'Mark as Refunded'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default AdminAppointments
