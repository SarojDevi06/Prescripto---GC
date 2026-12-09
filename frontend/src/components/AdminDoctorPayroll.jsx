import React, { useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import {
    Wallet,
    CheckCircle2,
    Clock,
    IndianRupee,
    RefreshCw,
    Percent,
    Save,
    CreditCard
} from 'lucide-react'

const getDefaultMonth = () => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

const AdminDoctorPayroll = ({ backendUrl, aToken, currencySymbol = '₹' }) => {
    const [month, setMonth] = useState(getDefaultMonth())
    const [loading, setLoading] = useState(true)
    const [data, setData] = useState(null)
    const [statusFilter, setStatusFilter] = useState('all')
    const [searchTerm, setSearchTerm] = useState('')
    const [edits, setEdits] = useState({})
    const [savingId, setSavingId] = useState(null)

    const [payingDoctor, setPayingDoctor] = useState(null)
    const [payForm, setPayForm] = useState({
        paidAmount: '',
        paymentMethod: 'Bank Transfer / NEFT',
        transactionRef: '',
        notes: ''
    })
    const [submittingPay, setSubmittingPay] = useState(false)

    const fetchPayroll = useCallback(async () => {
        if (!aToken) return
        setLoading(true)
        try {
            const res = await axios.get(`${backendUrl}/api/admin/payroll/summary?month=${month}`, {
                headers: { token: aToken }
            })
            if (res.data.success) {
                setData(res.data)
                const initialEdits = {}
                for (const d of res.data.doctors || []) {
                    initialEdits[d.doctorId] = {
                        monthlySalary: d.monthlySalary,
                        platformCommissionPercent: d.platformCommissionPercent
                    }
                }
                setEdits(initialEdits)
            } else {
                toast.error(res.data.message || 'Failed to load payroll summary')
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Error loading payroll data')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, aToken, month])

    useEffect(() => {
        fetchPayroll()
    }, [fetchPayroll])

    const handleEditChange = (doctorId, field, value) => {
        setEdits((prev) => ({
            ...prev,
            [doctorId]: {
                ...(prev[doctorId] || {}),
                [field]: value
            }
        }))
    }

    const handleSaveConfig = async (doctorId) => {
        const cfg = edits[doctorId]
        if (!cfg) return
        setSavingId(doctorId)
        try {
            const res = await axios.put(
                `${backendUrl}/api/admin/payroll/doctor/${doctorId}/config`,
                {
                    monthlySalary: Number(cfg.monthlySalary),
                    platformCommissionPercent: Number(cfg.platformCommissionPercent)
                },
                { headers: { token: aToken } }
            )
            if (res.data.success) {
                toast.success('Salary & commission % updated')
                fetchPayroll()
            } else {
                toast.error(res.data.message)
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Unable to update config')
        } finally {
            setSavingId(null)
        }
    }

    const openPayModal = (doc) => {
        setPayingDoctor(doc)
        setPayForm({
            paidAmount: String(doc.monthlySalary || 0),
            paymentMethod: 'Bank Transfer / NEFT',
            transactionRef: '',
            notes: `Monthly salary for ${month}`
        })
    }

    const handleMarkPaid = async (e) => {
        e.preventDefault()
        if (!payingDoctor) return
        setSubmittingPay(true)
        try {
            const res = await axios.post(
                `${backendUrl}/api/admin/payroll/doctor/${payingDoctor.doctorId}/pay`,
                {
                    month,
                    paidAmount: Number(payForm.paidAmount),
                    paymentMethod: payForm.paymentMethod,
                    transactionRef: payForm.transactionRef,
                    notes: payForm.notes
                },
                { headers: { token: aToken } }
            )
            if (res.data.success) {
                toast.success(res.data.message || 'Salary marked as Paid')
                setPayingDoctor(null)
                fetchPayroll()
            } else {
                toast.error(res.data.message)
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Unable to mark salary paid')
        } finally {
            setSubmittingPay(false)
        }
    }

    const summary = data?.summary || {}
    const filteredDoctors = (data?.doctors || []).filter((d) => {
        if (statusFilter === 'paid' && d.payoutStatus !== 'Paid') return false
        if (statusFilter === 'pending' && d.payoutStatus !== 'Pending') return false
        if (searchTerm.trim()) {
            const q = searchTerm.trim().toLowerCase()
            return (
                String(d.name || '').toLowerCase().includes(q) ||
                String(d.speciality || '').toLowerCase().includes(q)
            )
        }
        return true
    })

    return (
        <div className='flex flex-col gap-5'>
            {/* Info Banner */}
            <div className='bg-purple-50 border border-purple-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3'>
                <div className='flex items-start gap-3'>
                    <div className='p-2 rounded-xl bg-purple-700 text-white shrink-0'>
                        <Wallet className='w-4 h-4' />
                    </div>
                    <div>
                        <p className='text-xs font-bold text-purple-950'>
                            Centralized Admin Payment & Monthly Doctor Salary Ledger
                        </p>
                        <p className='text-[11px] text-purple-800 mt-0.5'>
                            100% of online patient payments go directly to the <strong>Admin Razorpay Account</strong>.
                            Admin retains the configured commission % from each doctor&apos;s consultation fee and pays each doctor&apos;s fixed monthly salary here.
                        </p>
                    </div>
                </div>

                <div className='flex items-center gap-2 shrink-0'>
                    <input
                        type='month'
                        value={month}
                        onChange={(e) => setMonth(e.target.value)}
                        className='px-3 py-1.5 text-xs font-semibold border border-purple-300 rounded-xl bg-white text-gray-800'
                    />
                    <button
                        type='button'
                        onClick={fetchPayroll}
                        className='px-3 py-1.5 text-xs font-semibold bg-white border border-purple-300 rounded-xl hover:bg-purple-100 inline-flex items-center gap-1.5 text-purple-900 cursor-pointer'
                    >
                        <RefreshCw className='w-3.5 h-3.5' />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Summary KPI Cards */}
            <div className='grid grid-cols-2 lg:grid-cols-4 gap-4'>
                <div className='bg-white border border-gray-200 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-500 text-xs font-semibold'>
                        <span>Patient Payments (Admin)</span>
                        <IndianRupee className='w-4 h-4 text-purple-600' />
                    </div>
                    <p className='text-2xl font-bold text-gray-900 mt-1'>
                        {currencySymbol}{summary.totalPatientPaymentsCollected || 0}
                    </p>
                    <p className='text-[10px] text-gray-400 mt-0.5'>Collected in {month}</p>
                </div>

                <div className='bg-white border border-gray-200 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-gray-500 text-xs font-semibold'>
                        <span>Admin Platform Revenue</span>
                        <Percent className='w-4 h-4 text-blue-600' />
                    </div>
                    <p className='text-2xl font-bold text-blue-700 mt-1'>
                        {currencySymbol}{summary.totalPlatformRevenue ?? summary.totalAdminCommissionKept ?? 0}
                    </p>
                    <p className='text-[10px] text-gray-400 mt-0.5'>
                        Commission: {currencySymbol}{summary.totalAdminCommissionKept || 0} + Convenience: {currencySymbol}{summary.totalConvenienceFeesCollected || 0}
                    </p>
                </div>

                <div className='bg-white border border-emerald-200 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-emerald-700 text-xs font-semibold'>
                        <span>Salaries Paid ({summary.paidDoctorsCount || 0})</span>
                        <CheckCircle2 className='w-4 h-4 text-emerald-600' />
                    </div>
                    <p className='text-2xl font-bold text-emerald-700 mt-1'>
                        {currencySymbol}{summary.totalSalariesPaid || 0}
                    </p>
                    <p className='text-[10px] text-emerald-600 mt-0.5'>Settled for {month}</p>
                </div>

                <div className='bg-white border border-amber-200 rounded-2xl p-4 shadow-xs'>
                    <div className='flex items-center justify-between text-amber-700 text-xs font-semibold'>
                        <span>Salaries Pending ({summary.pendingDoctorsCount || 0})</span>
                        <Clock className='w-4 h-4 text-amber-600' />
                    </div>
                    <p className='text-2xl font-bold text-amber-700 mt-1'>
                        {currencySymbol}{summary.totalSalariesPending || 0}
                    </p>
                    <p className='text-[10px] text-amber-600 mt-0.5'>
                        Total monthly payroll: {currencySymbol}{summary.totalMonthlySalaries || 0}
                    </p>
                </div>
            </div>

            {/* Filters */}
            <div className='flex flex-wrap items-center justify-between gap-3 bg-white border border-gray-200 rounded-2xl p-3'>
                <div className='flex items-center gap-2'>
                    {[
                        { key: 'all', label: `All Doctors (${data?.doctors?.length || 0})` },
                        { key: 'pending', label: `Pending (${summary.pendingDoctorsCount || 0})` },
                        { key: 'paid', label: `Paid (${summary.paidDoctorsCount || 0})` }
                    ].map((f) => (
                        <button
                            key={f.key}
                            type='button'
                            onClick={() => setStatusFilter(f.key)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-xl cursor-pointer transition ${
                                statusFilter === f.key
                                    ? 'bg-purple-700 text-white'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>

                <input
                    type='text'
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder='Search doctor name or speciality...'
                    className='px-3 py-1.5 text-xs border border-gray-300 rounded-xl w-64'
                />
            </div>

            {/* Payroll Table */}
            <div className='bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden'>
                <div className='overflow-x-auto'>
                    <table className='w-full text-left text-xs'>
                        <thead className='bg-slate-50 border-b border-gray-200 text-gray-500 font-bold uppercase text-[10px]'>
                            <tr>
                                <th className='py-3 px-4'>Doctor</th>
                                <th className='py-3 px-4'>Shown Fee</th>
                                <th className='py-3 px-4'>Collected ({month})</th>
                                <th className='py-3 px-4'>Admin % & Share</th>
                                <th className='py-3 px-4'>Monthly Salary ({currencySymbol})</th>
                                <th className='py-3 px-4'>Salary Status</th>
                                <th className='py-3 px-4 text-right'>Actions</th>
                            </tr>
                        </thead>
                        <tbody className='divide-y divide-gray-100'>
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className='py-12 text-center text-gray-400'>
                                        Loading payroll ledger...
                                    </td>
                                </tr>
                            ) : filteredDoctors.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className='py-12 text-center text-gray-400'>
                                        No doctors match the current filter.
                                    </td>
                                </tr>
                            ) : (
                                filteredDoctors.map((doc) => {
                                    const editRow = edits[doc.doctorId] || {
                                        monthlySalary: doc.monthlySalary,
                                        platformCommissionPercent: doc.platformCommissionPercent
                                    }
                                    const isDirty =
                                        Number(editRow.monthlySalary) !== Number(doc.monthlySalary) ||
                                        Number(editRow.platformCommissionPercent) !== Number(doc.platformCommissionPercent)

                                    return (
                                        <tr key={doc.doctorId} className='hover:bg-slate-50/60'>
                                            <td className='py-3 px-4'>
                                                <p className='font-bold text-gray-900'>{doc.name}</p>
                                                <p className='text-[11px] text-gray-500'>{doc.speciality}</p>
                                            </td>
                                            <td className='py-3 px-4 font-semibold text-gray-800'>
                                                {currencySymbol}{doc.shownFee}
                                                <span className='block text-[10px] text-gray-400'>
                                                    Online: {currencySymbol}{doc.onlineFee}
                                                </span>
                                            </td>
                                            <td className='py-3 px-4'>
                                                <p className='font-bold text-gray-900'>
                                                    {currencySymbol}{doc.grossFeeCollected}
                                                </p>
                                                <span className='text-[10px] text-gray-500'>
                                                    {doc.totalConsultations} paid visits
                                                </span>
                                            </td>
                                            <td className='py-3 px-4'>
                                                <div className='flex items-center gap-1.5'>
                                                    <input
                                                        type='number'
                                                        min={0}
                                                        max={100}
                                                        value={editRow.platformCommissionPercent}
                                                        onChange={(e) =>
                                                            handleEditChange(
                                                                doc.doctorId,
                                                                'platformCommissionPercent',
                                                                e.target.value
                                                            )
                                                        }
                                                        className='w-14 px-2 py-1 border border-gray-300 rounded-lg text-xs font-semibold'
                                                    />
                                                    <span className='text-gray-500'>%</span>
                                                </div>
                                                <span className='text-[10px] text-blue-700 font-semibold block mt-0.5'>
                                                    Admin: {currencySymbol}{doc.adminCommissionAmount}
                                                </span>
                                            </td>
                                            <td className='py-3 px-4'>
                                                <input
                                                    type='number'
                                                    min={0}
                                                    value={editRow.monthlySalary}
                                                    onChange={(e) =>
                                                        handleEditChange(
                                                            doc.doctorId,
                                                            'monthlySalary',
                                                            e.target.value
                                                        )
                                                    }
                                                    className='w-24 px-2.5 py-1 border border-gray-300 rounded-lg text-xs font-bold text-gray-900'
                                                />
                                            </td>
                                            <td className='py-3 px-4'>
                                                {doc.payoutStatus === 'Paid' ? (
                                                    <div>
                                                        <span className='inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200'>
                                                            <CheckCircle2 className='w-3 h-3' />
                                                            Paid ({currencySymbol}{doc.paidAmount})
                                                        </span>
                                                        <p className='text-[10px] text-gray-500 mt-0.5'>
                                                            {doc.paymentMethod}
                                                            {doc.transactionRef ? ` • ${doc.transactionRef}` : ''}
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <span className='inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200'>
                                                        <Clock className='w-3 h-3' />
                                                        Pending
                                                    </span>
                                                )}
                                            </td>
                                            <td className='py-3 px-4 text-right'>
                                                <div className='inline-flex items-center gap-2'>
                                                    {isDirty && (
                                                        <button
                                                            type='button'
                                                            disabled={savingId === doc.doctorId}
                                                            onClick={() => handleSaveConfig(doc.doctorId)}
                                                            className='px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer'
                                                        >
                                                            <Save className='w-3 h-3' />
                                                            Save
                                                        </button>
                                                    )}
                                                    {doc.payoutStatus !== 'Paid' && (
                                                        <button
                                                            type='button'
                                                            onClick={() => openPayModal(doc)}
                                                            className='px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer'
                                                        >
                                                            <CreditCard className='w-3 h-3' />
                                                            Pay Salary
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Pay Salary Modal */}
            {payingDoctor && (
                <div className='fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4'>
                    <form
                        onSubmit={handleMarkPaid}
                        className='bg-white rounded-2xl max-w-md w-full p-5 shadow-xl border border-gray-200 flex flex-col gap-3.5'
                    >
                        <h3 className='text-base font-bold text-gray-900'>
                            Pay Monthly Salary — {payingDoctor.name}
                        </h3>
                        <p className='text-xs text-gray-500'>
                            Month: <strong>{month}</strong> • Fixed Salary: <strong>{currencySymbol}{payingDoctor.monthlySalary}</strong>
                        </p>

                        <div>
                            <label className='block text-xs font-semibold text-gray-700 mb-1'>
                                Amount Paid ({currencySymbol})
                            </label>
                            <input
                                type='number'
                                min={0}
                                required
                                value={payForm.paidAmount}
                                onChange={(e) => setPayForm((p) => ({ ...p, paidAmount: e.target.value }))}
                                className='w-full px-3 py-2 text-xs border border-gray-300 rounded-xl'
                            />
                        </div>

                        <div>
                            <label className='block text-xs font-semibold text-gray-700 mb-1'>
                                Payment Method
                            </label>
                            <select
                                value={payForm.paymentMethod}
                                onChange={(e) => setPayForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                                className='w-full px-3 py-2 text-xs border border-gray-300 rounded-xl'
                            >
                                <option value='Bank Transfer / NEFT'>Bank Transfer / NEFT</option>
                                <option value='UPI'>UPI</option>
                                <option value='IMPS'>IMPS</option>
                                <option value='Cheque'>Cheque</option>
                                <option value='Cash'>Cash</option>
                                <option value='Other'>Other</option>
                            </select>
                        </div>

                        <div>
                            <label className='block text-xs font-semibold text-gray-700 mb-1'>
                                Transaction / UTR Reference
                            </label>
                            <input
                                type='text'
                                value={payForm.transactionRef}
                                onChange={(e) => setPayForm((p) => ({ ...p, transactionRef: e.target.value }))}
                                placeholder='e.g. UTR123456789'
                                className='w-full px-3 py-2 text-xs border border-gray-300 rounded-xl'
                            />
                        </div>

                        <div>
                            <label className='block text-xs font-semibold text-gray-700 mb-1'>
                                Notes (optional)
                            </label>
                            <input
                                type='text'
                                value={payForm.notes}
                                onChange={(e) => setPayForm((p) => ({ ...p, notes: e.target.value }))}
                                className='w-full px-3 py-2 text-xs border border-gray-300 rounded-xl'
                            />
                        </div>

                        <div className='flex justify-end gap-2 pt-2'>
                            <button
                                type='button'
                                onClick={() => setPayingDoctor(null)}
                                className='px-4 py-2 text-xs font-semibold rounded-xl border border-gray-300 text-gray-700 hover:bg-gray-50 cursor-pointer'
                            >
                                Cancel
                            </button>
                            <button
                                type='submit'
                                disabled={submittingPay}
                                className='px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                            >
                                {submittingPay ? 'Recording...' : 'Confirm & Mark Paid'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    )
}

export default AdminDoctorPayroll
