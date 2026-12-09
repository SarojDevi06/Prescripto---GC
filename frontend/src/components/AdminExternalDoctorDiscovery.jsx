import React, { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import {
    RefreshCw,
    ShieldCheck,
    AlertCircle,
    CheckCircle2,
    X,
    Search,
    Globe,
    History,
    UserCheck
} from 'lucide-react'
import { INDIAN_STATES_AND_UTS } from '../utils/healthcareConstants'

const AdminExternalDoctorDiscovery = ({ backendUrl, aToken, onRefreshMainDoctors }) => {
    const [loading, setLoading] = useState(true)
    const [diagnostic, setDiagnostic] = useState(null)
    const [integrationStatus, setIntegrationStatus] = useState(null)
    const [externalDoctors, setExternalDoctors] = useState([])
    const [claims, setClaims] = useState([])
    const [syncLogs, setSyncLogs] = useState([])

    // Controlled sync form
    const [syncForm, setSyncForm] = useState({
        source: 'all',
        state: 'Punjab',
        city: '',
        district: '',
        pinCode: '',
        registrationNumber: '',
        hprId: '',
        name: ''
    })
    const [syncing, setSyncing] = useState(false)
    const [searchFilter, setSearchFilter] = useState('')
    const [subSection, setSubSection] = useState('discovered') // 'discovered' | 'claims' | 'logs'

    const loadAllData = useCallback(async () => {
        if (!aToken) return
        setLoading(true)
        try {
            const [diagRes, statusRes, extRes, claimsRes, logsRes] = await Promise.all([
                axios.get(`${backendUrl}/api/admin/doctors/diagnostic`, { headers: { token: aToken } }),
                axios.get(`${backendUrl}/api/admin/external-doctors/status`, { headers: { token: aToken } }),
                axios.get(`${backendUrl}/api/admin/external-doctors?search=${encodeURIComponent(searchFilter)}`, { headers: { token: aToken } }),
                axios.get(`${backendUrl}/api/admin/external-doctors/claims`, { headers: { token: aToken } }),
                axios.get(`${backendUrl}/api/admin/external-doctors/sync-logs`, { headers: { token: aToken } })
            ])
            if (diagRes.data?.success) setDiagnostic(diagRes.data.diagnostic)
            if (statusRes.data?.success) setIntegrationStatus(statusRes.data.integrationStatus)
            if (extRes.data?.success) setExternalDoctors(extRes.data.doctors || [])
            if (claimsRes.data?.success) setClaims(claimsRes.data.claims || [])
            if (logsRes.data?.success) setSyncLogs(logsRes.data.logs || [])
        } catch (error) {
            console.error('External discovery load error:', error)
            toast.error('Failed to load external doctor discovery data')
        } finally {
            setLoading(false)
        }
    }, [backendUrl, aToken, searchFilter])

    useEffect(() => {
        loadAllData()
    }, [loadAllData])

    const handleRunSync = async (e) => {
        e.preventDefault()
        setSyncing(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/external-doctors/sync`,
                syncForm,
                { headers: { token: aToken } }
            )
            if (data.status === 'credentials_required') {
                toast.warn(data.errors?.[0]?.message || 'External API credentials are required for this source.')
            } else if (data.success) {
                toast.success(`Sync finished: ${data.createdCount} added, ${data.updatedCount} updated, ${data.duplicateSkippedCount} duplicates skipped`)
            } else {
                toast.error(data.errors?.[0]?.message || 'Sync encountered errors')
            }
            loadAllData()
        } catch (error) {
            toast.error(error.response?.data?.message || 'Unable to run external sync')
        } finally {
            setSyncing(false)
        }
    }

    const handleNmcVerify = async (doc, manualDecision = null) => {
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/external-doctors/${doc._id}/verify-nmc`,
                manualDecision ? { manualDecision } : {},
                { headers: { token: aToken } }
            )
            if (data.success) {
                if (data.nmcResult && !data.nmcResult.automatedVerified) {
                    toast.info(data.nmcResult.message)
                } else {
                    toast.success(data.message || 'NMC verification updated')
                }
                loadAllData()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'NMC verification failed')
        }
    }

    const handleResolveConflict = async (doc, resolution) => {
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/admin/external-doctors/${doc._id}/resolve-conflict`,
                { resolution },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success(data.message)
                loadAllData()
                onRefreshMainDoctors?.()
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to resolve conflict')
        }
    }

    const handleReviewClaim = async (claimId, decision) => {
        try {
            const { data } = await axios.put(
                `${backendUrl}/api/admin/external-doctors/claims/${claimId}/review`,
                { decision },
                { headers: { token: aToken } }
            )
            if (data.success) {
                toast.success(data.message)
                loadAllData()
                onRefreshMainDoctors?.()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Unable to review claim')
        }
    }

    if (loading && !diagnostic) {
        return (
            <div className='py-16 text-center text-gray-400 text-xs'>
                <div className='w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3'></div>
                Loading External Doctor Discovery &amp; Diagnostic...
            </div>
        )
    }

    return (
        <div className='flex flex-col gap-6'>
            {/* 1. Comprehensive Doctor Source Diagnostic */}
            {diagnostic && (
                <div className='grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3'>
                    {[
                        { label: 'Total Doctors', val: diagnostic.totalDoctors, color: 'text-gray-900' },
                        { label: 'Seeded', val: diagnostic.totalSeededDoctors, color: 'text-indigo-700' },
                        { label: 'Admin-Added', val: diagnostic.totalAdminAddedDoctors, color: 'text-purple-700' },
                        { label: 'Self-Registered', val: diagnostic.totalSelfRegisteredDoctors, color: 'text-blue-700' },
                        { label: 'External Discovered', val: diagnostic.totalExternalDiscoveredDoctors, color: 'text-amber-700' },
                        { label: 'Verified', val: diagnostic.totalProfessionallyVerifiedDoctors, color: 'text-emerald-700' },
                        { label: 'Bookable', val: diagnostic.totalApprovedBookableDoctors, color: 'text-emerald-600' },
                        { label: 'Online Video', val: diagnostic.totalOnlineConsultationDoctors, color: 'text-cyan-700' }
                    ].map((card) => (
                        <div key={card.label} className='bg-white p-3.5 rounded-2xl border border-gray-200/90 shadow-2xs'>
                            <span className='text-[10px] font-bold text-gray-500 uppercase block'>{card.label}</span>
                            <span className={`text-xl font-black mt-1 block ${card.color}`}>{card.val ?? 0}</span>
                        </div>
                    ))}
                </div>
            )}

            {/* 2. External Registry API Status Cards */}
            {integrationStatus && (
                <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
                    {[integrationStatus.abdmHpr, integrationStatus.nmcNmr, integrationStatus.osmHealthcare].map((api, idx) => (
                        <div key={idx} className='bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs flex flex-col justify-between gap-2'>
                            <div className='flex items-center justify-between gap-2'>
                                <span className='font-bold text-xs text-gray-900'>{api?.provider}</span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    api?.configured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                }`}>
                                    {api?.configured ? 'Configured' : 'Credentials Required'}
                                </span>
                            </div>
                            <p className='text-[11px] text-gray-600 leading-relaxed'>
                                {api?.message || api?.note}
                            </p>
                        </div>
                    ))}
                </div>
            )}

            {/* 3. Controlled External Registry Sync Form */}
            <form onSubmit={handleRunSync} className='bg-white p-5 rounded-2xl border border-gray-200/90 shadow-xs flex flex-col gap-3'>
                <div className='flex items-center justify-between'>
                    <div className='flex items-center gap-2'>
                        <Globe className='w-4 h-4 text-purple-700' />
                        <h3 className='font-bold text-sm text-gray-900'>Search &amp; Sync External Doctor Registries</h3>
                    </div>
                    <button
                        type='submit'
                        disabled={syncing}
                        className='bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold px-4 py-2 rounded-xl inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer'
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                        <span>{syncing ? 'Syncing...' : 'Sync External Profiles'}</span>
                    </button>
                </div>

                <div className='grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs'>
                    <select
                        value={syncForm.source}
                        onChange={(e) => setSyncForm({ ...syncForm, source: e.target.value })}
                        className='border border-gray-300 rounded-xl px-3 py-2 outline-none'
                    >
                        <option value='all'>All Sources (ABDM + OSM)</option>
                        <option value='abdm_hpr'>ABDM HPR Only</option>
                        <option value='osm'>OpenStreetMap Practitioners</option>
                    </select>
                    <select
                        value={syncForm.state}
                        onChange={(e) => setSyncForm({ ...syncForm, state: e.target.value })}
                        className='border border-gray-300 rounded-xl px-3 py-2 outline-none'
                    >
                        <option value=''>Select State</option>
                        {INDIAN_STATES_AND_UTS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <input
                        type='text'
                        placeholder='City (e.g. Ludhiana)'
                        value={syncForm.city}
                        onChange={(e) => setSyncForm({ ...syncForm, city: e.target.value })}
                        className='border border-gray-300 rounded-xl px-3 py-2 outline-none'
                    />
                    <input
                        type='text'
                        placeholder='PIN Code'
                        value={syncForm.pinCode}
                        onChange={(e) => setSyncForm({ ...syncForm, pinCode: e.target.value })}
                        className='border border-gray-300 rounded-xl px-3 py-2 outline-none'
                    />
                    <input
                        type='text'
                        placeholder='Reg. Number (ABDM)'
                        value={syncForm.registrationNumber}
                        onChange={(e) => setSyncForm({ ...syncForm, registrationNumber: e.target.value })}
                        className='border border-gray-300 rounded-xl px-3 py-2 outline-none'
                    />
                    <input
                        type='text'
                        placeholder='HPR ID (e.g. name@hpr.abdm)'
                        value={syncForm.hprId}
                        onChange={(e) => setSyncForm({ ...syncForm, hprId: e.target.value })}
                        className='border border-gray-300 rounded-xl px-3 py-2 outline-none'
                    />
                </div>
            </form>

            {/* 4. Sub-navigation: Discovered Profiles | Claims & Invitations | Sync Logs */}
            <div className='flex items-center gap-2'>
                <button
                    type='button'
                    onClick={() => setSubSection('discovered')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold ${subSection === 'discovered' ? 'bg-purple-700 text-white' : 'bg-gray-100 text-gray-700'}`}
                >
                    Discovered Profiles ({externalDoctors.length})
                </button>
                <button
                    type='button'
                    onClick={() => setSubSection('claims')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold ${subSection === 'claims' ? 'bg-purple-700 text-white' : 'bg-gray-100 text-gray-700'}`}
                >
                    Claims &amp; Invitations ({claims.length})
                </button>
                <button
                    type='button'
                    onClick={() => setSubSection('logs')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold ${subSection === 'logs' ? 'bg-purple-700 text-white' : 'bg-gray-100 text-gray-700'}`}
                >
                    Sync History ({syncLogs.length})
                </button>
            </div>

            {subSection === 'discovered' && (
                <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                    <div className='p-4 border-b border-gray-100 flex items-center justify-between gap-3'>
                        <h4 className='font-bold text-sm text-gray-900'>Externally Discovered Doctor Profiles</h4>
                        <div className='relative w-64'>
                            <Search className='w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5' />
                            <input
                                type='text'
                                placeholder='Search external profiles...'
                                value={searchFilter}
                                onChange={(e) => setSearchFilter(e.target.value)}
                                className='w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-xl text-xs outline-none'
                            />
                        </div>
                    </div>
                    <div className='overflow-x-auto'>
                        <table className='w-full text-left text-xs'>
                            <thead className='bg-gray-50 text-gray-600 font-bold'>
                                <tr>
                                    <th className='py-2.5 px-3.5'>Doctor</th>
                                    <th className='py-2.5 px-3.5'>Source</th>
                                    <th className='py-2.5 px-3.5'>Reg / HPR ID</th>
                                    <th className='py-2.5 px-3.5'>Verification</th>
                                    <th className='py-2.5 px-3.5'>Claim / Conflict</th>
                                    <th className='py-2.5 px-3.5 text-right'>Actions</th>
                                </tr>
                            </thead>
                            <tbody className='divide-y divide-gray-100'>
                                {externalDoctors.length === 0 ? (
                                    <tr><td colSpan={6} className='py-10 text-center text-gray-400'>No externally discovered profiles yet. Use the Sync form above.</td></tr>
                                ) : externalDoctors.map(doc => (
                                    <tr key={doc._id} className='hover:bg-gray-50/70'>
                                        <td className='py-2.5 px-3.5'>
                                            <div className='font-bold text-gray-900'>{doc.name}</div>
                                            <div className='text-[10px] text-gray-500'>{doc.speciality} • {[doc.city, doc.state].filter(Boolean).join(', ') || 'Location N/A'}</div>
                                        </td>
                                        <td className='py-2.5 px-3.5 text-[11px] font-medium text-gray-700'>{doc.externalRegistrySource || doc.source}</td>
                                        <td className='py-2.5 px-3.5 font-mono text-[11px]'>{doc.registrationNumber || doc.hprId || 'N/A'}</td>
                                        <td className='py-2.5 px-3.5'>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                            }`}>
                                                {doc.verificationStatus}
                                            </span>
                                        </td>
                                        <td className='py-2.5 px-3.5'>
                                            <span className='px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700'>
                                                {doc.claimStatus || 'unclaimed'}
                                            </span>
                                            {doc.conflictFlag && (
                                                <span className='ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800'>
                                                    Conflict
                                                </span>
                                            )}
                                        </td>
                                        <td className='py-2.5 px-3.5 text-right'>
                                            <div className='flex items-center justify-end gap-1.5'>
                                                <button
                                                    type='button'
                                                    onClick={() => handleNmcVerify(doc, 'Verified')}
                                                    className='px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold'
                                                >
                                                    Mark NMC Verified
                                                </button>
                                                {doc.conflictFlag && (
                                                    <button
                                                        type='button'
                                                        onClick={() => handleResolveConflict(doc, 'keep_local')}
                                                        className='px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold'
                                                    >
                                                        Keep Local
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {subSection === 'claims' && (
                <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                    <table className='w-full text-left text-xs'>
                        <thead className='bg-gray-50 text-gray-600 font-bold'>
                            <tr>
                                <th className='py-2.5 px-3.5'>Type</th>
                                <th className='py-2.5 px-3.5'>Doctor Profile</th>
                                <th className='py-2.5 px-3.5'>Submitted Details &amp; Consents</th>
                                <th className='py-2.5 px-3.5'>Status</th>
                                <th className='py-2.5 px-3.5 text-right'>Review</th>
                            </tr>
                        </thead>
                        <tbody className='divide-y divide-gray-100'>
                            {claims.length === 0 ? (
                                <tr><td colSpan={5} className='py-10 text-center text-gray-400'>No claims or invitations recorded yet.</td></tr>
                            ) : claims.map(c => (
                                <tr key={c._id}>
                                    <td className='py-2.5 px-3.5 font-bold uppercase text-[10px]'>{c.type}</td>
                                    <td className='py-2.5 px-3.5'>
                                        <div className='font-bold'>{c.doctorId?.name || 'Doctor'}</div>
                                        <div className='text-[10px] text-gray-500'>{c.doctorId?.externalRegistrySource}</div>
                                    </td>
                                    <td className='py-2.5 px-3.5 text-[11px]'>
                                        {c.type === 'claim' ? (
                                            <div>
                                                <div>{c.submittedEmail} • Reg: {c.submittedRegistrationNumber}</div>
                                                <div className='text-emerald-700 font-semibold'>
                                                    Consents: Display={String(c.consentDisplayProfile)}, Booking={String(c.consentAcceptAppointments)}, Terms={String(c.termsAccepted)}
                                                </div>
                                            </div>
                                        ) : (
                                            <span>Requested by {c.requestedByUserId?.name || c.requestedByRole}</span>
                                        )}
                                    </td>
                                    <td className='py-2.5 px-3.5 font-bold'>{c.status}</td>
                                    <td className='py-2.5 px-3.5 text-right'>
                                        {c.status === 'pending' && c.type === 'claim' && (
                                            <div className='flex items-center justify-end gap-1.5'>
                                                <button
                                                    type='button'
                                                    onClick={() => handleReviewClaim(c._id, 'approved')}
                                                    className='px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold'
                                                >
                                                    Approve Claim
                                                </button>
                                                <button
                                                    type='button'
                                                    onClick={() => handleReviewClaim(c._id, 'rejected')}
                                                    className='px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-bold'
                                                >
                                                    Reject
                                                </button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {subSection === 'logs' && (
                <div className='bg-white rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden'>
                    <table className='w-full text-left text-xs'>
                        <thead className='bg-gray-50 text-gray-600 font-bold'>
                            <tr>
                                <th className='py-2.5 px-3.5'>Date</th>
                                <th className='py-2.5 px-3.5'>Source</th>
                                <th className='py-2.5 px-3.5'>Status</th>
                                <th className='py-2.5 px-3.5'>Counts</th>
                                <th className='py-2.5 px-3.5'>Details</th>
                            </tr>
                        </thead>
                        <tbody className='divide-y divide-gray-100'>
                            {syncLogs.length === 0 ? (
                                <tr><td colSpan={5} className='py-10 text-center text-gray-400'>No sync logs yet.</td></tr>
                            ) : syncLogs.map(log => (
                                <tr key={log._id}>
                                    <td className='py-2.5 px-3.5 text-[11px]'>{new Date(log.createdAt).toLocaleString()}</td>
                                    <td className='py-2.5 px-3.5 font-bold'>{log.source}</td>
                                    <td className='py-2.5 px-3.5'>{log.status}</td>
                                    <td className='py-2.5 px-3.5 text-[11px]'>
                                        Fetched: {log.fetchedCount} • Created: {log.createdCount} • Dup: {log.duplicateSkippedCount} • Conflicts: {log.conflictCount}
                                    </td>
                                    <td className='py-2.5 px-3.5 text-[11px] text-rose-700'>{log.errorMessage || 'OK'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}

export default AdminExternalDoctorDiscovery
