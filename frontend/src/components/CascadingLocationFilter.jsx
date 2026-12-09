import React, { useState, useEffect, useRef, useContext, useMemo } from 'react'
import axios from 'axios'
import { AppContext } from '../context/AppContext'
import {
    MapPin,
    Search,
    ChevronDown,
    X,
    Check,
    Loader2,
    Globe2,
    Building2
} from 'lucide-react'

/**
 * Searchable Dropdown Sub-Component with outside-click detection,
 * inline search filter, and keyboard accessibility.
 */
const SearchableSelect = ({
    label,
    placeholder,
    value,
    onChange,
    options = [],
    disabled = false,
    loading = false,
    emptyMessage = 'No options available',
    showAllOption = true,
    allOptionLabel = 'All'
}) => {
    const [isOpen, setIsOpen] = useState(false)
    const [searchTerm, setSearchTerm] = useState('')
    const containerRef = useRef(null)
    const searchInputRef = useRef(null)

    // Close when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false)
            }
        }
        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside)
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
        }
    }, [isOpen])

    // Focus search input when dropdown opens
    useEffect(() => {
        if (isOpen && searchInputRef.current) {
            setTimeout(() => {
                searchInputRef.current?.focus()
            }, 50)
        } else {
            setSearchTerm('')
        }
    }, [isOpen])

    const filteredOptions = useMemo(() => {
        if (!searchTerm.trim()) return options
        const q = searchTerm.toLowerCase().trim()
        return options.filter((opt) => String(opt).toLowerCase().includes(q))
    }, [options, searchTerm])

    const handleSelect = (val) => {
        onChange(val)
        setIsOpen(false)
    }

    return (
        <div className='relative flex-1 min-w-[160px]' ref={containerRef}>
            {label && (
                <label className='block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1'>
                    {label}
                </label>
            )}

            <button
                type='button'
                disabled={disabled}
                onClick={() => !disabled && setIsOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-medium transition text-left outline-none focus:ring-2 focus:ring-primary/20 ${
                    disabled
                        ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                        : isOpen
                        ? 'bg-white text-gray-900 border-primary ring-2 ring-primary/20 shadow-xs'
                        : value
                        ? 'bg-white text-gray-900 border-gray-300 hover:border-gray-400 shadow-xs'
                        : 'bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300'
                }`}
            >
                <div className='flex items-center gap-2 truncate'>
                    <MapPin className={`w-3.5 h-3.5 shrink-0 ${value ? 'text-primary' : 'text-gray-400'}`} />
                    <span className='truncate'>{value || placeholder}</span>
                </div>
                <div className='flex items-center gap-1 shrink-0'>
                    {loading ? (
                        <Loader2 className='w-3.5 h-3.5 text-primary animate-spin' />
                    ) : value && !disabled ? (
                        <span
                            role='button'
                            tabIndex={0}
                            onClick={(e) => {
                                e.stopPropagation()
                                onChange('')
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.stopPropagation()
                                    onChange('')
                                }
                            }}
                            className='p-0.5 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600'
                            title='Clear selection'
                        >
                            <X className='w-3 h-3' />
                        </span>
                    ) : (
                        <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    )}
                </div>
            </button>

            {/* Dropdown Popover */}
            {isOpen && !disabled && (
                <div className='absolute z-50 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100'>
                    {/* Search Input inside Dropdown */}
                    <div className='p-2 border-b border-gray-100 bg-gray-50/70'>
                        <div className='relative'>
                            <Search className='w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5' />
                            <input
                                ref={searchInputRef}
                                type='text'
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder={`Search ${label || 'options'}...`}
                                className='w-full pl-8 pr-7 py-1.5 bg-white border border-gray-200 rounded-lg text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary'
                            />
                            {searchTerm && (
                                <button
                                    type='button'
                                    onClick={() => setSearchTerm('')}
                                    className='absolute right-2 top-2 p-0.5 text-gray-400 hover:text-gray-600 rounded'
                                >
                                    <X className='w-3 h-3' />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Options List */}
                    <div className='max-h-60 overflow-y-auto py-1 text-xs divide-y divide-gray-50'>
                        {showAllOption && !searchTerm && (
                            <button
                                type='button'
                                onClick={() => handleSelect('')}
                                className={`w-full px-3.5 py-2 text-left flex items-center justify-between hover:bg-indigo-50/60 transition ${
                                    !value ? 'font-bold text-primary bg-indigo-50/40' : 'text-gray-600'
                                }`}
                            >
                                <span>{allOptionLabel}</span>
                                {!value && <Check className='w-3.5 h-3.5 text-primary' />}
                            </button>
                        )}

                        {filteredOptions.length === 0 ? (
                            <div className='px-3.5 py-4 text-center text-xs text-gray-400'>
                                {searchTerm ? `No matches found for "${searchTerm}"` : emptyMessage}
                            </div>
                        ) : (
                            filteredOptions.map((opt) => {
                                const isSelected = value === opt
                                return (
                                    <button
                                        key={opt}
                                        type='button'
                                        onClick={() => handleSelect(opt)}
                                        className={`w-full px-3.5 py-2 text-left flex items-center justify-between hover:bg-indigo-50/60 transition ${
                                            isSelected ? 'font-bold text-primary bg-indigo-50/40' : 'text-gray-800'
                                        }`}
                                    >
                                        <span className='truncate'>{opt}</span>
                                        {isSelected && <Check className='w-3.5 h-3.5 text-primary shrink-0 ml-2' />}
                                    </button>
                                )
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}

/**
 * Cascading Location Filter Component
 * Sequence: Country (India) -> State -> District -> City -> Hospitals/Doctors
 *
 * Props:
 * - selectedState: string
 * - selectedDistrict: string
 * - selectedCity: string
 * - onStateChange: (state) => void
 * - onDistrictChange: (district) => void
 * - onCityChange: (city) => void
 * - onLocationReset: () => void
 * - compact: boolean (inline compact layout or card container)
 */
const CascadingLocationFilter = ({
    selectedState = '',
    selectedDistrict = '',
    selectedCity = '',
    onStateChange,
    onDistrictChange,
    onCityChange,
    onLocationReset,
    compact = false
}) => {
    const { backendUrl, hospitalFilters } = useContext(AppContext)

    // Dynamic Lists
    const [states, setStates] = useState([])
    const [districts, setDistricts] = useState([])
    const [cities, setCities] = useState([])

    // Loading states
    const [loadingStates, setLoadingStates] = useState(false)
    const [loadingDistricts, setLoadingDistricts] = useState(false)
    const [loadingCities, setLoadingCities] = useState(false)

    // 1. Fetch States on mount (or use hospitalFilters cache)
    useEffect(() => {
        if (hospitalFilters?.states && hospitalFilters.states.length > 0) {
            setStates(hospitalFilters.states)
            return
        }

        const fetchStates = async () => {
            setLoadingStates(true)
            try {
                const { data } = await axios.get(`${backendUrl}/api/public/locations/states`)
                if (data.success && Array.isArray(data.states)) {
                    setStates(data.states)
                }
            } catch (err) {
                console.error('Error fetching states:', err)
            } finally {
                setLoadingStates(false)
            }
        }
        fetchStates()
    }, [backendUrl, hospitalFilters?.states])

    // 2. Fetch Districts whenever selectedState changes
    useEffect(() => {
        if (!selectedState) {
            setDistricts([])
            setCities([])
            return
        }

        // Check if hospitalFilters already has cached districts for this state
        const cached = hospitalFilters?.districtsByState?.[selectedState]
        if (Array.isArray(cached) && cached.length > 0) {
            setDistricts(cached)
            return
        }

        const fetchDistricts = async () => {
            setLoadingDistricts(true)
            try {
                const { data } = await axios.get(
                    `${backendUrl}/api/public/locations/districts?state=${encodeURIComponent(selectedState)}`
                )
                if (data.success && Array.isArray(data.districts)) {
                    setDistricts(data.districts)
                }
            } catch (err) {
                console.error('Error fetching districts:', err)
                setDistricts([])
            } finally {
                setLoadingDistricts(false)
            }
        }
        fetchDistricts()
    }, [backendUrl, selectedState, hospitalFilters?.districtsByState])

    // 3. Fetch Cities whenever selectedState or selectedDistrict changes
    useEffect(() => {
        if (!selectedState) {
            setCities([])
            return
        }

        // If district is selected, check cache first
        if (selectedDistrict) {
            const key = `${selectedState}__${selectedDistrict}`
            const cachedCities = hospitalFilters?.citiesByDistrict?.[key]
            if (Array.isArray(cachedCities) && cachedCities.length > 0) {
                setCities(cachedCities)
                return
            }
        } else {
            // No district selected yet, fallback to cities for the entire state
            const cachedStateCities = hospitalFilters?.citiesByState?.[selectedState]
            if (Array.isArray(cachedStateCities) && cachedStateCities.length > 0) {
                setCities(cachedStateCities)
                return
            }
        }

        const fetchCities = async () => {
            setLoadingCities(true)
            try {
                const params = new URLSearchParams({ state: selectedState })
                if (selectedDistrict) {
                    params.set('district', selectedDistrict)
                }
                const { data } = await axios.get(`${backendUrl}/api/public/locations/cities?${params.toString()}`)
                if (data.success && Array.isArray(data.cities)) {
                    setCities(data.cities)
                }
            } catch (err) {
                console.error('Error fetching cities:', err)
                setCities([])
            } finally {
                setLoadingCities(false)
            }
        }
        fetchCities()
    }, [backendUrl, selectedState, selectedDistrict, hospitalFilters?.citiesByDistrict, hospitalFilters?.citiesByState])

    // Handler when state changes: resets district and city
    const handleStateChange = (newState) => {
        onStateChange(newState)
        if (onDistrictChange) onDistrictChange('')
        if (onCityChange) onCityChange('')
    }

    // Handler when district changes: resets city
    const handleDistrictChange = (newDistrict) => {
        onDistrictChange(newDistrict)
        if (onCityChange) onCityChange('')
    }

    const hasActiveFilters = Boolean(selectedState || selectedDistrict || selectedCity)

    const content = (
        <div className='flex flex-col sm:flex-row items-stretch sm:items-end gap-3'>
            {/* 1. Country: Fixed to India */}
            <div className='w-full sm:w-28 shrink-0'>
                <label className='block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1'>
                    Country
                </label>
                <div className='flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-100 text-gray-700 text-xs font-semibold select-none'>
                    <Globe2 className='w-3.5 h-3.5 text-primary' />
                    <span>India</span>
                </div>
            </div>

            {/* 2. State Selector */}
            <SearchableSelect
                label='State / UT'
                placeholder='Select State'
                value={selectedState}
                onChange={handleStateChange}
                options={states}
                loading={loadingStates}
                emptyMessage='No states found'
                allOptionLabel='All States & UTs'
            />

            {/* 3. District Selector (Enabled only when state selected) */}
            <SearchableSelect
                label='District'
                placeholder={selectedState ? 'Select District' : 'Select State first'}
                value={selectedDistrict}
                onChange={handleDistrictChange}
                options={districts}
                disabled={!selectedState}
                loading={loadingDistricts}
                emptyMessage={selectedState ? 'No districts registered for this state' : 'Select a state first'}
                allOptionLabel={selectedState ? `All Districts in ${selectedState}` : 'All Districts'}
            />

            {/* 4. City / Town Selector (Enabled only when state selected) */}
            <SearchableSelect
                label='City / Town'
                placeholder={
                    selectedDistrict
                        ? 'Select City'
                        : selectedState
                        ? 'Select City (or District first)'
                        : 'Select State first'
                }
                value={selectedCity}
                onChange={onCityChange}
                options={cities}
                disabled={!selectedState}
                loading={loadingCities}
                emptyMessage={
                    selectedDistrict
                        ? `No cities listed for ${selectedDistrict}`
                        : selectedState
                        ? `No cities listed for ${selectedState}`
                        : 'Select a state first'
                }
                allOptionLabel={
                    selectedDistrict
                        ? `All Cities in ${selectedDistrict}`
                        : selectedState
                        ? `All Cities in ${selectedState}`
                        : 'All Cities'
                }
            />

            {/* Clear Filters Button */}
            {hasActiveFilters && onLocationReset && (
                <button
                    type='button'
                    onClick={onLocationReset}
                    className='px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/50 transition flex items-center justify-center gap-1.5 shrink-0 sm:self-end'
                    title='Reset location filters'
                >
                    <X className='w-3.5 h-3.5' />
                    <span className='sm:hidden'>Reset</span>
                </button>
            )}
        </div>
    )

    if (compact) {
        return content
    }

    return (
        <div className='bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 shadow-xs mb-6'>
            <div className='flex items-center justify-between gap-2 mb-3'>
                <div className='flex items-center gap-2'>
                    <Building2 className='w-4 h-4 text-primary' />
                    <span className='text-xs font-bold uppercase tracking-wider text-gray-700'>
                        Location Search (Country → State → District → City)
                    </span>
                </div>
                {selectedState && (
                    <span className='text-[11px] font-medium text-gray-500'>
                        {selectedCity ? `${selectedCity}, ` : ''}
                        {selectedDistrict ? `${selectedDistrict}, ` : ''}
                        {selectedState}
                    </span>
                )}
            </div>
            {content}
        </div>
    )
}

export default CascadingLocationFilter
