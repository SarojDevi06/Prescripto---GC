import React from 'react'
import { useNavigate } from 'react-router-dom'
import logo from '../assets/assets_frontend/logo.svg'
import { Phone, Mail, MapPin, Heart, ShieldCheck, Clock } from 'lucide-react'

const Footer = () => {
    const navigate = useNavigate()

    return (
        <footer className='w-full border-t border-gray-200 bg-slate-50/60 pt-12 pb-8 mt-16'>
            <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8'>
                <div className='grid grid-cols-1 md:grid-cols-4 gap-8 mb-10'>
                {/* Brand & Mission */}
                <div className='md:col-span-1 flex flex-col gap-3'>
                    <img
                        onClick={() => { navigate('/'); window.scrollTo(0, 0); }}
                        src={logo}
                        alt='Prescripto Logo'
                        className='w-40 cursor-pointer'
                    />
                    <p className='text-gray-600 text-sm leading-relaxed mt-2'>
                        Prescripto is an advanced healthcare appointment booking system connecting patients with trusted, verified doctors and modern clinics across India.
                    </p>
                    <div className='flex items-center gap-2 text-xs text-emerald-600 font-medium mt-1'>
                        <ShieldCheck className='w-4 h-4' />
                        Verified Healthcare Platform
                    </div>
                </div>

                {/* Quick Links */}
                <div>
                    <h3 className='text-gray-900 font-semibold text-sm uppercase tracking-wider mb-3'>
                        Quick Links
                    </h3>
                    <ul className='flex flex-col gap-2 text-sm text-gray-600'>
                        <li>
                            <button onClick={() => { navigate('/'); window.scrollTo(0, 0); }} className='hover:text-primary transition'>
                                Home
                            </button>
                        </li>
                        <li>
                            <button onClick={() => { navigate('/doctors'); window.scrollTo(0, 0); }} className='hover:text-primary transition'>
                                All Doctors
                            </button>
                        </li>
                        <li>
                            <button onClick={() => { navigate('/hospitals'); window.scrollTo(0, 0); }} className='hover:text-primary transition'>
                                Hospitals &amp; Clinics
                            </button>
                        </li>
                        <li>
                            <button onClick={() => { navigate('/doctors'); window.scrollTo(0, 0); }} className='hover:text-primary transition'>
                                All Doctors &amp; Specialties
                            </button>
                        </li>
                        <li>
                            <button onClick={() => { navigate('/explore-map'); window.scrollTo(0, 0); }} className='hover:text-primary transition'>
                                Interactive Map
                            </button>
                        </li>
                        <li>
                            <button
                                onClick={() => {
                                    const el = document.getElementById('contact')
                                    if (el) {
                                        el.scrollIntoView({ behavior: 'smooth' })
                                    } else {
                                        navigate('/#contact')
                                    }
                                }}
                                className='hover:text-primary transition'
                            >
                                Contact &amp; Support
                            </button>
                        </li>
                    </ul>
                </div>

                {/* Specialities */}
                <div>
                    <h3 className='text-gray-900 font-semibold text-sm uppercase tracking-wider mb-3'>
                        Specialities
                    </h3>
                    <ul className='flex flex-col gap-2 text-sm text-gray-600'>
                        <li>
                            <button onClick={() => { navigate('/doctors?speciality=General Physician'); window.scrollTo(0, 0); }} className='hover:text-primary transition'>
                                General Physician
                            </button>
                        </li>
                        <li>
                            <button onClick={() => { navigate('/doctors?speciality=Gynecologist'); window.scrollTo(0, 0); }} className='hover:text-primary transition'>
                                Gynecologist
                            </button>
                        </li>
                        <li>
                            <button onClick={() => { navigate('/doctors?speciality=Dermatologist'); window.scrollTo(0, 0); }} className='hover:text-primary transition'>
                                Dermatologist
                            </button>
                        </li>
                        <li>
                            <button onClick={() => { navigate('/doctors?speciality=Pediatrician'); window.scrollTo(0, 0); }} className='hover:text-primary transition'>
                                Pediatrician
                            </button>
                        </li>
                        <li>
                            <button onClick={() => { navigate('/doctors?speciality=Neurologist'); window.scrollTo(0, 0); }} className='hover:text-primary transition'>
                                Neurologist
                            </button>
                        </li>
                    </ul>
                </div>

                {/* Contact & Hours */}
                <div>
                    <h3 className='text-gray-900 font-semibold text-sm uppercase tracking-wider mb-3'>
                        Get In Touch
                    </h3>
                    <ul className='flex flex-col gap-3 text-sm text-gray-600'>
                        <li className='flex items-start gap-2.5'>
                            <MapPin className='w-4 h-4 text-primary shrink-0 mt-0.5' />
                            <span>Akal College of Engineering & Technology, Baru Sahib, HP</span>
                        </li>
                        <li className='flex items-center gap-2.5'>
                            <Phone className='w-4 h-4 text-primary shrink-0' />
                            <span>+91 9876543210</span>
                        </li>
                        <li className='flex items-center gap-2.5'>
                            <Mail className='w-4 h-4 text-primary shrink-0' />
                            <span>support@prescripto.health</span>
                        </li>
                        <li className='flex items-center gap-2.5 text-xs text-gray-500'>
                            <Clock className='w-4 h-4 text-gray-400 shrink-0' />
                            <span>Support Hours: Mon - Sat (9 AM - 7 PM)</span>
                        </li>
                    </ul>
                </div>
            </div>

            {/* Bottom Bar */}
            <div className='border-t border-gray-200/80 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-3'>
                <p>© {new Date().getFullYear()} Prescripto Health Technologies. All rights reserved.</p>
                <p className='flex items-center gap-1'>
                    Crafted with care for B.Tech Capstone Project
                </p>
            </div>
            </div>
        </footer>
    )
}

export default Footer
