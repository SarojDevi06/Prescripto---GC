import React, { useState } from 'react'
import {
    CreditCard,
    AlertCircle,
    X,
    Copy,
    Check,
    ExternalLink,
    ShieldAlert,
    QrCode
} from 'lucide-react'

const PaymentConfigModal = ({ onClose, message }) => {
    const [copied, setCopied] = useState(false)

    const envSnippet = `# Razorpay Payment Gateway Configuration
PAYMENT_GATEWAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_yourKeyIdHere
RAZORPAY_KEY_SECRET=yourKeySecretHere
RAZORPAY_WEBHOOK_SECRET=yourWebhookSecretHere`

    const handleCopy = () => {
        navigator.clipboard.writeText(envSnippet)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    return (
        <div className='fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150'>
            <div className='bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-gray-200 overflow-hidden my-8'>
                {/* Header */}
                <div className='px-6 py-4 bg-amber-50 border-b border-amber-100 flex items-center justify-between'>
                    <div className='flex items-center gap-2'>
                        <ShieldAlert className='w-5 h-5 text-amber-600' />
                        <span className='text-xs font-bold uppercase tracking-wider text-amber-900'>
                            Payment Gateway Setup Required
                        </span>
                    </div>
                    <button
                        type='button'
                        onClick={onClose}
                        className='p-1.5 rounded-full hover:bg-amber-100 text-amber-700 transition'
                    >
                        <X className='w-4 h-4' />
                    </button>
                </div>

                <div className='p-6 sm:p-8 space-y-5 text-xs text-gray-600'>
                    <div>
                        <h2 className='text-base font-bold text-gray-900'>
                            Razorpay Credentials Not Configured
                        </h2>
                        <p className='mt-1 text-gray-600 leading-relaxed'>
                            Online checkout for UPI (GPay, PhonePe, Paytm, QR scanning), Debit/Credit Cards, and Net Banking requires valid gateway credentials.
                        </p>
                        {message && (
                            <p className='mt-2 p-2.5 rounded-xl bg-gray-50 border border-gray-200 text-gray-500 font-mono text-[11px]'>
                                {message}
                            </p>
                        )}
                    </div>

                    {/* Steps to Enable */}
                    <div className='space-y-3 bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100'>
                        <p className='font-bold text-indigo-950 text-xs'>
                            How to enable in 2 minutes (Test Mode):
                        </p>
                        <ol className='list-decimal list-inside space-y-1.5 text-indigo-900 leading-relaxed'>
                            <li>
                                Go to{' '}
                                <a
                                    href='https://dashboard.razorpay.com'
                                    target='_blank'
                                    rel='noopener noreferrer'
                                    className='font-bold underline text-primary inline-flex items-center gap-0.5'
                                >
                                    Razorpay Dashboard
                                    <ExternalLink className='w-3 h-3' />
                                </a>{' '}
                                (free signup, no KYC required for Test Mode).
                            </li>
                            <li>
                                Navigate to <strong>Settings → API Keys</strong> and generate your Key ID & Key Secret.
                            </li>
                            <li>
                                Paste them into your <strong>backend/.env</strong> file as shown below.
                            </li>
                            <li>
                                Restart your backend server.
                            </li>
                        </ol>
                    </div>

                    {/* Code Snippet */}
                    <div>
                        <div className='flex items-center justify-between mb-1.5'>
                            <span className='text-[10px] font-bold uppercase tracking-wider text-gray-400'>
                                Environment Variables (backend/.env)
                            </span>
                            <button
                                type='button'
                                onClick={handleCopy}
                                className='inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline'
                            >
                                {copied ? (
                                    <>
                                        <Check className='w-3 h-3 text-emerald-600' />
                                        Copied!
                                    </>
                                ) : (
                                    <>
                                        <Copy className='w-3 h-3' />
                                        Copy .env template
                                    </>
                                )}
                            </button>
                        </div>
                        <pre className='bg-slate-900 text-slate-100 p-3.5 rounded-xl text-[11px] font-mono overflow-x-auto leading-relaxed'>
                            {envSnippet}
                        </pre>
                    </div>

                    <div className='p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex items-start gap-2'>
                        <CreditCard className='w-4 h-4 shrink-0 text-emerald-600 mt-0.5' />
                        <div>
                            <strong>Reception Cash/Card Fallback:</strong> Patients can always pay their consultation fee directly at the clinic reception upon arrival.
                        </div>
                    </div>

                    {/* Actions */}
                    <div className='flex items-center justify-end gap-2 pt-2'>
                        <button
                            type='button'
                            onClick={onClose}
                            className='px-5 py-2.5 rounded-xl bg-primary hover:bg-indigo-700 text-white font-semibold transition'
                        >
                            Got It
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default PaymentConfigModal
