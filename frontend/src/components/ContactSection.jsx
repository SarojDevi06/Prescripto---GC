import React, { useState } from 'react'
import { toast } from 'react-toastify'
import { getBackendUrl } from '../utils/backendUrl'
import {
    Mail,
    Phone,
    MapPin,
    Clock,
    Send,
    CheckCircle2,
    AlertCircle,
    ShieldCheck,
    MessageSquare,
    Sparkles
} from 'lucide-react'

const ContactSection = ({ id = 'contact' }) => {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: ''
    })

    const [loading, setLoading] = useState(false)
    const [statusNotice, setStatusNotice] = useState(null)

    const handleChange = (e) => {
        const { name, value } = e.target
        setFormData((prev) => ({
            ...prev,
            [name]: value
        }))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setStatusNotice(null)

        // Basic client validation
        if (!formData.name.trim() || formData.name.trim().length < 2) {
            toast.error('Please enter your full name (at least 2 characters)')
            return
        }
        if (!formData.email.trim() || !/\S+@\S+\.\S+/.test(formData.email)) {
            toast.error('Please enter a valid email address')
            return
        }
        if (!formData.subject.trim()) {
            toast.error('Please enter a subject for your inquiry')
            return
        }
        if (!formData.message.trim() || formData.message.trim().length < 5) {
            toast.error('Please enter your message (at least 5 characters)')
            return
        }

        try {
            setLoading(true)

            const response = await fetch(`${getBackendUrl()}/api/contact/submit`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            })

            const data = await response.json()

            if (data.success) {
                if (data.emailSent === false) {
                    toast.info('Inquiry recorded in database')
                    setStatusNotice({
                        type: 'warning',
                        title: 'Inquiry Saved in Clinic Database',
                        text: data.message || 'Your inquiry is stored in our database and available to clinic staff in the administration dashboard.'
                    })
                } else {
                    toast.success(data.message || 'Message sent successfully!')
                    setStatusNotice({
                        type: 'success',
                        title: 'Message Delivered',
                        text: data.message || 'Thank you for reaching out. Our support team will get back to you shortly.'
                    })
                }

                setFormData({
                    name: '',
                    email: '',
                    phone: '',
                    subject: '',
                    message: ''
                })
            } else {
                toast.error(data.message || 'Failed to submit your inquiry.')
            }
        } catch (error) {
            console.error('Contact submission error:', error)
            toast.error('Failed to submit your query. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <section id={id} className='my-16 scroll-mt-20'>
            {/* Header */}
            <div className='text-center max-w-2xl mx-auto mb-10'>
                <span className='inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-full mb-3'>
                    <MessageSquare className='w-3.5 h-3.5' />
                    Help & Support
                </span>
                <h2 className='text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight'>
                    Get In Touch With Our Medical Desk
                </h2>
                <p className='text-xs sm:text-sm text-gray-600 mt-2 leading-relaxed'>
                    Have a question regarding appointments, verified doctor registrations, or hospital listings? Send us a direct message and our healthcare support team will respond promptly.
                </p>
            </div>

            <div className='grid grid-cols-1 lg:grid-cols-12 gap-8 items-start bg-white border border-gray-200/90 rounded-3xl p-6 sm:p-10 shadow-xs'>
                {/* Left Card: Office & Support Info */}
                <div className='lg:col-span-5 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between h-full shadow-md'>
                    <div>
                        <span className='text-[11px] font-bold uppercase tracking-wider text-indigo-300'>
                            Prescripto Healthcare HQ
                        </span>
                        <h3 className='text-xl font-bold mt-1 mb-4 text-white'>
                            Direct Clinical Assistance
                        </h3>
                        <p className='text-xs text-slate-300 leading-relaxed mb-6'>
                            We are committed to providing accessible and dependable healthcare coordination across Punjab, Himachal Pradesh, Chandigarh, and all Indian states.
                        </p>

                        <div className='space-y-4 text-xs text-slate-200'>
                            <div className='flex items-start gap-3'>
                                <div className='w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5 text-indigo-400'>
                                    <MapPin className='w-4 h-4' />
                                </div>
                                <div>
                                    <p className='font-semibold text-white'>Clinical Operations Office</p>
                                    <p className='text-slate-300 mt-0.5 leading-relaxed'>
                                        Akal College of Engineering &amp; Technology, Baru Sahib, Sirmaur, Himachal Pradesh 173101
                                    </p>
                                </div>
                            </div>

                            <div className='flex items-start gap-3'>
                                <div className='w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5 text-indigo-400'>
                                    <Phone className='w-4 h-4' />
                                </div>
                                <div>
                                    <p className='font-semibold text-white'>Helpline &amp; Appointments</p>
                                    <p className='text-slate-300 mt-0.5'>+91 9876543210</p>
                                    <span className='text-[10px] text-emerald-400 font-medium'>Available Mon - Sat (9 AM - 7 PM)</span>
                                </div>
                            </div>

                            <div className='flex items-start gap-3'>
                                <div className='w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5 text-indigo-400'>
                                    <Mail className='w-4 h-4' />
                                </div>
                                <div>
                                    <p className='font-semibold text-white'>Email Inquiries</p>
                                    <p className='text-slate-300 mt-0.5'>support@prescripto.health</p>
                                </div>
                            </div>

                            <div className='flex items-start gap-3'>
                                <div className='w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5 text-indigo-400'>
                                    <Clock className='w-4 h-4' />
                                </div>
                                <div>
                                    <p className='font-semibold text-white'>Emergency Consultation Directory</p>
                                    <p className='text-slate-300 mt-0.5'>24/7 Verified Emergency Healthcare Access</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className='mt-8 pt-6 border-t border-white/10 flex items-center gap-2 text-xs text-emerald-400'>
                        <ShieldCheck className='w-4 h-4 shrink-0' />
                        <span>All inquiries are logged and audited in clinic dashboard</span>
                    </div>
                </div>

                {/* Right Column: Contact Form */}
                <div className='lg:col-span-7'>
                    {/* Status Feedback Notice */}
                    {statusNotice && (
                        <div
                            className={`p-4 rounded-2xl mb-6 text-xs flex items-start gap-3 border ${
                                statusNotice.type === 'success'
                                    ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                                    : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                        >
                            {statusNotice.type === 'success' ? (
                                <CheckCircle2 className='w-5 h-5 text-emerald-600 shrink-0 mt-0.5' />
                            ) : (
                                <AlertCircle className='w-5 h-5 text-amber-600 shrink-0 mt-0.5' />
                            )}
                            <div>
                                <strong className='font-bold block mb-0.5'>{statusNotice.title}</strong>
                                <span>{statusNotice.text}</span>
                            </div>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className='space-y-4'>
                        <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                            {/* Name */}
                            <div>
                                <label className='block text-xs font-semibold text-gray-700 mb-1.5'>
                                    Your Full Name <span className='text-rose-500'>*</span>
                                </label>
                                <input
                                    type='text'
                                    name='name'
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder='e.g. Rahul Sharma'
                                    required
                                    className='w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition'
                                />
                            </div>

                            {/* Email */}
                            <div>
                                <label className='block text-xs font-semibold text-gray-700 mb-1.5'>
                                    Email Address <span className='text-rose-500'>*</span>
                                </label>
                                <input
                                    type='email'
                                    name='email'
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder='e.g. rahul@example.com'
                                    required
                                    className='w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition'
                                />
                            </div>
                        </div>

                        <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                            {/* Phone (Optional) */}
                            <div>
                                <label className='block text-xs font-semibold text-gray-700 mb-1.5'>
                                    Phone Number <span className='text-gray-400 font-normal'>(Optional)</span>
                                </label>
                                <input
                                    type='tel'
                                    name='phone'
                                    value={formData.phone}
                                    onChange={handleChange}
                                    placeholder='e.g. +91 9876543210'
                                    className='w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition'
                                />
                            </div>

                            {/* Subject */}
                            <div>
                                <label className='block text-xs font-semibold text-gray-700 mb-1.5'>
                                    Subject <span className='text-rose-500'>*</span>
                                </label>
                                <input
                                    type='text'
                                    name='subject'
                                    value={formData.subject}
                                    onChange={handleChange}
                                    placeholder='e.g. Doctor Booking Inquiry'
                                    required
                                    className='w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition'
                                />
                            </div>
                        </div>

                        {/* Message */}
                        <div>
                            <label className='block text-xs font-semibold text-gray-700 mb-1.5'>
                                Message / Details <span className='text-rose-500'>*</span>
                            </label>
                            <textarea
                                name='message'
                                rows={4}
                                value={formData.message}
                                onChange={handleChange}
                                placeholder='Describe your inquiry, appointment question, or clinic listing support needed...'
                                required
                                className='w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition resize-y'
                            />
                        </div>

                        <button
                            type='submit'
                            disabled={loading}
                            className='w-full sm:w-auto bg-primary hover:bg-indigo-700 text-white font-semibold text-xs px-8 py-3 rounded-xl transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                        >
                            {loading ? (
                                <>
                                    <div className='w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin'></div>
                                    <span>Submitting inquiry...</span>
                                </>
                            ) : (
                                <>
                                    <Send className='w-3.5 h-3.5' />
                                    <span>Submit Message</span>
                                </>
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </section>
    )
}

export default ContactSection
