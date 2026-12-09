import React, { useContext, useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { toast } from 'react-toastify'
import {
    Search,
    ShieldCheck,
    Lock,
    Unlock,
    ChevronLeft,
    ChevronRight
} from 'lucide-react'

const AdminPatients = () => {
    const { backendUrl, aToken } = useContext(AppContext)

    const [patients, setPatients] = useState([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [totalPatients, setTotalPatients] = useState(0)
    const [togglingBlock, setTogglingBlock] = useState(null)
    const [blockConfirmTarget, setBlockConfirmTarget] = useState(null)

    const fetchPatients = useCallback(async () => {
        if (!aToken) return
        setLoading(true)
        try {
            const params = new URLSearchParams()
            params.set('page', page)
            if (searchQuery) params.set('search', searchQuery.trim())

            const { data } = await axios.get(
                `${backendUrl}/api/admin/patients?${params.toString()}`,
                { headers: { token: aToken } }
            )

            if (data.success) {
                setPatients(data.patients || [])
                setTotalPages(data.pages || 1)
                setTotalPatients(data.total || 0)
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Fetch patients error:', error)
            toast.error(error.response?.data?.message || 'Failed to load patients list')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, aToken, page, searchQuery])

    useEffect(() => {
        fetchPatients()
    }, [fetchPatients])

    // Toggle Block / Unblock Patient
    const handleToggleBlock = async (patientId, currentBlockedState) => {
        const nextState = !currentBlockedState
        setTogglingBlock(patientId)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/patients/${patientId}/block`,
                { blocked: nextState },
                { headers: { token: aToken } }
            )

            if (data.success) {
                toast.success(data.message || (nextState ? 'Patient blocked' : 'Patient unblocked'))
                setBlockConfirmTarget(null)
                fetchPatients()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Block patient error:', error)
            toast.error(error.response?.data?.message || 'Failed to update patient status')
        } finally {
            setTogglingBlock(null)
        }
    }

    return (
        <div className='flex flex-col gap-6'>
            {/* Header */}
            <div>
                <h1 className='text-2xl font-bold text-gray-900'>Patient Management</h1>
                <p className='text-xs text-gray-500 mt-1'>
                    Total Registered Patients: <strong>{totalPatients}</strong> • Review registered accounts and manage security access.
                </p>
            </div>

            {/* Search Bar */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs flex items-center justify-between'>
                <div className='relative w-full max-w-sm'>
                    <Search className='w-4 h-4 text-gray-400 absolute left-3 top-3' />
                    <input
                        type='text'
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value)
                            setPage(1)
                        }}
                        placeholder='Search patient by name or email...'
                        className='w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-purple-600 focus:bg-white'
                    />
                </div>

                {searchQuery && (
                    <button
                        onClick={() => {
                            setSearchQuery('')
                            setPage(1)
                        }}
                        className='text-xs text-rose-600 hover:underline px-2'
                    >
                        Clear search
                    </button>
                )}
            </div>

            {/* Patients Table */}
            <div className='bg-white border border-gray-200/90 rounded-2xl shadow-xs overflow-hidden'>
                <div className='overflow-x-auto'>
                    <table className='w-full text-left text-xs'>
                        <thead className='bg-slate-50 border-b border-gray-200/80 text-gray-500 font-bold uppercase tracking-wider text-[10px]'>
                            <tr>
                                <th className='py-3.5 px-4'>Patient Name</th>
                                <th className='py-3.5 px-4'>Email & Phone</th>
                                <th className='py-3.5 px-4'>Gender / DOB</th>
                                <th className='py-3.5 px-4'>City / Address</th>
                                <th className='py-3.5 px-4'>Account Status</th>
                                <th className='py-3.5 px-4 text-right'>Action</th>
                            </tr>
                        </thead>

                        <tbody className='divide-y divide-gray-100'>
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className='py-12 text-center text-gray-400'>
                                        Loading patients...
                                    </td>
                                </tr>
                            ) : patients.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className='py-12 text-center text-gray-400'>
                                        No registered patients found.
                                    </td>
                                </tr>
                            ) : (
                                patients.map((p) => {
                                    const isBlocked = !!p.isBlocked
                                    const addressLine = [p.address?.line1, p.address?.line2]
                                        .filter(Boolean)
                                        .join(', ')

                                    return (
                                        <tr key={p._id} className='hover:bg-slate-50/50 transition'>
                                            <td className='py-3.5 px-4 font-bold text-gray-900'>
                                                {p.name}
                                            </td>

                                            <td className='py-3.5 px-4'>
                                                <p className='text-gray-700'>{p.email}</p>
                                                <span className='text-[10px] text-gray-400 block'>
                                                    {p.phone || 'No phone'}
                                                </span>
                                            </td>

                                            <td className='py-3.5 px-4 text-gray-600'>
                                                {p.gender || 'Not specified'} • {p.dob || 'Not specified'}
                                            </td>

                                            <td className='py-3.5 px-4 max-w-xs truncate text-gray-600'>
                                                {addressLine || 'Not provided'}
                                            </td>

                                            <td className='py-3.5 px-4'>
                                                {isBlocked ? (
                                                    <span className='inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200 uppercase'>
                                                        <Lock className='w-3 h-3' />
                                                        Blocked
                                                    </span>
                                                ) : (
                                                    <span className='inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 uppercase'>
                                                        <ShieldCheck className='w-3 h-3' />
                                                        Active
                                                    </span>
                                                )}
                                            </td>

                                            <td className='py-3.5 px-4 text-right'>
                                                <button
                                                    onClick={() => setBlockConfirmTarget({
                                                        _id: p._id,
                                                        isBlocked,
                                                        name: p.name
                                                    })}
                                                    disabled={togglingBlock === p._id}
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1 ${
                                                        isBlocked
                                                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                                                            : 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                                                    }`}
                                                >
                                                    {isBlocked ? (
                                                        <>
                                                            <Unlock className='w-3.5 h-3.5' />
                                                            Unblock
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Lock className='w-3.5 h-3.5' />
                                                            Block
                                                        </>
                                                    )}
                                                </button>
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

            {/* Block / Unblock Confirmation Modal */}
            {blockConfirmTarget && (
                <div className='fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4'>
                    <div className='bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200'>
                        <h3 className='text-base font-bold text-gray-900'>
                            {blockConfirmTarget.isBlocked ? 'Unblock Patient?' : 'Block Patient?'}
                        </h3>
                        <p className='text-xs text-gray-600 mt-2 leading-relaxed'>
                            {blockConfirmTarget.isBlocked
                                ? `Unblock patient "${blockConfirmTarget.name}"? They will regain access to log in and book appointments.`
                                : `Are you sure you want to block "${blockConfirmTarget.name}"? They will be unable to log in or book appointments.`}
                        </p>
                        <div className='mt-6 flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={() => setBlockConfirmTarget(null)}
                                disabled={togglingBlock === blockConfirmTarget._id}
                                className='px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='button'
                                onClick={() => handleToggleBlock(blockConfirmTarget._id, blockConfirmTarget.isBlocked)}
                                disabled={togglingBlock === blockConfirmTarget._id}
                                className={`px-5 py-2 rounded-full text-xs font-semibold text-white disabled:opacity-50 ${
                                    blockConfirmTarget.isBlocked
                                        ? 'bg-emerald-600 hover:bg-emerald-700'
                                        : 'bg-rose-600 hover:bg-rose-700'
                                }`}
                            >
                                {togglingBlock === blockConfirmTarget._id
                                    ? 'Updating...'
                                    : blockConfirmTarget.isBlocked
                                    ? 'Unblock'
                                    : 'Block Patient'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default AdminPatients
