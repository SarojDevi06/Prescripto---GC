import React, { useContext, useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { toast } from 'react-toastify'
import {
    Users,
    Stethoscope,
    Calendar,
    Building2,
    TrendingUp,
    Star,
    MessageSquare,
    Shield
} from 'lucide-react'

const AdminDashboard = () => {
    const navigate = useNavigate()
    const { backendUrl, aToken, currencySymbol } = useContext(AppContext)

    const [dashboardData, setDashboardData] = useState(null)
    const [loading, setLoading] = useState(true)

    const fetchAdminDashboard = useCallback(async () => {
        if (!aToken) return
        try {
            const { data } = await axios.get(`${backendUrl}/api/admin/dashboard`, {
                headers: { token: aToken }
            })

            if (data.success) {
                setDashboardData(data)
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Admin dashboard error:', error)
            toast.error(error.response?.data?.message || 'Failed to load admin dashboard')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, aToken])

    useEffect(() => {
        if (aToken) {
            fetchAdminDashboard()
        }
    }, [aToken, fetchAdminDashboard])

    if (loading) {
        return (
            <div className='py-28 text-center text-gray-500 text-sm'>
                <div className='w-8 h-8 border-3 border-purple-700 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                Loading administrative statistics and analytics...
            </div>
        )
    }

    if (!dashboardData) {
        return (
            <div className='py-20 text-center text-gray-500 text-sm'>
                Unable to load system dashboard data.
            </div>
        )
    }

    const { stats, chart, topDoctors, recentAppointments } = dashboardData

    return (
        <div className='flex flex-col gap-6'>
            {/* Header */}
            <div>
                <h1 className='text-2xl font-bold text-gray-900'>System Overview Dashboard</h1>
                <p className='text-xs text-gray-500 mt-1'>
                    Comprehensive analytics across patients, doctor approvals, hospital networks and platform revenues.
                </p>
            </div>

            {/* Stat Cards Grid */}
            <div className='grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4'>
                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-500 mb-1.5'>
                        <span className='text-xs font-semibold'>Patients</span>
                        <Users className='w-4 h-4 text-purple-600' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900'>{stats.patients}</p>
                    <span className='text-[10px] text-gray-400 mt-0.5 block'>Registered users</span>
                </div>

                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-500 mb-1.5'>
                        <span className='text-xs font-semibold'>Doctors</span>
                        <Stethoscope className='w-4 h-4 text-emerald-600' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900'>{stats.doctors}</p>
                    <span className='text-[10px] text-emerald-600 font-semibold mt-0.5 block'>
                        {stats.pendingDoctors > 0 ? `${stats.pendingDoctors} pending approval` : 'All approved'}
                    </span>
                </div>

                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-500 mb-1.5'>
                        <span className='text-xs font-semibold'>Hospitals</span>
                        <Building2 className='w-4 h-4 text-blue-600' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900'>{stats.hospitals}</p>
                    <span className='text-[10px] text-gray-400 mt-0.5 block'>Medical centers</span>
                </div>

                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-500 mb-1.5'>
                        <span className='text-xs font-semibold'>Bookings</span>
                        <Calendar className='w-4 h-4 text-primary' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900'>{stats.totalAppointments}</p>
                    <span className='text-[10px] text-gray-400 mt-0.5 block'>Total appointments</span>
                </div>

                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-500 mb-1.5'>
                        <span className='text-xs font-semibold'>Revenue</span>
                        <span className='text-xs font-bold text-emerald-600'>{currencySymbol}</span>
                    </div>
                    <p className='text-2xl font-bold text-emerald-700'>
                        {currencySymbol}{stats.revenue}
                    </p>
                    <span className='text-[10px] text-emerald-600 mt-0.5 block'>Completed visits</span>
                </div>

                <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-500 mb-1.5'>
                        <span className='text-xs font-semibold'>Inquiries</span>
                        <MessageSquare className='w-4 h-4 text-amber-500' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900'>{stats.messages}</p>
                    <span className='text-[10px] text-amber-600 font-semibold mt-0.5 block'>
                        {stats.openQueries !== undefined ? `${stats.openQueries} open • ${stats.escalatedQueries || 0} escalated` : 'Support queries'}
                    </span>
                </div>
            </div>

            {/* Appointment Status Counts Strip */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs'>
                <span className='text-gray-400 font-bold uppercase tracking-wider text-[11px]'>
                    Appointment Status Breakdown:
                </span>
                <span className='bg-amber-50 text-amber-800 px-3 py-1 rounded-full font-semibold border border-amber-200'>
                    Pending: {stats.statusCounts.Pending}
                </span>
                <span className='bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full font-semibold border border-emerald-200'>
                    Confirmed: {stats.statusCounts.Confirmed}
                </span>
                <span className='bg-blue-50 text-blue-800 px-3 py-1 rounded-full font-semibold border border-blue-200'>
                    Completed: {stats.statusCounts.Completed}
                </span>
                <span className='bg-rose-50 text-rose-800 px-3 py-1 rounded-full font-semibold border border-rose-200'>
                    Cancelled: {stats.statusCounts.Cancelled}
                </span>
                <span className='bg-gray-100 text-gray-800 px-3 py-1 rounded-full font-semibold border border-gray-300'>
                    Rejected: {stats.statusCounts.Rejected}
                </span>
                <span className='bg-purple-50 text-purple-800 px-3 py-1 rounded-full font-semibold border border-purple-200'>
                    No-Show: {stats.statusCounts['No-Show']}
                </span>
            </div>

            {/* Support Desk Status Counts Strip */}
            <div className='bg-gradient-to-r from-purple-50/70 to-indigo-50/70 border border-purple-200/80 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs'>
                <span className='text-purple-700 font-bold uppercase tracking-wider text-[11px] flex items-center gap-1.5'>
                    <Shield className='w-3.5 h-3.5' /> Central Support Operations:
                </span>
                <div className='flex flex-wrap items-center gap-2'>
                    <span className='bg-white text-purple-800 px-3 py-1 rounded-full font-semibold border border-purple-200'>
                        Total Inquiries: {stats.messages}
                    </span>
                    <span className='bg-white text-amber-800 px-3 py-1 rounded-full font-semibold border border-amber-300'>
                        Open Tickets: {stats.openQueries ?? 0}
                    </span>
                    <span className='bg-white text-rose-800 px-3 py-1 rounded-full font-semibold border border-rose-300'>
                        Escalated: {stats.escalatedQueries ?? 0}
                    </span>
                </div>
                <button
                    onClick={() => navigate('/admin/messages')}
                    className='text-purple-700 font-bold hover:underline inline-flex items-center gap-1 text-xs'
                >
                    Manage Inquiries & Assign Staff →
                </button>
            </div>

            {/* 7-Day Chart & Top Doctors */}
            <div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
                {/* 7-Day Trend Chart */}
                <div className='lg:col-span-2 bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs'>
                    <div className='flex items-center justify-between mb-4'>
                        <div>
                            <h3 className='text-sm font-bold text-gray-900 flex items-center gap-2'>
                                <TrendingUp className='w-4 h-4 text-purple-700' />
                                Platform Consultation Volume (Last 7 Days)
                            </h3>
                            <p className='text-xs text-gray-400 mt-0.5'>
                                Aggregated booking frequency across all hospital branches
                            </p>
                        </div>
                    </div>

                    <div className='flex items-end justify-between gap-3 h-48 pt-6 pb-2 border-b border-gray-100'>
                        {chart.map((day) => {
                            const maxVal = Math.max(...chart.map((c) => c.count), 5)
                            const heightPct = Math.max(Math.round((day.count / maxVal) * 100), 10)

                            return (
                                <div key={day.date} className='flex-1 flex flex-col items-center gap-2 h-full justify-end group'>
                                    <span className='text-[11px] font-bold text-gray-700 group-hover:text-purple-700 transition'>
                                        {day.count}
                                    </span>
                                    <div
                                        style={{ height: `${heightPct}%` }}
                                        className='w-full max-w-10 bg-purple-600/80 group-hover:bg-purple-700 rounded-t-lg transition-all duration-300'
                                    ></div>
                                    <span className='text-[10px] font-medium text-gray-400 mt-1'>
                                        {day.date.slice(5)}
                                    </span>
                                </div>
                            )
                        })}
                    </div>
                </div>

                {/* Top Doctors Leaderboard */}
                <div className='bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs flex flex-col justify-between'>
                    <div>
                        <div className='flex items-center justify-between mb-3'>
                            <h3 className='text-sm font-bold text-gray-900 flex items-center gap-2'>
                                <Star className='w-4 h-4 text-amber-500 fill-current' />
                                Top Consulting Doctors
                            </h3>
                        </div>
                        <p className='text-xs text-gray-400 mb-4'>
                            Ranked by completed patient consultations
                        </p>

                        <div className='divide-y divide-gray-100'>
                            {topDoctors.length === 0 ? (
                                <p className='text-xs text-gray-400 py-6 text-center'>
                                    No completed consultations yet.
                                </p>
                            ) : (
                                topDoctors.map((doc, idx) => (
                                    <div key={doc.doctorId} className='py-2.5 flex items-center justify-between text-xs'>
                                        <div className='flex items-center gap-2.5'>
                                            <span className='w-5 h-5 rounded-full bg-purple-50 text-purple-700 font-bold flex items-center justify-center text-[10px]'>
                                                #{idx + 1}
                                            </span>
                                            <div>
                                                <p className='font-bold text-gray-900'>{doc.name}</p>
                                                <span className='text-[10px] text-gray-400'>{doc.speciality}</span>
                                            </div>
                                        </div>
                                        <span className='font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md text-[11px]'>
                                            {doc.completed} visits
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Recent Appointments Table */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs'>
                <h3 className='text-sm font-bold text-gray-900 mb-4'>Recent Appointment Bookings</h3>

                <div className='overflow-x-auto'>
                    <table className='w-full text-left text-xs'>
                        <thead className='bg-slate-50 text-gray-500 font-bold uppercase tracking-wider text-[10px] border-b border-gray-200'>
                            <tr>
                                <th className='py-2.5 px-3'>Patient</th>
                                <th className='py-2.5 px-3'>Doctor</th>
                                <th className='py-2.5 px-3'>Date & Time</th>
                                <th className='py-2.5 px-3'>Amount</th>
                                <th className='py-2.5 px-3'>Status</th>
                            </tr>
                        </thead>

                        <tbody className='divide-y divide-gray-100'>
                            {recentAppointments.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className='py-8 text-center text-gray-400'>
                                        No recent bookings recorded.
                                    </td>
                                </tr>
                            ) : (
                                recentAppointments.map((appt) => (
                                    <tr key={appt._id} className='hover:bg-slate-50/50'>
                                        <td className='py-3 px-3 font-semibold text-gray-900'>
                                            {appt.userId?.name || 'Anonymous'}
                                        </td>
                                        <td className='py-3 px-3 text-gray-700'>
                                            {appt.doctorId?.name || 'Doctor'}
                                            <span className='text-[10px] text-gray-400 block'>
                                                {appt.doctorId?.speciality}
                                            </span>
                                        </td>
                                        <td className='py-3 px-3 text-gray-700'>
                                            {appt.date} • {appt.time}
                                        </td>
                                        <td className='py-3 px-3 font-bold text-gray-900'>
                                            {currencySymbol}{appt.amount}
                                        </td>
                                        <td className='py-3 px-3'>
                                            <span className='text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 uppercase'>
                                                {appt.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

export default AdminDashboard
