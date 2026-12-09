import React, { useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import { resolveImageUrl, resolveDoctorImage, getDoctorFallbackImage } from '../utils/imageHelper'
import {
    Star,
    Calendar,
    ArrowRight,
    Building2,
    CheckCircle2
} from 'lucide-react'

const TopDoctors = () => {
    const navigate = useNavigate()
    const { doctors, doctorsLoading, doctorsError, getDoctorsData, currencySymbol, backendUrl } = useContext(AppContext)

    // Showcase top 8 verified doctors
    const topDoctorsList = doctors.slice(0, 8)

    return (
        <section className='flex flex-col items-center gap-4 py-12 text-gray-900'>
            <div className='text-center max-w-xl'>
                <span className='text-xs font-semibold text-emerald-700 uppercase tracking-wider bg-emerald-50 px-3 py-1 rounded-full'>
                    Verified Practitioners
                </span>
                <h2 className='text-3xl font-semibold text-gray-900 mt-2'>
                    Top Doctors to Book
                </h2>
                <p className='text-sm text-gray-600 mt-2'>
                    Browse through our highly rated healthcare specialists available for in-clinic consultations.
                </p>
            </div>

            {doctorsLoading ? (
                <div className='py-12 text-center text-gray-500 text-sm'>
                    <div className='w-7 h-7 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                    Loading verified practitioners...
                </div>
            ) : doctorsError ? (
                <div className='w-full max-w-lg my-4 p-5 rounded-2xl bg-rose-50 border border-rose-200 text-center'>
                    <p className='text-sm font-semibold text-rose-800'>Unable to load doctors</p>
                    <p className='text-xs text-rose-600 mt-1'>{doctorsError}</p>
                    <button
                        type='button'
                        onClick={getDoctorsData}
                        className='mt-3 px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition'
                    >
                        Retry
                    </button>
                </div>
            ) : topDoctorsList.length === 0 ? (
                <div className='py-12 text-center text-gray-500 text-sm'>
                    No verified doctors available right now.
                </div>
            ) : (
                <div className='w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 pt-6'>
                    {topDoctorsList.map((doctor) => {
                        const hospitalName = doctor.hospital?.name || doctor.hospitalId?.name
                        const reliability = doctor.reliability?.percent

                        return (
                            <div
                                key={doctor._id}
                                onClick={() => {
                                    navigate(`/appointment/${doctor._id}`)
                                    window.scrollTo(0, 0)
                                }}
                                className='group bg-white border border-gray-200/80 rounded-2xl overflow-hidden cursor-pointer hover:-translate-y-1.5 hover:shadow-xl hover:border-primary/40 transition-all duration-300 flex flex-col justify-between'
                            >
                                <div className='relative w-full h-52 bg-gradient-to-b from-blue-50 to-indigo-50/40 flex items-center justify-center overflow-hidden'>
                                    <img
                                        src={resolveDoctorImage(doctor, backendUrl)}
                                        alt={doctor.name}
                                        onError={(e) => {
                                            e.currentTarget.onerror = null
                                            e.currentTarget.src = getDoctorFallbackImage(doctor.name || doctor._id)
                                        }}
                                        className='w-full h-full object-cover group-hover:scale-105 transition-transform duration-500'
                                    />

                                    {/* Available Indicator */}
                                    <div className='absolute top-3 right-3 flex items-center gap-1.5 bg-white/90 backdrop-blur-xs px-2.5 py-1 rounded-full shadow-xs text-xs font-medium text-emerald-600'>
                                        <span className='w-2 h-2 rounded-full bg-emerald-500 animate-pulse'></span>
                                        Available
                                    </div>

                                    {reliability !== undefined && reliability !== null && (
                                        <div className='absolute bottom-3 left-3 flex items-center gap-1 bg-amber-500/90 text-white px-2 py-0.5 rounded-md text-xs font-semibold shadow-xs'>
                                            <Star className='w-3 h-3 fill-current' />
                                            <span>{reliability}% Reliable</span>
                                        </div>
                                    )}
                                </div>

                                <div className='p-5 flex-1 flex flex-col justify-between'>
                                    <div>
                                        <div className='flex items-center gap-1.5 text-xs text-primary font-semibold uppercase tracking-wider'>
                                            <CheckCircle2 className='w-3.5 h-3.5 text-primary' />
                                            <span>{doctor.speciality}</span>
                                        </div>

                                        <h3 className='text-lg font-semibold text-gray-900 mt-1.5 group-hover:text-primary transition-colors'>
                                            {doctor.name}
                                        </h3>

                                        <p className='text-xs text-gray-500 mt-0.5'>
                                            {doctor.degree || 'MBBS'} • {doctor.experience || 'Experienced'}
                                        </p>

                                        {hospitalName && (
                                            <div className='flex items-center gap-1 text-xs text-gray-600 mt-2 line-clamp-1'>
                                                <Building2 className='w-3.5 h-3.5 text-gray-400 shrink-0' />
                                                <span>{hospitalName}</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className='mt-4 pt-3 border-t border-gray-100 flex items-center justify-between'>
                                        <div>
                                            <span className='text-xs text-gray-500 block'>Consultation Fee</span>
                                            <span className='text-base font-bold text-gray-900'>
                                                {currencySymbol}{doctor.fees}
                                            </span>
                                        </div>

                                        <button
                                            type='button'
                                            className='inline-flex items-center gap-1 text-xs font-semibold bg-indigo-50 text-primary px-3.5 py-2 rounded-lg group-hover:bg-primary group-hover:text-white transition-colors'
                                        >
                                            <Calendar className='w-3.5 h-3.5' />
                                            Book
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}

            <button
                onClick={() => {
                    navigate('/doctors')
                    window.scrollTo(0, 0)
                }}
                className='mt-8 inline-flex items-center gap-2 bg-gray-100 hover:bg-primary hover:text-white text-gray-700 px-8 py-3 rounded-full text-sm font-medium transition-all shadow-xs'
            >
                Browse All Doctors
                <ArrowRight className='w-4 h-4' />
            </button>
        </section>
    )
}

export default TopDoctors
