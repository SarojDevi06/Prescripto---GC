import React, { useContext, useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../../context/AppContext'
import { ClipboardList, Search, ChevronLeft, ChevronRight } from 'lucide-react'

const TARGET_TYPES = ['all', 'hospital', 'doctor', 'specialty', 'import', 'system']

const AdminAuditLogs = () => {
    const { backendUrl, aToken } = useContext(AppContext)

    const [logs, setLogs] = useState([])
    const [loading, setLoading] = useState(true)
    const [targetType, setTargetType] = useState('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)

    const fetchLogs = useCallback(async () => {
        if (!aToken) return
        setLoading(true)
        try {
            const params = new URLSearchParams()
            params.set('page', String(page))
            if (targetType !== 'all') params.set('targetType', targetType)
            if (searchQuery.trim()) params.set('search', searchQuery.trim())

            const { data } = await axios.get(
                `${backendUrl}/api/admin/audit-logs?${params.toString()}`,
                { headers: { token: aToken } }
            )
            if (data.success) {
                setLogs(data.logs || [])
                setTotalPages(data.pages || 1)
            } else {
                toast.error(data.message || 'Unable to load audit logs')
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Unable to load audit logs')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, aToken, page, targetType, searchQuery])

    useEffect(() => {
        fetchLogs()
    }, [fetchLogs])

    return (
        <div className='flex flex-col gap-6'>
            <div>
                <h1 className='text-2xl font-bold text-gray-900 flex items-center gap-2'>
                    <ClipboardList className='w-6 h-6 text-purple-700' />
                    Audit & Verification Logs
                </h1>
                <p className='text-xs text-gray-500 mt-1'>
                    Immutable trail of hospital verifications, doctor credential approvals, specialty changes, and bulk CSV imports.
                </p>
            </div>

            <div className='bg-white border border-gray-200 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between'>
                <div className='relative w-full md:max-w-xs'>
                    <Search className='w-4 h-4 text-gray-400 absolute left-3 top-3' />
                    <input
                        type='text'
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value)
                            setPage(1)
                        }}
                        placeholder='Search summary, actor, or target...'
                        className='w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-purple-600'
                    />
                </div>

                <div className='flex flex-wrap gap-1.5'>
                    {TARGET_TYPES.map((tp) => (
                        <button
                            key={tp}
                            type='button'
                            onClick={() => {
                                setTargetType(tp)
                                setPage(1)
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                                targetType === tp
                                    ? 'bg-purple-700 text-white'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            {tp}
                        </button>
                    ))}
                </div>
            </div>

            <div className='bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden'>
                <div className='overflow-x-auto'>
                    <table className='w-full text-left text-xs'>
                        <thead className='bg-slate-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[10px]'>
                            <tr>
                                <th className='py-3.5 px-4'>Timestamp</th>
                                <th className='py-3.5 px-4'>Category</th>
                                <th className='py-3.5 px-4'>Action</th>
                                <th className='py-3.5 px-4'>Target</th>
                                <th className='py-3.5 px-4'>Summary</th>
                            </tr>
                        </thead>
                        <tbody className='divide-y divide-gray-100'>
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className='py-12 text-center text-gray-400'>
                                        Loading audit logs...
                                    </td>
                                </tr>
                            ) : logs.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className='py-12 text-center text-gray-400'>
                                        No audit records found yet. Admin updates and verifications will appear here automatically.
                                    </td>
                                </tr>
                            ) : (
                                logs.map((log) => (
                                    <tr key={log._id} className='hover:bg-slate-50/50 transition'>
                                        <td className='py-3 px-4 text-gray-500 whitespace-nowrap'>
                                            {new Date(log.createdAt).toLocaleString('en-IN', {
                                                dateStyle: 'medium',
                                                timeStyle: 'short'
                                            })}
                                        </td>
                                        <td className='py-3 px-4'>
                                            <span className='px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-purple-50 text-purple-700'>
                                                {log.targetType}
                                            </span>
                                        </td>
                                        <td className='py-3 px-4 font-mono text-[11px] text-gray-700'>
                                            {log.action}
                                        </td>
                                        <td className='py-3 px-4 font-semibold text-gray-900'>
                                            {log.targetName || '-'}
                                        </td>
                                        <td className='py-3 px-4 text-gray-700'>
                                            {log.summary}
                                        </td>
                                    </tr>
                                ))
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
        </div>
    )
}

export default AdminAuditLogs
