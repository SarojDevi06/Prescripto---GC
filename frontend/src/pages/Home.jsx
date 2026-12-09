import React from 'react'
import { useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import UnifiedSearchBar from '../components/UnifiedSearchBar'
import ContactSection from '../components/ContactSection'
import { MapPin, Building2, Stethoscope, ArrowRight } from 'lucide-react'

const Home = () => {
    const navigate = useNavigate()

    return (
        <div className='flex flex-col gap-8 sm:gap-10 pb-4'>
            {/* Interactive Hero Header */}
            <Header />

            {/* Smart Plain-English Healthcare Search Bar */}
            <UnifiedSearchBar />

            {/* Regional Healthcare Discovery Strip */}
            <section className='bg-slate-50 border border-gray-200/80 rounded-3xl p-6 sm:p-8 shadow-2xs'>
                <div className='flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6'>
                    <div>
                        <span className='text-[11px] font-bold uppercase tracking-wider text-primary'>
                            India Healthcare Network
                        </span>
                        <h2 className='text-xl sm:text-2xl font-bold text-gray-900 mt-1'>
                            Punjab, Himachal Pradesh &amp; National Hospital Directory
                        </h2>
                        <p className='text-xs sm:text-sm text-gray-600 mt-1'>
                            Browse verified government medical colleges, district hospitals, and multi-specialty centers or locate specialists near you.
                        </p>
                    </div>

                    <div className='flex flex-wrap gap-2 shrink-0'>
                        <button
                            type='button'
                            onClick={() => {
                                navigate('/hospitals')
                                window.scrollTo(0, 0)
                            }}
                            className='bg-white hover:bg-gray-100 text-gray-800 border border-gray-200 text-xs font-semibold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition'
                        >
                            <Building2 className='w-3.5 h-3.5 text-primary' />
                            All 36 States &amp; UTs
                        </button>
                        <button
                            type='button'
                            onClick={() => {
                                navigate('/doctors')
                                window.scrollTo(0, 0)
                            }}
                            className='bg-primary hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition shadow-xs'
                        >
                            <Stethoscope className='w-3.5 h-3.5' />
                            Find Doctors in Your Area
                        </button>
                        <button
                            type='button'
                            onClick={() => {
                                navigate('/explore-map')
                                window.scrollTo(0, 0)
                            }}
                            className='bg-white hover:bg-gray-100 text-gray-800 border border-gray-200 text-xs font-semibold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition'
                        >
                            <MapPin className='w-3.5 h-3.5 text-primary' />
                            Interactive Map
                        </button>
                    </div>
                </div>

                <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3'>
                    {[
                        { label: 'Punjab', sub: 'Ludhiana, Amritsar, Bathinda, Patiala, Mohali' },
                        { label: 'Himachal Pradesh', sub: 'Shimla, Bilaspur, Kangra, Mandi, Solan' },
                        { label: 'Chandigarh', sub: 'PGIMER, GMCH-32, GMSH-16' },
                        { label: 'Haryana', sub: 'Sonipat, Gurugram, Faridabad, Rohtak' },
                        { label: 'Delhi', sub: 'AIIMS, Safdarjung, RML, Max Saket' },
                        { label: 'Jammu and Kashmir', sub: 'Srinagar, Jammu' }
                    ].map((region) => (
                        <button
                            key={region.label}
                            type='button'
                            onClick={() => {
                                navigate(`/explore/state/${encodeURIComponent(region.label)}`)
                                window.scrollTo(0, 0)
                            }}
                            className='bg-white hover:border-primary/50 hover:shadow-sm border border-gray-200 rounded-2xl p-3.5 text-left transition flex flex-col justify-between group'
                        >
                            <div>
                                <div className='flex items-center justify-between gap-1'>
                                    <Building2 className='w-4 h-4 text-primary shrink-0' />
                                    <ArrowRight className='w-3.5 h-3.5 text-gray-400 group-hover:translate-x-1 group-hover:text-primary transition-transform' />
                                </div>
                                <p className='text-sm font-bold text-gray-900 mt-2'>{region.label}</p>
                                <p className='text-[11px] text-gray-500 mt-0.5 line-clamp-2'>{region.sub}</p>
                            </div>
                        </button>
                    ))}
                </div>
            </section>

            {/* In-Clinic Booking & Contact Inquiries */}
            <ContactSection id='contact' />
        </div>
    )
}

export default Home
