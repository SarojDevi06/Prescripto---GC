import React, { useState, useEffect, useMemo, useCallback } from 'react'
import axios from 'axios'
import {
    Calendar as CalendarIcon,
    ChevronLeft,
    ChevronRight,
    Clock,
    AlertCircle,
    RefreshCw,
    Sun,
    Sunset,
    Moon
} from 'lucide-react'
import { extractApiError, notifyError } from '../utils/toastHelper'

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS_FULL = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
]
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const DEFAULT_AVAILABILITY = [1, 2, 3, 4, 5, 6].map((day) => ({
    day,
    startTime: '10:00',
    endTime: '17:00'
}))

const getLocalTodayStr = () => {
    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    const d = String(now.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
}

const addDaysStr = (dateStr, days) => {
    const parsed = new Date(`${dateStr}T00:00:00Z`)
    parsed.setUTCDate(parsed.getUTCDate() + days)
    return parsed.toISOString().slice(0, 10)
}

const getDayOfWeekUTC = (dateStr) => new Date(`${dateStr}T00:00:00Z`).getUTCDay()

const toDateStr = (year, monthIndex, day) =>
    `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`

const formatTime12 = (time24) => {
    if (!time24 || !time24.includes(':')) return time24
    const [h, m] = time24.split(':').map(Number)
    const hour12 = h % 12 || 12
    const ampm = h >= 12 ? 'PM' : 'AM'
    return `${hour12}:${String(m).padStart(2, '0')} ${ampm}`
}

const formatDateHuman = (dateStr) => {
    if (!dateStr) return ''
    const d = new Date(`${dateStr}T00:00:00Z`)
    const weekday = WEEKDAYS_SHORT[d.getUTCDay()]
    const day = d.getUTCDate()
    const month = MONTHS_SHORT[d.getUTCMonth()]
    const year = d.getUTCFullYear()
    return `${weekday}, ${day} ${month} ${year}`
}

const DoctorSlotCalendar = ({
    doctor,
    doctorId,
    backendUrl = '',
    selectedDate,
    onSelectDate,
    selectedTime,
    onSelectTime,
    onSlotsLoaded,
    compact = false,
    refreshKey = 0
}) => {
    const minDate = doctor?.clinicToday || getLocalTodayStr()
    const maxDate = doctor?.maxBookingDate || addDaysStr(minDate, 30)

    const availabilityList = useMemo(() => {
        if (doctor && Array.isArray(doctor.availability)) {
            return doctor.availability
        }
        return DEFAULT_AVAILABILITY
    }, [doctor])

    const periodsByDay = useMemo(() => {
        const grouped = [[], [], [], [], [], [], []]
        availabilityList.forEach((entry) => {
            if (
                typeof entry?.day === 'number' &&
                entry.day >= 0 &&
                entry.day <= 6 &&
                entry.startTime &&
                entry.endTime
            ) {
                grouped[entry.day].push({
                    startTime: entry.startTime,
                    endTime: entry.endTime
                })
            }
        })
        grouped.forEach((list) => list.sort((a, b) => a.startTime.localeCompare(b.startTime)))
        return grouped
    }, [availabilityList])

    const [discoveredLeaveDates, setDiscoveredLeaveDates] = useState([])
    const leaveDatesSet = useMemo(() => {
        const set = new Set(doctor?.upcomingLeaveDates || [])
        discoveredLeaveDates.forEach((d) => set.add(d))
        return set
    }, [doctor?.upcomingLeaveDates, discoveredLeaveDates])

    // Find the first bookable working day within [minDate..maxDate]
    const findFirstAvailableDate = useCallback(() => {
        for (let i = 0; i <= 30; i++) {
            const candidate = addDaysStr(minDate, i)
            if (candidate > maxDate) break
            const dow = getDayOfWeekUTC(candidate)
            if (periodsByDay[dow].length > 0 && !leaveDatesSet.has(candidate)) {
                return candidate
            }
        }
        return minDate
    }, [minDate, maxDate, periodsByDay, leaveDatesSet])

    // Ensure a valid initial date is selected
    useEffect(() => {
        if (!selectedDate || selectedDate < minDate || selectedDate > maxDate) {
            onSelectDate?.(findFirstAvailableDate())
        }
    }, [selectedDate, minDate, maxDate, findFirstAvailableDate, onSelectDate])

    const activeDate = selectedDate && selectedDate >= minDate && selectedDate <= maxDate
        ? selectedDate
        : minDate

    const [viewMonth, setViewMonth] = useState(() => {
        const [y, m] = activeDate.split('-').map(Number)
        return { year: y, month: m - 1 }
    })

    // Sync viewMonth if activeDate moves to another month externally
    useEffect(() => {
        if (!activeDate) return
        const [y, m] = activeDate.split('-').map(Number)
        setViewMonth((prev) =>
            prev.year === y && prev.month === m - 1 ? prev : { year: y, month: m - 1 }
        )
    }, [activeDate])

    // Slots state for activeDate
    const [slotsState, setSlotsState] = useState({
        loading: false,
        error: '',
        slots: [],
        onLeave: false,
        accepting: true,
        workingHours: []
    })

    const loadSlotsForDate = useCallback(async (dateToLoad, { showToastOnError = false } = {}) => {
        if (!doctorId || !dateToLoad) return
        setSlotsState((prev) => ({ ...prev, loading: true, error: '' }))

        try {
            const { data } = await axios.get(
                `${backendUrl}/api/doctor/${doctorId}/slots?date=${dateToLoad}`
            )

            if (data.success) {
                const payload = {
                    loading: false,
                    error: '',
                    slots: data.slots || [],
                    onLeave: !!data.onLeave,
                    accepting: data.accepting !== false,
                    workingHours: Array.isArray(data.workingHours) ? data.workingHours : []
                }
                setSlotsState(payload)

                if (data.onLeave) {
                    setDiscoveredLeaveDates((prev) =>
                        prev.includes(dateToLoad) ? prev : [...prev, dateToLoad]
                    )
                }

                onSlotsLoaded?.(payload)
            } else {
                const errMsg = data.message || 'Failed to load available slots'
                setSlotsState((prev) => ({ ...prev, loading: false, error: errMsg, slots: [] }))
                onSlotsLoaded?.({ slots: [], onLeave: false, accepting: true, error: errMsg })
                if (showToastOnError) notifyError(errMsg)
            }
        } catch (error) {
            const errMsg = extractApiError(error, 'Unable to load available time slots')
            setSlotsState((prev) => ({ ...prev, loading: false, error: errMsg, slots: [] }))
            onSlotsLoaded?.({ slots: [], onLeave: false, accepting: true, error: errMsg })
            if (showToastOnError) notifyError(errMsg)
        }
    }, [backendUrl, doctorId, onSlotsLoaded])

    useEffect(() => {
        if (!doctorId || !activeDate) return
        loadSlotsForDate(activeDate)
    }, [doctorId, activeDate, refreshKey, loadSlotsForDate])

    // Calendar grid cells for viewMonth
    const calendarCells = useMemo(() => {
        const { year, month } = viewMonth
        const firstDayOfWeek = new Date(Date.UTC(year, month, 1)).getUTCDay()
        const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()

        const cells = []
        for (let i = 0; i < firstDayOfWeek; i++) {
            cells.push(null)
        }
        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = toDateStr(year, month, day)
            const dow = getDayOfWeekUTC(dateStr)
            const inWindow = dateStr >= minDate && dateStr <= maxDate
            const hasWorkingHours = periodsByDay[dow].length > 0
            const isLeave = leaveDatesSet.has(dateStr)

            cells.push({
                day,
                dateStr,
                dow,
                inWindow,
                hasWorkingHours,
                isLeave,
                isToday: dateStr === minDate
            })
        }
        return cells
    }, [viewMonth, minDate, maxDate, periodsByDay, leaveDatesSet])

    // Check whether Prev / Next month contain any dates within [minDate..maxDate]
    const minMonthKey = minDate.slice(0, 7)
    const maxMonthKey = maxDate.slice(0, 7)
    const currentMonthKey = `${viewMonth.year}-${String(viewMonth.month + 1).padStart(2, '0')}`
    const canGoPrevMonth = currentMonthKey > minMonthKey
    const canGoNextMonth = currentMonthKey < maxMonthKey

    const shiftMonth = (delta) => {
        const next = new Date(Date.UTC(viewMonth.year, viewMonth.month + delta, 1))
        setViewMonth({ year: next.getUTCFullYear(), month: next.getUTCMonth() })
    }

    const handleDatePick = (dateStr) => {
        onSelectDate?.(dateStr)
        onSelectTime?.('')
    }

    // Group time slots into Morning / Afternoon / Evening
    const groupedSlots = useMemo(() => {
        const morning = []
        const afternoon = []
        const evening = []

        slotsState.slots.forEach((slot) => {
            const hour = Number((slot.time || '00:00').split(':')[0])
            if (hour < 12) morning.push(slot)
            else if (hour < 17) afternoon.push(slot)
            else evening.push(slot)
        })

        return [
            { key: 'morning', label: 'Morning', icon: Sun, items: morning },
            { key: 'afternoon', label: 'Afternoon', icon: Sunset, items: afternoon },
            { key: 'evening', label: 'Evening', icon: Moon, items: evening }
        ].filter((group) => group.items.length > 0)
    }, [slotsState.slots])

    const availableCount = slotsState.slots.filter((s) => s.available).length
    const selectedDow = getDayOfWeekUTC(activeDate)
    const activeDayHours =
        slotsState.workingHours.length > 0 ? slotsState.workingHours : periodsByDay[selectedDow]

    return (
        <div className='space-y-5'>
            {/* Weekly Working Hours Summary (from backend doctor.availability) */}
            {!compact && (
                <div className='bg-slate-50/80 border border-gray-200/80 rounded-2xl p-4'>
                    <div className='flex flex-wrap items-center justify-between gap-2 mb-3'>
                        <span className='text-[11px] font-bold uppercase tracking-wider text-gray-600 flex items-center gap-1.5'>
                            <Clock className='w-3.5 h-3.5 text-primary' />
                            Weekly Working Hours ({doctor?.slotDuration || 30} min slots)
                        </span>
                        <button
                            type='button'
                            onClick={() => handleDatePick(findFirstAvailableDate())}
                            className='text-[11px] font-semibold text-primary hover:underline'
                        >
                            Jump to next working day
                        </button>
                    </div>

                    <div className='grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2'>
                        {WEEKDAYS_SHORT.map((dayName, idx) => {
                            const periods = periodsByDay[idx]
                            const isSelectedDay = idx === selectedDow
                            return (
                                <div
                                    key={dayName}
                                    className={`rounded-xl px-2.5 py-2 border text-[11px] transition ${
                                        isSelectedDay
                                            ? 'bg-indigo-50/90 border-primary/40 text-gray-900'
                                            : periods.length > 0
                                            ? 'bg-white border-gray-200 text-gray-700'
                                            : 'bg-gray-100/80 border-gray-200/70 text-gray-400'
                                    }`}
                                >
                                    <p className={`font-bold ${isSelectedDay ? 'text-primary' : ''}`}>
                                        {dayName}
                                    </p>
                                    {periods.length === 0 ? (
                                        <p className='text-[10px] mt-0.5'>Closed</p>
                                    ) : (
                                        <div className='mt-0.5 space-y-0.5'>
                                            {periods.map((p, i) => (
                                                <p key={i} className='text-[10px] leading-tight font-medium'>
                                                    {formatTime12(p.startTime)}–{formatTime12(p.endTime)}
                                                </p>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}

            {/* Main Calendar + Day Slots Layout */}
            <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2 gap-4' : 'lg:grid-cols-12 gap-6'}`}>
                {/* Left: Monthly Calendar Grid */}
                <div className={`${compact ? '' : 'lg:col-span-5'} border border-gray-200 rounded-2xl p-4 bg-white`}>
                    {/* Month Switcher */}
                    <div className='flex items-center justify-between mb-4'>
                        <button
                            type='button'
                            onClick={() => shiftMonth(-1)}
                            disabled={!canGoPrevMonth}
                            aria-label='Previous month'
                            className='p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-35 disabled:cursor-not-allowed transition'
                        >
                            <ChevronLeft className='w-4 h-4' />
                        </button>

                        <h3 className='text-sm font-bold text-gray-900 flex items-center gap-1.5'>
                            <CalendarIcon className='w-4 h-4 text-primary' />
                            {MONTHS_FULL[viewMonth.month]} {viewMonth.year}
                        </h3>

                        <button
                            type='button'
                            onClick={() => shiftMonth(1)}
                            disabled={!canGoNextMonth}
                            aria-label='Next month'
                            className='p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-35 disabled:cursor-not-allowed transition'
                        >
                            <ChevronRight className='w-4 h-4' />
                        </button>
                    </div>

                    {/* Weekday Headers */}
                    <div className='grid grid-cols-7 gap-1 text-center mb-1.5'>
                        {WEEKDAYS_SHORT.map((wd) => (
                            <span key={wd} className='text-[10px] font-bold uppercase text-gray-400 py-1'>
                                {wd}
                            </span>
                        ))}
                    </div>

                    {/* Day Cells */}
                    <div className='grid grid-cols-7 gap-1'>
                        {calendarCells.map((cell, index) => {
                            if (!cell) {
                                return <div key={`empty-${index}`} className='h-10' />
                            }

                            const isSelected = cell.dateStr === activeDate
                            const isAvailableDay =
                                cell.inWindow &&
                                cell.hasWorkingHours &&
                                !cell.isLeave &&
                                doctor?.available !== false

                            let cellClasses =
                                'relative h-10 sm:h-11 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center transition-all '

                            if (!cell.inWindow) {
                                cellClasses += 'border-transparent text-gray-300 bg-transparent cursor-not-allowed'
                            } else if (isSelected) {
                                cellClasses += 'bg-primary text-white border-primary shadow-sm'
                            } else if (cell.isLeave) {
                                cellClasses += 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                            } else if (!cell.hasWorkingHours || doctor?.available === false) {
                                cellClasses += 'bg-gray-50 border-gray-100 text-gray-400 hover:bg-gray-100'
                            } else {
                                cellClasses += 'bg-white border-gray-200 text-gray-800 hover:border-primary hover:bg-indigo-50/70'
                            }

                            return (
                                <button
                                    key={cell.dateStr}
                                    type='button'
                                    disabled={!cell.inWindow}
                                    onClick={() => handleDatePick(cell.dateStr)}
                                    aria-label={`${cell.dateStr}${cell.isLeave ? ' (Doctor on leave)' : !cell.hasWorkingHours ? ' (Closed)' : ''}`}
                                    title={
                                        !cell.inWindow
                                            ? 'Outside 30-day booking window'
                                            : cell.isLeave
                                            ? 'Doctor on leave'
                                            : !cell.hasWorkingHours
                                            ? 'Clinic closed'
                                            : 'Working day'
                                    }
                                    className={cellClasses}
                                >
                                    <span className='leading-none'>{cell.day}</span>
                                    {cell.inWindow && (
                                        <span className='mt-1 flex items-center gap-0.5'>
                                            {isAvailableDay && (
                                                <span
                                                    className={`w-1.5 h-1.5 rounded-full ${
                                                        isSelected ? 'bg-emerald-300' : 'bg-emerald-500'
                                                    }`}
                                                />
                                            )}
                                            {cell.isLeave && (
                                                <span
                                                    className={`w-1.5 h-1.5 rounded-full ${
                                                        isSelected ? 'bg-amber-200' : 'bg-amber-500'
                                                    }`}
                                                />
                                            )}
                                            {!cell.hasWorkingHours && !cell.isLeave && (
                                                <span
                                                    className={`text-[8px] font-medium leading-none ${
                                                        isSelected ? 'text-blue-100' : 'text-gray-400'
                                                    }`}
                                                >
                                                    Off
                                                </span>
                                            )}
                                        </span>
                                    )}
                                    {cell.isToday && !isSelected && (
                                        <span className='absolute top-1 right-1 w-1 h-1 rounded-full bg-primary' />
                                    )}
                                </button>
                            )
                        })}
                    </div>

                    {/* Calendar Legend */}
                    <div className='mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-gray-500'>
                        <span className='inline-flex items-center gap-1.5'>
                            <span className='w-2 h-2 rounded-full bg-emerald-500' />
                            Available
                        </span>
                        <span className='inline-flex items-center gap-1.5'>
                            <span className='w-2 h-2 rounded-full bg-amber-500' />
                            On Leave
                        </span>
                        <span className='inline-flex items-center gap-1.5'>
                            <span className='w-2 h-2 rounded-full bg-gray-300' />
                            Closed / Off
                        </span>
                        <span className='inline-flex items-center gap-1.5'>
                            <span className='w-2 h-2 rounded-sm bg-primary' />
                            Selected
                        </span>
                    </div>
                </div>

                {/* Right: Selected Day Working Hours & Time Slots */}
                <div className={`${compact ? '' : 'lg:col-span-7'} border border-gray-200 rounded-2xl p-4 sm:p-5 bg-white flex flex-col`}>
                    <div className='flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-gray-100'>
                        <div>
                            <h3 className='text-sm font-bold text-gray-900'>
                                {formatDateHuman(activeDate)}
                            </h3>
                            <p className='text-[11px] text-gray-500 mt-0.5'>
                                {activeDayHours.length > 0
                                    ? `Hours: ${activeDayHours
                                          .map((p) => `${formatTime12(p.startTime)} – ${formatTime12(p.endTime)}`)
                                          .join(', ')}`
                                    : 'No consultation hours scheduled on this day'}
                            </p>
                        </div>

                        <div className='flex items-center gap-2'>
                            {!slotsState.loading && !slotsState.error && slotsState.slots.length > 0 && (
                                <span className='text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full'>
                                    {availableCount} of {slotsState.slots.length} open
                                </span>
                            )}
                            <button
                                type='button'
                                onClick={() => loadSlotsForDate(activeDate, { showToastOnError: true })}
                                disabled={slotsState.loading}
                                title='Refresh live slots'
                                className='p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-gray-100 transition disabled:opacity-40'
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${slotsState.loading ? 'animate-spin' : ''}`} />
                            </button>
                        </div>
                    </div>

                    <div className='mt-4 flex-1'>
                        {slotsState.loading ? (
                            <div className='py-12 text-center text-xs text-gray-400'>
                                <div className='w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2' />
                                Checking live slots for {activeDate}...
                            </div>
                        ) : slotsState.error ? (
                            <div className='p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3'>
                                <div className='flex items-center gap-2'>
                                    <AlertCircle className='w-4 h-4 text-rose-600 shrink-0' />
                                    <span>{slotsState.error}</span>
                                </div>
                                <button
                                    type='button'
                                    onClick={() => loadSlotsForDate(activeDate, { showToastOnError: true })}
                                    className='px-3 py-1 rounded-lg bg-white border border-rose-200 font-semibold hover:bg-rose-100 shrink-0'
                                >
                                    Retry
                                </button>
                            </div>
                        ) : slotsState.onLeave ? (
                            <div className='p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2.5'>
                                <AlertCircle className='w-5 h-5 text-amber-600 shrink-0' />
                                <span>
                                    <strong>Doctor on Leave:</strong>{' '}
                                    {doctor?.name || 'This doctor'} is unavailable on {formatDateHuman(activeDate)}. Please select another highlighted date on the calendar.
                                </span>
                            </div>
                        ) : !slotsState.accepting ? (
                            <div className='p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5'>
                                <AlertCircle className='w-5 h-5 text-rose-600 shrink-0' />
                                <span>This doctor is currently not accepting new appointments.</span>
                            </div>
                        ) : slotsState.slots.length === 0 ? (
                            <div className='p-6 rounded-xl bg-gray-50 border border-gray-200 text-gray-600 text-xs text-center'>
                                <p className='font-semibold text-gray-800'>No open slots on this date</p>
                                <p className='mt-1 text-gray-500'>
                                    {activeDayHours.length === 0
                                        ? 'The clinic is closed on this day of the week.'
                                        : 'All consultation hours for today have already passed.'}
                                </p>
                                <button
                                    type='button'
                                    onClick={() => handleDatePick(findFirstAvailableDate())}
                                    className='mt-3 px-4 py-1.5 rounded-full bg-primary text-white text-[11px] font-semibold hover:bg-indigo-700 transition'
                                >
                                    Select Next Working Day
                                </button>
                            </div>
                        ) : (
                            <div className={`space-y-4 ${compact ? 'max-h-60 overflow-y-auto pr-1' : ''}`}>
                                {groupedSlots.map((group) => {
                                    const Icon = group.icon
                                    const groupOpen = group.items.filter((s) => s.available).length
                                    return (
                                        <div key={group.key}>
                                            <div className='flex items-center justify-between mb-2'>
                                                <span className='text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5'>
                                                    <Icon className='w-3.5 h-3.5 text-primary' />
                                                    {group.label}
                                                </span>
                                                <span className='text-[10px] text-gray-400'>
                                                    {groupOpen} available
                                                </span>
                                            </div>
                                            <div className={`grid ${compact ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-4 xl:grid-cols-5'} gap-2`}>
                                                {group.items.map((slot) => {
                                                    const isSelected = selectedTime === slot.time
                                                    const isFree = slot.available
                                                    return (
                                                        <button
                                                            key={slot.time}
                                                            type='button'
                                                            disabled={!isFree}
                                                            onClick={() => onSelectTime?.(slot.time)}
                                                            className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-all ${
                                                                !isFree
                                                                    ? 'bg-gray-100 text-gray-400 line-through cursor-not-allowed border-gray-100'
                                                                    : isSelected
                                                                    ? 'bg-primary text-white border-primary shadow-sm'
                                                                    : 'bg-white hover:bg-indigo-50 border-gray-200 text-gray-700 hover:border-primary/50'
                                                            }`}
                                                        >
                                                            {formatTime12(slot.time)}
                                                        </button>
                                                    )
                                                })}
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default DoctorSlotCalendar
