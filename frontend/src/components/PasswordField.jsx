import React, { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

/**
 * Accessible, keyboard-friendly Password Input with independent Show/Hide toggle.
 * Hidden by default, does not log or persist plain-text passwords.
 */
const PasswordField = ({
    id,
    name,
    value,
    onChange,
    placeholder = 'Enter password',
    required = false,
    minLength,
    autoComplete = 'current-password',
    className = '',
    disabled = false,
    ariaLabel = 'Password'
}) => {
    const [showPassword, setShowPassword] = useState(false)

    const toggleVisibility = (e) => {
        e.preventDefault()
        e.stopPropagation()
        setShowPassword((prev) => !prev)
    }

    return (
        <div className='relative w-full flex items-center'>
            <input
                id={id}
                name={name}
                type={showPassword ? 'text' : 'password'}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                required={required}
                minLength={minLength}
                autoComplete={autoComplete}
                disabled={disabled}
                aria-label={ariaLabel}
                className={`w-full pr-10 border border-gray-300 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-gray-800 transition ${className}`}
            />
            <button
                type='button'
                onClick={toggleVisibility}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        toggleVisibility(e)
                    }
                }}
                className='absolute right-3 p-1 text-gray-400 hover:text-gray-600 focus:text-primary focus:outline-none transition rounded-md flex items-center justify-center cursor-pointer select-none'
                title={showPassword ? 'Hide password' : 'Show password'}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                tabIndex={0}
            >
                {showPassword ? (
                    <EyeOff className='w-4 h-4' aria-hidden='true' />
                ) : (
                    <Eye className='w-4 h-4' aria-hidden='true' />
                )}
            </button>
        </div>
    )
}

export default PasswordField
