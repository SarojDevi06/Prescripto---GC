import React from 'react'
import { useNavigate } from 'react-router-dom'
import group_profiles from '../assets/assets_frontend/group_profiles.png'
import header_img from '../assets/assets_frontend/header_img.png'
import {
    Calendar,
    ArrowRight,
    Building2,
    ShieldCheck,
    CheckCircle2,
    Sparkles,
    Clock,
    MapPin,
    Star
} from 'lucide-react'

const Header = () => {
    const navigate = useNavigate()

    return (
        <section className='relative bg-gradient-to-br from-indigo-950 via-primary to-indigo-800 rounded-3xl p-6 sm:p-10 lg:p-14 text-white overflow-hidden shadow-xl border border-indigo-400/20 my-4 sm:my-6 transition-all'>
            {/* Ambient Glow Lights */}
            <div className='absolute -top-24 -left-24 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none'></div>
            <div className='absolute -bottom-24 -right-24 w-96 h-96 bg-indigo-300/20 rounded-full blur-3xl pointer-events-none'></div>

            <div className='relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-12'>
                {/* Left Side: Headlines & Action Buttons */}
                <div className='w-full lg:w-3/5 flex flex-col items-start gap-5 text-left'>
                    {/* Live Network Badge */}
                    <div className='inline-flex items-center gap-2 bg-white/15 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-semibold text-white border border-white/20 shadow-xs'>
                        <Sparkles className='w-3.5 h-3.5 text-amber-300' />
                        <span>All-India Healthcare Network &amp; Real-Time Booking</span>
                    </div>

                    {/* Main Headline */}
                    <h1 className='text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.15] text-white'>
                        Book In-Clinic Appointments With{' '}
                        <span className='text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-blue-200'>
                            Verified Doctors
                        </span>{' '}
                        Across India
                    </h1>

                    {/* Subheading */}
                    <p className='text-sm sm:text-base text-blue-100 max-w-xl leading-relaxed'>
                        Connect with trusted medical specialists across 20 disciplines and 4,700+ hospitals in Punjab, Himachal Pradesh, Delhi NCR, and nationwide. Choose your preferred doctor and reserve real-time consultation slots hassle-free.
                    </p>

                    {/* CTA Actions */}
                    <div className='flex flex-wrap items-center gap-3.5 w-full sm:w-auto pt-1'>
                        <button
                            type='button'
                            onClick={() => {
                                navigate('/doctors')
                                window.scrollTo(0, 0)
                            }}
                            className='w-full sm:w-auto bg-white text-gray-900 hover:bg-gray-100 active:scale-95 text-xs sm:text-sm font-bold px-7 py-3.5 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 group'
                        >
                            <Calendar className='w-4 h-4 text-primary' />
                            <span>Find Doctors &amp; Book</span>
                            <ArrowRight className='w-4 h-4 text-gray-400 group-hover:translate-x-1 group-hover:text-primary transition-transform' />
                        </button>

                        <button
                            type='button'
                            onClick={() => {
                                navigate('/hospitals')
                                window.scrollTo(0, 0)
                            }}
                            className='w-full sm:w-auto bg-white/10 hover:bg-white/20 active:scale-95 text-white border border-white/25 text-xs sm:text-sm font-semibold px-6 py-3.5 rounded-xl transition-all backdrop-blur-sm flex items-center justify-center gap-2'
                        >
                            <Building2 className='w-4 h-4 text-blue-200' />
                            <span>Explore Hospitals &amp; Map</span>
                        </button>
                    </div>

                    {/* Social Proof & Trust Badges */}
                    <div className='flex flex-wrap items-center gap-6 pt-3 border-t border-white/15 w-full mt-2'>
                        <div className='flex items-center gap-3'>
                            <img
                                src={group_profiles}
                                alt='Patients'
                                className='w-24 sm:w-28 object-contain shrink-0'
                            />
                            <div>
                                <p className='text-xs font-bold text-white'>50,000+ Patients</p>
                                <p className='text-[10px] text-blue-200'>Booked visits nationwide</p>
                            </div>
                        </div>

                        <div className='flex items-center gap-4 text-xs font-medium text-blue-100 flex-wrap'>
                            <span className='inline-flex items-center gap-1.5'>
                                <ShieldCheck className='w-4 h-4 text-emerald-300' />
                                100% Verified Specialists
                            </span>
                            <span className='inline-flex items-center gap-1.5'>
                                <Building2 className='w-4 h-4 text-amber-300' />
                                4,700+ Hospitals
                            </span>
                            <span className='inline-flex items-center gap-1.5'>
                                <Clock className='w-4 h-4 text-blue-300' />
                                Live Queue Tracking
                            </span>
                        </div>
                    </div>
                </div>

                {/* Right Side: Doctor Hero Visual */}
                <div className='w-full lg:w-2/5 flex justify-center lg:justify-end relative'>
                    <div className='relative max-w-sm sm:max-w-md w-full'>
                        {/* Soft Glow Underlay */}
                        <div className='absolute inset-0 bg-gradient-to-t from-primary/60 to-transparent rounded-3xl blur-xl'></div>

                        {/* Doctor Photo */}
                        <img
                            src={header_img}
                            alt='Healthcare Professional'
                            className='relative w-full h-auto object-contain drop-shadow-2xl'
                        />

                        {/* Floating Live Scheduling Badge */}
                        <div className='absolute bottom-4 left-2 sm:left-4 bg-white/95 backdrop-blur-md text-gray-900 px-4 py-2.5 rounded-2xl shadow-xl border border-gray-100 flex items-center gap-3 animate-in fade-in zoom-in duration-300'>
                            <div className='w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse'></div>
                            <div>
                                <p className='text-xs font-bold text-gray-900'>Instant In-Clinic Scheduling</p>
                                <p className='text-[10px] text-gray-500'>Direct confirmation • Zero waiting</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}

export default Header
