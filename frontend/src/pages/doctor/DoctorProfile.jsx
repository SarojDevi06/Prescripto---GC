import React, { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { AppContext } from '../../context/AppContext'
import { toast } from 'react-toastify'
import { MEDICAL_SPECIALTIES, normalizeFrontendSpecialty } from '../../utils/healthcareConstants'
import { resolveImageUrl } from '../../utils/imageHelper'
import {
    Camera,
    Save,
    CheckCircle2,
    AlertCircle,
    XCircle,
    Video,
    Building2,
    CreditCard,
    Clock,
    ShieldAlert,
    Sparkles,
    Send,
    RefreshCw,
    Check,
    Info
} from 'lucide-react'

const DoctorProfile = () => {
    const { backendUrl, dToken, doctorProfile, loadDoctorProfileData, hospitals, currencySymbol } =
        useContext(AppContext)

    const [isEdit, setIsEdit] = useState(false)
    const [saving, setSaving] = useState(false)
    const [uploadingImage, setUploadingImage] = useState(false)
    const [imagePreview, setImagePreview] = useState(null)

    const [submittingActivation, setSubmittingActivation] = useState(false)
    const [showActivationForm, setShowActivationForm] = useState(false)

    const [formData, setFormData] = useState({
        name: doctorProfile?.name || '',
        speciality: normalizeFrontendSpecialty(doctorProfile?.speciality),
        degree: doctorProfile?.degree || '',
        experience: doctorProfile?.experience || '1 Year',
        fees: doctorProfile?.fees || 500,
        phone: doctorProfile?.phone || '',
        about: doctorProfile?.about || '',
        available: doctorProfile?.available !== false,
        hospitalId: doctorProfile?.hospitalId?._id || doctorProfile?.hospitalId || '',
        serviceType: doctorProfile?.serviceType || (doctorProfile?.isOnlineOnly ? 'online_only' : 'both'),
        isOnlineOnly: doctorProfile?.isOnlineOnly || false,
        languages: Array.isArray(doctorProfile?.languages) ? doctorProfile.languages.join(', ') : 'English, Hindi',
        liveAvailabilityStatus: doctorProfile?.liveAvailabilityStatus || 'offline',
        consultationModes: {
            offline: {
                enabled: doctorProfile?.consultationModes?.offline?.enabled !== false,
                fee: doctorProfile?.consultationModes?.offline?.fee ?? (doctorProfile?.fees || 500),
                allowPayAtClinic: doctorProfile?.consultationModes?.offline?.allowPayAtClinic !== false
            },
            online: {
                enabled: Boolean(doctorProfile?.consultationModes?.online?.enabled),
                fee: doctorProfile?.consultationModes?.online?.fee ?? (doctorProfile?.fees || 500),
                approvalStatus: doctorProfile?.consultationModes?.online?.approvalStatus || 'disabled',
                rejectionReason: doctorProfile?.consultationModes?.online?.rejectionReason || '',
                availableDays: Array.isArray(doctorProfile?.consultationModes?.online?.availableDays) && doctorProfile?.consultationModes?.online?.availableDays.length > 0
                    ? doctorProfile.consultationModes.online.availableDays
                    : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
                availableSlots: Array.isArray(doctorProfile?.consultationModes?.online?.availableSlots) && doctorProfile?.consultationModes?.online?.availableSlots.length > 0
                    ? doctorProfile.consultationModes.online.availableSlots
                    : ['10:00 - 13:00', '14:00 - 18:00'],
                slotDuration: doctorProfile?.consultationModes?.online?.slotDuration || 30,
                instructions: doctorProfile?.consultationModes?.online?.instructions || '',
                instantConsultationEnabled: doctorProfile?.consultationModes?.online?.instantConsultationEnabled !== false
            }
        },
        address: {
            line1: doctorProfile?.address?.line1 || '',
            line2: doctorProfile?.address?.line2 || ''
        }
    })

    useEffect(() => {
        if (doctorProfile) {
            setFormData({
                name: doctorProfile.name || '',
                speciality: normalizeFrontendSpecialty(doctorProfile.speciality),
                degree: doctorProfile.degree || '',
                experience: doctorProfile.experience || '1 Year',
                fees: doctorProfile.fees || 500,
                phone: doctorProfile.phone || '',
                about: doctorProfile.about || '',
                available: doctorProfile.available !== false,
                hospitalId: doctorProfile.hospitalId?._id || doctorProfile.hospitalId || '',
                serviceType: doctorProfile?.serviceType || (doctorProfile?.isOnlineOnly ? 'online_only' : 'both'),
                isOnlineOnly: doctorProfile?.isOnlineOnly || false,
                languages: Array.isArray(doctorProfile?.languages) ? doctorProfile.languages.join(', ') : 'English, Hindi',
                liveAvailabilityStatus: doctorProfile?.liveAvailabilityStatus || 'offline',
                consultationModes: {
                    offline: {
                        enabled: doctorProfile?.consultationModes?.offline?.enabled !== false,
                        fee: doctorProfile?.consultationModes?.offline?.fee ?? (doctorProfile?.fees || 500),
                        allowPayAtClinic: doctorProfile?.consultationModes?.offline?.allowPayAtClinic !== false
                    },
                    online: {
                        enabled: Boolean(doctorProfile?.consultationModes?.online?.enabled),
                        fee: doctorProfile?.consultationModes?.online?.fee ?? (doctorProfile?.fees || 500),
                        approvalStatus: doctorProfile?.consultationModes?.online?.approvalStatus || 'disabled',
                        rejectionReason: doctorProfile?.consultationModes?.online?.rejectionReason || '',
                        availableDays: Array.isArray(doctorProfile?.consultationModes?.online?.availableDays) && doctorProfile?.consultationModes?.online?.availableDays.length > 0
                            ? doctorProfile.consultationModes.online.availableDays
                            : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
                        availableSlots: Array.isArray(doctorProfile?.consultationModes?.online?.availableSlots) && doctorProfile?.consultationModes?.online?.availableSlots.length > 0
                            ? doctorProfile.consultationModes.online.availableSlots
                            : ['10:00 - 13:00', '14:00 - 18:00'],
                        slotDuration: doctorProfile?.consultationModes?.online?.slotDuration || 30,
                        instructions: doctorProfile?.consultationModes?.online?.instructions || '',
                        instantConsultationEnabled: doctorProfile?.consultationModes?.online?.instantConsultationEnabled !== false
                    }
                },
                address: {
                    line1: doctorProfile?.address?.line1 || '',
                    line2: doctorProfile?.address?.line2 || ''
                }
            })
        }
    }, [doctorProfile])

    // Photo Upload Handler
    const handleImageChange = async (e) => {
        const file = e.target.files[0]
        if (!file) return

        if (file.size > 2 * 1024 * 1024) {
            toast.error('Image must be under 2 MB')
            return
        }

        setImagePreview(URL.createObjectURL(file))
        const form = new FormData()
        form.append('image', file)

        setUploadingImage(true)
        try {
            const { data } = await axios.put(`${backendUrl}/api/doctor/image`, form, {
                headers: {
                    token: dToken,
                    'Content-Type': 'multipart/form-data'
                }
            })

            if (data.success) {
                toast.success('Doctor photo updated successfully')
                loadDoctorProfileData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Photo upload error:', error)
            toast.error(error.response?.data?.message || 'Failed to upload photo')
        } finally {
            setUploadingImage(false)
        }
    }

    // Save Profile Handler
    const handleSaveProfile = async (e) => {
        e.preventDefault()
        setSaving(true)

        try {
            const isOnlineOnlyDoc = formData.serviceType === 'online_only'
            const langs = typeof formData.languages === 'string'
                ? formData.languages.split(',').map(s => s.trim()).filter(Boolean)
                : (formData.languages || ['English', 'Hindi'])

            const { data } = await axios.put(
                `${backendUrl}/api/doctor/profile`,
                {
                    name: formData.name,
                    speciality: formData.speciality,
                    degree: formData.degree,
                    experience: formData.experience,
                    fees: Number(formData.fees),
                    phone: formData.phone,
                    about: formData.about,
                    available: formData.available,
                    bookingStatus: formData.available ? 'accepting' : 'temporarily_unavailable',
                    hospitalId: formData.hospitalId || null,
                    serviceType: formData.serviceType || 'both',
                    isOnlineOnly: isOnlineOnlyDoc,
                    languages: langs,
                    liveAvailabilityStatus: formData.liveAvailabilityStatus || 'offline',
                    consultationModes: formData.consultationModes,
                    address: formData.address
                },
                { headers: { token: dToken } }
            )

            if (data.success) {
                toast.success('Doctor profile updated successfully')
                setIsEdit(false)
                loadDoctorProfileData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Profile update error:', error)
            toast.error(error.response?.data?.message || 'Failed to update profile')
        } finally {
            setSaving(false)
        }
    }

    // Video Consultation Request Activation Handler
    const handleRequestVideoActivation = async (e) => {
        if (e) e.preventDefault()
        setSubmittingActivation(true)
        try {
            const onlineData = formData.consultationModes?.online || {}
            const { data } = await axios.post(
                `${backendUrl}/api/doctor/video-consultation/request`,
                {
                    fee: Number(onlineData.fee || formData.fees || 500),
                    availableDays: onlineData.availableDays,
                    availableSlots: onlineData.availableSlots,
                    slotDuration: Number(onlineData.slotDuration || 30),
                    instructions: onlineData.instructions || ''
                },
                { headers: { token: dToken } }
            )

            if (data.success) {
                toast.success('Online Video Consultation activation request submitted for Admin review!')
                setShowActivationForm(false)
                loadDoctorProfileData()
            } else {
                toast.error(data.message || 'Failed to submit activation request')
            }
        } catch (error) {
            console.error('Activation request error:', error)
            toast.error(error.response?.data?.message || 'Failed to submit activation request')
        } finally {
            setSubmittingActivation(false)
        }
    }

    // Toggle Online Video Availability Handler (For Approved Doctors)
    const handleToggleOnlineVideo = async (newEnabled) => {
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/doctor/video-consultation/toggle`,
                { enabled: newEnabled },
                { headers: { token: dToken } }
            )
            if (data.success) {
                toast.success(data.message)
                loadDoctorProfileData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Toggle error:', error)
            toast.error(error.response?.data?.message || 'Failed to toggle video consultation')
        }
    }

    if (!doctorProfile) {
        return (
            <div className='py-28 text-center text-gray-500 text-sm'>
                <div className='w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                Loading doctor profile...
            </div>
        )
    }

    const approvalStatus = doctorProfile.approvalStatus || 'approved'
    const approvalNote = doctorProfile.approvalNote

    return (
        <div className='flex flex-col gap-6 max-w-4xl'>
            {/* Header */}
            <div className='flex items-center justify-between pb-2'>
                <div>
                    <h1 className='text-2xl font-bold text-gray-900'>Doctor Profile & Practice</h1>
                    <p className='text-xs text-gray-500 mt-1'>
                        Manage your professional credentials, consultation charges and public hospital listing.
                    </p>
                </div>

                {/* Approval Status Badge */}
                <div>
                    {approvalStatus === 'approved' ? (
                        <span className='inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-full'>
                            <CheckCircle2 className='w-4 h-4 text-emerald-600' />
                            Verified & Approved
                        </span>
                    ) : approvalStatus === 'pending' ? (
                        <span className='inline-flex items-center gap-1.5 text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-full'>
                            <AlertCircle className='w-4 h-4 text-amber-600' />
                            Pending Admin Review
                        </span>
                    ) : (
                        <span className='inline-flex items-center gap-1.5 text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1.5 rounded-full'>
                            <XCircle className='w-4 h-4 text-rose-600' />
                            Registration Rejected
                        </span>
                    )}
                </div>
            </div>

            {/* Admin Note if present */}
            {approvalNote && (
                <div className='p-3.5 rounded-2xl bg-slate-50 border border-gray-200 text-xs text-gray-700 flex items-start gap-2'>
                    <AlertCircle className='w-4 h-4 text-primary shrink-0 mt-0.5' />
                    <span>
                        <strong>Administrator Note:</strong> {approvalNote}
                    </span>
                </div>
            )}

            {/* Profile Form Card */}
            <form
                onSubmit={handleSaveProfile}
                className='bg-white border border-gray-200/90 rounded-3xl p-6 sm:p-8 shadow-xs flex flex-col gap-6'
            >
                {/* Photo & Availability Switch */}
                <div className='flex flex-col sm:flex-row items-center justify-between gap-6 pb-6 border-b border-gray-100'>
                    <div className='flex items-center gap-5'>
                        <div className='relative group'>
                            {imagePreview || doctorProfile.image ? (
                                <img
                                    src={
                                        imagePreview ||
                                        resolveImageUrl(doctorProfile.image, backendUrl)
                                    }
                                    alt={doctorProfile.name}
                                    className='w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover bg-blue-50 border-2 border-emerald-500/30 shadow-xs'
                                />
                            ) : (
                                <div className='w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-emerald-50 border-2 border-emerald-500/30 shadow-xs flex items-center justify-center text-2xl font-bold text-emerald-700'>
                                    {doctorProfile.name?.charAt(0) || 'D'}
                                </div>
                            )}

                            <label
                                htmlFor='docPhotoInput'
                                className='absolute bottom-1 right-1 p-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md cursor-pointer transition'
                                title='Update Doctor Photo'
                            >
                                <Camera className='w-3.5 h-3.5' />
                            </label>
                            <input
                                type='file'
                                id='docPhotoInput'
                                accept='image/jpeg, image/png, image/webp'
                                onChange={handleImageChange}
                                className='hidden'
                            />
                        </div>

                        <div>
                            <h2 className='text-xl font-bold text-gray-900'>{doctorProfile.name}</h2>
                            <p className='text-xs text-emerald-700 font-semibold mt-0.5'>
                                {doctorProfile.speciality} • {doctorProfile.degree || 'MBBS'}
                            </p>
                            <p className='text-xs text-gray-400 mt-1'>{doctorProfile.email}</p>
                            {uploadingImage && (
                                <p className='text-xs text-emerald-600 font-medium mt-1 animate-pulse'>
                                    Uploading photo...
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Accepting Appointments Toggle */}
                    <div className='flex items-center gap-3 bg-gray-50 border border-gray-200 px-4 py-2.5 rounded-2xl'>
                        <span className='text-xs font-semibold text-gray-700'>
                            Accepting Appointments
                        </span>
                        <input
                            type='checkbox'
                            checked={formData.available}
                            onChange={(e) => setFormData({ ...formData, available: e.target.checked })}
                            disabled={!isEdit}
                            className='w-5 h-5 accent-emerald-600 cursor-pointer'
                        />
                    </div>
                </div>

                {/* Main Fields Grid */}
                <div className='grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm'>
                    <div>
                        <label className='block font-semibold text-gray-700 mb-1'>Doctor Name</label>
                        <input
                            type='text'
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            disabled={!isEdit}
                            required
                            className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600 disabled:bg-gray-50'
                        />
                    </div>

                    <div>
                        <label className='block font-semibold text-gray-700 mb-1'>Speciality</label>
                        <select
                            value={formData.speciality}
                            onChange={(e) => setFormData({ ...formData, speciality: e.target.value })}
                            disabled={!isEdit}
                            className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600 disabled:bg-gray-50'
                        >
                            {MEDICAL_SPECIALTIES.map((specName) => (
                                <option key={specName} value={specName}>
                                    {specName}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className='block font-semibold text-gray-700 mb-1'>Qualification / Degree</label>
                        <input
                            type='text'
                            value={formData.degree}
                            onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
                            disabled={!isEdit}
                            placeholder='MBBS, MD, MS'
                            className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600 disabled:bg-gray-50'
                        />
                    </div>

                    <div>
                        <label className='block font-semibold text-gray-700 mb-1'>Experience</label>
                        <select
                            value={formData.experience}
                            onChange={(e) => setFormData({ ...formData, experience: e.target.value })}
                            disabled={!isEdit}
                            className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600 disabled:bg-gray-50'
                        >
                            <option value='1 Year'>1 Year</option>
                            <option value='2 Years'>2 Years</option>
                            <option value='3 Years'>3 Years</option>
                            <option value='4 Years'>4 Years</option>
                            <option value='5+ Years'>5+ Years</option>
                            <option value='10+ Years'>10+ Years</option>
                        </select>
                    </div>

                    <div>
                        <label className='block font-semibold text-gray-700 mb-1'>Consultation Fee ({currencySymbol})</label>
                        <input
                            type='number'
                            value={formData.fees}
                            onChange={(e) => setFormData({ ...formData, fees: e.target.value })}
                            disabled={!isEdit}
                            min={0}
                            className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600 disabled:bg-gray-50'
                        />
                    </div>

                    <div>
                        <label className='block font-semibold text-gray-700 mb-1'>Contact Phone</label>
                        <input
                            type='tel'
                            value={formData.phone}
                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                            disabled={!isEdit}
                            className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600 disabled:bg-gray-50'
                        />
                    </div>

                    {/* Consultation Modes & Booking Options Section */}
                    <div className='sm:col-span-2 pt-2'>
                        <h3 className='text-sm font-bold text-gray-900 mb-1 flex items-center gap-2'>
                            Consultation Modes & Booking Options
                        </h3>
                        <p className='text-xs text-gray-500 mb-4'>
                            Configure whether patients can book physical clinic appointments, online video consultations, or both.
                        </p>

                        {/* Practice Mode & Languages Bar */}
                        <div className='p-4 rounded-2xl border border-gray-200 bg-white mb-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs'>
                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Practice Type</label>
                                <select
                                    value={formData.serviceType || 'both'}
                                    disabled={!isEdit}
                                    onChange={(e) => setFormData({
                                        ...formData,
                                        serviceType: e.target.value,
                                        isOnlineOnly: e.target.value === 'online_only'
                                    })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600 disabled:bg-gray-50 bg-white'
                                >
                                    <option value='both'>Both Clinic Visit and Online Video Consultation</option>
                                    <option value='online_only'>Online Consultation Only (Nationwide Practice)</option>
                                    <option value='offline_only'>Clinic Visit Only</option>
                                </select>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-700 mb-1'>Languages Spoken</label>
                                <input
                                    type='text'
                                    value={formData.languages || ''}
                                    disabled={!isEdit}
                                    onChange={(e) => setFormData({ ...formData, languages: e.target.value })}
                                    placeholder='English, Hindi, Bengali, Punjabi...'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600 disabled:bg-gray-50'
                                />
                            </div>
                        </div>

                        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                            {/* Offline Clinic Visit */}
                            <div className={`p-4 rounded-2xl border transition ${formData.consultationModes?.offline?.enabled ? 'bg-emerald-50/40 border-emerald-300' : 'bg-gray-50 border-gray-200'}`}>
                                <div className='flex items-center justify-between mb-3'>
                                    <div className='flex items-center gap-2'>
                                        <Building2 className={`w-5 h-5 ${formData.consultationModes?.offline?.enabled ? 'text-emerald-700' : 'text-gray-400'}`} />
                                        <span className='font-bold text-sm text-gray-900'>Offline Consultation (Clinic Visit)</span>
                                    </div>
                                    <input
                                        type='checkbox'
                                        checked={Boolean(formData.consultationModes?.offline?.enabled)}
                                        onChange={(e) => setFormData({
                                            ...formData,
                                            consultationModes: {
                                                ...formData.consultationModes,
                                                offline: {
                                                    ...formData.consultationModes.offline,
                                                    enabled: e.target.checked
                                                }
                                            }
                                        })}
                                        disabled={!isEdit}
                                        className='w-4 h-4 accent-emerald-600 cursor-pointer'
                                    />
                                </div>

                                <div className='space-y-3 text-xs'>
                                    <div>
                                        <label className='block font-medium text-gray-700 mb-1'>Clinic Consultation Fee ({currencySymbol})</label>
                                        <input
                                            type='number'
                                            value={formData.consultationModes?.offline?.fee ?? formData.fees}
                                            onChange={(e) => setFormData({
                                                ...formData,
                                                consultationModes: {
                                                    ...formData.consultationModes,
                                                    offline: {
                                                        ...formData.consultationModes.offline,
                                                        fee: Number(e.target.value)
                                                    }
                                                }
                                            })}
                                            disabled={!isEdit || !formData.consultationModes?.offline?.enabled}
                                            min={0}
                                            className='w-full border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-emerald-600 disabled:bg-gray-100'
                                        />
                                    </div>

                                    <div className='flex items-center gap-2 pt-1'>
                                        <input
                                            type='checkbox'
                                            id='payAtClinicToggle'
                                            checked={Boolean(formData.consultationModes?.offline?.allowPayAtClinic)}
                                            onChange={(e) => setFormData({
                                                ...formData,
                                                consultationModes: {
                                                    ...formData.consultationModes,
                                                    offline: {
                                                        ...formData.consultationModes.offline,
                                                        allowPayAtClinic: e.target.checked
                                                    }
                                                }
                                            })}
                                            disabled={!isEdit || !formData.consultationModes?.offline?.enabled}
                                            className='w-4 h-4 accent-emerald-600 cursor-pointer'
                                        />
                                        <label htmlFor='payAtClinicToggle' className='font-medium text-gray-700 cursor-pointer'>
                                            Allow "Pay at Clinic" (Cash / Card at counter)
                                        </label>
                                    </div>

                                    <div className='pt-1'>
                                        <label className='block font-medium text-gray-700 mb-1'>Clinic Address (Line 1)</label>
                                        <input
                                            type='text'
                                            value={formData.address?.line1 || ''}
                                            onChange={(e) => setFormData({
                                                ...formData,
                                                address: { ...formData.address, line1: e.target.value }
                                            })}
                                            disabled={!isEdit}
                                            placeholder='Clinic / Room / Floor / Hospital'
                                            className='w-full border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-emerald-600 disabled:bg-gray-100'
                                        />
                                    </div>

                                    <div>
                                        <label className='block font-medium text-gray-700 mb-1'>Clinic Address (Line 2 / City / Area)</label>
                                        <input
                                            type='text'
                                            value={formData.address?.line2 || ''}
                                            onChange={(e) => setFormData({
                                                ...formData,
                                                address: { ...formData.address, line2: e.target.value }
                                            })}
                                            disabled={!isEdit}
                                            placeholder='Area, City, State'
                                            className='w-full border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-emerald-600 disabled:bg-gray-100'
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Online Video Consultation Card with Complete Status Workflow */}
                            <div className='p-5 rounded-2xl border transition bg-white border-blue-200 shadow-2xs'>
                                <div className='flex items-start justify-between flex-wrap gap-2 mb-3'>
                                    <div className='flex items-center gap-2.5'>
                                        <div className='p-2 rounded-xl bg-blue-50 text-blue-700'>
                                            <Video className='w-5 h-5' />
                                        </div>
                                        <div>
                                            <h3 className='font-bold text-sm text-gray-900'>Online Video Consultation</h3>
                                            <p className='text-[11px] text-gray-500'>Encrypted one-on-one WebRTC video care</p>
                                        </div>
                                    </div>

                                    {/* Approval Status Badge */}
                                    <div>
                                        {formData.consultationModes?.online?.approvalStatus === 'approved' ? (
                                            <span className='inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full'>
                                                <CheckCircle2 className='w-3.5 h-3.5 text-emerald-600' />
                                                Approved & Verified
                                            </span>
                                        ) : formData.consultationModes?.online?.approvalStatus === 'pending_approval' ? (
                                            <span className='inline-flex items-center gap-1 text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-300 px-2.5 py-1 rounded-full'>
                                                <Clock className='w-3.5 h-3.5 text-amber-600 animate-pulse' />
                                                Approval Pending Admin Review
                                            </span>
                                        ) : formData.consultationModes?.online?.approvalStatus === 'rejected' ? (
                                            <span className='inline-flex items-center gap-1 text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-full'>
                                                <XCircle className='w-3.5 h-3.5 text-rose-600' />
                                                Activation Rejected
                                            </span>
                                        ) : formData.consultationModes?.online?.approvalStatus === 'suspended' ? (
                                            <span className='inline-flex items-center gap-1 text-[11px] font-bold bg-orange-50 text-orange-800 border border-orange-300 px-2.5 py-1 rounded-full'>
                                                <ShieldAlert className='w-3.5 h-3.5 text-orange-600' />
                                                Temporarily Suspended
                                            </span>
                                        ) : (
                                            <span className='inline-flex items-center gap-1 text-[11px] font-semibold bg-gray-100 text-gray-600 border border-gray-200 px-2.5 py-1 rounded-full'>
                                                Not Activated
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Status-Specific Notice Banners */}
                                {formData.consultationModes?.online?.approvalStatus === 'pending_approval' && (
                                    <div className='p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 mb-3.5 flex items-start gap-2'>
                                        <AlertCircle className='w-4 h-4 text-amber-600 shrink-0 mt-0.5' />
                                        <span>
                                            Your request for Online Video Consultation is currently under review by Prescripto Administration. Patients cannot book video calls until approved.
                                        </span>
                                    </div>
                                )}

                                {formData.consultationModes?.online?.approvalStatus === 'rejected' && (
                                    <div className='p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 mb-3.5 flex items-start gap-2'>
                                        <XCircle className='w-4 h-4 text-rose-600 shrink-0 mt-0.5' />
                                        <div>
                                            <p className='font-semibold'>Activation Request Declined</p>
                                            <p className='mt-0.5 text-rose-800'>
                                                <strong>Reason:</strong> {formData.consultationModes.online.rejectionReason || 'Please check your clinical credentials and contact administration.'}
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {formData.consultationModes?.online?.approvalStatus === 'suspended' && (
                                    <div className='p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-orange-900 mb-3.5 flex items-start gap-2'>
                                        <ShieldAlert className='w-4 h-4 text-orange-600 shrink-0 mt-0.5' />
                                        <div>
                                            <p className='font-semibold'>Video Consultations Suspended</p>
                                            <p className='mt-0.5 text-orange-800'>
                                                <strong>Note:</strong> {formData.consultationModes.online.rejectionReason || 'Temporarily suspended by clinic administration.'}
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {formData.consultationModes?.online?.approvalStatus === 'approved' && (
                                    <div className='flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 mb-3.5'>
                                        <div className='flex items-center gap-2'>
                                            <Check className='w-4 h-4 text-emerald-600' />
                                            <span>
                                                <strong>Active Service:</strong> Video consultations are authorized and live.
                                            </span>
                                        </div>
                                        <button
                                            type='button'
                                            onClick={() => handleToggleOnlineVideo(!formData.consultationModes?.online?.enabled)}
                                            className={`text-[11px] font-bold px-3 py-1 rounded-full transition ${formData.consultationModes?.online?.enabled ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                                        >
                                            {formData.consultationModes?.online?.enabled ? 'Online Bookings Open' : 'Bookings Paused'}
                                        </button>
                                    </div>
                                )}

                                {/* If not approved and not pending: offer activation request */}
                                {(!formData.consultationModes?.online?.approvalStatus || ['disabled', 'rejected'].includes(formData.consultationModes?.online?.approvalStatus)) && !showActivationForm && (
                                    <div className='text-xs text-gray-600'>
                                        <p className='mb-3'>
                                            Provide online consultations to remote patients via in-browser video. Requires Admin review and approval.
                                        </p>
                                        <button
                                            type='button'
                                            onClick={() => setShowActivationForm(true)}
                                            className='bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 shadow-2xs'
                                        >
                                            <Send className='w-3.5 h-3.5' />
                                            <span>Request Video Consultation Activation</span>
                                        </button>
                                    </div>
                                )}

                                {/* Activation Configuration Form / Approved Settings Form */}
                                {(showActivationForm || formData.consultationModes?.online?.approvalStatus === 'approved' || isEdit) && (
                                    <div className='space-y-3 text-xs mt-2'>
                                        <div>
                                            <label className='block font-medium text-gray-700 mb-1'>
                                                Online Video Consultation Fee ({currencySymbol})
                                            </label>
                                            <input
                                                type='number'
                                                value={formData.consultationModes?.online?.fee ?? formData.fees}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    consultationModes: {
                                                        ...formData.consultationModes,
                                                        online: {
                                                            ...formData.consultationModes.online,
                                                            fee: Number(e.target.value)
                                                        }
                                                    }
                                                })}
                                                disabled={!isEdit && !showActivationForm}
                                                min={0}
                                                className='w-full border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-blue-600 disabled:bg-gray-100'
                                            />
                                        </div>

                                        <div>
                                            <label className='block font-medium text-gray-700 mb-1'>Slot Duration (minutes)</label>
                                            <select
                                                value={formData.consultationModes?.online?.slotDuration || 30}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    consultationModes: {
                                                        ...formData.consultationModes,
                                                        online: {
                                                            ...formData.consultationModes.online,
                                                            slotDuration: Number(e.target.value)
                                                        }
                                                    }
                                                })}
                                                disabled={!isEdit && !showActivationForm}
                                                className='w-full border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-blue-600 disabled:bg-gray-100'
                                            >
                                                <option value={15}>15 Minutes</option>
                                                <option value={20}>20 Minutes</option>
                                                <option value={30}>30 Minutes</option>
                                                <option value={45}>45 Minutes</option>
                                                <option value={60}>60 Minutes</option>
                                            </select>
                                        </div>

                                        <div className='flex items-center gap-2 pt-1'>
                                            <input
                                                type='checkbox'
                                                id='instantConsultationToggle'
                                                checked={formData.consultationModes?.online?.instantConsultationEnabled !== false}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    consultationModes: {
                                                        ...formData.consultationModes,
                                                        online: {
                                                            ...formData.consultationModes.online,
                                                            instantConsultationEnabled: e.target.checked
                                                        }
                                                    }
                                                })}
                                                disabled={!isEdit && !showActivationForm}
                                                className='w-4 h-4 accent-blue-600 cursor-pointer'
                                            />
                                            <label htmlFor='instantConsultationToggle' className='font-medium text-gray-700 cursor-pointer'>
                                                Accept Instant Consultations ("Consult Now" alerts from patients when Online Now)
                                            </label>
                                        </div>

                                        <div>
                                            <label className='block font-medium text-gray-700 mb-1'>Online Instructions for Patient</label>
                                            <textarea
                                                value={formData.consultationModes?.online?.instructions || ''}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    consultationModes: {
                                                        ...formData.consultationModes,
                                                        online: {
                                                            ...formData.consultationModes.online,
                                                            instructions: e.target.value
                                                        }
                                                    }
                                                })}
                                                disabled={!isEdit && !showActivationForm}
                                                rows={2}
                                                placeholder='e.g., Please test your camera & mic before joining. Keep previous lab reports ready.'
                                                className='w-full border border-gray-300 rounded-xl p-2 outline-none focus:border-blue-600 disabled:bg-gray-100 resize-none'
                                            />
                                        </div>

                                        {showActivationForm && (
                                            <div className='flex items-center gap-2 pt-2 border-t border-gray-100'>
                                                <button
                                                    type='button'
                                                    onClick={handleRequestVideoActivation}
                                                    disabled={submittingActivation}
                                                    className='bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5'
                                                >
                                                    {submittingActivation ? (
                                                        <>
                                                            <div className='w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin'></div>
                                                            <span>Submitting Request...</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Send className='w-3.5 h-3.5' />
                                                            <span>Submit Activation Request to Admin</span>
                                                        </>
                                                    )}
                                                </button>
                                                <button
                                                    type='button'
                                                    onClick={() => setShowActivationForm(false)}
                                                    className='text-xs font-medium text-gray-500 hover:text-gray-700 px-3 py-2'
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Hospital Selection */}
                    <div className='sm:col-span-2'>
                        <label className='block font-semibold text-gray-700 mb-1'>
                            Practicing Hospital / Medical Center
                        </label>
                        <select
                            value={formData.hospitalId}
                            onChange={(e) => setFormData({ ...formData, hospitalId: e.target.value })}
                            disabled={!isEdit}
                            className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-600 disabled:bg-gray-50'
                        >
                            <option value=''>No Hospital Affiliation</option>
                            {hospitals.map((h) => (
                                <option key={h._id} value={h._id}>
                                    {h.name} — {h.city || 'Clinic'} ({h.type || 'Clinic'})
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* About */}
                    <div className='sm:col-span-2'>
                        <label className='block font-semibold text-gray-700 mb-1'>
                            About Doctor / Medical Bio
                        </label>
                        <textarea
                            value={formData.about}
                            onChange={(e) => setFormData({ ...formData, about: e.target.value })}
                            disabled={!isEdit}
                            rows={3}
                            placeholder='Describe your clinical expertise, hospital background and medical care approach...'
                            className='w-full border border-gray-300 rounded-xl p-3 outline-none focus:border-emerald-600 disabled:bg-gray-50 resize-none'
                        ></textarea>
                    </div>
                </div>

                {/* Form Buttons */}
                <div className='flex justify-end gap-3 pt-4 border-t border-gray-100'>
                    {isEdit ? (
                        <>
                            <button
                                type='button'
                                onClick={() => setIsEdit(false)}
                                className='px-5 py-2.5 rounded-full border border-gray-300 text-xs font-semibold text-gray-600 hover:bg-gray-100'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={saving}
                                className='px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-md transition inline-flex items-center gap-2'
                            >
                                <Save className='w-4 h-4' />
                                {saving ? 'Saving...' : 'Save Profile'}
                            </button>
                        </>
                    ) : (
                        <button
                            type='button'
                            onClick={() => setIsEdit(true)}
                            className='px-6 py-2.5 rounded-full border border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold transition'
                        >
                            Edit Profile
                        </button>
                    )}
                </div>
            </form>
        </div>
    )
}

export default DoctorProfile
