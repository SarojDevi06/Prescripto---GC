import React from 'react'
import { specialityData } from '../assets/assets_frontend/assets'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

const SpecialityMenu = () => {
    return (
        <section className='flex flex-col items-center gap-4 py-16 text-gray-800' id='speciality'>
            <div className='text-center max-w-xl'>
                <span className='text-xs font-semibold text-primary uppercase tracking-wider bg-indigo-50 px-3 py-1 rounded-full'>
                    Medical Disciplines
                </span>
                <h2 className='text-3xl font-semibold text-gray-900 mt-2'>
                    Find by Speciality
                </h2>
                <p className='text-sm text-gray-600 mt-2 leading-relaxed'>
                    Explore our extensive network of qualified specialists. Select a discipline to find doctor availability and schedule a consultation.
                </p>
            </div>

            <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 pt-6 w-full'>
                {specialityData.map((item, index) => (
                    <Link
                        key={index}
                        to={`/doctors?speciality=${encodeURIComponent(item.speciality)}`}
                        onClick={() => window.scrollTo(0, 0)}
                        className='group flex flex-col items-center p-4 rounded-2xl bg-white border border-gray-100 shadow-xs hover:border-primary/40 hover:shadow-md hover:-translate-y-1.5 transition-all duration-300'
                    >
                        <div className='w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-blue-50/70 group-hover:bg-primary/10 flex items-center justify-center p-3 transition-colors'>
                            <img
                                src={item.image}
                                alt={item.speciality}
                                className='w-full h-full object-contain group-hover:scale-110 transition-transform duration-300'
                            />
                        </div>
                        <p className='text-xs sm:text-sm font-medium text-gray-800 mt-3 text-center group-hover:text-primary transition-colors'>
                            {item.speciality}
                        </p>
                    </Link>
                ))}
            </div>

            <Link
                to='/specialties'
                onClick={() => window.scrollTo(0, 0)}
                className='inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-indigo-700 mt-4'
            >
                View all 20 medical specialities
                <ArrowRight className='w-4 h-4' />
            </Link>
        </section>
    )
}

export default SpecialityMenu
