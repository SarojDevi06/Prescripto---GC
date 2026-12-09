import React, { useContext, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../context/AppContext'
import StarRating from './StarRating'
import { resolveImageUrl } from '../utils/imageHelper'
import {
    BOOKING_AVAILABILITY_CONFIG,
    VERIFICATION_BADGE_CONFIG,
    infoOrUnavailable,
    formatVerifiedDate
} from '../utils/healthcareConstants'
import {
    MapPin,
    Phone,
    Mail,
    Users,
    Stethoscope,
    ArrowRight,
    ShieldCheck,
    Globe,
    Clock,
    AlertTriangle,
    ChevronDown,
    ChevronUp,
    ExternalLink,
    CheckCircle2,
    MessageSquarePlus,
    Star,
    Building2
} from 'lucide-react'

const HospitalCard = ({ hospital, onReviewSubmitted }) => {
    const navigate = useNavigate()
    const { backendUrl, token } = useContext(AppContext)

    const [expanded, setExpanded] = useState(false)
    const [showReviewForm, setShowReviewForm] = useState(false)
    const [ratingInput, setRatingInput] = useState(5)
    const [commentInput, setCommentInput] = useState('')
    const [submittingReview, setSubmittingReview] = useState(false)
    const [updatedSummary, setUpdatedSummary] = useState(null)

    const averageRating = updatedSummary ? updatedSummary.averageRating : (hospital.averageRating ?? null)
    const reviewCount = updatedSummary ? updatedSummary.reviewCount : (hospital.reviewCount ?? 0)
    const recentReviews = updatedSummary ? updatedSummary.reviews : (hospital.reviews || [])

    const bookingMeta =
        BOOKING_AVAILABILITY_CONFIG[hospital.consultationAvailability] ||
        BOOKING_AVAILABILITY_CONFIG.unconfirmed
    const verificationMeta =
        VERIFICATION_BADGE_CONFIG[hospital.verificationStatus] ||
        VERIFICATION_BADGE_CONFIG.Verified

    const shortLocation = [hospital.city, hospital.state].filter(Boolean).join(', ')

    const fullAddress = [
        hospital.address || hospital.line1,
        hospital.city,
        hospital.district ? `Dist. ${hospital.district}` : '',
        hospital.state,
        hospital.pinCode ? `PIN ${hospital.pinCode}` : ''
    ]
        .filter(Boolean)
        .join(', ')

    const specialties = hospital.availableSpecialties || hospital.specialities || []
    const facilities = Array.isArray(hospital.facilities) ? hospital.facilities : []

    const hasCoordinates =
        typeof hospital.latitude === 'number' &&
        Number.isFinite(hospital.latitude) &&
        typeof hospital.longitude === 'number' &&
        Number.isFinite(hospital.longitude)

    const toggleExpand = () => {
        setExpanded((prev) => !prev)
    }

    const handleCardKeyDown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            toggleExpand()
        }
    }

    const handleToggleReviewForm = (e) => {
        e.stopPropagation()
        if (!token) {
            toast.info('Please log in as a patient to submit a hospital review')
            navigate('/login')
            return
        }
        setShowReviewForm((prev) => !prev)
    }

    const handleSubmitReview = async (e) => {
        e.preventDefault()
        e.stopPropagation()

        if (!token) {
            toast.info('Please log in as a patient to submit a hospital review')
            navigate('/login')
            return
        }

        setSubmittingReview(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/hospital/${hospital._id}/reviews`,
                { rating: ratingInput, comment: commentInput.trim() },
                { headers: { token } }
            )

            if (data.success) {
                const nextSummary = {
                    averageRating: data.averageRating ?? ratingInput,
                    reviewCount: data.reviewCount ?? reviewCount + 1,
                    reviews: data.reviews || []
                }
                setUpdatedSummary(nextSummary)
                setCommentInput('')
                setShowReviewForm(false)
                toast.success(data.message || 'Review submitted')
                if (onReviewSubmitted) {
                    onReviewSubmitted(hospital._id, nextSummary)
                }
            } else {
                toast.error(data.message || 'Unable to submit review')
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Unable to submit review')
        } finally {
            setSubmittingReview(false)
        }
    }

    return (
        <div
            role='button'
            tabIndex={0}
            aria-expanded={expanded}
            onClick={toggleExpand}
            onKeyDown={handleCardKeyDown}
            className={`bg-white border rounded-2xl p-6 shadow-xs transition-all flex flex-col justify-between cursor-pointer text-left outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                expanded
                    ? 'border-primary/60 shadow-md ring-1 ring-primary/15'
                    : 'border-gray-200/90 hover:shadow-lg hover:border-primary/40'
            }`}
        >
            <div>
                {/* Top Type & Verification Badges */}
                <div className='flex items-start justify-between gap-2 mb-3'>
                    <div className='flex flex-wrap items-center gap-1.5'>
                        <span className='text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-gray-100 text-gray-700'>
                            {hospital.type || 'Clinic'}
                        </span>
                        {(hospital.formattedDistance || (hospital.distanceKm !== null && hospital.distanceKm !== undefined)) && (
                            <span className='text-[10px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-primary border border-indigo-200/80'>
                                {hospital.formattedDistance || `${hospital.distanceKm} km`} away
                            </span>
                        )}
                    </div>
                    <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full border inline-flex items-center gap-1 ${verificationMeta.badgeClass}`}
                    >
                        <ShieldCheck className='w-3 h-3' />
                        {verificationMeta.label}
                    </span>
                </div>

                {/* Hospital Logo/Image + Name + Expand Indicator */}
                <div className='flex items-start justify-between gap-3'>
                    <div className='flex items-start gap-3 min-w-0'>
                        {hospital.image ? (
                            <img
                                src={resolveImageUrl(hospital.image, backendUrl)}
                                alt={hospital.name}
                                className='w-12 h-12 rounded-xl object-cover border border-gray-100 bg-indigo-50/50 shrink-0'
                                onError={(e) => {
                                    e.target.onerror = null
                                    e.target.style.display = 'none'
                                }}
                            />
                        ) : (
                            <div className='w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100/60 flex items-center justify-center shrink-0 text-primary'>
                                <Building2 className='w-6 h-6' />
                            </div>
                        )}
                        <div className='min-w-0'>
                            <h3 className='text-base font-bold text-gray-900 leading-snug line-clamp-2'>
                                {hospital.name}
                            </h3>
                            <p className='text-[11px] text-gray-500 font-medium truncate mt-0.5'>
                                {[hospital.city, hospital.district, hospital.state].filter(Boolean).join(' • ')}
                            </p>
                        </div>
                    </div>
                    <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            expanded
                                ? 'bg-primary text-white'
                                : 'bg-gray-100 text-gray-500 hover:bg-indigo-50 hover:text-primary'
                        }`}
                        aria-hidden='true'
                    >
                        {expanded ? (
                            <ChevronUp className='w-4 h-4' />
                        ) : (
                            <ChevronDown className='w-4 h-4' />
                        )}
                    </span>
                </div>

                {/* Star Rating Bar + Quick Review Trigger */}
                <div
                    className='mt-2.5 flex flex-wrap items-center justify-between gap-2'
                    onClick={(e) => e.stopPropagation()}
                >
                    <StarRating rating={averageRating} reviewCount={reviewCount} size='sm' />
                    <button
                        type='button'
                        onClick={handleToggleReviewForm}
                        className='inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 px-2.5 py-1 rounded-lg transition'
                    >
                        <MessageSquarePlus className='w-3.5 h-3.5' />
                        {showReviewForm ? 'Close Review' : 'Rate & Review'}
                    </button>
                </div>

                {/* Inline Review Composer */}
                {showReviewForm && (
                    <form
                        onSubmit={handleSubmitReview}
                        onClick={(e) => e.stopPropagation()}
                        className='mt-3 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5 text-xs'
                    >
                        <div className='flex items-center justify-between gap-2'>
                            <span className='font-bold text-gray-800'>Your Rating</span>
                            <StarRating
                                editable
                                rating={ratingInput}
                                onChange={setRatingInput}
                                size='md'
                            />
                        </div>
                        <textarea
                            rows={2}
                            maxLength={600}
                            value={commentInput}
                            onChange={(e) => setCommentInput(e.target.value)}
                            placeholder='Write a brief review of your experience (optional)...'
                            className='w-full px-3 py-2 bg-white border border-amber-200 rounded-lg text-xs outline-none focus:border-amber-500 resize-none'
                        />
                        <div className='flex items-center justify-end gap-2'>
                            <button
                                type='button'
                                onClick={(e) => {
                                    e.stopPropagation()
                                    setShowReviewForm(false)
                                }}
                                className='px-3 py-1.5 rounded-lg text-gray-600 hover:bg-white font-semibold transition'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={submittingReview}
                                className='px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold transition disabled:opacity-50'
                            >
                                {submittingReview ? 'Submitting...' : 'Submit Review'}
                            </button>
                        </div>
                    </form>
                )}

                {/* Compact Location & Contact Summary */}
                <div className='mt-3 flex flex-col gap-1.5 text-xs text-gray-600'>
                    <div className='flex items-start gap-2'>
                        <MapPin className='w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5' />
                        <span>{infoOrUnavailable(shortLocation || fullAddress)}</span>
                    </div>

                    <div className='flex items-center gap-2'>
                        <Phone className='w-3.5 h-3.5 text-gray-400 shrink-0' />
                        <span>{infoOrUnavailable(hospital.phone)}</span>
                    </div>
                </div>

                {/* Booking Availability Pill */}
                <div className='mt-3'>
                    <span
                        className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-lg border ${bookingMeta.badgeClass}`}
                    >
                        <span className={`w-1.5 h-1.5 rounded-full ${bookingMeta.dotClass}`}></span>
                        {bookingMeta.label}
                    </span>
                </div>

                {/* Collapsed Specialty Preview */}
                {!expanded && specialties.length > 0 && (
                    <div className='mt-3 flex flex-wrap gap-1.5'>
                        {specialties.slice(0, 3).map((spec) => (
                            <span
                                key={spec}
                                className='text-[10px] font-semibold bg-indigo-50 text-primary px-2 py-0.5 rounded-md'
                            >
                                {spec}
                            </span>
                        ))}
                        {specialties.length > 3 && (
                            <span className='text-[10px] font-medium text-gray-500 px-1.5 py-0.5'>
                                +{specialties.length - 3} more
                            </span>
                        )}
                    </div>
                )}

                {/* EXPANDED DETAILS PANEL */}
                {expanded && (
                    <div
                        className='mt-4 pt-4 border-t border-dashed border-gray-200 space-y-3.5 text-xs'
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Overview */}
                        {hospital.about && (
                            <p className='text-gray-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-gray-100'>
                                {hospital.about}
                            </p>
                        )}

                        {/* Full Address & Directions */}
                        <div className='space-y-1'>
                            <p className='text-[10px] font-bold uppercase tracking-wider text-gray-400'>
                                Full Address
                            </p>
                            <p className='text-gray-800 font-medium leading-relaxed'>
                                {infoOrUnavailable(fullAddress)}
                            </p>
                            {hasCoordinates && (
                                <a
                                    href={`https://www.google.com/maps/dir/?api=1&destination=${hospital.latitude},${hospital.longitude}`}
                                    target='_blank'
                                    rel='noopener noreferrer'
                                    onClick={(e) => e.stopPropagation()}
                                    className='inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline pt-0.5'
                                >
                                    <MapPin className='w-3 h-3' />
                                    Get Directions on Google Maps
                                    <ExternalLink className='w-3 h-3' />
                                </a>
                            )}
                        </div>

                        {/* Contact Details, Operating Hours & Emergency */}
                        <div className='grid grid-cols-1 gap-2 bg-gray-50 rounded-xl p-3 border border-gray-100'>
                            <div className='flex items-start gap-2'>
                                <Phone className='w-3.5 h-3.5 text-primary shrink-0 mt-0.5' />
                                <div>
                                    <span className='text-[10px] font-semibold text-gray-500 block'>
                                        Contact Number
                                    </span>
                                    {hospital.phone ? (
                                        <a
                                            href={`tel:${hospital.phone.replace(/\s+/g, '')}`}
                                            onClick={(e) => e.stopPropagation()}
                                            className='font-semibold text-gray-900 hover:text-primary'
                                        >
                                            {hospital.phone}
                                        </a>
                                    ) : (
                                        <span className='text-gray-600'>Information not available</span>
                                    )}
                                </div>
                            </div>

                            {hospital.email && (
                                <div className='flex items-start gap-2'>
                                    <Mail className='w-3.5 h-3.5 text-primary shrink-0 mt-0.5' />
                                    <div className='min-w-0'>
                                        <span className='text-[10px] font-semibold text-gray-500 block'>
                                            Email Address
                                        </span>
                                        <a
                                            href={`mailto:${hospital.email}`}
                                            onClick={(e) => e.stopPropagation()}
                                            className='font-semibold text-gray-900 hover:text-primary truncate block'
                                        >
                                            {hospital.email}
                                        </a>
                                    </div>
                                </div>
                            )}

                            <div className='flex items-start gap-2'>
                                <Globe className='w-3.5 h-3.5 text-primary shrink-0 mt-0.5' />
                                <div className='min-w-0'>
                                    <span className='text-[10px] font-semibold text-gray-500 block'>
                                        Official Website
                                    </span>
                                    {hospital.website ? (
                                        <a
                                            href={hospital.website}
                                            target='_blank'
                                            rel='noopener noreferrer'
                                            onClick={(e) => e.stopPropagation()}
                                            className='font-semibold text-primary hover:underline inline-flex items-center gap-1 break-all'
                                        >
                                            {hospital.website.replace(/^https?:\/\//, '')}
                                            <ExternalLink className='w-3 h-3 shrink-0' />
                                        </a>
                                    ) : (
                                        <span className='text-gray-600'>Information not available</span>
                                    )}
                                </div>
                            </div>

                            <div className='flex items-start gap-2'>
                                <Clock className='w-3.5 h-3.5 text-primary shrink-0 mt-0.5' />
                                <div>
                                    <span className='text-[10px] font-semibold text-gray-500 block'>
                                        Operating Hours
                                    </span>
                                    <span className='font-medium text-gray-800'>
                                        {infoOrUnavailable(hospital.operatingHours)}
                                    </span>
                                </div>
                            </div>

                            <div className='flex items-start gap-2'>
                                <AlertTriangle className='w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5' />
                                <div>
                                    <span className='text-[10px] font-semibold text-gray-500 block'>
                                        Emergency Services
                                    </span>
                                    <span className='font-medium text-gray-800'>
                                        {infoOrUnavailable(hospital.emergencyServices)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Facilities & Services Offered */}
                        <div>
                            <p className='text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5'>
                                Services & Facilities Offered
                            </p>
                            {facilities.length > 0 ? (
                                <div className='flex flex-wrap gap-1.5'>
                                    {facilities.map((fac) => (
                                        <span
                                            key={fac}
                                            className='inline-flex items-center gap-1 text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200/70 px-2 py-0.5 rounded-md font-medium'
                                        >
                                            <CheckCircle2 className='w-3 h-3 text-emerald-600 shrink-0' />
                                            {fac}
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className='text-gray-500'>Information not available</p>
                            )}
                        </div>

                        {/* Complete Medical Specialties List */}
                        <div>
                            <p className='text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5'>
                                Medical Departments ({specialties.length})
                            </p>
                            {specialties.length > 0 ? (
                                <div className='flex flex-wrap gap-1.5'>
                                    {specialties.map((spec) => (
                                        <span
                                            key={spec}
                                            className='text-[10px] font-semibold bg-indigo-50 text-primary px-2 py-0.5 rounded-md'
                                        >
                                            {spec}
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className='text-gray-500'>Information not available</p>
                            )}
                        </div>

                        {/* Recent Patient Reviews Preview */}
                        {recentReviews.length > 0 && (
                            <div>
                                <p className='text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5'>
                                    Recent Patient Reviews
                                </p>
                                <div className='space-y-2'>
                                    {recentReviews.slice(0, 2).map((rev, idx) => (
                                        <div
                                            key={rev._id || idx}
                                            className='p-2.5 rounded-xl bg-slate-50 border border-gray-100'
                                        >
                                            <div className='flex items-center justify-between gap-2'>
                                                <div className='flex items-center gap-1.5 min-w-0'>
                                                    <span className='font-semibold text-gray-900 truncate'>
                                                        {rev.patientName}
                                                    </span>
                                                    {rev.verifiedVisit && (
                                                        <span className='text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded'>
                                                            Verified Visit
                                                        </span>
                                                    )}
                                                </div>
                                                <span className='inline-flex items-center gap-0.5 font-bold text-amber-600 shrink-0'>
                                                    <Star className='w-3 h-3 fill-current' />
                                                    {rev.rating}/5
                                                </span>
                                            </div>
                                            {rev.comment && (
                                                <p className='text-gray-600 mt-1 leading-relaxed'>
                                                    {rev.comment}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Provenance */}
                        <div className='text-[11px] text-gray-500 pt-1 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2'>
                            <span>
                                Verified: <strong className='text-gray-700'>{formatVerifiedDate(hospital.lastVerifiedDate)}</strong>
                            </span>
                            {hospital.sourceReference && (
                                <span className='truncate max-w-[200px]' title={hospital.sourceReference}>
                                    {hospital.sourceReference}
                                </span>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Card Footer Actions */}
            <div
                className='mt-5 pt-4 border-t border-gray-100 flex items-center justify-between gap-2'
                onClick={(e) => e.stopPropagation()}
            >
                <div className='flex items-center gap-2'>
                    <div className='flex items-center gap-1.5 text-xs text-gray-600 font-medium'>
                        <Users className='w-4 h-4 text-primary' />
                        <span>
                            {hospital.doctorCount > 0
                                ? `${hospital.doctorCount} Doctors`
                                : 'Directory Info'}
                        </span>
                    </div>

                    <button
                        type='button'
                        onClick={toggleExpand}
                        className='text-[11px] font-semibold text-primary hover:underline ml-1'
                    >
                        {expanded ? 'Less' : 'More info'}
                    </button>
                </div>

                <div className='flex items-center gap-2'>
                    <button
                        type='button'
                        onClick={() => {
                            navigate(`/hospital/${hospital._id}`)
                            window.scrollTo(0, 0)
                        }}
                        className='inline-flex items-center gap-1 text-xs font-semibold text-white bg-primary hover:bg-indigo-700 px-3.5 py-2 rounded-lg transition'
                    >
                        View Hospital
                        <ArrowRight className='w-3.5 h-3.5' />
                    </button>

                    {hospital.doctorCount > 0 && (
                        <button
                            type='button'
                            title={`View doctors at ${hospital.name}`}
                            onClick={() => {
                                navigate(`/doctors?hospital=${encodeURIComponent(hospital.name)}`)
                                window.scrollTo(0, 0)
                            }}
                            className='inline-flex items-center gap-1 text-xs font-semibold text-primary bg-indigo-50 hover:bg-indigo-100 px-3 py-2 rounded-lg transition'
                        >
                            <Stethoscope className='w-3.5 h-3.5' />
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}

export default HospitalCard
