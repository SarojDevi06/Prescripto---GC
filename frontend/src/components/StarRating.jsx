import React, { useId, useState } from 'react'
import { Star } from 'lucide-react'

const STAR_VALUES = [1, 2, 3, 4, 5]

const StarRating = ({
    rating = null,
    reviewCount = 0,
    editable = false,
    onChange,
    size = 'sm',
    showSummary = true
}) => {
    const uid = useId()
    const [hoverRating, setHoverRating] = useState(0)

    const numericRating = typeof rating === 'number' && Number.isFinite(rating) ? rating : 0
    const displayValue = editable && hoverRating > 0 ? hoverRating : numericRating
    const iconSizeClass = size === 'md' ? 'w-5 h-5' : 'w-4 h-4'

    if (editable) {
        return (
            <div
                className='inline-flex items-center gap-1'
                role='radiogroup'
                aria-label='Select star rating'
                onMouseLeave={() => setHoverRating(0)}
            >
                {STAR_VALUES.map((star) => {
                    const active = star <= displayValue
                    return (
                        <button
                            key={star}
                            type='button'
                            role='radio'
                            aria-checked={Math.round(numericRating) === star}
                            aria-label={`Rate ${star} star${star === 1 ? '' : 's'}`}
                            onMouseEnter={() => setHoverRating(star)}
                            onClick={(e) => {
                                e.stopPropagation()
                                if (onChange) onChange(star)
                            }}
                            className='p-0.5 rounded hover:scale-110 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
                        >
                            <Star
                                className={`${iconSizeClass} transition-colors ${
                                    active
                                        ? 'text-amber-500 fill-amber-400'
                                        : 'text-gray-300 fill-gray-100'
                                }`}
                            />
                        </button>
                    )
                })}
                {showSummary && numericRating > 0 && (
                    <span className='ml-1.5 text-xs font-semibold text-gray-700'>
                        {numericRating}/5
                    </span>
                )}
            </div>
        )
    }

    return (
        <div
            className='inline-flex items-center gap-1.5'
            aria-label={
                reviewCount > 0
                    ? `Average rating ${numericRating.toFixed(1)} out of 5 from ${reviewCount} review${reviewCount === 1 ? '' : 's'}`
                    : 'No user ratings yet'
            }
        >
            <div className='inline-flex items-center gap-0.5'>
                {STAR_VALUES.map((star) => {
                    const fillFraction = Math.min(1, Math.max(0, numericRating - (star - 1)))
                    const fillPct = Math.round(fillFraction * 100)
                    const gradId = `${uid}-star-${star}`

                    return (
                        <svg
                            key={star}
                            viewBox='0 0 24 24'
                            className={iconSizeClass}
                            aria-hidden='true'
                        >
                            <defs>
                                <linearGradient id={gradId} x1='0%' y1='0%' x2='100%' y2='0%'>
                                    <stop offset={`${fillPct}%`} stopColor='#f59e0b' />
                                    <stop offset={`${fillPct}%`} stopColor='#e5e7eb' />
                                </linearGradient>
                            </defs>
                            <path
                                d='M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.46l-5.87 3.08 1.12-6.53-4.74-4.62 6.56-.95L12 2.5z'
                                fill={`url(#${gradId})`}
                                stroke={fillPct > 0 ? '#d97706' : '#d1d5db'}
                                strokeWidth='1.4'
                                strokeLinejoin='round'
                            />
                        </svg>
                    )
                })}
            </div>

            {showSummary && (
                <span className='text-xs text-gray-600 font-medium'>
                    {reviewCount > 0 ? (
                        <>
                            <strong className='text-gray-900 font-bold'>{numericRating.toFixed(1)}</strong>{' '}
                            <span className='text-gray-500'>
                                ({reviewCount} review{reviewCount === 1 ? '' : 's'})
                            </span>
                        </>
                    ) : (
                        <span className='text-gray-400'>No ratings yet</span>
                    )}
                </span>
            )}
        </div>
    )
}

export default StarRating
