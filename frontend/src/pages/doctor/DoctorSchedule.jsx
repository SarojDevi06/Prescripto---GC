import React, { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { toast } from 'react-toastify'
import {
    Calendar,
    Clock,
    Plus,
    Trash2,
    Save,
    AlertCircle
} from 'lucide-react'

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const DoctorSchedule = () => {
    const { backendUrl, dToken, doctorProfile, loadDoctorProfileData } = useContext(AppContext)

    const [saving, setSaving] = useState(false)
    const [slotDuration, setSlotDuration] = useState(doctorProfile?.slotDuration || 30)

    // Working periods: [{ day: 1, startTime: '10:00', endTime: '17:00' }]
    const [availability, setAvailability] = useState(
        doctorProfile?.availability && doctorProfile.availability.length > 0
            ? doctorProfile.availability
            : [
                  { day: 1, startTime: '09:00', endTime: '13:00' },
                  { day: 1, startTime: '17:00', endTime: '20:00' },
                  { day: 2, startTime: '09:00', endTime: '13:00' },
                  { day: 2, startTime: '17:00', endTime: '20:00' },
                  { day: 3, startTime: '09:00', endTime: '13:00' },
                  { day: 3, startTime: '17:00', endTime: '20:00' },
                  { day: 4, startTime: '09:00', endTime: '13:00' },
                  { day: 4, startTime: '17:00', endTime: '20:00' },
                  { day: 5, startTime: '09:00', endTime: '13:00' },
                  { day: 5, startTime: '17:00', endTime: '20:00' },
                  { day: 6, startTime: '10:00', endTime: '14:00' }
              ]
    )

    // Leave days: ["2026-11-25", ...]
    const [unavailableDates, setUnavailableDates] = useState(
        doctorProfile?.unavailableDates || []
    )
    const [newLeaveDate, setNewLeaveDate] = useState('')

    useEffect(() => {
        if (doctorProfile) {
            setSlotDuration(doctorProfile.slotDuration || 30)
            if (Array.isArray(doctorProfile.availability)) {
                setAvailability(doctorProfile.availability)
            }
            if (Array.isArray(doctorProfile.unavailableDates)) {
                setUnavailableDates(doctorProfile.unavailableDates)
            }
        }
    }, [doctorProfile])

    // Add a working period
    const addWorkingPeriod = (dayIndex) => {
        setAvailability([
            ...availability,
            { day: dayIndex, startTime: '09:00', endTime: '13:00' }
        ])
    }

    // Remove a working period
    const removeWorkingPeriod = (index) => {
        setAvailability(availability.filter((_, idx) => idx !== index))
    }

    // Update time of a working period immutably
    const updatePeriodTime = (index, field, value) => {
        setAvailability(
            availability.map((period, idx) =>
                idx === index ? { ...period, [field]: value } : period
            )
        )
    }

    // Add Leave Date
    const addLeaveDateHandler = () => {
        if (!newLeaveDate) return
        if (unavailableDates.includes(newLeaveDate)) {
            toast.warn('Date is already added to leave list')
            return
        }

        setUnavailableDates([...unavailableDates, newLeaveDate].sort())
        setNewLeaveDate('')
    }

    // Remove Leave Date
    const removeLeaveDateHandler = (dateStr) => {
        setUnavailableDates(unavailableDates.filter((d) => d !== dateStr))
    }

    // Submit Availability Updates
    const saveScheduleHandler = async () => {
        setSaving(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/availability`,
                {
                    availability,
                    slotDuration: Number(slotDuration),
                    unavailableDates
                },
                { headers: { token: dToken } }
            )

            if (data.success) {
                toast.success('Working schedule and leave days updated!')
                loadDoctorProfileData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Save schedule error:', error)
            toast.error(error.response?.data?.message || 'Failed to update working hours')
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className='flex flex-col gap-6 max-w-4xl'>
            {/* Header */}
            <div className='flex items-center justify-between pb-2'>
                <div>
                    <h1 className='text-2xl font-bold text-gray-900'>Working Hours & Leave Days</h1>
                    <p className='text-xs text-gray-500 mt-1'>
                        Configure your weekly clinical shifts, consultation slot duration and planned leave dates.
                    </p>
                </div>

                <button
                    onClick={saveScheduleHandler}
                    disabled={saving}
                    className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-6 py-2.5 rounded-full shadow-md transition inline-flex items-center gap-2'
                >
                    <Save className='w-4 h-4' />
                    {saving ? 'Saving...' : 'Save Schedule'}
                </button>
            </div>

            {/* Consultation Duration Picker */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs'>
                <h3 className='text-sm font-bold text-gray-900 flex items-center gap-2 mb-2'>
                    <Clock className='w-4 h-4 text-emerald-600' />
                    Consultation Slot Duration
                </h3>
                <p className='text-xs text-gray-500 mb-4'>
                    Choose the amount of time reserved per patient. This directly determines slot intervals and queue waiting time calculations.
                </p>

                <div className='flex flex-wrap gap-2.5'>
                    {[10, 15, 20, 30, 45, 60].map((dur) => (
                        <button
                            key={dur}
                            type='button'
                            onClick={() => setSlotDuration(dur)}
                            className={`py-2 px-4 rounded-xl text-xs font-bold border transition ${
                                slotDuration === dur
                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                    : 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-700'
                            }`}
                        >
                            {dur} Minutes
                        </button>
                    ))}
                </div>
            </div>

            {/* Weekly Working Shifts Manager */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs'>
                <div className='flex items-center justify-between mb-4 pb-2 border-b border-gray-100'>
                    <div>
                        <h3 className='text-sm font-bold text-gray-900 flex items-center gap-2'>
                            <Calendar className='w-4 h-4 text-emerald-600' />
                            Weekly Shift Hours (Multiple Shifts Supported)
                        </h3>
                        <p className='text-xs text-gray-400 mt-0.5'>
                            Configure morning, afternoon, or evening consulting hours for each day.
                        </p>
                    </div>
                </div>

                {/* Day-by-day shift blocks */}
                <div className='flex flex-col divide-y divide-gray-100'>
                    {[1, 2, 3, 4, 5, 6, 0].map((dayIdx) => {
                        const dayPeriods = availability
                            .map((p, originalIndex) => ({ ...p, originalIndex }))
                            .filter((p) => p.day === dayIdx)

                        return (
                            <div key={dayIdx} className='py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3'>
                                <div className='w-32'>
                                    <h4 className='font-bold text-gray-900 text-xs sm:text-sm'>
                                        {dayNames[dayIdx]}
                                    </h4>
                                    <span className='text-[10px] text-gray-400'>
                                        {dayPeriods.length === 0 ? 'Closed' : `${dayPeriods.length} shift(s)`}
                                    </span>
                                </div>

                                {/* Shift Periods */}
                                <div className='flex-1 flex flex-wrap items-center gap-3 w-full'>
                                    {dayPeriods.map((period) => (
                                        <div
                                            key={period.originalIndex}
                                            className='flex items-center gap-1.5 bg-slate-50 border border-gray-200 px-3 py-1.5 rounded-xl text-xs'
                                        >
                                            <input
                                                type='time'
                                                value={period.startTime}
                                                onChange={(e) =>
                                                    updatePeriodTime(
                                                        period.originalIndex,
                                                        'startTime',
                                                        e.target.value
                                                    )
                                                }
                                                className='bg-transparent outline-none font-semibold text-gray-800'
                                            />
                                            <span className='text-gray-400'>to</span>
                                            <input
                                                type='time'
                                                value={period.endTime}
                                                onChange={(e) =>
                                                    updatePeriodTime(
                                                        period.originalIndex,
                                                        'endTime',
                                                        e.target.value
                                                    )
                                                }
                                                className='bg-transparent outline-none font-semibold text-gray-800'
                                            />
                                            <button
                                                type='button'
                                                onClick={() => removeWorkingPeriod(period.originalIndex)}
                                                className='text-gray-400 hover:text-rose-500 ml-1 p-0.5'
                                            >
                                                <Trash2 className='w-3.5 h-3.5' />
                                            </button>
                                        </div>
                                    ))}

                                    <button
                                        type='button'
                                        onClick={() => addWorkingPeriod(dayIdx)}
                                        className='text-xs font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-xl transition inline-flex items-center gap-1'
                                    >
                                        <Plus className='w-3.5 h-3.5' />
                                        Add Shift
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>

            {/* Leave Days Manager */}
            <div className='bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs'>
                <h3 className='text-sm font-bold text-gray-900 flex items-center gap-2 mb-2'>
                    <AlertCircle className='w-4 h-4 text-amber-500' />
                    Planned Leave Days & Public Holidays
                </h3>
                <p className='text-xs text-gray-500 mb-4'>
                    On these calendar dates, all patient time slots are completely disabled and marked "Doctor on Leave".
                </p>

                {/* Add Leave Date Input */}
                <div className='flex items-center gap-3 max-w-sm mb-4'>
                    <input
                        type='date'
                        value={newLeaveDate}
                        onChange={(e) => setNewLeaveDate(e.target.value)}
                        className='py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-emerald-600 flex-1'
                    />
                    <button
                        type='button'
                        onClick={addLeaveDateHandler}
                        className='bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition'
                    >
                        Mark Leave
                    </button>
                </div>

                {/* Leave Days Badges */}
                <div className='flex flex-wrap gap-2'>
                    {unavailableDates.length === 0 ? (
                        <p className='text-xs text-gray-400'>No leave days scheduled.</p>
                    ) : (
                        unavailableDates.map((dateStr) => (
                            <span
                                key={dateStr}
                                className='inline-flex items-center gap-1.5 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1.5 rounded-full'
                            >
                                {dateStr}
                                <button
                                    type='button'
                                    onClick={() => removeLeaveDateHandler(dateStr)}
                                    className='hover:text-rose-600 text-gray-400'
                                >
                                    <Trash2 className='w-3 h-3' />
                                </button>
                            </span>
                        ))
                    )}
                </div>
            </div>
        </div>
    )
}

export default DoctorSchedule
