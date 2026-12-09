import React, { useContext, useEffect, useState, useCallback, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import axios from 'axios'
import { AppContext } from '../context/AppContext'
import IndiaHealthcareMap from '../components/IndiaHealthcareMap'
import {
    HOSPITAL_TYPES,
    MEDICAL_SPECIALTIES,
    mergeStateOptions,
    getCityOptionsForState
} from '../utils/healthcareConstants'
import { MapPin, Building2, ArrowRight, ExternalLink, X, Stethoscope, Home, ChevronRight } from 'lucide-react'

const ExploreHealthcareMap = () => {
    const navigate = useNavigate()
    const { backendUrl, hospitalFilters } = useContext(AppContext)

    const [stateFilter, setStateFilter] = useState('')
    const [cityFilter, setCityFilter] = useState('')
    const [typeFilter, setTypeFilter] = useState('All')
    const [specialityFilter, setSpecialityFilter] = useState('')

    const [markers, setMarkers] = useState([])
    const [selectedHospitalId, setSelectedHospitalId] = useState('')
    const [loading, setLoading] = useState(true)
    const [errorMsg, setErrorMsg] = useState('')

    const fetchMarkers = useCallback(async () => {
        setLoading(true)
        setErrorMsg('')
        try {
            const params = new URLSearchParams()
            if (stateFilter) params.set('state', stateFilter)
            if (cityFilter.trim()) params.set('city', cityFilter.trim())
            if (typeFilter && typeFilter !== 'All') params.set('type', typeFilter)
            if (specialityFilter) params.set('speciality', specialityFilter)

            const { data } = await axios.get(`${backendUrl}/api/hospital/map?${params.toString()}`)
            if (data.success) {
                setMarkers(data.hospitals || [])
            } else {
                setErrorMsg(data.message || 'Unable to load map locations')
            }
        } catch (err) {
            console.error('Map markers load failed:', err)
            setErrorMsg(err.response?.data?.message || 'Unable to load map locations')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, stateFilter, cityFilter, typeFilter, specialityFilter])

    useEffect(() => {
        fetchMarkers()
    }, [fetchMarkers])

    const stateOptions = mergeStateOptions(hospitalFilters?.states)
    const citySuggestions = getCityOptionsForState(hospitalFilters?.citiesByState, stateFilter)
    const typeOptions = hospitalFilters?.types?.length ? hospitalFilters.types : HOSPITAL_TYPES

    const mapCenter = useMemo(() => {
        if (stateFilter === 'Chandigarh') {
            return { lat: 30.7333, lng: 76.7794, zoom: 12 }
        }
        if (stateFilter === 'Punjab') {
            return { lat: 31.1471, lng: 75.3412, zoom: 8 }
        }
        if (stateFilter === 'Himachal Pradesh') {
            return { lat: 31.7433, lng: 77.1202, zoom: 8 }
        }
        if (stateFilter === 'Haryana') {
            return { lat: 29.0588, lng: 76.0856, zoom: 8 }
        }
        return { lat: 30.9, lng: 76.6, zoom: 6 }
    }, [stateFilter])

    return (
        <div className='flex flex-col gap-6 py-2'>
            <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-gray-100'>
                <div>
                    <span className='text-xs font-semibold uppercase tracking-wider bg-indigo-50 text-primary px-3 py-1 rounded-full'>
                        Interactive India Map
                    </span>
                    <h1 className='text-2xl sm:text-3xl font-bold text-gray-900 mt-2'>
                        Explore Healthcare Near You
                    </h1>
                    <p className='text-xs sm:text-sm text-gray-600 mt-1'>
                        View verified hospitals, medical colleges, and clinics across Punjab, Himachal Pradesh &amp; India on an interactive OpenStreetMap view.
                    </p>
                </div>

                <div className='flex items-center gap-2 shrink-0'>
                    <Link
                        to='/hospitals'
                        className='bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 text-xs font-semibold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition shadow-2xs'
                    >
                        <Building2 className='w-3.5 h-3.5 text-primary' />
                        <span>Hospitals Directory</span>
                    </Link>
                    <Link
                        to='/doctors'
                        className='bg-primary hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition shadow-xs'
                    >
                        <Stethoscope className='w-3.5 h-3.5' />
                        <span>All Doctors</span>
                    </Link>
                </div>
            </div>

            {/* Map Filter Bar */}
            <div className='bg-white p-4 rounded-2xl border border-gray-200 shadow-xs mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center'>
                <select
                    value={stateFilter}
                    onChange={(e) => {
                        setStateFilter(e.target.value)
                        setCityFilter('')
                        setSelectedHospitalId('')
                    }}
                    className='py-2.5 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-primary'
                >
                    <option value=''>All Indian States & UTs</option>
                    {stateOptions.map((st) => (
                        <option key={st} value={st}>
                            {st}
                        </option>
                    ))}
                </select>

                <div>
                    <input
                        type='text'
                        list='map-city-suggestions'
                        value={cityFilter}
                        onChange={(e) => setCityFilter(e.target.value)}
                        placeholder={stateFilter ? `City in ${stateFilter}...` : 'Filter by city (e.g. Shimla, Amritsar)'}
                        className='w-full py-2.5 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-primary focus:bg-white'
                    />
                    <datalist id='map-city-suggestions'>
                        {citySuggestions.map((ct) => (
                            <option key={ct} value={ct} />
                        ))}
                    </datalist>
                </div>

                <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className='py-2.5 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-primary'
                >
                    <option value='All'>All Facility Types</option>
                    {typeOptions.map((tp) => (
                        <option key={tp} value={tp}>
                            {tp}
                        </option>
                    ))}
                </select>

                <select
                    value={specialityFilter}
                    onChange={(e) => setSpecialityFilter(e.target.value)}
                    className='py-2.5 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 outline-none focus:border-primary'
                >
                    <option value=''>All Specialties</option>
                    {MEDICAL_SPECIALTIES.map((sp) => (
                        <option key={sp} value={sp}>
                            {sp}
                        </option>
                    ))}
                </select>

                <div className='flex items-center justify-between gap-2'>
                    <span className='text-xs text-gray-500'>
                        <strong>{markers.length}</strong> mapped facilities
                    </span>
                    {(stateFilter || cityFilter || typeFilter !== 'All' || specialityFilter) && (
                        <button
                            type='button'
                            onClick={() => {
                                setStateFilter('')
                                setCityFilter('')
                                setTypeFilter('All')
                                setSpecialityFilter('')
                                setSelectedHospitalId('')
                            }}
                            className='text-xs text-rose-600 hover:underline font-medium inline-flex items-center gap-1'
                        >
                            <X className='w-3.5 h-3.5' />
                            Clear
                        </button>
                    )}
                </div>
            </div>

            {/* Split Map + Marker Sidebar */}
            <div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
                <div className='lg:col-span-2'>
                    <IndiaHealthcareMap
                        hospitals={markers}
                        selectedHospitalId={selectedHospitalId}
                        onSelectHospital={(hosp) => setSelectedHospitalId(hosp._id)}
                        onNavigateHospital={(hospId) => navigate(`/hospital/${hospId}`)}
                        centerLat={mapCenter.lat}
                        centerLng={mapCenter.lng}
                        zoom={mapCenter.zoom}
                        heightClass='h-[520px]'
                    />
                </div>

                <div className='bg-white border border-gray-200 rounded-2xl p-4 h-[520px] flex flex-col'>
                    <h2 className='text-sm font-bold text-gray-900 pb-3 border-b border-gray-100 flex items-center gap-2'>
                        <Building2 className='w-4 h-4 text-primary' />
                        Mapped Healthcare Centers ({markers.length})
                    </h2>

                    <div className='flex-1 overflow-y-auto divide-y divide-gray-100 mt-2 pr-1'>
                        {loading ? (
                            <p className='text-xs text-gray-400 py-10 text-center'>Loading map coordinates...</p>
                        ) : errorMsg ? (
                            <div className='py-10 text-center px-3'>
                                <p className='text-xs text-rose-600 font-medium'>{errorMsg}</p>
                                <button
                                    type='button'
                                    onClick={fetchMarkers}
                                    className='mt-3 text-xs font-semibold text-primary underline'
                                >
                                    Retry
                                </button>
                            </div>
                        ) : markers.length === 0 ? (
                            <p className='text-xs text-gray-500 py-10 text-center'>
                                No mapped hospitals match these filters.
                            </p>
                        ) : (
                            markers.map((hosp) => {
                                const isActive = String(hosp._id) === String(selectedHospitalId)
                                return (
                                    <div
                                        key={hosp._id}
                                        onClick={() => setSelectedHospitalId(hosp._id)}
                                        className={`py-3 px-2.5 rounded-xl cursor-pointer transition ${
                                            isActive ? 'bg-indigo-50/80' : 'hover:bg-gray-50'
                                        }`}
                                    >
                                        <span className='text-[10px] font-bold uppercase text-primary'>
                                            {hosp.type}
                                        </span>
                                        <h3 className='text-xs font-bold text-gray-900 mt-0.5'>{hosp.name}</h3>
                                        <p className='text-[11px] text-gray-500 flex items-center gap-1 mt-0.5'>
                                            <MapPin className='w-3 h-3 shrink-0' />
                                            {[hosp.city, hosp.state].filter(Boolean).join(', ')}
                                        </p>
                                        <div className='mt-2 flex items-center justify-between gap-2'>
                                            <button
                                                type='button'
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    navigate(`/hospital/${hosp._id}`)
                                                }}
                                                className='text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1'
                                            >
                                                View Details <ArrowRight className='w-3 h-3' />
                                            </button>
                                            <a
                                                href={`https://www.google.com/maps/dir/?api=1&destination=${hosp.latitude},${hosp.longitude}`}
                                                target='_blank'
                                                rel='noopener noreferrer'
                                                onClick={(e) => e.stopPropagation()}
                                                className='text-[11px] font-medium text-gray-600 hover:text-gray-900 inline-flex items-center gap-1'
                                            >
                                                Directions <ExternalLink className='w-3 h-3' />
                                            </a>
                                        </div>
                                    </div>
                                )
                            })
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default ExploreHealthcareMap
