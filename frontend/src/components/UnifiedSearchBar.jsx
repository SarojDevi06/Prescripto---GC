import React, { useContext, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { AppContext } from '../context/AppContext'
import {
    Search,
    Sparkles,
    Building2,
    Stethoscope,
    MapPin,
    ArrowRight,
    Calendar,
    X,
    CheckCircle2
} from 'lucide-react'

const SAMPLE_QUERIES = [
    'Government hospital in Shimla with Cardiology',
    'Hospitals in Ludhiana with Cardiologist',
    'Neurologist hospitals in Chandigarh',
    'Multi-specialty hospitals in Punjab'
]

const UnifiedSearchBar = ({ compact = false }) => {
    const navigate = useNavigate()
    const { backendUrl, currencySymbol } = useContext(AppContext)

    const [query, setQuery] = useState('')
    const [loading, setLoading] = useState(false)
    const [result, setResult] = useState(null)
    const [errorMsg, setErrorMsg] = useState('')

    const runSearch = async (textToSearch) => {
        const clean = String(textToSearch ?? query).trim()
        if (!clean) return

        setQuery(clean)
        setLoading(true)
        setErrorMsg('')
        try {
            const { data } = await axios.post(`${backendUrl}/api/assistant/search`, {
                query: clean
            })
            if (data.success) {
                setResult(data)
            } else {
                setErrorMsg(data.message || 'Unable to run search')
            }
        } catch (err) {
            setErrorMsg(err.response?.data?.message || 'Unable to search healthcare facilities right now')
        } finally {
            setLoading(false)
        }
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        runSearch(query)
    }

    const clearResults = () => {
        setQuery('')
        setResult(null)
        setErrorMsg('')
    }

    return (
        <section className={compact ? 'my-6' : 'my-10'}>
            <div className='bg-white border border-gray-200 rounded-3xl p-5 sm:p-7 shadow-xs'>
                <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4'>
                    <div className='flex items-center gap-2'>
                        <div className='p-2 rounded-xl bg-indigo-50 text-primary'>
                            <Sparkles className='w-4 h-4' />
                        </div>
                        <div>
                            <h2 className='text-base sm:text-lg font-bold text-gray-900'>
                                Smart India Healthcare Search
                            </h2>
                            <p className='text-xs text-gray-500'>
                                Search hospitals, specialties, cities across Punjab, Himachal Pradesh & India in plain English.
                            </p>
                        </div>
                    </div>

                    <div className='flex items-center gap-2'>
                        <button
                            type='button'
                            onClick={() => navigate('/doctors-near-me')}
                            className='text-xs font-semibold text-primary bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1.5'
                        >
                            <MapPin className='w-3.5 h-3.5' />
                            Find Doctors Near Me
                        </button>
                        <button
                            type='button'
                            onClick={() => navigate('/explore-map')}
                            className='text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-lg transition'
                        >
                            Explore Map
                        </button>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className='flex flex-col sm:flex-row gap-2.5'>
                    <div className='relative flex-1'>
                        <Search className='w-4 h-4 text-gray-400 absolute left-3.5 top-3.5' />
                        <input
                            type='text'
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder='e.g. Find a government hospital in Shimla with a cardiology department...'
                            className='w-full pl-10 pr-9 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs sm:text-sm outline-none focus:border-primary focus:bg-white transition'
                        />
                        {query && (
                            <button
                                type='button'
                                onClick={clearResults}
                                className='absolute right-3 top-3.5 text-gray-400 hover:text-gray-600'
                                aria-label='Clear query'
                            >
                                <X className='w-4 h-4' />
                            </button>
                        )}
                    </div>
                    <button
                        type='submit'
                        disabled={loading || !query.trim()}
                        className='bg-primary hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold px-6 py-3 rounded-2xl transition disabled:opacity-50 shrink-0'
                    >
                        {loading ? 'Searching...' : 'Search Healthcare'}
                    </button>
                </form>

                {/* Example Search Chips */}
                <div className='mt-3 flex flex-wrap items-center gap-2'>
                    <span className='text-[11px] text-gray-400 font-medium'>Try:</span>
                    {SAMPLE_QUERIES.map((sample) => (
                        <button
                            key={sample}
                            type='button'
                            onClick={() => runSearch(sample)}
                            className='text-[11px] bg-slate-100 hover:bg-indigo-50 text-gray-700 hover:text-primary px-2.5 py-1 rounded-lg transition'
                        >
                            {sample}
                        </button>
                    ))}
                </div>

                {errorMsg && (
                    <div className='mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700'>
                        {errorMsg}
                    </div>
                )}

                {/* Search Results Panel */}
                {result && (
                    <div className='mt-5 pt-5 border-t border-gray-100'>
                        <div className='flex flex-wrap items-center justify-between gap-2 mb-4'>
                            <div className='flex flex-wrap items-center gap-1.5'>
                                <span className='text-xs font-semibold text-gray-800 mr-1'>
                                    {result.message}
                                </span>
                                {result.filters?.state && (
                                    <span className='text-[11px] bg-indigo-50 text-primary px-2 py-0.5 rounded-md font-medium'>
                                        State: {result.filters.state}
                                    </span>
                                )}
                                {result.filters?.city && (
                                    <span className='text-[11px] bg-indigo-50 text-primary px-2 py-0.5 rounded-md font-medium'>
                                        City: {result.filters.city}
                                    </span>
                                )}
                                {result.filters?.hospitalType && (
                                    <span className='text-[11px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md font-medium'>
                                        Type: {result.filters.hospitalType}
                                    </span>
                                )}
                                {result.filters?.speciality && (
                                    <span className='text-[11px] bg-amber-50 text-amber-800 px-2 py-0.5 rounded-md font-medium'>
                                        Specialty: {result.filters.speciality}
                                    </span>
                                )}
                                {result.filters?.radiusKm > 0 && (
                                    <span className='text-[11px] bg-gray-100 text-gray-700 px-2 py-0.5 rounded-md font-medium'>
                                        Within {result.filters.radiusKm} km
                                    </span>
                                )}
                            </div>

                            <button
                                type='button'
                                onClick={clearResults}
                                className='text-xs text-gray-500 hover:text-gray-800 underline'
                            >
                                Hide results
                            </button>
                        </div>

                        {/* Matched Hospitals */}
                        {result.hospitals?.length > 0 && (
                            <div className='mb-4'>
                                <h3 className='text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5'>
                                    <Building2 className='w-3.5 h-3.5 text-primary' />
                                    Matching Hospitals ({result.hospitals.length})
                                </h3>
                                <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3'>
                                    {result.hospitals.slice(0, 6).map((h) => (
                                        <div
                                            key={h._id}
                                            onClick={() => navigate(`/hospital/${h._id}`)}
                                            className='p-3.5 rounded-2xl border border-gray-200 hover:border-primary/40 hover:bg-indigo-50/20 cursor-pointer transition flex flex-col justify-between'
                                        >
                                            <div>
                                                <div className='flex items-center justify-between gap-2 mb-1'>
                                                    <span className='text-[10px] font-semibold bg-gray-100 text-gray-700 px-2 py-0.5 rounded-md'>
                                                        {h.type}
                                                    </span>
                                                    <span className='text-[10px] font-semibold text-emerald-700 inline-flex items-center gap-0.5'>
                                                        <CheckCircle2 className='w-3 h-3' />
                                                        {h.verificationStatus || 'Verified'}
                                                    </span>
                                                </div>
                                                <h4 className='text-sm font-bold text-gray-900 line-clamp-1'>{h.name}</h4>
                                                <p className='text-xs text-gray-500 mt-0.5'>
                                                    {[h.city, h.state].filter(Boolean).join(', ')}
                                                </p>
                                            </div>
                                            <div className='mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between text-xs'>
                                                <span className='text-gray-600'>
                                                    {h.doctorCount > 0 ? `${h.doctorCount} verified doctors` : 'Directory profile'}
                                                </span>
                                                <span className='text-primary font-semibold inline-flex items-center gap-1'>
                                                    Details <ArrowRight className='w-3 h-3' />
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Matched Doctors */}
                        {result.doctors?.length > 0 && (
                            <div>
                                <h3 className='text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5'>
                                    <Stethoscope className='w-3.5 h-3.5 text-primary' />
                                    Matching Verified Doctors ({result.doctors.length})
                                </h3>
                                <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3'>
                                    {result.doctors.slice(0, 6).map((doc) => (
                                        <div
                                            key={doc._id}
                                            onClick={() => navigate(`/appointment/${doc._id}`)}
                                            className='p-3.5 rounded-2xl border border-gray-200 hover:border-primary/40 hover:bg-indigo-50/20 cursor-pointer transition flex items-center justify-between gap-3'
                                        >
                                            <div className='min-w-0'>
                                                <p className='text-[11px] font-semibold text-primary'>{doc.speciality}</p>
                                                <h4 className='text-sm font-bold text-gray-900 truncate'>{doc.name}</h4>
                                                <p className='text-xs text-gray-500 truncate'>
                                                    {doc.hospital?.name || doc.city || 'Verified Clinic'}
                                                </p>
                                                <p className='text-xs font-semibold text-gray-800 mt-1'>
                                                    {currencySymbol}{doc.fees}
                                                    {doc.distanceKm !== undefined && doc.distanceKm !== null && (
                                                        <span className='text-gray-400 font-normal ml-2'>
                                                            • {doc.distanceKm} km away
                                                        </span>
                                                    )}
                                                </p>
                                            </div>
                                            <button
                                                type='button'
                                                className='px-3 py-1.5 rounded-lg bg-indigo-50 text-primary text-xs font-semibold shrink-0 inline-flex items-center gap-1'
                                            >
                                                <Calendar className='w-3 h-3' />
                                                Book
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </section>
    )
}

export default UnifiedSearchBar
