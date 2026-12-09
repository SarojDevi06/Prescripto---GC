import React, { useContext, useEffect, useState, useCallback, useMemo } from 'react'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { toast } from 'react-toastify'
import {
    Search,
    Mail,
    Phone,
    Calendar,
    ChevronLeft,
    ChevronRight,
    User,
    Clock,
    AlertTriangle,
    CheckCircle2,
    XCircle,
    ArrowUpRight,
    MessageSquare,
    Send,
    FileText,
    History,
    Shield,
    Building2,
    Tag,
    UserCheck,
    Filter,
    RefreshCw,
    Lock,
    AlertCircle,
    CheckSquare,
    Award,
    ArrowRight,
    Eye,
    ChevronDown,
    ChevronUp,
    Check,
    UserX,
    Flame
} from 'lucide-react'

const QUERY_CATEGORIES = [
    'All',
    'Appointment Support',
    'Payment and Refund Support',
    'Technical Support',
    'Doctor Registration and Verification',
    'Hospital Registration and Listing',
    'Patient Account Support',
    'Medical/Clinical Queries',
    'General Queries and Feedback',
    'Other'
]

const QUERY_DEPARTMENTS = [
    'All',
    'General Support',
    'Appointment Support',
    'Payment Support',
    'Technical Support',
    'Doctor/Hospital Coordinator',
    'Clinical Support'
]

const QUERY_STATUSES = [
    'All',
    'New',
    'Reviewed',
    'Assigned',
    'In Progress',
    'Waiting for User',
    'Escalated',
    'Resolved',
    'Closed'
]

const QUERY_PRIORITIES = ['All', 'Low', 'Medium', 'High', 'Urgent']

const DEPARTMENT_ROLES_MAP = {
    'Appointment Support': ['Support Executive'],
    'Technical Support': ['Technical Support'],
    'Payment Support': ['Payment Support'],
    'Doctor/Hospital Coordinator': ['Doctor/Hospital Coordinator'],
    'Clinical Support': ['Clinical Support Coordinator'],
    'General Support': [
        'Support Executive',
        'Technical Support',
        'Payment Support',
        'Doctor/Hospital Coordinator',
        'Clinical Support Coordinator'
    ]
}

const DEPARTMENT_BADGES = {
    'Payment Support': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'Appointment Support': 'bg-blue-50 text-blue-800 border-blue-200',
    'Technical Support': 'bg-violet-50 text-violet-800 border-violet-200',
    'Doctor/Hospital Coordinator': 'bg-indigo-50 text-indigo-800 border-indigo-200',
    'Clinical Support': 'bg-rose-50 text-rose-800 border-rose-200',
    'General Support': 'bg-gray-100 text-gray-800 border-gray-200'
}

const STATUS_BADGES = {
    New: 'bg-purple-50 text-purple-800 border-purple-200',
    Reviewed: 'bg-slate-100 text-slate-800 border-slate-300',
    Assigned: 'bg-blue-50 text-blue-800 border-blue-200',
    'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
    'Waiting for User': 'bg-sky-50 text-sky-800 border-sky-200',
    Escalated: 'bg-rose-100 text-rose-900 border-rose-300 font-bold',
    Resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Closed: 'bg-gray-100 text-gray-600 border-gray-300'
}

const PRIORITY_BADGES = {
    Low: 'bg-slate-100 text-slate-600 border-slate-200',
    Medium: 'bg-blue-50 text-blue-700 border-blue-200',
    High: 'bg-amber-50 text-amber-800 border-amber-300 font-semibold',
    Urgent: 'bg-rose-50 text-rose-800 border-rose-300 font-bold'
}

const LIFECYCLE_STEPS = [
    'New',
    'Reviewed',
    'Assigned',
    'In Progress',
    'Waiting for User',
    'Resolved',
    'Closed'
]

