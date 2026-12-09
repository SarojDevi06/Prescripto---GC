import React, { useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../context/AppContext'
import { resolveImageUrl } from '../utils/imageHelper'
import { extractApiError } from '../utils/toastHelper'
import {
    Mail,
    Camera,
    Save,
    Edit3,
    ShieldCheck,
    Trash2
} from 'lucide-react'
import { assets } from '../assets/assets_frontend/assets'

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const Myprofile = () => {
    const navigate = useNavigate()
    const { backendUrl, token, userData, loadUserProfileData } = useContext(AppContext)

    const [isEdit, setIsEdit] = useState(false)
    const [imagePreview, setImagePreview] = useState(null)
    const [uploadingImage, setUploadingImage] = useState(false)
    const [removingImage, setRemovingImage] = useState(false)
    const [savingProfile, setSavingProfile] = useState(false)

    const sanitizeDob = (val) => {
        if (!val || val === 'Not Selected' || val === 'undefined' || val === 'null') return ''
        if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val
        const parsed = new Date(val)
        if (!isNaN(parsed.getTime())) {
            return parsed.toISOString().split('T')[0]
        }
        return ''
    }

    const [formData, setFormData] = useState({
        name: userData?.name || '',
        phone: userData?.phone || '',
        address: userData?.address || { line1: '', line2: '' },
        gender: userData?.gender || 'Not Selected',
        dob: sanitizeDob(userData?.dob)
    })

    useEffect(() => {
        if (userData) {
            setFormData({
                name: userData.name || '',
                phone: userData.phone || '',
                address: userData.address || { line1: '', line2: '' },
                gender: userData.gender || 'Not Selected',
                dob: sanitizeDob(userData.dob)
            })
        }
    }, [userData])

    useEffect(() => {
        return () => {
            if (imagePreview) {
                URL.revokeObjectURL(imagePreview)
            }
        }
    }, [imagePreview])

    // Handle Profile Image Selection & Upload (Cloudinary or local fallback)
    const handleImageChange = async (e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return

        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
            toast.error('Only JPG, PNG, or WEBP images are allowed')
            return
        }

        if (file.size > 2 * 1024 * 1024) {
            toast.error('Image must be smaller than 2 MB')
            return
        }

        const previewUrl = URL.createObjectURL(file)
        setImagePreview(previewUrl)

        const uploadData = new FormData()
        uploadData.append('image', file)

        setUploadingImage(true)
        try {
            let resData = null
            try {
                const res = await axios.put(`${backendUrl}/api/user/image`, uploadData, {
                    headers: { token }
                })
                resData = res.data
            } catch (err) {
                // If PUT is blocked by proxy or fails, fallback to POST
                if (err.response?.status === 405 || err.response?.status === 502 || err.response?.status === 404) {
                    const fallbackRes = await axios.post(`${backendUrl}/api/user/image`, uploadData, {
                        headers: { token }
                    })
                    resData = fallbackRes.data
                } else {
                    throw err
                }
            }

            if (resData && resData.success) {
                toast.success(
                    resData.provider === 'cloudinary'
                        ? 'Profile photo uploaded to cloud storage'
                        : 'Profile photo updated successfully'
                )
                await loadUserProfileData()
                setImagePreview(null)
            } else {
                setImagePreview(null)
                toast.error(resData?.message || 'Failed to upload photo')
            }
        } catch (error) {
            console.error('Photo upload error:', error)
            setImagePreview(null)
            toast.error(extractApiError(error, 'Failed to upload photo'))
        } finally {
            setUploadingImage(false)
        }
    }

    const handleRemoveImage = async () => {
        setRemovingImage(true)
        try {
            const { data } = await axios.delete(`${backendUrl}/api/user/image`, {
                headers: { token }
            })
            if (data.success) {
                setImagePreview(null)
                toast.success('Profile photo removed')
                await loadUserProfileData()
            } else {
                toast.error(data.message || 'Failed to remove photo')
            }
        } catch (error) {
            console.error('Photo removal error:', error)
            toast.error(extractApiError(error, 'Failed to remove photo'))
        } finally {
            setRemovingImage(false)
        }
    }

    // Handle Profile Details Save
    const updateProfileData = async () => {
        setSavingProfile(true)
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/user/update-profile`,
                {
                    name: formData.name,
                    phone: formData.phone,
                    address: formData.address,
                    gender: formData.gender,
                    dob: formData.dob
                },
                { headers: { token } }
            )

            if (data.success) {
                toast.success('Profile updated successfully')
                setIsEdit(false)
                loadUserProfileData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Profile update error:', error)
            toast.error(error.response?.data?.message || 'Failed to update profile')
        } finally {
            setSavingProfile(false)
        }
    }

    if (!token) {
        return (
            <div className='mt-10 max-w-xl mx-auto text-center py-20 px-6 bg-white rounded-3xl border border-gray-200 shadow-xs'>
                <h1 className='text-xl font-bold text-gray-900'>Sign in to view your profile</h1>
                <p className='text-xs text-gray-500 mt-2'>
                    Please log in with your patient account to manage personal details and contact information.
                </p>
                <button
                    type='button'
                    onClick={() => navigate('/login')}
                    className='mt-5 px-6 py-2.5 rounded-full bg-primary hover:bg-indigo-700 text-white text-xs font-semibold transition'
                >
                    Sign In
                </button>
            </div>
        )
    }

    return (
        <div className='mt-8 max-w-3xl mx-auto'>
            {/* Header */}
            <div className='mb-8 pb-4 border-b border-gray-200 flex items-center justify-between'>
                <div>
                    <h1 className='text-2xl font-bold text-gray-900'>Patient Profile</h1>
                    <p className='text-xs text-gray-500 mt-1'>
                        Manage your personal information, contact coordinates and patient credentials.
                    </p>
                </div>

                <div className='flex items-center gap-1.5 text-xs text-emerald-700 font-semibold bg-emerald-50 px-3 py-1 rounded-full'>
                    <ShieldCheck className='w-4 h-4' />
                    Verified Patient Account
                </div>
            </div>

            {/* Profile Card */}
            <div className='bg-white border border-gray-200/90 rounded-3xl p-6 sm:p-10 shadow-xs'>
                {/* Image & Name Section */}
                <div className='flex flex-col sm:flex-row items-center sm:items-start gap-6 pb-8 border-b border-gray-100'>
                    <div className='relative group'>
                        <img
                            src={
                                imagePreview ||
                                (userData?.image
                                    ? resolveImageUrl(userData.image, backendUrl)
                                    : assets.profile_pic)
                            }
                            onError={(e) => {
                                e.currentTarget.src = assets.profile_pic
                            }}
                            alt='Profile'
                            className={`w-28 h-28 sm:w-32 sm:h-32 rounded-2xl object-cover bg-blue-50 border-2 border-primary/20 shadow-xs transition ${uploadingImage ? 'opacity-60' : ''
                                }`}
                        />

                        {uploadingImage && (
                            <div className='absolute inset-0 flex items-center justify-center rounded-2xl bg-white/50'>
                                <div className='w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin' />
                            </div>
                        )}

                        {/* Image Upload Label */}
                        <label
                            htmlFor='profileImageUpload'
                            className={`absolute bottom-2 right-2 p-2 bg-primary hover:bg-indigo-700 text-white rounded-xl shadow-md transition ${uploadingImage || removingImage ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
                                }`}
                            title='Upload Profile Photo'
                        >
                            <Camera className='w-4 h-4' />
                        </label>
                        <input
                            type='file'
                            id='profileImageUpload'
                            accept='image/png, image/jpeg, image/webp'
                            disabled={uploadingImage || removingImage}
                            onChange={handleImageChange}
                            className='hidden'
                        />
                    </div>

                    <div className='flex-1 text-center sm:text-left'>
                        {isEdit ? (
                            <input
                                type='text'
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder='Full Name'
                                className='text-xl sm:text-2xl font-bold text-gray-900 border border-gray-300 rounded-xl px-3 py-1.5 outline-none focus:border-primary w-full max-w-sm'
                            />
                        ) : (
                            <h2 className='text-2xl font-bold text-gray-900'>
                                {userData.name || 'Patient'}
                            </h2>
                        )}

                        <p className='text-xs text-gray-500 mt-1 flex items-center justify-center sm:justify-start gap-1.5'>
                            <Mail className='w-3.5 h-3.5 text-gray-400' />
                            {userData.email}
                        </p>

                        <div className='mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2'>
                            <label
                                htmlFor='profileImageUpload'
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:border-primary hover:text-primary transition ${uploadingImage || removingImage ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
                                    }`}
                            >
                                <Camera className='w-3.5 h-3.5' />
                                {uploadingImage
                                    ? 'Uploading...'
                                    : userData?.image
                                        ? 'Change Photo'
                                        : 'Upload Photo'}
                            </label>

                            {userData?.image && !uploadingImage && (
                                <button
                                    type='button'
                                    onClick={handleRemoveImage}
                                    disabled={removingImage}
                                    className='inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition disabled:opacity-50'
                                >
                                    <Trash2 className='w-3.5 h-3.5' />
                                    {removingImage ? 'Removing...' : 'Remove'}
                                </button>
                            )}
                        </div>

                        <p className='text-[11px] text-gray-400 mt-1.5'>
                            JPG, PNG or WEBP up to 2 MB
                        </p>
                    </div>
                </div>

                {/* Contact Information */}
                <div className='py-6 border-b border-gray-100'>
                    <h3 className='text-xs font-bold uppercase tracking-wider text-gray-400 mb-4'>
                        Contact Details
                    </h3>

                    <div className='grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs sm:text-sm'>
                        <div>
                            <span className='text-gray-400 block text-xs mb-1'>Phone Number</span>
                            {isEdit ? (
                                <input
                                    type='tel'
                                    value={formData.phone}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                    placeholder='10-digit Phone'
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-primary text-gray-800'
                                />
                            ) : (
                                <span className='font-semibold text-gray-800'>
                                    {userData.phone || 'Not provided'}
                                </span>
                            )}
                        </div>

                        <div>
                            <span className='text-gray-400 block text-xs mb-1'>Registered Email</span>
                            <span className='font-semibold text-gray-800'>
                                {userData.email}
                            </span>
                        </div>

                        <div className='sm:col-span-2'>
                            <span className='text-gray-400 block text-xs mb-1'>Residential Address</span>
                            {isEdit ? (
                                <div className='flex flex-col gap-2'>
                                    <input
                                        type='text'
                                        value={formData.address?.line1 || ''}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                address: { ...formData.address, line1: e.target.value }
                                            })
                                        }
                                        placeholder='Address Line 1'
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-primary text-gray-800'
                                    />
                                    <input
                                        type='text'
                                        value={formData.address?.line2 || ''}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                address: { ...formData.address, line2: e.target.value }
                                            })
                                        }
                                        placeholder='Address Line 2 (City, State)'
                                        className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-primary text-gray-800'
                                    />
                                </div>
                            ) : (
                                <span className='font-semibold text-gray-800 block leading-relaxed'>
                                    {[userData.address?.line1, userData.address?.line2]
                                        .filter(Boolean)
                                        .join(', ') || 'No address added'}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Personal Information */}
                <div className='py-6 border-b border-gray-100'>
                    <h3 className='text-xs font-bold uppercase tracking-wider text-gray-400 mb-4'>
                        Basic Personal Information
                    </h3>

                    <div className='grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs sm:text-sm'>
                        <div>
                            <span className='text-gray-400 block text-xs mb-1'>Gender</span>
                            {isEdit ? (
                                <select
                                    value={formData.gender}
                                    onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-primary text-gray-800'
                                >
                                    <option value='Male'>Male</option>
                                    <option value='Female'>Female</option>
                                    <option value='Other'>Other</option>
                                    <option value='Not Selected'>Not Selected</option>
                                </select>
                            ) : (
                                <span className='font-semibold text-gray-800'>
                                    {userData.gender || 'Not Selected'}
                                </span>
                            )}
                        </div>

                        <div>
                            <span className='text-gray-400 block text-xs mb-1'>Date of Birth</span>
                            {isEdit ? (
                                <input
                                    type='date'
                                    value={formData.dob ? sanitizeDob(formData.dob) : ''}
                                    onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                                    className='w-full border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-primary text-gray-800'
                                />
                            ) : (
                                <span className='font-semibold text-gray-800'>
                                    {userData.dob && userData.dob !== 'Not Selected' ? userData.dob : 'Not Selected'}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className='mt-8 flex justify-end gap-3'>
                    {isEdit ? (
                        <>
                            <button
                                onClick={() => setIsEdit(false)}
                                className='px-6 py-2.5 rounded-full border border-gray-300 text-xs font-semibold text-gray-600 hover:bg-gray-100 transition'
                            >
                                Cancel
                            </button>
                            <button
                                onClick={updateProfileData}
                                disabled={savingProfile}
                                className='px-7 py-2.5 rounded-full bg-primary hover:bg-indigo-700 text-white text-xs font-semibold shadow-md transition inline-flex items-center gap-2'
                            >
                                <Save className='w-4 h-4' />
                                {savingProfile ? 'Saving...' : 'Save Changes'}
                            </button>
                        </>
                    ) : (
                        <button
                            onClick={() => {
                                setFormData({
                                    name: userData.name || '',
                                    phone: userData.phone || '',
                                    address: userData.address || { line1: '', line2: '' },
                                    gender: userData.gender || 'Not Selected',
                                    dob: sanitizeDob(userData.dob)
                                })
                                setIsEdit(true)
                            }}
                            className='px-7 py-2.5 rounded-full border border-primary text-primary hover:bg-primary hover:text-white text-xs font-semibold transition inline-flex items-center gap-2'
                        >
                            <Edit3 className='w-4 h-4' />
                            Edit Profile
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}

export default Myprofile
