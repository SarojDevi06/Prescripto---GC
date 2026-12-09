import React, { useEffect, useState } from 'react'
import axios from 'axios'
import {
    CheckCircle2,
    Printer,
    X,
    FileText,
    Calendar,
    Clock,
    User,
    Building2,
    CreditCard,
    ShieldCheck,
    Download,
    Loader2,
    AlertCircle,
    Info,
    Video,
    Stethoscope
} from 'lucide-react'

const formatDateHuman = (isoStr) => {
    if (!isoStr) return 'N/A'
    try {
        const d = new Date(isoStr)
        return d.toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    } catch {
        return String(isoStr)
    }
}

/**
 * Generates an isolated, self-contained printable HTML document
 * for pixel-perfect printing and native browser "Save as PDF".
 */
const generatePrintableHtml = (receipt, currencySymbol = '₹') => {
    const isPaid = Boolean(receipt.isPaid || receipt.payment?.isPaid)
    const isPayAtClinic = Boolean(receipt.isPayAtClinic || receipt.payment?.isPayAtClinic)
    const feeAmount = receipt.payment?.consultationFee ?? receipt.amount ?? 0
    const convenienceFee = Number(receipt.payment?.convenienceFee ?? 0)
    const totalPaid = receipt.payment?.totalPaid ?? (isPaid ? feeAmount + convenienceFee : 0)
    const amountDue = receipt.payment?.amountDue ?? (isPaid ? 0 : feeAmount + convenienceFee)
    const transactionId = receipt.payment?.transactionId || receipt.transactionId || (isPaid ? 'TXN_VERIFIED' : 'Pending Settlement')
    const orderId = receipt.payment?.orderId || receipt.orderId || 'N/A'
    const paymentMethod = receipt.payment?.paymentMethod || receipt.paymentMethod || (isPayAtClinic ? 'Pay at Clinic' : 'Online Payment (Razorpay)')
    const paymentDate = formatDateHuman(receipt.payment?.paymentDate || receipt.paymentDate)
    const consultationMode = receipt.appointment?.consultationType || receipt.consultationType || 'Consultation'
    const docName = receipt.doctor?.name || 'Healthcare Specialist'
    const docSpec = receipt.doctor?.speciality || 'General Medicine'
    const docDegree = receipt.doctor?.degree ? `(${receipt.doctor.degree})` : ''
    const patientName = receipt.patient?.name || 'Patient'
    const patientEmail = receipt.patient?.email || ''
    const patientPhone = receipt.patient?.phone ? `+91 ${receipt.patient.phone}` : ''
    const patientId = receipt.patient?.id ? `ID: ${receipt.patient.id.slice(-6).toUpperCase()}` : ''
    const appointmentId = receipt.appointment?.id || receipt.appointmentId || 'N/A'
    const slotDate = receipt.appointment?.date || receipt.slot?.date || receipt.date || 'Scheduled Date'
    const slotTime = receipt.appointment?.time || receipt.slot?.time || receipt.time || 'Scheduled Time'
    const hospitalName = receipt.hospital?.name ? `${receipt.hospital.name}${receipt.hospital.city ? ` — ${receipt.hospital.city}` : ''}` : (receipt.doctor?.clinicAddress || 'Prescripto Affiliated Clinic')

    const badgeBg = isPaid ? '#ecfdf5' : isPayAtClinic ? '#fffbeb' : '#fef2f2'
    const badgeColor = isPaid ? '#047857' : isPayAtClinic ? '#b45309' : '#b91c1c'
    const badgeBorder = isPaid ? '#a7f3d0' : isPayAtClinic ? '#fde68a' : '#fecaca'
    const badgeText = isPaid
        ? 'VERIFIED TRANSACTION • PAID'
        : isPayAtClinic
            ? 'PAYMENT DUE AT CLINIC RECEPTION'
            : 'PAYMENT PENDING / UNVERIFIED'

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>${receipt.receiptNumber || 'Prescripto-Receipt'}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
        body { background: #f8fafc; color: #1e293b; padding: 40px 20px; font-size: 13px; line-height: 1.5; }
        .receipt-container { max-width: 640px; margin: 0 auto; background: #ffffff; border-radius: 20px; border: 1px solid #e2e8f0; padding: 36px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
        .header { text-align: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 24px; }
        .brand { font-size: 22px; font-weight: 800; color: #4f46e5; letter-spacing: -0.5px; }
        .tagline { font-size: 11px; color: #64748b; margin-top: 2px; }
        .badge { display: inline-block; margin-top: 12px; padding: 4px 14px; border-radius: 9999px; font-size: 10px; font-weight: 700; background: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeBorder}; letter-spacing: 0.5px; }
        .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
        .info-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; }
        .label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.8px; color: #64748b; font-weight: 700; margin-bottom: 4px; display: block; }
        .val { font-size: 12px; color: #0f172a; font-weight: 600; }
        .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
        .section-title { font-size: 10px; text-transform: uppercase; letter-spacing: 0.8px; color: #64748b; font-weight: 700; margin-bottom: 8px; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px; }
        .table-amount { width: 100%; border-collapse: collapse; margin-top: 8px; }
        .table-amount td { padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-size: 12px; }
        .table-amount tr:last-child td { border-bottom: none; font-size: 14px; font-weight: 700; color: #0f172a; padding-top: 12px; border-top: 1px solid #cbd5e1; }
        .footer { text-align: center; margin-top: 28px; font-size: 10px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 16px; }
        @media print {
            body { background: #ffffff; padding: 0; }
            .receipt-container { border: none; box-shadow: none; padding: 20px 0; }
        }
    </style>
</head>
<body>
    <div class="receipt-container">
        <div class="header">
            <div class="brand">Prescripto</div>
            <div class="tagline">Official Medical Consultation Payment Receipt</div>
            <div><span class="badge">${badgeText}</span></div>
        </div>

        <div class="grid-2">
            <div class="info-box">
                <span class="label">Receipt Number</span>
                <span class="val mono">${receipt.receiptNumber || 'N/A'}</span>
            </div>
            <div class="info-box">
                <span class="label">Date & Time Issued</span>
                <span class="val">${formatDateHuman(receipt.receiptDate || new Date())}</span>
            </div>
        </div>

        <div class="info-box" style="margin-bottom: 20px;">
            <div class="section-title">Patient & Consultation Information</div>
            <div class="grid-2" style="margin-bottom: 0;">
                <div>
                    <span class="label">Patient Name</span>
                    <span class="val">${patientName} ${patientId ? `(${patientId})` : ''}</span>
                    <div style="font-size: 11px; color: #64748b; margin-top: 2px;">${[patientEmail, patientPhone].filter(Boolean).join(' • ')}</div>
                </div>
                <div>
                    <span class="label">Consultation Mode</span>
                    <span class="val" style="color: #4f46e5;">${consultationMode}</span>
                    <div style="font-size: 11px; color: #64748b; margin-top: 2px;">Slot: ${slotDate} at ${slotTime}</div>
                </div>
            </div>
        </div>

        <div class="info-box" style="margin-bottom: 20px;">
            <div class="section-title">Doctor & Healthcare Facility</div>
            <div class="val" style="font-size: 13px;">${docName} <span style="font-size: 11px; color: #4f46e5; font-weight: normal;">${docDegree}</span></div>
            <div style="font-size: 11px; color: #475569; margin-top: 2px;">${docSpec} • ${hospitalName}</div>
            <div style="font-size: 10px; color: #94a3b8; margin-top: 4px;">Appointment ID: <span class="mono">${appointmentId}</span></div>
        </div>

        <div class="info-box" style="margin-bottom: 20px;">
            <div class="section-title">Payment & Settlement Breakdown</div>
            <table class="table-amount">
                <tr>
                    <td style="color: #475569;">Consultation Fee</td>
                    <td style="text-align: right; font-weight: 600;">${currencySymbol}${feeAmount}</td>
                </tr>
                <tr>
                    <td style="color: #475569;">Platform & Booking Convenience Fee</td>
                    <td style="text-align: right; color: ${convenienceFee > 0 ? '#1e293b' : '#047857'}; font-weight: 600;">${convenienceFee > 0 ? `${currencySymbol}${convenienceFee}` : `FREE (${currencySymbol}0)`}</td>
                </tr>
                <tr>
                    <td>${isPaid ? 'Total Amount Paid' : 'Total Amount Due'}</td>
                    <td style="text-align: right;">${currencySymbol}${isPaid ? totalPaid : amountDue}</td>
                </tr>
            </table>

            <div style="margin-top: 16px; pt-3; border-top: 1px dashed #e2e8f0; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 11px; color: #64748b;">
                <div>
                    <span class="label">Payment Method</span>
                    <span class="val" style="font-size: 11px;">${paymentMethod}</span>
                </div>
                <div>
                    <span class="label">Transaction Reference</span>
                    <span class="val mono" style="font-size: 10px;">${transactionId}</span>
                </div>
                ${orderId && orderId !== 'N/A' ? `
                <div style="grid-column: span 2;">
                    <span class="label">Gateway Order ID</span>
                    <span class="val mono" style="font-size: 10px;">${orderId}</span>
                </div>
                ` : ''}
                ${isPaid && paymentDate ? `
                <div style="grid-column: span 2;">
                    <span class="label">Payment Completed On</span>
                    <span class="val" style="font-size: 11px;">${paymentDate}</span>
                </div>
                ` : ''}
            </div>
        </div>

        <div class="footer">
            <p>This is a computer-generated tax and consultation invoice issued by Prescripto Healthcare Platform.</p>
            <p style="margin-top: 2px;">For inquiries, please present this receipt number to clinic reception or support@prescripto.local.</p>
        </div>
    </div>
</body>
</html>`
}

const PaymentReceiptModal = ({ appointmentId, backendUrl, token, currencySymbol = '₹', onClose }) => {
    const [receipt, setReceipt] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [isPrinting, setIsPrinting] = useState(false)

    useEffect(() => {
        if (!appointmentId) return

        let isMounted = true

        const fetchReceipt = async () => {
            setLoading(true)
            setError('')
            try {
                const { data } = await axios.get(
                    `${backendUrl}/api/payment/receipt/${appointmentId}`,
                    { headers: { token } }
                )
                if (isMounted) {
                    if (data.success && data.receipt) {
                        setReceipt(data.receipt)
                    } else {
                        setError(data.message || 'Receipt could not be generated')
                    }
                }
            } catch (err) {
                if (isMounted) {
                    console.error('Error fetching receipt:', err)
                    setError(err.response?.data?.message || 'Unable to load payment receipt')
                }
            } finally {
                if (isMounted) {
                    setLoading(false)
                }
            }
        }

        fetchReceipt()

        return () => {
            isMounted = false
        }
    }, [appointmentId, backendUrl, token])

    // Print Receipt using dedicated isolated printable document
    const handlePrint = () => {
        if (!receipt) return
        setIsPrinting(true)
        try {
            const printWindow = window.open('', '_blank', 'width=800,height=900')
            if (!printWindow) {
                window.print()
                return
            }
            printWindow.document.open()
            printWindow.document.write(generatePrintableHtml(receipt, currencySymbol))
            printWindow.document.close()
            printWindow.focus()
            setTimeout(() => {
                printWindow.print()
                printWindow.close()
                setIsPrinting(false)
            }, 350)
        } catch (err) {
            console.error('Print error:', err)
            window.print()
            setIsPrinting(false)
        }
    }

    // Download PDF (triggers browser's native Save as PDF print dialog with pre-configured title)
    const handleDownloadPdf = () => {
        if (!receipt) return
        setIsPrinting(true)
        try {
            const printWindow = window.open('', '_blank', 'width=800,height=900')
            if (!printWindow) {
                window.print()
                return
            }
            const cleanTitle = (receipt.receiptNumber || 'Prescripto-Receipt').replace(/[^a-zA-Z0-9_-]/g, '_')
            printWindow.document.open()
            printWindow.document.write(generatePrintableHtml(receipt, currencySymbol))
            printWindow.document.title = `${cleanTitle}.pdf`
            printWindow.document.close()
            printWindow.focus()
            setTimeout(() => {
                printWindow.print()
                printWindow.close()
                setIsPrinting(false)
            }, 350)
        } catch (err) {
            console.error('Download PDF error:', err)
            window.print()
            setIsPrinting(false)
        }
    }

    const isPaid = Boolean(receipt?.isPaid || receipt?.payment?.isPaid)
    const isPayAtClinic = Boolean(receipt?.isPayAtClinic || receipt?.payment?.isPayAtClinic)
    const isFailed = Boolean(receipt?.isFailed || receipt?.payment?.isFailed)
    const feeAmount = receipt?.payment?.consultationFee ?? receipt?.amount ?? 0
    const convenienceFee = Number(receipt?.payment?.convenienceFee ?? 0)
    const totalPaid = receipt?.payment?.totalPaid ?? (isPaid ? feeAmount + convenienceFee : 0)
    const amountDue = receipt?.payment?.amountDue ?? (isPaid ? 0 : feeAmount + convenienceFee)
    const transactionId = receipt?.payment?.transactionId || receipt?.transactionId || (isPaid ? 'TXN_VERIFIED' : 'Pending Settlement')
    const orderId = receipt?.payment?.orderId || receipt?.orderId
    const paymentMethod = receipt?.payment?.paymentMethod || receipt?.paymentMethod || (isPayAtClinic ? 'Pay at Clinic' : 'Online Payment (Razorpay)')
    const paymentDate = receipt?.payment?.paymentDate || receipt?.paymentDate
    const consultationMode = receipt?.appointment?.consultationType || receipt?.consultationType || 'Consultation'
    const isOnline = consultationMode.toLowerCase().includes('online') || consultationMode.toLowerCase().includes('video')

    return (
        <div className='fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150'>
            <div className='bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-gray-200 overflow-hidden my-8 print:shadow-none print:border-none print:m-0 print:max-w-full'>
                {/* Modal Header */}
                <div className='px-6 py-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between print:hidden'>
                    <div className='flex items-center gap-2'>
                        <FileText className='w-4 h-4 text-primary' />
                        <span className='text-xs font-bold uppercase tracking-wider text-gray-700'>
                            Official Consultation Receipt
                        </span>
                    </div>
                    <button
                        type='button'
                        onClick={onClose}
                        className='p-1.5 rounded-full hover:bg-gray-200 text-gray-400 hover:text-gray-700 transition'
                        title='Close'
                        aria-label='Close'
                    >
                        <X className='w-4 h-4' />
                    </button>
                </div>

                {loading ? (
                    <div className='py-20 text-center text-xs text-gray-500'>
                        <Loader2 className='w-8 h-8 text-primary animate-spin mx-auto mb-3' />
                        Generating digital payment receipt...
                    </div>
                ) : error ? (
                    <div className='p-8 text-center'>
                        <div className='w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3'>
                            <AlertCircle className='w-6 h-6' />
                        </div>
                        <h3 className='text-sm font-bold text-gray-900 mb-1'>Unable to load receipt</h3>
                        <p className='text-xs text-rose-600 mb-5'>{error}</p>
                        <button
                            type='button'
                            onClick={onClose}
                            className='px-5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700 transition'
                        >
                            Close
                        </button>
                    </div>
                ) : receipt ? (
                    <div className='p-6 sm:p-8 space-y-5' id='printable-receipt'>
                        {/* Status Banner */}
                        <div className='text-center pb-4 border-b border-gray-100'>
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2.5 ${
                                isPaid
                                    ? 'bg-emerald-50 text-emerald-600'
                                    : isPayAtClinic
                                        ? 'bg-amber-50 text-amber-600'
                                        : 'bg-rose-50 text-rose-600'
                            }`}>
                                {isPaid ? (
                                    <CheckCircle2 className='w-7 h-7' />
                                ) : isPayAtClinic ? (
                                    <Clock className='w-7 h-7' />
                                ) : (
                                    <AlertCircle className='w-7 h-7' />
                                )}
                            </div>
                            <h2 className='text-lg font-bold text-gray-900'>
                                {isPaid
                                    ? 'Payment Verified & Confirmed'
                                    : isPayAtClinic
                                        ? 'Pay at Clinic Consultation'
                                        : 'Payment Pending'}
                            </h2>
                            <p className='text-xs text-gray-500 mt-0.5'>
                                {receipt.prescripto?.name || 'Prescripto Healthcare Platform'}
                            </p>
                            <div className={`mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                                isPaid
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : isPayAtClinic
                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}>
                                {isPaid ? (
                                    <ShieldCheck className='w-3.5 h-3.5' />
                                ) : (
                                    <Info className='w-3.5 h-3.5' />
                                )}
                                <span>
                                    {isPaid
                                        ? 'VERIFIED TRANSACTION • PAID'
                                        : isPayAtClinic
                                            ? 'PAYMENT DUE AT CLINIC RECEPTION'
                                            : 'PAYMENT UNVERIFIED / PENDING'}
                                </span>
                            </div>
                        </div>

                        {/* Top Metadata Grid */}
                        <div className='grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-2xl border border-gray-100'>
                            <div>
                                <span className='text-[10px] uppercase font-bold text-gray-400 block'>
                                    Receipt Number
                                </span>
                                <span className='font-mono font-bold text-gray-800 text-xs'>
                                    {receipt.receiptNumber}
                                </span>
                            </div>
                            <div>
                                <span className='text-[10px] uppercase font-bold text-gray-400 block'>
                                    Receipt Date
                                </span>
                                <span className='font-medium text-gray-800 text-[11px]'>
                                    {formatDateHuman(receipt.receiptDate || receipt.paymentDate)}
                                </span>
                            </div>
                            <div className='col-span-2 pt-2 border-t border-gray-200/60'>
                                <span className='text-[10px] uppercase font-bold text-gray-400 block'>
                                    Payment Transaction ID
                                </span>
                                <span className='font-mono text-gray-800 text-[11px] break-all select-all'>
                                    {transactionId}
                                </span>
                            </div>
                            <div>
                                <span className='text-[10px] uppercase font-bold text-gray-400 block'>
                                    Payment Method
                                </span>
                                <span className='font-semibold text-gray-800 text-[11px]'>
                                    {paymentMethod}
                                </span>
                            </div>
                            <div>
                                <span className='text-[10px] uppercase font-bold text-gray-400 block'>
                                    Gateway Order ID
                                </span>
                                <span className='font-mono text-gray-700 text-[11px] truncate block'>
                                    {orderId && orderId !== 'N/A' ? orderId : 'None'}
                                </span>
                            </div>
                        </div>

                        {/* Consultation & Patient Details */}
                        <div className='space-y-3 text-xs'>
                            <div className='flex items-start justify-between pb-2.5 border-b border-gray-100'>
                                <div className='space-y-0.5'>
                                    <span className='text-[10px] uppercase font-bold text-gray-400 block'>
                                        Patient Details
                                    </span>
                                    <p className='font-bold text-gray-900'>
                                        {receipt.patient?.name}
                                        {receipt.patient?.id && (
                                            <span className='ml-1 text-[10px] font-mono text-gray-400'>
                                                (ID: {receipt.patient.id.slice(-6).toUpperCase()})
                                            </span>
                                        )}
                                    </p>
                                    <p className='text-gray-500 text-[11px]'>{receipt.patient?.email}</p>
                                    {receipt.patient?.phone && (
                                        <p className='text-gray-500 text-[11px]'>+91 {receipt.patient.phone}</p>
                                    )}
                                </div>
                                <div className='text-right space-y-0.5'>
                                    <span className='text-[10px] uppercase font-bold text-gray-400 block'>
                                        Consultation Mode
                                    </span>
                                    <p className='font-bold text-primary flex items-center justify-end gap-1'>
                                        {isOnline ? (
                                            <Video className='w-3.5 h-3.5' />
                                        ) : (
                                            <Stethoscope className='w-3.5 h-3.5' />
                                        )}
                                        {consultationMode}
                                    </p>
                                    <p className='text-gray-600 font-medium flex items-center justify-end gap-1 text-[11px]'>
                                        <Calendar className='w-3 h-3 text-gray-400' />
                                        {receipt.appointment?.date || receipt.slot?.date || receipt.date}
                                        <Clock className='w-3 h-3 text-gray-400 ml-1' />
                                        {receipt.appointment?.time || receipt.slot?.time || receipt.time}
                                    </p>
                                </div>
                            </div>

                            <div className='pb-2.5 border-b border-gray-100'>
                                <span className='text-[10px] uppercase font-bold text-gray-400 block mb-0.5'>
                                    Doctor & Healthcare Facility
                                </span>
                                <p className='font-bold text-gray-900'>
                                    {receipt.doctor?.name}
                                    {receipt.doctor?.degree && (
                                        <span className='ml-1 text-[11px] font-normal text-gray-500'>
                                            ({receipt.doctor.degree})
                                        </span>
                                    )}
                                </p>
                                <p className='text-primary text-[11px] font-semibold'>{receipt.doctor?.speciality}</p>
                                {receipt.hospital && (
                                    <p className='text-gray-500 text-[11px] mt-0.5 flex items-center gap-1'>
                                        <Building2 className='w-3 h-3 text-gray-400 shrink-0' />
                                        <span>
                                            {receipt.hospital.name}
                                            {receipt.hospital.city ? ` — ${receipt.hospital.city}` : ''}
                                        </span>
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Amount Calculation */}
                        <div className='bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-2 text-xs'>
                            <div className='flex justify-between text-gray-600'>
                                <span>Doctor Consultation Fee</span>
                                <span className='font-semibold text-gray-800'>{currencySymbol}{feeAmount}</span>
                            </div>
                            <div className='flex justify-between text-gray-600'>
                                <span>Online Platform & Convenience Fee</span>
                                <span className={convenienceFee > 0 ? 'text-gray-800 font-semibold' : 'text-emerald-600 font-semibold'}>
                                    {convenienceFee > 0 ? `${currencySymbol}${convenienceFee}` : `FREE (${currencySymbol}0)`}
                                </span>
                            </div>
                            <div className='flex justify-between text-sm font-bold text-gray-900 pt-2 border-t border-gray-200'>
                                <span>{isPaid ? 'Total Amount Paid' : 'Total Amount Due'}</span>
                                <span className={isPaid ? 'text-emerald-700' : 'text-amber-700'}>
                                    {currencySymbol}{isPaid ? totalPaid : amountDue}
                                </span>
                            </div>
                        </div>

                        {/* Footer Notes */}
                        <div className='text-[10px] text-gray-400 text-center leading-relaxed'>
                            This is an official computer-generated receipt issued by Prescripto Healthcare Platform.
                            Present this receipt or Receipt No. at the clinic reception if requested.
                        </div>

                        {/* Action Buttons: Download PDF, Print, Close */}
                        <div className='flex items-center justify-end gap-2 pt-2 print:hidden'>
                            <button
                                type='button'
                                onClick={handleDownloadPdf}
                                disabled={isPrinting}
                                className='px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold inline-flex items-center gap-1.5 transition border border-purple-200 cursor-pointer disabled:opacity-50'
                                title='Download Official PDF Receipt'
                            >
                                <Download className='w-3.5 h-3.5' />
                                Download PDF
                            </button>
                            <button
                                type='button'
                                onClick={handlePrint}
                                disabled={isPrinting}
                                className='px-3.5 py-2 rounded-xl border border-gray-300 hover:border-gray-400 text-gray-700 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50'
                                title='Print Receipt'
                            >
                                <Printer className='w-3.5 h-3.5' />
                                Print Receipt
                            </button>
                            <button
                                type='button'
                                onClick={onClose}
                                className='px-4 py-2 rounded-xl bg-primary hover:bg-indigo-700 text-white text-xs font-semibold transition cursor-pointer'
                            >
                                Close
                            </button>
                        </div>
                    </div>
                ) : null}
            </div>
        </div>
    )
}

export default PaymentReceiptModal