const AdminMessages = () => {
    const { backendUrl, aToken, adminProfile } = useContext(AppContext)
    const isStaffUser = Boolean(adminProfile?.isStaff)
    const staffId = adminProfile?.id || ''
    const staffDept = adminProfile?.department || ''

    // Query Data & Filters
    const [queries, setQueries] = useState([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [selectedStatus, setSelectedStatus] = useState('All')
    const [selectedDept, setSelectedDept] = useState('All')
    const [selectedCategory, setSelectedCategory] = useState('All')
    const [selectedPriority, setSelectedPriority] = useState('All')
    const [assignedFilter, setAssignedFilter] = useState(isStaffUser ? 'me' : 'All')
    const [onlyOverdue, setOnlyOverdue] = useState(false)
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [totalQueries, setTotalQueries] = useState(0)

    // Staff List for Assignment Dropdowns
    const [staffList, setStaffList] = useState([])

    // Real Analytics from MongoDB
    const [analytics, setAnalytics] = useState(null)
    const [loadingAnalytics, setLoadingAnalytics] = useState(true)

    // Active Drawer / Modal for Ticket Inspection
    const [activeTicket, setActiveTicket] = useState(null)
    const [loadingTicket, setLoadingTicket] = useState(false)
    const [ticketTab, setTicketTab] = useState('conversation') // 'conversation' | 'notes' | 'audit'

    // Form states for Admin actions
    const [assignStaffId, setAssignStaffId] = useState('')
    const [assignDept, setAssignDept] = useState('')
    const [assignCategory, setAssignCategory] = useState('')
    const [assignPriority, setAssignPriority] = useState('Medium')
    const [assignDeadline, setAssignDeadline] = useState('')
    const [assignReason, setAssignReason] = useState('')
    const [savingAssignment, setSavingAssignment] = useState(false)
    const [internalNoteText, setInternalNoteText] = useState('')
    const [savingNote, setSavingNote] = useState(false)

    // Admin Optional Reply Box
    const [adminReplyText, setAdminReplyText] = useState('')
    const [sendingAdminReply, setSendingAdminReply] = useState(false)
    const [showAdminReplyBox, setShowAdminReplyBox] = useState(false)

    // Staff Action States
    const [staffReplyText, setStaffReplyText] = useState('')
    const [staffMarkWaiting, setStaffMarkWaiting] = useState(true)
    const [sendingStaffReply, setSendingStaffReply] = useState(false)
    const [investigationFindingsText, setInvestigationFindingsText] = useState('')
    const [staffResolutionSummary, setStaffResolutionSummary] = useState('')
    const [submittingResolution, setSubmittingResolution] = useState(false)

    // Escalation Modal
    const [escalationReason, setEscalationReason] = useState('')
    const [escalationTargetDept, setEscalationTargetDept] = useState('')
    const [showEscalateModal, setShowEscalateModal] = useState(false)

    // Search Debounce
    const [debouncedSearch, setDebouncedSearch] = useState('')

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery)
        }, 300)
        return () => clearTimeout(timer)
    }, [searchQuery])

    // Fetch Dynamic MongoDB Analytics
    const fetchAnalytics = useCallback(async () => {
        if (!aToken) return
        setLoadingAnalytics(true)
        try {
            const { data } = await axios.get(`${backendUrl}/api/admin/queries/analytics`, {
                headers: { token: aToken }
            })
            if (data.success) {
                setAnalytics(data.analytics)
            }
        } catch (error) {
            console.error('Fetch analytics error:', error)
        } finally {
            setLoadingAnalytics(false)
        }
    }, [backendUrl, aToken])

    // Fetch Active Staff Members
    const fetchStaffMembers = useCallback(async () => {
        if (!aToken) return
        try {
            const { data } = await axios.get(`${backendUrl}/api/admin/staff?status=active`, {
                headers: { token: aToken }
            })
            if (data.success) {
                setStaffList(data.staff || [])
            }
        } catch (error) {
            console.error('Fetch staff error:', error)
        }
    }, [backendUrl, aToken])

    // Fetch Queries with Pagination and Multi-criteria Filters
    const fetchQueries = useCallback(async () => {
        if (!aToken) return
        setLoading(true)
        try {
            const params = new URLSearchParams()
            params.set('page', page)
            params.set('limit', '15')
            if (debouncedSearch) params.set('search', debouncedSearch.trim())
            if (selectedStatus !== 'All') params.set('status', selectedStatus)
            if (selectedDept !== 'All') params.set('department', selectedDept)
            if (selectedCategory !== 'All') params.set('category', selectedCategory)
            if (selectedPriority !== 'All') params.set('priority', selectedPriority)
            if (assignedFilter !== 'All') params.set('assigned', assignedFilter)

            const { data } = await axios.get(
                `${backendUrl}/api/admin/queries?${params.toString()}`,
                { headers: { token: aToken } }
            )

            if (data.success) {
                let fetched = data.queries || []
                if (onlyOverdue) {
                    const now = new Date()
                    fetched = fetched.filter(q => q.deadline && new Date(q.deadline) < now && !['Resolved', 'Closed'].includes(q.status))
                }
                setQueries(fetched)
                setTotalPages(data.pages || 1)
                setTotalQueries(data.total || 0)
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Fetch queries error:', error)
            toast.error(error.response?.data?.message || 'Failed to load support queries')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, aToken, page, debouncedSearch, selectedStatus, selectedDept, selectedCategory, selectedPriority, assignedFilter, onlyOverdue])

    useEffect(() => {
        if (aToken) {
            fetchAnalytics()
            fetchStaffMembers()
        }
    }, [aToken, fetchAnalytics, fetchStaffMembers])

    useEffect(() => {
        if (aToken) {
            fetchQueries()
        }
    }, [aToken, fetchQueries])

    // Open Ticket Detail Drawer & Fetch Fresh Ticket Data
    const openTicketDetail = async (ticket) => {
        setLoadingTicket(true)
        try {
            const { data } = await axios.get(`${backendUrl}/api/admin/queries/${ticket._id}`, {
                headers: { token: aToken }
            })
            if (data.success) {
                const q = data.query
                setActiveTicket(q)
                setAssignStaffId(q.assignedTo?.staffId?._id || q.assignedTo?.staffId || '')
                setAssignDept(q.department || 'General Support')
                setAssignCategory(q.category || 'General Queries and Feedback')
                setAssignPriority(q.priority || 'Medium')
                setAssignDeadline(q.deadline ? new Date(q.deadline).toISOString().slice(0, 16) : '')
                setAssignReason('')
                setStaffReplyText('')
                setInvestigationFindingsText(q.investigationFindings || '')
                setStaffResolutionSummary(q.resolutionSummary || '')
                setAdminReplyText('')
                setShowAdminReplyBox(false)
                setTicketTab('conversation')
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Get ticket error:', error)
            toast.error(error.response?.data?.message || 'Failed to load query details.')
        } finally {
            setLoadingTicket(false)
        }
    }

    // Refresh Active Ticket
    const refreshActiveTicket = async () => {
        if (!activeTicket) return
        try {
            const { data } = await axios.get(`${backendUrl}/api/admin/queries/${activeTicket._id}`, {
                headers: { token: aToken }
            })
            if (data.success) {
                const q = data.query
                setActiveTicket(q)
                setAssignStaffId(q.assignedTo?.staffId?._id || q.assignedTo?.staffId || '')
                setAssignDept(q.department || 'General Support')
                setAssignCategory(q.category || 'General Queries and Feedback')
                setAssignPriority(q.priority || 'Medium')
                setAssignDeadline(q.deadline ? new Date(q.deadline).toISOString().slice(0, 16) : '')
                setInvestigationFindingsText(q.investigationFindings || '')
                setStaffResolutionSummary(q.resolutionSummary || '')
            }
        } catch (err) {
            console.error('Refresh ticket error:', err)
        }
    }

    // Filter eligible active staff for currently chosen department
    const eligibleStaffForChosenDept = useMemo(() => {
        if (!assignDept || assignDept === 'General Support') {
            return staffList.filter(s => s.isActive)
        }
        const allowedRoles = DEPARTMENT_ROLES_MAP[assignDept] || []
        return staffList.filter(s => {
            if (!s.isActive) return false
            return s.department === assignDept || allowedRoles.includes(s.role)
        })
    }, [staffList, assignDept])

    // 1. Admin Action: Save Assignment, Department, Category, Priority & Resolution Deadline
    const handleSaveAssignment = async (e) => {
        e.preventDefault()
        setSavingAssignment(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/queries/${activeTicket._id}/assign`,
                {
                    staffId: assignStaffId || null,
                    department: assignDept,
                    category: assignCategory,
                    priority: assignPriority,
                    deadline: assignDeadline || null,
                    reason: assignReason.trim() || undefined
                },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success('Ticket management settings and assignment updated.')
                refreshActiveTicket()
                fetchQueries()
                fetchAnalytics()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Assign error:', error)
            toast.error(error.response?.data?.message || 'Failed to update assignment.')
        } finally {
            setSavingAssignment(false)
        }
    }

    // 2. Admin & Staff Action: Add Internal Staff Note
    const handleAddInternalNote = async (e) => {
        e.preventDefault()
        if (!internalNoteText.trim()) return
        setSavingNote(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/queries/${activeTicket._id}/notes`,
                { note: internalNoteText.trim() },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success('Internal note recorded.')
                setInternalNoteText('')
                refreshActiveTicket()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Add note error:', error)
            toast.error(error.response?.data?.message || 'Failed to save note.')
        } finally {
            setSavingNote(false)
        }
    }

    // 3. Status Transition Action (Admin & Staff)
    const handleUpdateStatus = async (newStatus, customReason = '') => {
        try {
            const payload = { status: newStatus }
            if (customReason) payload.reason = customReason

            const { data } = await axios.put(
                `${backendUrl}/api/admin/queries/${activeTicket._id}/status`,
                payload,
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success(`Ticket status updated to ${newStatus}`)
                refreshActiveTicket()
                fetchQueries()
                fetchAnalytics()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Status error:', error)
            toast.error(error.response?.data?.message || 'Failed to update status.')
        }
    }

    // 4. Staff Primary Action: Send Reply to Patient
    const handleSendStaffReply = async (e) => {
        e.preventDefault()
        if (!staffReplyText.trim()) {
            toast.warn('Please compose a response message for the patient.')
            return
        }
        setSendingStaffReply(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/queries/${activeTicket._id}/reply`,
                {
                    message: staffReplyText.trim(),
                    markWaiting: staffMarkWaiting
                },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success(data.message)
                setStaffReplyText('')
                refreshActiveTicket()
                fetchQueries()
                fetchAnalytics()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Staff reply error:', error)
            toast.error(error.response?.data?.message || 'Failed to send reply.')
        } finally {
            setSendingStaffReply(false)
        }
    }

    // 5. Staff Primary Action: Submit Resolution & Findings
    const handleSubmitStaffResolution = async (e) => {
        e.preventDefault()
        if (!staffResolutionSummary.trim()) {
            toast.warn('Please provide a resolution summary detailing how the issue was resolved.')
            return
        }
        setSubmittingResolution(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/queries/${activeTicket._id}/status`,
                {
                    status: 'Resolved',
                    resolutionSummary: staffResolutionSummary.trim(),
                    investigationFindings: investigationFindingsText.trim(),
                    reason: `Resolved by ${adminProfile?.name || 'Support Staff'}`
                },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success('Resolution submitted successfully! Ticket is marked Resolved.')
                refreshActiveTicket()
                fetchQueries()
                fetchAnalytics()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Resolution submit error:', error)
            toast.error(error.response?.data?.message || 'Failed to submit resolution.')
        } finally {
            setSubmittingResolution(false)
        }
    }

    // 6. Admin Action: Reply as Administrator (Exceptional / Emergency)
    const handleSendAdminReply = async (e) => {
        e.preventDefault()
        if (!adminReplyText.trim()) return
        setSendingAdminReply(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/queries/${activeTicket._id}/reply`,
                { message: adminReplyText.trim(), markWaiting: true },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success('Administrative response recorded and dispatched.')
                setAdminReplyText('')
                setShowAdminReplyBox(false)
                refreshActiveTicket()
                fetchQueries()
                fetchAnalytics()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Admin reply error:', error)
            toast.error(error.response?.data?.message || 'Failed to dispatch reply.')
        } finally {
            setSendingAdminReply(false)
        }
    }

    // 7. Escalation Action
    const handleEscalate = async (e) => {
        e.preventDefault()
        if (!escalationReason.trim()) {
            toast.warn('Please provide a reason for escalation.')
            return
        }
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/queries/${activeTicket._id}/escalate`,
                {
                    reason: escalationReason.trim(),
                    targetDepartment: escalationTargetDept || undefined
                },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success('Ticket escalated for senior resolution.')
                setShowEscalateModal(false)
                setEscalationReason('')
                setEscalationTargetDept('')
                refreshActiveTicket()
                fetchQueries()
                fetchAnalytics()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Escalate error:', error)
            toast.error(error.response?.data?.message || 'Failed to escalate ticket.')
        }
    }

    // Check if ticket is overdue
    const checkIsOverdue = (ticket) => {
        if (!ticket?.deadline) return false
        if (['Resolved', 'Closed'].includes(ticket.status)) return false
        return new Date(ticket.deadline) < new Date()
    }

    return (
        <div className='flex flex-col gap-6'>
            {/* Header Banner */}
            <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
                <div>
                    <div className='flex items-center gap-2'>
                        <h1 className='text-2xl font-bold text-gray-900'>
                            {isStaffUser ? 'Support Staff Query Workspace' : 'Administrative Support & Governance Desk'}
                        </h1>
                        <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${isStaffUser ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-purple-50 text-purple-700 border-purple-200'}`}>
                            {isStaffUser ? `${adminProfile?.staffRole || 'Support Staff'} (${adminProfile?.department || 'Operations'})` : 'Admin Platform Manager'}
                        </span>
                    </div>
                    <p className='text-xs text-gray-500 mt-1'>
                        {isStaffUser
                            ? 'Investigate assigned patient inquiries, document findings, communicate directly with users, and submit resolutions.'
                            : 'Monitor query flow, categorize and assign responsible staff by department, set SLA deadlines, review resolutions, and govern platform inquiries.'}
                    </p>
                </div>
                <div className='flex items-center gap-2'>
                    <button
                        onClick={() => {
                            fetchAnalytics()
                            fetchQueries()
                            fetchStaffMembers()
                        }}
                        className='text-xs font-semibold text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 px-3.5 py-2 rounded-xl transition inline-flex items-center gap-2 shadow-xs'
                    >
                        <RefreshCw className='w-3.5 h-3.5' />
                        Refresh Data
                    </button>
                </div>
            </div>

            {/* ADMIN MONITORING DASHBOARD (Only visible to Admin) */}
            {!isStaffUser && analytics && (
                <div className='flex flex-col gap-4'>
                    {/* Key Metrics Cards */}
                    <div className='grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3'>
                        <div className='bg-white border border-gray-200/90 rounded-2xl p-3.5 shadow-xs'>
                            <span className='text-[10px] font-bold uppercase tracking-wider text-gray-400'>Total Queries</span>
                            <p className='text-xl font-bold text-gray-900 mt-0.5'>{analytics.totalQueries}</p>
                            <span className='text-[10px] text-gray-400'>Real MongoDB records</span>
                        </div>
                        <div className={`rounded-2xl p-3.5 shadow-xs border ${analytics.unassignedQueries > 0 ? 'bg-amber-50/70 border-amber-300' : 'bg-white border-gray-200'}`}>
                            <span className='text-[10px] font-bold uppercase tracking-wider text-amber-700'>Unassigned</span>
                            <p className='text-xl font-bold text-amber-800 mt-0.5'>{analytics.unassignedQueries}</p>
                            <span className='text-[10px] text-amber-700 font-semibold'>Needs staff assignment</span>
                        </div>
                        <div className='bg-white border border-gray-200/90 rounded-2xl p-3.5 shadow-xs'>
                            <span className='text-[10px] font-bold uppercase tracking-wider text-blue-600'>Assigned</span>
                            <p className='text-xl font-bold text-blue-700 mt-0.5'>{analytics.assignedQueries}</p>
                            <span className='text-[10px] text-blue-600'>Active in queue</span>
                        </div>
                        <div className='bg-white border border-gray-200/90 rounded-2xl p-3.5 shadow-xs'>
                            <span className='text-[10px] font-bold uppercase tracking-wider text-violet-600'>In Progress</span>
                            <p className='text-xl font-bold text-violet-700 mt-0.5'>{analytics.inProgressQueries}</p>
                            <span className='text-[10px] text-violet-600'>Investigating</span>
                        </div>
                        <div className={`rounded-2xl p-3.5 shadow-xs border ${analytics.escalatedQueries > 0 ? 'bg-rose-50/70 border-rose-300' : 'bg-white border-gray-200'}`}>
                            <span className='text-[10px] font-bold uppercase tracking-wider text-rose-700'>Escalated</span>
                            <p className='text-xl font-bold text-rose-800 mt-0.5'>{analytics.escalatedQueries}</p>
                            <span className='text-[10px] text-rose-700 font-bold'>Urgent attention</span>
                        </div>
                        <div className={`rounded-2xl p-3.5 shadow-xs border ${analytics.overdueQueries > 0 ? 'bg-red-50/80 border-red-300' : 'bg-white border-gray-200'}`}>
                            <span className='text-[10px] font-bold uppercase tracking-wider text-red-700 flex items-center gap-1'>
                                <Clock className='w-3 h-3 text-red-600' />
                                Overdue SLA
                            </span>
                            <p className='text-xl font-bold text-red-800 mt-0.5'>{analytics.overdueQueries}</p>
                            <span className='text-[10px] text-red-700 font-semibold'>Past deadline</span>
                        </div>
                        <div className='bg-white border border-gray-200/90 rounded-2xl p-3.5 shadow-xs'>
                            <span className='text-[10px] font-bold uppercase tracking-wider text-emerald-600'>Resolved</span>
                            <p className='text-xl font-bold text-emerald-700 mt-0.5'>{analytics.resolvedQueries + (analytics.closedQueries || 0)}</p>
                            <span className='text-[10px] text-emerald-600 font-semibold'>Completed</span>
                        </div>
                        <div className='bg-white border border-gray-200/90 rounded-2xl p-3.5 shadow-xs'>
                            <span className='text-[10px] font-bold uppercase tracking-wider text-gray-500'>Avg Resolution</span>
                            <p className='text-xl font-bold text-gray-900 mt-0.5'>
                                {analytics.avgResolutionHours !== null ? `${analytics.avgResolutionHours}h` : 'N/A'}
                            </p>
                            <span className='text-[10px] text-gray-400'>Creation to close</span>
                        </div>
                    </div>

                    {/* Department Workload Strip */}
                    {analytics.departmentWorkload && (
                        <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                            <div className='flex items-center justify-between mb-3'>
                                <h3 className='text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5'>
                                    <Building2 className='w-3.5 h-3.5 text-purple-700' />
                                    Department-Wise Workload & SLA Monitoring
                                </h3>
                                <span className='text-[11px] text-gray-400'>Real-time department allocation</span>
                            </div>
                            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs'>
                                {analytics.departmentWorkload.map(d => (
                                    <div key={d.department} className='bg-slate-50 border border-gray-200 rounded-xl p-3 flex flex-col justify-between'>
                                        <div>
                                            <p className='font-bold text-gray-800 text-[11px] truncate'>{d.department}</p>
                                            <div className='flex items-center gap-2 mt-1.5 text-[11px]'>
                                                <span className='text-amber-700 font-semibold'>{d.open} open</span>
                                                <span className='text-gray-300'>•</span>
                                                <span className='text-emerald-700'>{d.resolved} done</span>
                                            </div>
                                        </div>
                                        {d.overdue > 0 && (
                                            <span className='mt-2 inline-flex items-center gap-1 text-[10px] bg-red-100 text-red-800 font-bold px-1.5 py-0.5 rounded-md'>
                                                <Clock className='w-2.5 h-2.5' /> {d.overdue} overdue
                                            </span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Staff Workload & Performance Monitoring */}
                    {analytics.staffWorkload && analytics.staffWorkload.length > 0 && (
                        <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                            <div className='flex items-center justify-between mb-3'>
                                <h3 className='text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5'>
                                    <UserCheck className='w-3.5 h-3.5 text-indigo-700' />
                                    Staff-Wise Workload & Resolution Performance
                                </h3>
                                <span className='text-[11px] text-gray-400'>Authorized active staff members</span>
                            </div>
                            <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs'>
                                {analytics.staffWorkload.map(st => (
                                    <div key={st.staffId} className='bg-slate-50 border border-gray-200 rounded-xl p-3 flex flex-col justify-between'>
                                        <div>
                                            <div className='flex items-start justify-between gap-1'>
                                                <p className='font-bold text-gray-900 text-xs'>{st.name}</p>
                                                <span className='text-[10px] bg-indigo-50 text-indigo-700 font-semibold px-1.5 py-0.5 rounded border border-indigo-200 truncate'>
                                                    {st.role}
                                                </span>
                                            </div>
                                            <p className='text-[10px] text-gray-500 mt-0.5'>{st.department}</p>
                                        </div>
                                        <div className='flex items-center justify-between mt-2 pt-2 border-t border-gray-200 text-[11px]'>
                                            <span className='text-blue-700 font-semibold'>
                                                {st.activeAssigned} Active
                                            </span>
                                            <span className='text-emerald-700 font-semibold'>
                                                {st.resolved} Resolved
                                            </span>
                                            {st.overdue > 0 && (
                                                <span className='text-red-700 font-bold'>
                                                    {st.overdue} Overdue
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* STAFF SPECIFIC WORKSPACE HEADER STRIP */}
            {isStaffUser && (
                <div className='bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs'>
                    <div className='flex items-center gap-3'>
                        <div className='w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-xs'>
                            {adminProfile?.name?.charAt(0) || 'S'}
                        </div>
                        <div>
                            <p className='font-bold text-gray-900 text-sm'>
                                Hello, {adminProfile?.name}
                            </p>
                            <p className='text-[11px] text-indigo-700'>
                                Department: <strong>{adminProfile?.department}</strong> • Role: <strong>{adminProfile?.staffRole}</strong>
                            </p>
                        </div>
                    </div>
                    <div className='flex items-center gap-2'>
                        <button
                            onClick={() => {
                                setAssignedFilter('me')
                                setSelectedDept('All')
                                setPage(1)
                            }}
                            className={`px-3 py-1.5 rounded-xl font-semibold text-xs transition ${assignedFilter === 'me' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}
                        >
                            My Assigned Tickets
                        </button>
                        <button
                            onClick={() => {
                                setAssignedFilter('All')
                                setSelectedDept(staffDept)
                                setPage(1)
                            }}
                            className={`px-3 py-1.5 rounded-xl font-semibold text-xs transition ${selectedDept === staffDept && assignedFilter !== 'me' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}
                        >
                            Department Queue
                        </button>
                    </div>
                </div>
            )}

            {/* Search & Multi-criteria Filters */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs flex flex-col gap-3'>
                <div className='flex flex-col md:flex-row items-center gap-3 justify-between'>
                    <div className='relative w-full md:w-80'>
                        <Search className='w-4 h-4 text-gray-400 absolute left-3 top-3' />
                        <input
                            type='text'
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value)
                                setPage(1)
                            }}
                            placeholder='Search by Ticket #, patient, email, keywords...'
                            className='w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-purple-600 focus:bg-white'
                        />
                    </div>

                    <div className='flex flex-wrap items-center gap-2 w-full md:w-auto'>
                        {/* Status Filter */}
                        <select
                            value={selectedStatus}
                            onChange={(e) => {
                                setSelectedStatus(e.target.value)
                                setPage(1)
                            }}
                            className='text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 outline-none focus:bg-white focus:border-purple-600'
                        >
                            <option value='All'>All Statuses</option>
                            {QUERY_STATUSES.filter(s => s !== 'All').map(s => (
                                <option key={s} value={s}>{s}</option>
                            ))}
                        </select>

                        {/* Department Filter (Admin can choose any; staff can see theirs) */}
                        <select
                            value={selectedDept}
                            onChange={(e) => {
                                setSelectedDept(e.target.value)
                                setPage(1)
                            }}
                            className='text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 outline-none focus:bg-white focus:border-purple-600'
                        >
                            <option value='All'>All Departments</option>
                            {QUERY_DEPARTMENTS.filter(d => d !== 'All').map(d => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>

                        {/* Priority Filter */}
                        <select
                            value={selectedPriority}
                            onChange={(e) => {
                                setSelectedPriority(e.target.value)
                                setPage(1)
                            }}
                            className='text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 outline-none focus:bg-white focus:border-purple-600'
                        >
                            <option value='All'>All Priorities</option>
                            {QUERY_PRIORITIES.filter(p => p !== 'All').map(p => (
                                <option key={p} value={p}>{p}</option>
                            ))}
                        </select>

                        {/* Assignment Filter */}
                        {!isStaffUser && (
                            <select
                                value={assignedFilter}
                                onChange={(e) => {
                                    setAssignedFilter(e.target.value)
                                    setPage(1)
                                }}
                                className='text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 outline-none focus:bg-white focus:border-purple-600'
                            >
                                <option value='All'>All Assignments</option>
                                <option value='unassigned'>Unassigned Only</option>
                                <option value='assigned'>Assigned Only</option>
                            </select>
                        )}

                        {/* Overdue Only Filter */}
                        <button
                            onClick={() => {
                                setOnlyOverdue(!onlyOverdue)
                                setPage(1)
                            }}
                            className={`text-xs px-3 py-2 rounded-xl border transition inline-flex items-center gap-1.5 ${onlyOverdue ? 'bg-red-600 text-white border-red-600 font-bold' : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'}`}
                        >
                            <Clock className='w-3.5 h-3.5' />
                            Overdue Only
                        </button>
                    </div>
                </div>
            </div>

            {/* Queries Grid Listing */}
            <div className='flex flex-col gap-3'>
                {loading ? (
                    <div className='py-20 text-center text-gray-500 text-xs bg-white rounded-2xl border border-gray-200'>
                        <div className='w-6 h-6 border-2 border-purple-700 border-t-transparent rounded-full animate-spin mx-auto mb-2'></div>
                        Loading tickets from MongoDB...
                    </div>
                ) : queries.length === 0 ? (
                    <div className='py-20 text-center text-gray-400 text-xs bg-white rounded-2xl border border-dashed border-gray-300'>
                        No support query tickets match your current filters.
                    </div>
                ) : (
                    queries.map(ticket => {
                        const isOverdue = checkIsOverdue(ticket)
                        return (
                            <div
                                key={ticket._id}
                                onClick={() => openTicketDetail(ticket)}
                                className={`bg-white border rounded-2xl p-4 shadow-xs hover:shadow-md transition cursor-pointer flex flex-col gap-3 ${isOverdue ? 'border-red-300 ring-1 ring-red-200' : 'border-gray-200/90'}`}
                            >
                                <div className='flex flex-wrap items-center justify-between gap-2 border-b border-gray-50 pb-2.5'>
                                    <div className='flex flex-wrap items-center gap-2'>
                                        <span className='font-mono font-bold text-xs text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200'>
                                            #{ticket.ticketId}
                                        </span>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_BADGES[ticket.status] || 'bg-gray-50 text-gray-600'}`}>
                                            {ticket.status}
                                        </span>
                                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${DEPARTMENT_BADGES[ticket.department] || 'bg-gray-50 text-gray-600'}`}>
                                            {ticket.department}
                                        </span>
                                        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${PRIORITY_BADGES[ticket.priority] || 'bg-gray-50 text-gray-600'}`}>
                                            {ticket.priority || 'Medium'} Priority
                                        </span>
                                        {isOverdue && (
                                            <span className='text-[10px] bg-red-100 text-red-800 font-bold px-2 py-0.5 rounded-full border border-red-300 flex items-center gap-1'>
                                                <Flame className='w-3 h-3 text-red-600' /> Overdue SLA
                                            </span>
                                        )}
                                    </div>

                                    <div className='flex items-center gap-3 text-xs text-gray-400'>
                                        <span className='flex items-center gap-1 text-[11px]'>
                                            <Clock className='w-3 h-3' />
                                            {new Date(ticket.createdAt || ticket.submittedAt).toLocaleDateString('en-IN', {
                                                day: 'numeric',
                                                month: 'short',
                                                hour: '2-digit',
                                                minute: '2-digit'
                                            })}
                                        </span>
                                        <span className='text-purple-600 font-semibold inline-flex items-center gap-0.5 text-xs hover:underline'>
                                            Inspect <ArrowUpRight className='w-3.5 h-3.5' />
                                        </span>
                                    </div>
                                </div>

                                <div>
                                    <h3 className='font-bold text-gray-900 text-sm'>
                                        {ticket.subject || 'Support Inquiry'}
                                    </h3>
                                    <p className='text-xs text-gray-600 line-clamp-2 mt-1 leading-relaxed'>
                                        {ticket.message}
                                    </p>
                                </div>

                                <div className='flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-gray-50'>
                                    <div className='flex items-center gap-4 text-gray-600 text-[11px]'>
                                        <span className='font-semibold text-gray-800 flex items-center gap-1'>
                                            <User className='w-3.5 h-3.5 text-purple-600' />
                                            {ticket.name}
                                        </span>
                                        <span className='flex items-center gap-1 text-gray-500'>
                                            <Mail className='w-3.5 h-3.5 text-gray-400' />
                                            {ticket.email}
                                        </span>
                                    </div>

                                    <div className='flex items-center gap-2 text-[11px]'>
                                        {ticket.deadline && (
                                            <span className={`text-[10px] px-2 py-0.5 rounded-md border ${isOverdue ? 'bg-red-50 text-red-700 border-red-200 font-bold' : 'bg-gray-50 text-gray-600 border-gray-200'}`}>
                                                Due: {new Date(ticket.deadline).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        )}
                                        <span className='flex items-center gap-1 text-gray-500'>
                                            <UserCheck className='w-3.5 h-3.5 text-gray-400' />
                                            {ticket.assignedTo?.name ? (
                                                <strong className='text-purple-700 font-semibold'>{ticket.assignedTo.name}</strong>
                                            ) : (
                                                <span className='text-amber-600 italic font-medium'>Unassigned</span>
                                            )}
                                        </span>
                                        {ticket.replies?.length > 0 && (
                                            <span className='text-[10px] bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded-full border border-blue-200'>
                                                {ticket.replies.length} replies
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )
                    })
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className='flex items-center justify-between bg-white border border-gray-200 rounded-2xl p-4 shadow-xs mt-2'>
                        <p className='text-xs text-gray-500'>
                            Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalQueries} total queries)
                        </p>
                        <div className='flex items-center gap-2'>
                            <button
                                disabled={page <= 1}
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                className='p-2 border border-gray-200 rounded-xl hover:bg-gray-50 disabled:opacity-40 transition'
                            >
                                <ChevronLeft className='w-4 h-4' />
                            </button>
                            <button
                                disabled={page >= totalPages}
                                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                className='p-2 border border-gray-200 rounded-xl hover:bg-gray-50 disabled:opacity-40 transition'
                            >
                                <ChevronRight className='w-4 h-4' />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* TICKET DETAILS MODAL (Dedicated Admin View vs Dedicated Staff View) */}
            {activeTicket && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6'>
                    <div className='bg-white rounded-3xl border border-gray-200 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden'>
                        {/* Modal Header */}
                        <div className='p-5 sm:p-6 border-b border-gray-200 flex items-start justify-between bg-slate-50/80'>
                            <div>
                                <div className='flex flex-wrap items-center gap-2 mb-1.5'>
                                    <span className='font-mono font-bold text-sm text-purple-700 bg-white border border-purple-200 px-3 py-0.5 rounded-lg'>
                                        #{activeTicket.ticketId}
                                    </span>
                                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${STATUS_BADGES[activeTicket.status] || 'bg-gray-100 text-gray-700'}`}>
                                        {activeTicket.status}
                                    </span>
                                    <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${DEPARTMENT_BADGES[activeTicket.department] || 'bg-gray-100 text-gray-700'}`}>
                                        {activeTicket.department}
                                    </span>
                                    <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${PRIORITY_BADGES[activeTicket.priority] || 'bg-gray-100 text-gray-700'}`}>
                                        {activeTicket.priority} Priority
                                    </span>
                                    {checkIsOverdue(activeTicket) && (
                                        <span className='text-[11px] bg-red-100 text-red-800 font-bold px-2.5 py-0.5 rounded-full border border-red-300 flex items-center gap-1'>
                                            <Flame className='w-3 h-3 text-red-600' /> Overdue SLA Deadline
                                        </span>
                                    )}
                                </div>
                                <h2 className='text-lg font-bold text-gray-900'>{activeTicket.subject}</h2>
                                <p className='text-xs text-gray-500 mt-0.5'>
                                    Patient: <strong>{activeTicket.name}</strong> • {activeTicket.email} • {activeTicket.phone}
                                </p>
                            </div>
                            <button
                                onClick={() => setActiveTicket(null)}
                                className='text-gray-400 hover:text-gray-700 p-1.5 rounded-lg text-sm font-bold'
                            >
                                ✕
                            </button>
                        </div>

                        {/* Modal Body: Split view (Left: Role-Specific Action Controls, Right: Conversation, Notes, Audit) */}
                        <div className='flex-1 overflow-y-auto p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6'>
                            {/* ======================================================== */}
                            {/* LEFT COLUMN: ACTIONS DEPENDING ON ADMIN VS STAFF */}
                            {/* ======================================================== */}
                            <div className='flex flex-col gap-4 text-xs'>
                                {/* VIEW A: ADMINISTRATOR CONTROLS */}
                                {!isStaffUser && (
                                    <>
                                        {/* 1. Review Resolution Card (When Ticket is Resolved) */}
                                        {activeTicket.status === 'Resolved' && (
                                            <div className='bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 flex flex-col gap-2.5 shadow-xs'>
                                                <div className='flex items-center gap-1.5 text-emerald-900 font-bold text-xs uppercase tracking-wide'>
                                                    <Award className='w-4 h-4 text-emerald-700' />
                                                    Resolution Ready for Admin Review
                                                </div>
                                                <p className='text-xs text-emerald-800'>
                                                    Staff member <strong>{activeTicket.resolvedBy || activeTicket.assignedTo?.name || 'Assigned Staff'}</strong> has submitted resolution details.
                                                </p>
                                                {activeTicket.resolutionSummary && (
                                                    <div className='bg-white p-2.5 rounded-xl border border-emerald-200 text-xs text-gray-800'>
                                                        <span className='font-bold block text-[10px] text-gray-500 uppercase'>Resolution Summary:</span>
                                                        {activeTicket.resolutionSummary}
                                                    </div>
                                                )}
                                                {activeTicket.investigationFindings && (
                                                    <div className='bg-white p-2.5 rounded-xl border border-emerald-200 text-xs text-gray-800'>
                                                        <span className='font-bold block text-[10px] text-gray-500 uppercase'>Technical / Investigation Findings:</span>
                                                        {activeTicket.investigationFindings}
                                                    </div>
                                                )}
                                                <div className='flex flex-col gap-2 mt-1'>
                                                    <button
                                                        onClick={() => handleUpdateStatus('Closed', 'Admin approved resolution and closed ticket')}
                                                        className='w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2 rounded-xl transition shadow-xs text-xs'
                                                    >
                                                        Approve Resolution & Close Ticket
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            const reason = window.prompt('Enter reason for requesting further action / reopening:')
                                                            if (reason) handleUpdateStatus('In Progress', `Reopened by Admin: ${reason}`)
                                                        }}
                                                        className='w-full bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 font-semibold py-1.5 rounded-xl transition text-xs'
                                                    >
                                                        Reopen (Request Further Action)
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {/* 2. Admin Lifecycle Status & Review Controls */}
                                        <div className='bg-slate-50 border border-gray-200 rounded-2xl p-4 flex flex-col gap-2.5'>
                                            <h4 className='font-bold text-gray-900 text-xs uppercase tracking-wider'>
                                                Admin Lifecycle Governance
                                            </h4>

                                            {/* Progress Stepper Display */}
                                            <div className='flex flex-wrap items-center gap-1 py-1'>
                                                {LIFECYCLE_STEPS.map((step, idx) => {
                                                    const isCurrent = activeTicket.status === step
                                                    return (
                                                        <span
                                                            key={step}
                                                            className={`text-[9px] px-1.5 py-0.5 rounded-md font-semibold border ${isCurrent ? 'bg-purple-700 text-white border-purple-700 shadow-xs' : 'bg-white text-gray-400 border-gray-200'}`}
                                                        >
                                                            {idx + 1}. {step}
                                                        </span>
                                                    )
                                                })}
                                            </div>

                                            {/* Quick Actions */}
                                            <div className='grid grid-cols-2 gap-1.5 mt-1'>
                                                {activeTicket.status === 'New' && (
                                                    <button
                                                        onClick={() => handleUpdateStatus('Reviewed', 'Admin completed initial review')}
                                                        className='col-span-2 px-2.5 py-1.5 rounded-lg border border-purple-200 bg-purple-50 text-purple-800 font-bold hover:bg-purple-100 text-center'
                                                    >
                                                        Mark as Reviewed
                                                    </button>
                                                )}
                                                {['Resolved', 'Closed'].includes(activeTicket.status) ? (
                                                    <button
                                                        onClick={() => {
                                                            const reason = window.prompt('Reason for reopening ticket:')
                                                            if (reason) handleUpdateStatus('In Progress', `Reopened by Admin: ${reason}`)
                                                        }}
                                                        className='col-span-2 px-2.5 py-1.5 rounded-lg border border-purple-300 bg-purple-700 text-white font-bold hover:bg-purple-800 text-center'
                                                    >
                                                        Reopen Ticket
                                                    </button>
                                                ) : (
                                                    <>
                                                        <button
                                                            onClick={() => handleUpdateStatus('Closed', 'Ticket closed directly by administrator')}
                                                            className='px-2.5 py-1.5 rounded-lg border border-gray-300 bg-gray-100 text-gray-700 font-semibold hover:bg-gray-200 text-center'
                                                        >
                                                            Close Ticket
                                                        </button>
                                                        <button
                                                            onClick={() => setShowEscalateModal(true)}
                                                            className='px-2.5 py-1.5 rounded-lg border border-rose-300 bg-rose-50 text-rose-800 font-bold hover:bg-rose-100 text-center inline-flex items-center justify-center gap-1'
                                                        >
                                                            <AlertTriangle className='w-3 h-3' /> Escalate
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </div>

                                        {/* 3. Department & Staff Assignment Form (With Department-based Active Filtering) */}
                                        <form onSubmit={handleSaveAssignment} className='bg-slate-50 border border-gray-200 rounded-2xl p-4 flex flex-col gap-3'>
                                            <div className='flex items-center justify-between'>
                                                <h4 className='font-bold text-gray-900 text-xs uppercase tracking-wider'>
                                                    Department & Staff Assignment
                                                </h4>
                                                <span className='text-[10px] text-gray-400'>Admin Exclusive</span>
                                            </div>

                                            {/* Department Selection */}
                                            <div>
                                                <label className='block font-semibold text-gray-700 mb-1'>Support Department</label>
                                                <select
                                                    value={assignDept}
                                                    onChange={(e) => {
                                                        const newDept = e.target.value
                                                        setAssignDept(newDept)
                                                        // Reset assigned staff if current staff doesn't belong to new department
                                                        const currentStaff = staffList.find(s => s._id === assignStaffId)
                                                        if (currentStaff && newDept !== 'General Support') {
                                                            const allowedRoles = DEPARTMENT_ROLES_MAP[newDept] || []
                                                            if (currentStaff.department !== newDept && !allowedRoles.includes(currentStaff.role)) {
                                                                setAssignStaffId('')
                                                            }
                                                        }
                                                    }}
                                                    className='w-full border border-gray-200 rounded-xl px-2.5 py-1.5 bg-white outline-none focus:border-purple-600 text-xs'
                                                >
                                                    {QUERY_DEPARTMENTS.filter(d => d !== 'All').map(d => (
                                                        <option key={d} value={d}>{d}</option>
                                                    ))}
                                                </select>
                                            </div>

                                            {/* Staff Selection Filtered by Department */}
                                            <div>
                                                <div className='flex items-center justify-between mb-1'>
                                                    <label className='font-semibold text-gray-700'>
                                                        Responsible Staff Member
                                                    </label>
                                                    <span className='text-[10px] text-gray-400'>
                                                        {eligibleStaffForChosenDept.length} eligible
                                                    </span>
                                                </div>

                                                {eligibleStaffForChosenDept.length === 0 ? (
                                                    <div className='bg-amber-50 border border-amber-300 rounded-xl p-2.5 text-[11px] text-amber-900'>
                                                        <p className='font-bold flex items-center gap-1'>
                                                            <UserX className='w-3.5 h-3.5 text-amber-700 shrink-0' />
                                                            No Active Staff in {assignDept}
                                                        </p>
                                                        <p className='text-[10px] text-amber-700 mt-1 leading-normal'>
                                                            Query will remain Unassigned. As Administrator, you can handle it or assign another department.
                                                        </p>
                                                        <input type='hidden' value='' />
                                                    </div>
                                                ) : (
                                                    <select
                                                        value={assignStaffId}
                                                        onChange={(e) => setAssignStaffId(e.target.value)}
                                                        className='w-full border border-gray-200 rounded-xl px-2.5 py-1.5 bg-white outline-none focus:border-purple-600 text-xs'
                                                    >
                                                        <option value=''>Keep Unassigned</option>
                                                        {eligibleStaffForChosenDept.map(s => (
                                                            <option key={s._id} value={s._id}>
                                                                {s.name} ({s.role}) • {s.openQueries !== undefined ? `${s.openQueries} active` : 'Active'}
                                                            </option>
                                                        ))}
                                                    </select>
                                                )}
                                            </div>

                                            {/* Category Selection */}
                                            <div>
                                                <label className='block font-semibold text-gray-700 mb-1'>Inquiry Category</label>
                                                <select
                                                    value={assignCategory}
                                                    onChange={(e) => setAssignCategory(e.target.value)}
                                                    className='w-full border border-gray-200 rounded-xl px-2.5 py-1.5 bg-white outline-none focus:border-purple-600 text-xs'
                                                >
                                                    {QUERY_CATEGORIES.filter(c => c !== 'All').map(c => (
                                                        <option key={c} value={c}>{c}</option>
                                                    ))}
                                                </select>
                                            </div>

                                            {/* Priority Selection */}
                                            <div>
                                                <label className='block font-semibold text-gray-700 mb-1'>Priority Level</label>
                                                <select
                                                    value={assignPriority}
                                                    onChange={(e) => setAssignPriority(e.target.value)}
                                                    className='w-full border border-gray-200 rounded-xl px-2.5 py-1.5 bg-white outline-none focus:border-purple-600 text-xs'
                                                >
                                                    {QUERY_PRIORITIES.filter(p => p !== 'All').map(p => (
                                                        <option key={p} value={p}>{p}</option>
                                                    ))}
                                                </select>
                                            </div>

                                            {/* Resolution Deadline (SLA) */}
                                            <div>
                                                <label className='block font-semibold text-gray-700 mb-1 flex items-center justify-between'>
                                                    <span>Target Resolution Deadline</span>
                                                    {assignDeadline && (
                                                        <button
                                                            type='button'
                                                            onClick={() => setAssignDeadline('')}
                                                            className='text-[10px] text-gray-400 hover:text-gray-600 underline'
                                                        >
                                                            Clear
                                                        </button>
                                                    )}
                                                </label>
                                                <input
                                                    type='datetime-local'
                                                    value={assignDeadline}
                                                    onChange={(e) => setAssignDeadline(e.target.value)}
                                                    className='w-full border border-gray-200 rounded-xl px-2.5 py-1.5 bg-white outline-none focus:border-purple-600 text-xs'
                                                />
                                            </div>

                                            {/* Reassignment Reason */}
                                            <div>
                                                <label className='block font-semibold text-gray-700 mb-1'>
                                                    Managerial Note / Reassignment Reason
                                                </label>
                                                <input
                                                    type='text'
                                                    value={assignReason}
                                                    onChange={(e) => setAssignReason(e.target.value)}
                                                    placeholder='e.g. Reassigned to Clinical coordinator'
                                                    className='w-full border border-gray-200 rounded-xl px-2.5 py-1.5 bg-white outline-none focus:border-purple-600 text-xs'
                                                />
                                            </div>

                                            <button
                                                type='submit'
                                                disabled={savingAssignment}
                                                className='w-full mt-1 bg-purple-700 hover:bg-purple-800 text-white font-bold py-2 rounded-xl transition shadow-xs disabled:opacity-50 text-xs'
                                            >
                                                {savingAssignment ? 'Saving Updates...' : 'Update Management & Assignment'}
                                            </button>
                                        </form>

                                        {/* 4. Optional Reply as Admin (Secondary / Exceptional Cases Only) */}
                                        <div className='bg-slate-50 border border-gray-200 rounded-2xl p-4 flex flex-col gap-2'>
                                            <button
                                                type='button'
                                                onClick={() => setShowAdminReplyBox(!showAdminReplyBox)}
                                                className='flex items-center justify-between font-bold text-gray-800 text-xs hover:text-purple-700 transition'
                                            >
                                                <span className='flex items-center gap-1.5'>
                                                    <Shield className='w-3.5 h-3.5 text-purple-600' />
                                                    Reply as Administrator (Supervisory Only)
                                                </span>
                                                {showAdminReplyBox ? <ChevronUp className='w-3.5 h-3.5' /> : <ChevronDown className='w-3.5 h-3.5' />}
                                            </button>

                                            <p className='text-[10px] text-gray-500'>
                                                Routine inquiries should be answered by assigned support staff. Use this only for exceptional administrator intervention.
                                            </p>

                                            {showAdminReplyBox && (
                                                <form onSubmit={handleSendAdminReply} className='flex flex-col gap-2 mt-2 pt-2 border-t border-gray-200'>
                                                    <textarea
                                                        rows='3'
                                                        required
                                                        value={adminReplyText}
                                                        onChange={(e) => setAdminReplyText(e.target.value)}
                                                        placeholder='Compose direct administrator response...'
                                                        className='w-full border border-gray-200 rounded-xl p-2.5 text-xs outline-none focus:border-purple-600'
                                                    ></textarea>
                                                    <button
                                                        type='submit'
                                                        disabled={sendingAdminReply}
                                                        className='self-end bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition shadow-xs inline-flex items-center gap-1 disabled:opacity-50'
                                                    >
                                                        <Send className='w-3 h-3' />
                                                        {sendingAdminReply ? 'Sending...' : 'Send as Admin'}
                                                    </button>
                                                </form>
                                            )}
                                        </div>
                                    </>
                                )}

                                {/* VIEW B: SUPPORT STAFF CONTROLS */}
                                {isStaffUser && (
                                    <>
                                        {/* 1. Staff Status & Work Action Controls */}
                                        <div className='bg-indigo-50/60 border border-indigo-200 rounded-2xl p-4 flex flex-col gap-2.5 shadow-xs'>
                                            <h4 className='font-bold text-indigo-900 text-xs uppercase tracking-wider flex items-center gap-1.5'>
                                                <CheckSquare className='w-3.5 h-3.5 text-indigo-700' />
                                                Staff Work Controls
                                            </h4>
                                            <p className='text-[11px] text-indigo-800'>
                                                Current status: <strong>{activeTicket.status}</strong>
                                            </p>

                                            <div className='grid grid-cols-2 gap-2 mt-1'>
                                                {activeTicket.status !== 'In Progress' && (
                                                    <button
                                                        onClick={() => handleUpdateStatus('In Progress', 'Staff started active investigation')}
                                                        className='px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-center transition'
                                                    >
                                                        Start Working
                                                    </button>
                                                )}
                                                {activeTicket.status !== 'Waiting for User' && (
                                                    <button
                                                        onClick={() => handleUpdateStatus('Waiting for User', 'Staff requested further information from patient')}
                                                        className='px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-center transition'
                                                    >
                                                        Waiting for User
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => setShowEscalateModal(true)}
                                                    className='col-span-2 px-2.5 py-1.5 rounded-xl border border-rose-300 bg-rose-50 text-rose-800 font-bold hover:bg-rose-100 text-center transition inline-flex items-center justify-center gap-1'
                                                >
                                                    <AlertTriangle className='w-3.5 h-3.5' /> Request Escalation to Admin
                                                </button>
                                            </div>
                                        </div>

                                        {/* 2. Staff Investigation Findings & Resolution Submission Card */}
                                        <form onSubmit={handleSubmitStaffResolution} className='bg-slate-50 border border-gray-200 rounded-2xl p-4 flex flex-col gap-3'>
                                            <h4 className='font-bold text-gray-900 text-xs uppercase tracking-wider flex items-center gap-1.5'>
                                                <Award className='w-3.5 h-3.5 text-emerald-700' />
                                                Submit Investigation & Resolution
                                            </h4>
                                            <p className='text-[10px] text-gray-500'>
                                                Document the technical steps and findings, then submit the resolution summary for user notification and Admin closure.
                                            </p>

                                            <div>
                                                <label className='block font-semibold text-gray-700 mb-1 text-[11px]'>
                                                    Investigation Findings / Actions Taken (Internal Record)
                                                </label>
                                                <textarea
                                                    rows='2'
                                                    value={investigationFindingsText}
                                                    onChange={(e) => setInvestigationFindingsText(e.target.value)}
                                                    placeholder='e.g. Verified Razorpay payment gateway transaction ID #pay_823...'
                                                    className='w-full border border-gray-200 rounded-xl p-2.5 text-xs outline-none focus:border-indigo-600'
                                                ></textarea>
                                            </div>

                                            <div>
                                                <label className='block font-semibold text-gray-700 mb-1 text-[11px]'>
                                                    Resolution Summary (Delivered to Patient) *
                                                </label>
                                                <textarea
                                                    rows='3'
                                                    required
                                                    value={staffResolutionSummary}
                                                    onChange={(e) => setStaffResolutionSummary(e.target.value)}
                                                    placeholder='Explain how the patient inquiry has been addressed...'
                                                    className='w-full border border-gray-200 rounded-xl p-2.5 text-xs outline-none focus:border-indigo-600'
                                                ></textarea>
                                            </div>

                                            <button
                                                type='submit'
                                                disabled={submittingResolution}
                                                className='w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2 rounded-xl transition shadow-xs text-xs disabled:opacity-50'
                                            >
                                                {submittingResolution ? 'Submitting...' : 'Submit Resolution (Mark Resolved)'}
                                            </button>
                                        </form>
                                    </>
                                )}
                            </div>

                            {/* ======================================================== */}
                            {/* RIGHT COLUMN: CONVERSATION, INTERNAL NOTES & AUDIT TRAIL */}
                            {/* ======================================================== */}
                            <div className='lg:col-span-2 flex flex-col gap-4'>
                                {/* Tab Navigation */}
                                <div className='flex items-center gap-2 border-b border-gray-200 pb-2 text-xs'>
                                    <button
                                        onClick={() => setTicketTab('conversation')}
                                        className={`px-3 py-1.5 rounded-lg font-semibold transition inline-flex items-center gap-1.5 ${ticketTab === 'conversation' ? 'bg-purple-700 text-white shadow-xs' : 'text-gray-600 hover:bg-gray-100'}`}
                                    >
                                        <MessageSquare className='w-3.5 h-3.5' />
                                        Conversation ({1 + (activeTicket.replies?.length || 0)})
                                    </button>
                                    <button
                                        onClick={() => setTicketTab('notes')}
                                        className={`px-3 py-1.5 rounded-lg font-semibold transition inline-flex items-center gap-1.5 ${ticketTab === 'notes' ? 'bg-purple-700 text-white shadow-xs' : 'text-gray-600 hover:bg-gray-100'}`}
                                    >
                                        <Lock className='w-3.5 h-3.5' />
                                        Internal Notes ({activeTicket.internalNotes?.length || 0})
                                    </button>
                                    <button
                                        onClick={() => setTicketTab('audit')}
                                        className={`px-3 py-1.5 rounded-lg font-semibold transition inline-flex items-center gap-1.5 ${ticketTab === 'audit' ? 'bg-purple-700 text-white shadow-xs' : 'text-gray-600 hover:bg-gray-100'}`}
                                    >
                                        <History className='w-3.5 h-3.5' />
                                        Audit History ({activeTicket.activityLog?.length || 0})
                                    </button>
                                </div>

                                {/* TAB 1: CONVERSATION & PATIENT REPLIES */}
                                {ticketTab === 'conversation' && (
                                    <div className='flex flex-col gap-4'>
                                        {/* Original Patient Inquiry */}
                                        <div className='bg-slate-50 border border-gray-200 rounded-2xl p-4'>
                                            <div className='flex items-center justify-between text-xs text-gray-500 mb-2'>
                                                <span className='font-bold text-gray-900 flex items-center gap-1'>
                                                    <User className='w-3.5 h-3.5 text-purple-600' />
                                                    {activeTicket.name} (Patient Submission)
                                                </span>
                                                <span className='text-[11px]'>
                                                    {new Date(activeTicket.submittedAt || activeTicket.createdAt).toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                            <p className='text-xs text-gray-700 leading-relaxed whitespace-pre-wrap bg-white p-3 rounded-xl border border-gray-200'>
                                                {activeTicket.message}
                                            </p>
                                        </div>

                                        {/* Replies Thread */}
                                        {activeTicket.replies?.map((rep, idx) => (
                                            <div key={idx} className='bg-indigo-50/50 border border-indigo-100 rounded-2xl p-4 ml-4'>
                                                <div className='flex items-center justify-between text-xs text-gray-500 mb-1.5'>
                                                    <span className='font-bold text-indigo-900 flex items-center gap-1'>
                                                        <Shield className='w-3.5 h-3.5 text-indigo-600' />
                                                        {rep.senderName} ({rep.senderRole === 'admin' ? 'Administrator' : 'Support Staff'})
                                                    </span>
                                                    <span className='text-[11px]'>
                                                        {new Date(rep.sentAt).toLocaleString('en-IN')}
                                                    </span>
                                                </div>
                                                <p className='text-xs text-gray-800 leading-relaxed whitespace-pre-wrap bg-white/80 p-3 rounded-xl border border-indigo-100'>
                                                    {rep.message}
                                                </p>
                                            </div>
                                        ))}

                                        {/* Primary Staff Reply Console (Visible to Staff) */}
                                        {isStaffUser && (
                                            <form onSubmit={handleSendStaffReply} className='mt-2 flex flex-col gap-2.5 bg-indigo-50/40 border border-indigo-200 rounded-2xl p-4'>
                                                <label className='block font-bold text-indigo-950 text-xs flex items-center gap-1.5'>
                                                    <Send className='w-3.5 h-3.5 text-indigo-600' />
                                                    Reply Directly to Patient ({activeTicket.email})
                                                </label>
                                                <textarea
                                                    rows='3'
                                                    required
                                                    value={staffReplyText}
                                                    onChange={(e) => setStaffReplyText(e.target.value)}
                                                    placeholder='Compose a clear, professional support reply for the patient...'
                                                    className='w-full border border-gray-200 rounded-xl p-3 text-xs outline-none focus:border-indigo-600 bg-white'
                                                ></textarea>
                                                <div className='flex flex-wrap items-center justify-between gap-2'>
                                                    <label className='flex items-center gap-2 text-[11px] text-gray-600 cursor-pointer'>
                                                        <input
                                                            type='checkbox'
                                                            checked={staffMarkWaiting}
                                                            onChange={(e) => setStaffMarkWaiting(e.target.checked)}
                                                            className='rounded border-gray-300 text-indigo-600'
                                                        />
                                                        Set ticket status to "Waiting for User"
                                                    </label>
                                                    <button
                                                        type='submit'
                                                        disabled={sendingStaffReply}
                                                        className='bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50'
                                                    >
                                                        <Send className='w-3.5 h-3.5' />
                                                        {sendingStaffReply ? 'Sending...' : 'Send Response'}
                                                    </button>
                                                </div>
                                            </form>
                                        )}
                                    </div>
                                )}

                                {/* TAB 2: INTERNAL STAFF NOTES (STRICTLY PRIVATE) */}
                                {ticketTab === 'notes' && (
                                    <div className='flex flex-col gap-3'>
                                        <div className='bg-amber-50 border border-amber-200 rounded-2xl p-3 text-xs text-amber-900'>
                                            <p className='font-bold flex items-center gap-1.5'>
                                                <Lock className='w-3.5 h-3.5 text-amber-700' />
                                                Internal Notes are Strictly Confidential
                                            </p>
                                            <p className='text-[11px] text-amber-700 mt-0.5'>
                                                Notes recorded here are visible ONLY to administrators and authorized support staff. They are never sent to patients.
                                            </p>
                                        </div>

                                        {/* Notes List */}
                                        {activeTicket.internalNotes?.length === 0 ? (
                                            <div className='py-8 text-center text-xs text-gray-400 bg-slate-50 rounded-2xl border border-dashed border-gray-200'>
                                                No internal notes recorded yet.
                                            </div>
                                        ) : (
                                            activeTicket.internalNotes?.map((note, idx) => (
                                                <div key={idx} className='bg-white border border-gray-200 rounded-2xl p-4 shadow-xs'>
                                                    <div className='flex items-center justify-between text-xs text-gray-400 mb-1.5'>
                                                        <span className='font-bold text-gray-800'>
                                                            {note.authorName} ({note.authorRole})
                                                        </span>
                                                        <span className='text-[11px]'>
                                                            {new Date(note.createdAt).toLocaleString('en-IN')}
                                                        </span>
                                                    </div>
                                                    <p className='text-xs text-gray-700 whitespace-pre-wrap'>
                                                        {note.note}
                                                    </p>
                                                </div>
                                            ))
                                        )}

                                        {/* Add Note Form */}
                                        <form onSubmit={handleAddInternalNote} className='mt-2 flex flex-col gap-2'>
                                            <label className='block font-semibold text-gray-700 text-xs'>
                                                Record Private Internal Note
                                            </label>
                                            <textarea
                                                rows='3'
                                                required
                                                value={internalNoteText}
                                                onChange={(e) => setInternalNoteText(e.target.value)}
                                                placeholder='Record findings, investigation steps, transaction IDs, or manager instructions...'
                                                className='w-full border border-gray-200 rounded-xl p-3 text-xs outline-none focus:border-purple-600'
                                            ></textarea>
                                            <div className='flex justify-end'>
                                                <button
                                                    type='submit'
                                                    disabled={savingNote}
                                                    className='bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50'
                                                >
                                                    <FileText className='w-3.5 h-3.5' />
                                                    {savingNote ? 'Saving...' : 'Save Private Note'}
                                                </button>
                                            </div>
                                        </form>
                                    </div>
                                )}

                                {/* TAB 3: AUDIT HISTORY */}
                                {ticketTab === 'audit' && (
                                    <div className='flex flex-col gap-3'>
                                        <div className='bg-slate-50 border border-gray-200 rounded-2xl p-3 text-xs text-gray-600'>
                                            Complete compliance activity trail for ticket assignments, reassignments, status transitions, and replies.
                                        </div>

                                        {activeTicket.activityLog?.length === 0 ? (
                                            <div className='py-8 text-center text-xs text-gray-400 bg-slate-50 rounded-2xl border border-dashed border-gray-200'>
                                                No activity records yet.
                                            </div>
                                        ) : (
                                            <div className='flex flex-col gap-2'>
                                                {activeTicket.activityLog?.map((log, idx) => (
                                                    <div key={idx} className='bg-white border border-gray-200 rounded-2xl p-3.5 shadow-xs text-xs flex flex-col gap-1'>
                                                        <div className='flex items-center justify-between text-gray-400 text-[11px]'>
                                                            <span className='font-bold text-gray-800 flex items-center gap-1.5'>
                                                                <span className='w-2 h-2 rounded-full bg-purple-600'></span>
                                                                {log.action?.toUpperCase().replace(/_/g, ' ')}
                                                            </span>
                                                            <span>{new Date(log.timestamp).toLocaleString('en-IN')}</span>
                                                        </div>
                                                        <p className='text-gray-700 text-xs mt-0.5'>
                                                            {log.reason || `Action executed by ${log.actorName}`}
                                                        </p>
                                                        <p className='text-[10px] text-gray-400'>
                                                            By: <strong>{log.actorName}</strong> ({log.actorRole})
                                                            {log.fromStatus && log.toStatus && ` • Transition: ${log.fromStatus} → ${log.toStatus}`}
                                                        </p>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ESCALATION MODAL */}
            {showEscalateModal && (
                <div className='fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl border border-gray-200 shadow-2xl w-full max-w-md p-6 flex flex-col gap-4'>
                        <div className='flex items-center justify-between'>
                            <h3 className='font-bold text-rose-800 text-base flex items-center gap-2'>
                                <AlertTriangle className='w-5 h-5 text-rose-600' />
                                Escalate Support Ticket #{activeTicket?.ticketId}
                            </h3>
                            <button
                                onClick={() => setShowEscalateModal(false)}
                                className='text-gray-400 hover:text-gray-700 font-bold'
                            >
                                ✕
                            </button>
                        </div>

                        <p className='text-xs text-gray-600'>
                            Escalating will raise the ticket priority to <strong>Urgent</strong>, notify platform management, and record the escalation reason in the permanent compliance audit log.
                        </p>

                        <form onSubmit={handleEscalate} className='flex flex-col gap-3'>
                            <div>
                                <label className='block font-semibold text-gray-700 text-xs mb-1'>
                                    Escalation Reason *
                                </label>
                                <textarea
                                    rows='3'
                                    required
                                    value={escalationReason}
                                    onChange={(e) => setEscalationReason(e.target.value)}
                                    placeholder='Specify why this query cannot be resolved at the current tier...'
                                    className='w-full border border-gray-200 rounded-xl p-3 text-xs outline-none focus:border-rose-600'
                                ></textarea>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 text-xs mb-1'>
                                    Target Escalation Department (Optional)
                                </label>
                                <select
                                    value={escalationTargetDept}
                                    onChange={(e) => setEscalationTargetDept(e.target.value)}
                                    className='w-full border border-gray-200 rounded-xl px-3 py-2 text-xs bg-gray-50 outline-none focus:border-rose-600'
                                >
                                    <option value=''>Keep Current Department</option>
                                    {QUERY_DEPARTMENTS.filter(d => d !== 'All').map(d => (
                                        <option key={d} value={d}>{d}</option>
                                    ))}
                                </select>
                            </div>

                            <div className='flex items-center justify-end gap-2 mt-2'>
                                <button
                                    type='button'
                                    onClick={() => setShowEscalateModal(false)}
                                    className='px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-50'
                                >
                                    Cancel
                                </button>
                                <button
                                    type='submit'
                                    className='px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs'
                                >
                                    Confirm Escalation
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default AdminMessages
