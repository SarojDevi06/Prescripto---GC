import React, { useContext, useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { toast } from 'react-toastify'
import {
    Users,
    UserPlus,
    Search,
    Shield,
    CheckCircle2,
    XCircle,
    Edit2,
    Trash2,
    Lock,
    Mail,
    Phone,
    Building2,
    Briefcase,
    Activity
} from 'lucide-react'
import PasswordField from '../../components/PasswordField'

const STAFF_ROLES = [
    'Support Executive',
    'Technical Support',
    'Payment Support',
    'Doctor/Hospital Coordinator',
    'Clinical Support Coordinator'
]

const QUERY_DEPARTMENTS = [
    'General Support',
    'Appointment Support',
    'Payment Support',
    'Technical Support',
    'Doctor/Hospital Coordinator',
    'Clinical Support'
]

const PERMISSION_OPTIONS = [
    { key: 'view_queries', label: 'View Queries' },
    { key: 'reply_queries', label: 'Reply to Patients' },
    { key: 'update_status', label: 'Update Lifecycle Status' },
    { key: 'add_notes', label: 'Add Internal Notes' },
    { key: 'escalate_queries', label: 'Escalate Unresolved Queries' }
]

const AdminStaff = () => {
    const { backendUrl, aToken } = useContext(AppContext)

    const [staffList, setStaffList] = useState([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [selectedDept, setSelectedDept] = useState('All')
    const [selectedRole, setSelectedRole] = useState('All')
    const [selectedStatus, setSelectedStatus] = useState('All')

    // Modal state for Add / Edit
    const [showModal, setShowModal] = useState(false)
    const [isEditing, setIsEditing] = useState(false)
    const [editingId, setEditingId] = useState(null)
    const [submitting, setSubmitting] = useState(false)

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        phone: '',
        role: 'Support Executive',
        department: 'General Support',
        permissions: ['view_queries', 'reply_queries', 'update_status', 'add_notes', 'escalate_queries']
    })

    const [debouncedSearch, setDebouncedSearch] = useState('')

    // Debounce search input to avoid duplicate network calls while typing
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery)
        }, 300)
        return () => clearTimeout(timer)
    }, [searchQuery])

    const fetchStaff = useCallback(async () => {
        if (!aToken) return
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (debouncedSearch) params.set('search', debouncedSearch.trim())
            if (selectedDept !== 'All') params.set('department', selectedDept)
            if (selectedRole !== 'All') params.set('role', selectedRole)
            if (selectedStatus === 'active') params.set('status', 'active')
            if (selectedStatus === 'inactive') params.set('status', 'inactive')

            const { data } = await axios.get(`${backendUrl}/api/admin/staff?${params.toString()}`, {
                headers: { token: aToken }
            })

            if (data.success) {
                setStaffList(data.staff || [])
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Fetch staff error:', error)
            toast.error(error.response?.data?.message || 'Failed to load staff list.')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, aToken, debouncedSearch, selectedDept, selectedRole, selectedStatus])

    useEffect(() => {
        if (aToken) {
            fetchStaff()
        }
    }, [aToken, fetchStaff])

    const openCreateModal = () => {
        setIsEditing(false)
        setEditingId(null)
        setFormData({
            name: '',
            email: '',
            password: '',
            phone: '',
            role: 'Support Executive',
            department: 'General Support',
            permissions: ['view_queries', 'reply_queries', 'update_status', 'add_notes', 'escalate_queries']
        })
        setShowModal(true)
    }

    const openEditModal = (staff) => {
        setIsEditing(true)
        setEditingId(staff._id)
        setFormData({
            name: staff.name,
            email: staff.email,
            password: '', // Leave empty to keep unchanged
            phone: staff.phone || '',
            role: staff.role,
            department: staff.department,
            permissions: staff.permissions || []
        })
        setShowModal(true)
    }

    const handleFormSubmit = async (e) => {
        e.preventDefault()
        setSubmitting(true)
        try {
            if (isEditing) {
                const updatePayload = {
                    name: formData.name,
                    phone: formData.phone,
                    role: formData.role,
                    department: formData.department,
                    permissions: formData.permissions
                }
                if (formData.password.trim()) {
                    updatePayload.password = formData.password.trim()
                }

                const { data } = await axios.put(`${backendUrl}/api/admin/staff/${editingId}`, updatePayload, {
                    headers: { token: aToken }
                })

                if (data.success) {
                    toast.success('Staff profile updated successfully.')
                    setShowModal(false)
                    fetchStaff()
                } else {
                    toast.error(data.message)
                }
            } else {
                const { data } = await axios.post(`${backendUrl}/api/admin/staff`, formData, {
                    headers: { token: aToken }
                })

                if (data.success) {
                    toast.success(data.message || 'Staff member created successfully.')
                    setShowModal(false)
                    fetchStaff()
                } else {
                    toast.error(data.message)
                }
            }
        } catch (error) {
            console.error('Save staff error:', error)
            toast.error(error.response?.data?.message || 'Operation failed.')
        } finally {
            setSubmitting(false)
        }
    }

    const handleToggleStatus = async (staff) => {
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/staff/${staff._id}/status`,
                {},
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success(data.message)
                setStaffList(prev =>
                    prev.map(s => (s._id === staff._id ? { ...s, isActive: data.isActive } : s))
                )
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to toggle status.')
        }
    }

    const handleDeleteStaff = async (staff) => {
        if (!window.confirm(`Are you sure you want to remove staff member "${staff.name}"? Any active tickets assigned to them will be returned to Reviewed status.`)) {
            return
        }

        try {
            const { data } = await axios.delete(`${backendUrl}/api/admin/staff/${staff._id}`, {
                headers: { token: aToken }
            })
            if (data.success) {
                toast.success(data.message)
                fetchStaff()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete staff.')
        }
    }

    const togglePermission = (permKey) => {
        setFormData(prev => {
            const current = new Set(prev.permissions)
            if (current.has(permKey)) {
                current.delete(permKey)
            } else {
                current.add(permKey)
            }
            return { ...prev, permissions: Array.from(current) }
        })
    }

    return (
        <div className='flex flex-col gap-6'>
            {/* Header */}
            <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
                <div>
                    <h1 className='text-2xl font-bold text-gray-900'>Support Staff & Role Management</h1>
                    <p className='text-xs text-gray-500 mt-1'>
                        Authorize support executives, coordinators, and technical leads with role-based query permissions.
                    </p>
                </div>
                <button
                    onClick={openCreateModal}
                    className='bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs inline-flex items-center gap-2 transition shrink-0'
                >
                    <UserPlus className='w-4 h-4' />
                    Add Staff Member
                </button>
            </div>

            {/* Quick Metrics Bar */}
            <div className='grid grid-cols-2 sm:grid-cols-4 gap-4'>
                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-400 mb-1'>
                        <span className='text-xs font-semibold'>Total Staff</span>
                        <Users className='w-4 h-4 text-purple-600' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900'>{staffList.length}</p>
                    <span className='text-[10px] text-gray-400'>Authorized members</span>
                </div>
                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-400 mb-1'>
                        <span className='text-xs font-semibold'>Active Accounts</span>
                        <CheckCircle2 className='w-4 h-4 text-emerald-600' />
                    </div>
                    <p className='text-2xl font-bold text-emerald-700'>
                        {staffList.filter(s => s.isActive).length}
                    </p>
                    <span className='text-[10px] text-emerald-600'>Accepting tickets</span>
                </div>
                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-400 mb-1'>
                        <span className='text-xs font-semibold'>Open Assigned</span>
                        <Activity className='w-4 h-4 text-amber-500' />
                    </div>
                    <p className='text-2xl font-bold text-amber-700'>
                        {staffList.reduce((sum, s) => sum + (s.openQueries || 0), 0)}
                    </p>
                    <span className='text-[10px] text-amber-600'>Tickets in progress</span>
                </div>
                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-400 mb-1'>
                        <span className='text-xs font-semibold'>Resolved Total</span>
                        <Shield className='w-4 h-4 text-blue-600' />
                    </div>
                    <p className='text-2xl font-bold text-blue-700'>
                        {staffList.reduce((sum, s) => sum + (s.resolvedQueries || 0), 0)}
                    </p>
                    <span className='text-[10px] text-blue-600'>Completed resolutions</span>
                </div>
            </div>

            {/* Filters Bar */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs flex flex-wrap items-center gap-3 justify-between'>
                <div className='relative w-full sm:w-64'>
                    <Search className='w-4 h-4 text-gray-400 absolute left-3 top-3' />
                    <input
                        type='text'
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder='Search staff by name, email...'
                        className='w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-purple-600 focus:bg-white'
                    />
                </div>

                <div className='flex flex-wrap items-center gap-2'>
                    <select
                        value={selectedDept}
                        onChange={(e) => setSelectedDept(e.target.value)}
                        className='text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 outline-none focus:bg-white focus:border-purple-600'
                    >
                        <option value='All'>All Departments</option>
                        {QUERY_DEPARTMENTS.map(d => (
                            <option key={d} value={d}>{d}</option>
                        ))}
                    </select>

                    <select
                        value={selectedRole}
                        onChange={(e) => setSelectedRole(e.target.value)}
                        className='text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 outline-none focus:bg-white focus:border-purple-600'
                    >
                        <option value='All'>All Roles</option>
                        {STAFF_ROLES.map(r => (
                            <option key={r} value={r}>{r}</option>
                        ))}
                    </select>

                    <select
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        className='text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 outline-none focus:bg-white focus:border-purple-600'
                    >
                        <option value='All'>All Statuses</option>
                        <option value='active'>Active Only</option>
                        <option value='inactive'>Deactivated Only</option>
                    </select>
                </div>
            </div>

            {/* Staff Table */}
            <div className='bg-white border border-gray-200/90 rounded-2xl shadow-xs overflow-hidden'>
                {loading ? (
                    <div className='py-16 text-center text-xs text-gray-400'>
                        Loading authorized staff accounts...
                    </div>
                ) : staffList.length === 0 ? (
                    <div className='py-16 text-center text-xs text-gray-400'>
                        No staff members found matching criteria. Click "Add Staff Member" to authorize support personnel.
                    </div>
                ) : (
                    <div className='overflow-x-auto'>
                        <table className='w-full text-left text-xs'>
                            <thead className='bg-gray-50/70 border-b border-gray-200 text-gray-500 font-semibold uppercase tracking-wider text-[10px]'>
                                <tr>
                                    <th className='py-3.5 px-4'>Staff Member</th>
                                    <th className='py-3.5 px-4'>Role & Department</th>
                                    <th className='py-3.5 px-4'>Status</th>
                                    <th className='py-3.5 px-4'>Workload</th>
                                    <th className='py-3.5 px-4'>Permissions</th>
                                    <th className='py-3.5 px-4 text-right'>Actions</th>
                                </tr>
                            </thead>
                            <tbody className='divide-y divide-gray-100 text-gray-700'>
                                {staffList.map((staff) => (
                                    <tr key={staff._id} className='hover:bg-slate-50/60 transition'>
                                        <td className='py-3.5 px-4'>
                                            <div>
                                                <p className='font-bold text-gray-900'>{staff.name}</p>
                                                <p className='text-[11px] text-gray-500 flex items-center gap-1 mt-0.5'>
                                                    <Mail className='w-3 h-3' />
                                                    {staff.email}
                                                </p>
                                                {staff.phone && (
                                                    <p className='text-[11px] text-gray-400 flex items-center gap-1 mt-0.5'>
                                                        <Phone className='w-3 h-3' />
                                                        {staff.phone}
                                                    </p>
                                                )}
                                            </div>
                                        </td>
                                        <td className='py-3.5 px-4'>
                                            <div>
                                                <span className='font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-md text-[11px]'>
                                                    {staff.role}
                                                </span>
                                                <p className='text-[11px] text-gray-500 mt-1 flex items-center gap-1'>
                                                    <Building2 className='w-3 h-3 text-gray-400' />
                                                    {staff.department}
                                                </p>
                                            </div>
                                        </td>
                                        <td className='py-3.5 px-4'>
                                            <button
                                                onClick={() => handleToggleStatus(staff)}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold text-[10px] transition ${
                                                    staff.isActive
                                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                                        : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                                                }`}
                                            >
                                                {staff.isActive ? (
                                                    <>
                                                        <CheckCircle2 className='w-3 h-3' />
                                                        Active
                                                    </>
                                                ) : (
                                                    <>
                                                        <XCircle className='w-3 h-3' />
                                                        Deactivated
                                                    </>
                                                )}
                                            </button>
                                        </td>
                                        <td className='py-3.5 px-4'>
                                            <div className='flex items-center gap-3'>
                                                <div>
                                                    <p className='text-[10px] uppercase text-gray-400 font-bold'>Open</p>
                                                    <p className='font-bold text-amber-700 text-sm'>{staff.openQueries || 0}</p>
                                                </div>
                                                <div className='h-6 w-px bg-gray-200'></div>
                                                <div>
                                                    <p className='text-[10px] uppercase text-gray-400 font-bold'>Resolved</p>
                                                    <p className='font-bold text-blue-700 text-sm'>{staff.resolvedQueries || 0}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className='py-3.5 px-4'>
                                            <span className='text-[11px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md'>
                                                {staff.permissions?.length || 0} permissions
                                            </span>
                                        </td>
                                        <td className='py-3.5 px-4 text-right'>
                                            <div className='flex items-center justify-end gap-1.5'>
                                                <button
                                                    onClick={() => openEditModal(staff)}
                                                    className='p-1.5 text-gray-500 hover:text-purple-700 hover:bg-purple-50 rounded-lg transition'
                                                    title='Edit Staff Member'
                                                >
                                                    <Edit2 className='w-3.5 h-3.5' />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteStaff(staff)}
                                                    className='p-1.5 text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition'
                                                    title='Delete Account'
                                                >
                                                    <Trash2 className='w-3.5 h-3.5' />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Create / Edit Staff Modal */}
            {showModal && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl border border-gray-200 shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto'>
                        <div className='flex items-center justify-between pb-4 border-b border-gray-100'>
                            <div>
                                <h3 className='font-bold text-gray-900 text-base'>
                                    {isEditing ? 'Edit Staff Account' : 'Authorize New Staff Member'}
                                </h3>
                                <p className='text-xs text-gray-500 mt-0.5'>
                                    Configure role, department and ticket handling permissions.
                                </p>
                            </div>
                            <button
                                onClick={() => setShowModal(false)}
                                className='text-gray-400 hover:text-gray-700 p-1 rounded-lg'
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleFormSubmit} className='mt-5 flex flex-col gap-4 text-xs'>
                            {/* Name */}
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Full Name *</label>
                                <input
                                    type='text'
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder='e.g. Gurpreet Singh'
                                    className='w-full border border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            {/* Email */}
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Work Email Address *</label>
                                <input
                                    type='email'
                                    required
                                    disabled={isEditing}
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    placeholder='staff@prescripto.org'
                                    className='w-full border border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-purple-600 disabled:bg-gray-100 disabled:text-gray-500'
                                />
                            </div>

                            {/* Password */}
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>
                                    {isEditing ? 'New Password (leave blank to keep current)' : 'Password *'}
                                </label>
                                <PasswordField
                                    id='staff-password'
                                    required={!isEditing}
                                    minLength={8}
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    placeholder='At least 8 characters'
                                    autoComplete='new-password'
                                    className='px-3 py-2 text-xs border-gray-200 focus:border-purple-600'
                                />
                            </div>

                            {/* Phone */}
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Phone Number</label>
                                <input
                                    type='tel'
                                    value={formData.phone}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                    placeholder='10 to 15 digits'
                                    className='w-full border border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-purple-600'
                                />
                            </div>

                            {/* Role & Department */}
                            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>Staff Role *</label>
                                    <select
                                        value={formData.role}
                                        onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                        className='w-full border border-gray-200 rounded-xl px-3 py-2 bg-white outline-none focus:border-purple-600'
                                    >
                                        {STAFF_ROLES.map(r => (
                                            <option key={r} value={r}>{r}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className='block font-semibold text-gray-700 mb-1'>Department *</label>
                                    <select
                                        value={formData.department}
                                        onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                                        className='w-full border border-gray-200 rounded-xl px-3 py-2 bg-white outline-none focus:border-purple-600'
                                    >
                                        {QUERY_DEPARTMENTS.map(d => (
                                            <option key={d} value={d}>{d}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Permissions Checklist */}
                            <div>
                                <label className='block font-semibold text-gray-700 mb-2'>Assigned Permissions</label>
                                <div className='grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-gray-200'>
                                    {PERMISSION_OPTIONS.map((perm) => (
                                        <label key={perm.key} className='flex items-center gap-2 cursor-pointer select-none'>
                                            <input
                                                type='checkbox'
                                                checked={formData.permissions.includes(perm.key)}
                                                onChange={() => togglePermission(perm.key)}
                                                className='accent-purple-700 rounded'
                                            />
                                            <span className='text-[11px] font-medium text-gray-700'>{perm.label}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Modal Actions */}
                            <div className='flex items-center justify-end gap-2.5 pt-4 border-t border-gray-100 mt-2'>
                                <button
                                    type='button'
                                    onClick={() => setShowModal(false)}
                                    className='px-4 py-2 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-100 transition'
                                >
                                    Cancel
                                </button>
                                <button
                                    type='submit'
                                    disabled={submitting}
                                    className='px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-xl font-semibold shadow-xs transition disabled:opacity-50'
                                >
                                    {submitting ? 'Saving...' : isEditing ? 'Update Staff Member' : 'Authorize Staff'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default AdminStaff
