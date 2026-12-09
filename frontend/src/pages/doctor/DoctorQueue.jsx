import React, { useContext, useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { toast } from 'react-toastify'
import {
    Users,
    Play,
    Check,
    RefreshCw,
    AlertCircle,
    Phone
} from 'lucide-react'

const DoctorQueue = () => {
    const { backendUrl, dToken } = useContext(AppContext)

    const [queueData, setQueueData] = useState(null)
    const [loading, setLoading] = useState(true)
    const [updatingId, setUpdatingId] = useState(null)

    const fetchQueue = useCallback(async () => {
        try {
            const { data } = await axios.get(`${backendUrl}/api/doctor/queue`, {
                headers: { token: dToken }
            })

            if (data.success) {
                setQueueData(data)
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Queue load error:', error)
            toast.error(error.response?.data?.message || 'Failed to load clinic queue')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, dToken])

    useEffect(() => {
        fetchQueue()
        // Auto-refresh queue every 20 seconds
        const timer = setInterval(fetchQueue, 20000)
        return () => clearInterval(timer)
    }, [fetchQueue])

    // Update Queue Status
    const updatePatientQueueStatus = async (appointmentId, queueStatus) => {
        setUpdatingId(appointmentId)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/appointments/${appointmentId}/queue`,
                { queueStatus },
                { headers: { token: dToken } }
            )

            if (data.success) {
                toast.success(`Patient marked as "${queueStatus}"`)
                fetchQueue()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Queue update error:', error)
            toast.error(error.response?.data?.message || 'Failed to update queue status')
        } finally {
            setUpdatingId(null)
        }
    }

    if (loading) {
        return (
            <div className='py-28 text-center text-gray-500 text-sm'>
                <div className='w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                Loading today's live clinical queue...
            </div>
        )
    }

    const { date, queue = [], finished = 0, totalToday = 0 } = queueData || {}

    const normalizedQueue = queue.map((entry, idx) => ({
        position: entry.position ?? idx + 1,
        ahead: entry.ahead ?? idx,
        estimatedWaitMinutes: entry.estimatedWaitMinutes ?? 0,
        appointment: entry.appointment || entry
    }))

    const currentlyServing = normalizedQueue.find(
        (item) => item.appointment?.queueStatus === 'In consultation'
    )?.appointment || null

    const totalWaiting = normalizedQueue.filter(
        (item) => ['Not arrived', 'Waiting'].includes(item.appointment?.queueStatus)
    ).length

    return (
        <div className='flex flex-col gap-6'>
            {/* Header */}
            <div className='flex items-center justify-between pb-2'>
                <div>
                    <h1 className='text-2xl font-bold text-gray-900'>Live Clinic Queue</h1>
                    <p className='text-xs text-gray-500 mt-1'>
                        Date: <strong className='text-gray-800'>{date}</strong> • {finished} of {totalToday} visits completed today.
                    </p>
                </div>

                <button
                    onClick={fetchQueue}
                    className='inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-emerald-700 bg-white border border-gray-200 px-3 py-1.5 rounded-xl shadow-2xs hover:bg-emerald-50 transition'
                >
                    <RefreshCw className='w-3.5 h-3.5' />
                    Refresh Queue
                </button>
            </div>

            {/* Currently In Consultation Banner */}
            {currentlyServing ? (
                <div className='bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-3xl p-6 sm:p-8 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
                    <div>
                        <span className='text-[10px] font-bold uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full'>
                            Currently In Consultation
                        </span>
                        <h2 className='text-2xl font-bold mt-2'>
                            {currentlyServing.userId?.name || 'Patient'}
                        </h2>
                        <div className='flex items-center gap-4 text-xs text-emerald-100 mt-1'>
                            <span>Slot Time: {currentlyServing.time}</span>
                            {currentlyServing.userId?.phone && (
                                <span className='flex items-center gap-1'>
                                    <Phone className='w-3 h-3' />
                                    {currentlyServing.userId.phone}
                                </span>
                            )}
                        </div>
                    </div>

                    <button
                        onClick={() => updatePatientQueueStatus(currentlyServing._id, 'Done')}
                        disabled={updatingId === currentlyServing._id}
                        className='bg-white text-emerald-800 hover:bg-emerald-50 text-xs font-bold px-6 py-3 rounded-full shadow-md transition inline-flex items-center gap-2 shrink-0'
                    >
                        <Check className='w-4 h-4 text-emerald-600' />
                        Finish Consultation
                    </button>
                </div>
            ) : (
                <div className='bg-slate-100 border border-slate-200 rounded-2xl p-6 text-center text-slate-600 text-xs flex items-center justify-center gap-2'>
                    <AlertCircle className='w-4 h-4 text-slate-400' />
                    <span>No patient is currently inside the consultation room.</span>
                </div>
            )}

            {/* Today's Queue List */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs'>
                <div className='flex items-center justify-between mb-4 pb-3 border-b border-gray-100'>
                    <h3 className='text-sm font-bold text-gray-900 flex items-center gap-2'>
                        <Users className='w-4 h-4 text-emerald-600' />
                        Waiting Room Queue ({totalWaiting} waiting)
                    </h3>
                    <span className='text-xs text-gray-400'>
                        Sorted by appointment slot
                    </span>
                </div>

                {normalizedQueue.length === 0 ? (
                    <div className='py-16 text-center text-xs text-gray-400'>
                        No confirmed patient appointments scheduled for today.
                    </div>
                ) : (
                    <div className='flex flex-col gap-3'>
                        {normalizedQueue.map((entry) => {
                            const item = entry.appointment
                            if (!item) return null

                            const isCurrent = item.queueStatus === 'In consultation'
                            const isDone = item.queueStatus === 'Done'
                            const isWaiting = item.queueStatus === 'Waiting'

                            return (
                                <div
                                    key={item._id}
                                    className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                                        isCurrent
                                            ? 'bg-emerald-50/70 border-emerald-300 shadow-xs'
                                            : isDone
                                            ? 'bg-gray-50 border-gray-200 opacity-60'
                                            : isWaiting
                                            ? 'bg-blue-50/50 border-blue-200'
                                            : 'bg-white border-gray-200'
                                    }`}
                                >
                                    {/* Left: Queue # and Patient details */}
                                    <div className='flex items-center gap-4'>
                                        <div
                                            className={`w-10 h-10 rounded-xl font-bold flex items-center justify-center text-sm shrink-0 ${
                                                isCurrent
                                                    ? 'bg-emerald-600 text-white shadow-xs'
                                                    : isDone
                                                    ? 'bg-gray-200 text-gray-500'
                                                    : 'bg-slate-100 text-slate-700'
                                            }`}
                                        >
                                            #{entry.position}
                                        </div>

                                        <div>
                                            <div className='flex items-center gap-2'>
                                                <h4 className='font-bold text-gray-900 text-sm'>
                                                    {item.userId?.name || 'Patient'}
                                                </h4>

                                                <span
                                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                                        isCurrent
                                                            ? 'bg-emerald-600 text-white'
                                                            : isWaiting
                                                            ? 'bg-blue-100 text-blue-700'
                                                            : isDone
                                                            ? 'bg-gray-200 text-gray-600'
                                                            : 'bg-gray-100 text-gray-600'
                                                    }`}
                                                >
                                                    {item.queueStatus}
                                                </span>
                                            </div>

                                            <p className='text-xs text-gray-500 mt-0.5'>
                                                Scheduled Time: <strong>{item.time}</strong>
                                                {item.userId?.phone && ` • Phone: ${item.userId.phone}`}
                                                {!isCurrent && !isDone && ` • Est. wait: ~${entry.estimatedWaitMinutes} mins`}
                                            </p>

                                            {item.reason && (
                                                <p className='text-[11px] text-gray-600 mt-1 italic'>
                                                    "{item.reason}"
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Right: Status Flow Action Buttons */}
                                    <div className='flex items-center gap-2 w-full sm:w-auto justify-end'>
                                        {item.queueStatus === 'Not arrived' && (
                                            <button
                                                onClick={() => updatePatientQueueStatus(item._id, 'Waiting')}
                                                disabled={updatingId === item._id}
                                                className='px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 transition'
                                            >
                                                Mark Arrived
                                            </button>
                                        )}

                                        {item.queueStatus !== 'In consultation' && item.queueStatus !== 'Done' && (
                                            <button
                                                onClick={() => updatePatientQueueStatus(item._id, 'In consultation')}
                                                disabled={updatingId === item._id}
                                                className='inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition'
                                            >
                                                <Play className='w-3 h-3 fill-current' />
                                                Call In
                                            </button>
                                        )}

                                        {item.queueStatus === 'In consultation' && (
                                            <button
                                                onClick={() => updatePatientQueueStatus(item._id, 'Done')}
                                                disabled={updatingId === item._id}
                                                className='inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-2xs transition'
                                            >
                                                <Check className='w-3.5 h-3.5' />
                                                Done
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>
        </div>
    )
}

export default DoctorQueue
