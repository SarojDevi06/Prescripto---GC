import React from 'react'
import { useNavigate } from 'react-router-dom'
import { assets } from '../assets/assets_frontend/assets'
import { Sparkles, UserPlus } from 'lucide-react'

const Banner = () => {
    const navigate = useNavigate()

    return (
        <div className='flex bg-gradient-to-r from-primary to-indigo-700 rounded-3xl px-6 sm:px-10 md:px-14 lg:px-12 my-20 md:mx-10 shadow-lg overflow-hidden relative'>
            {/* Left Content */}
            <div className='flex-1 py-10 sm:py-14 md:py-16 lg:py-20 lg:pl-5 z-10'>
                <div className='inline-flex items-center gap-1.5 bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-semibold text-white mb-4'>
                    <Sparkles className='w-3.5 h-3.5' />
                    <span>Instant Online Scheduling</span>
                </div>

                <h2 className='text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white leading-tight'>
                    Book Appointment <br />
                    With 100+ Trusted Doctors
                </h2>

                <p className='text-blue-100 text-sm sm:text-base mt-3 max-w-md'>
                    Select your preferred doctor, pick an available real-time slot, and manage your family's healthcare from anywhere.
                </p>

                <div className='flex flex-wrap gap-3 mt-6'>
                    <button
                        onClick={() => {
                            navigate('/login')
                            window.scrollTo(0, 0)
                        }}
                        className='bg-white text-gray-800 text-sm font-semibold px-7 py-3 rounded-full hover:bg-gray-100 hover:scale-105 transition-all duration-300 shadow-md inline-flex items-center gap-2'
                    >
                        <UserPlus className='w-4 h-4 text-primary' />
                        Create Account
                    </button>

                    <button
                        onClick={() => {
                            navigate('/doctors')
                            window.scrollTo(0, 0)
                        }}
                        className='border border-white/60 text-white text-sm font-semibold px-7 py-3 rounded-full hover:bg-white/10 transition-all duration-300'
                    >
                        Explore Doctors
                    </button>
                </div>
            </div>

            {/* Right Image */}
            <div className='hidden md:block md:w-1/2 lg:w-[370px] relative'>
                <img
                    className='w-full absolute bottom-0 right-0 max-w-md object-contain'
                    src={assets.appointment_img}
                    alt='Doctor Appointment'
                />
            </div>
        </div>
    )
}

export default Banner
