import React, { useContext, useEffect, useRef, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../context/AppContext'
import {
    Mic,
    MicOff,
    Video as VideoIcon,
    VideoOff,
    PhoneOff,
    ShieldCheck,
    Clock,
    User,
    FileText,
    CheckCircle2,
    AlertCircle,
    ArrowLeft
} from 'lucide-react'

const RTC_CONFIG = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' }
    ]
}

const VideoConsultation = () => {
    const { appointmentId } = useParams()
    const navigate = useNavigate()
    const { backendUrl, token, dToken } = useContext(AppContext)

    // Either doctor token or patient token
    const activeToken = dToken || token

    const [loading, setLoading] = useState(true)
    const [accessError, setAccessError] = useState('')
    const [roomData, setRoomData] = useState(null)
    const [callEnded, setCallEnded] = useState(false)

    // Media states
    const [isMuted, setIsMuted] = useState(false)
    const [isVideoOff, setIsVideoOff] = useState(false)
    const [connectionStatus, setConnectionStatus] = useState('Initializing...')
    const [callDuration, setCallDuration] = useState(0)

    // Doctor presence, grace period & no-show timeout states
    const [doctorJoined, setDoctorJoined] = useState(false)
    const [doctorNoShow, setDoctorNoShow] = useState(false)
    const [isPaymentRequired, setIsPaymentRequired] = useState(false)
    const [refundRequested, setRefundRequested] = useState(false)
    const [patientWaitSeconds, setPatientWaitSeconds] = useState(0)

    // Doctor prescription modal inside call
    const [showPrescriptionModal, setShowPrescriptionModal] = useState(false)
    const [prescriptionForm, setPrescriptionForm] = useState({
        diagnosis: '',
        medicines: [{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }],
        testsRecommended: '',
        advice: '',
        safetyNotes: ''
    })
    const [savingPrescription, setSavingPrescription] = useState(false)

    const localVideoRef = useRef(null)
    const remoteVideoRef = useRef(null)
    const localStreamRef = useRef(null)
    const peerConnectionRef = useRef(null)
    const lastSignalTimestampRef = useRef(0)
    const pollingIntervalRef = useRef(null)
    const presenceIntervalRef = useRef(null)

    // Format timer
    const formatTime = (secs) => {
        const m = Math.floor(secs / 60)
        const s = secs % 60
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    }

    // Auto-escalate doctor no-show to Admin
    const handleDoctorNoShowAutoEscalate = useCallback(async () => {
        setDoctorNoShow(true)
        setConnectionStatus('Doctor Has Not Joined')
        try {
            await axios.post(
                `${backendUrl}/api/appointment/doctor-no-show-escalate`,
                {
                    appointmentId,
                    reason: 'Doctor did not join online consultation room within grace period.'
                },
                { headers: { token: activeToken } }
            )
        } catch (err) {
            console.error('Doctor no-show escalation error:', err)
        }
    }, [activeToken, appointmentId, backendUrl])

    // Patient requests refund on doctor no-show
    const handleRequestRefund = async () => {
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/appointment/report-issue`,
                {
                    appointmentId,
                    issueType: 'doctor_unavailable',
                    comment: 'Patient requested refund after doctor did not join scheduled consultation within grace period.'
                },
                { headers: { token: activeToken } }
            )
            if (data.success) {
                setRefundRequested(true)
                toast.success('Refund request submitted to Admin!')
            } else {
                toast.error(data.message)
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit refund request')
        }
    }

    // 1. Verify Access
    const verifyRoomAccess = useCallback(async () => {
        if (!activeToken) {
            setAccessError('Authentication required to join consultation.')
            setLoading(false)
            return
        }

        try {
            const { data } = await axios.get(
                `${backendUrl}/api/appointment/video/access/${appointmentId}`,
                { headers: { token: activeToken } }
            )

            if (data.success) {
                setRoomData(data)
                if (data.doctorJoined) {
                    setDoctorJoined(true)
                }
                if (data.doctorGracePeriodExpired && !data.doctorJoined && data.role === 'patient') {
                    handleDoctorNoShowAutoEscalate()
                }
                setLoading(false)
            } else {
                setAccessError(data.message || 'Access denied.')
                setLoading(false)
            }
        } catch (error) {
            console.error('Error verifying video room access:', error)
            if (error.response?.status === 402 || error.response?.data?.paymentRequired) {
                setIsPaymentRequired(true)
            }
            setAccessError(
                error.response?.data?.message || 'Unable to connect to consultation room.'
            )
            setLoading(false)
        }
    }, [activeToken, appointmentId, backendUrl, handleDoctorNoShowAutoEscalate])

    useEffect(() => {
        verifyRoomAccess()
    }, [verifyRoomAccess])

    // Call duration timer & Patient wait timer
    useEffect(() => {
        if (!roomData || callEnded || doctorNoShow) return

        const timer = setInterval(() => {
            setCallDuration((prev) => prev + 1)

            // If patient is waiting and doctor hasn't joined, count waiting time
            if (roomData.role === 'patient' && !doctorJoined) {
                setPatientWaitSeconds((prev) => {
                    // If waiting for 300s (5 minutes), trigger doctor no-show escalation
                    if (prev >= 300) {
                        handleDoctorNoShowAutoEscalate()
                        return prev
                    }
                    return prev + 1
                })
            }
        }, 1000)

        return () => clearInterval(timer)
    }, [roomData, callEnded, doctorNoShow, doctorJoined, handleDoctorNoShowAutoEscalate])

    // Periodic presence polling to detect doctor arrival or grace period expiration
    useEffect(() => {
        if (!roomData || callEnded || doctorNoShow || roomData.role !== 'patient' || doctorJoined) return

        const checkPresence = async () => {
            try {
                const { data } = await axios.get(
                    `${backendUrl}/api/appointment/video/access/${appointmentId}`,
                    { headers: { token: activeToken } }
                )
                if (data.success) {
                    if (data.doctorJoined) {
                        setDoctorJoined(true)
                        setConnectionStatus('Doctor is in the room. Establishing P2P video...')
                    } else if (data.doctorGracePeriodExpired) {
                        handleDoctorNoShowAutoEscalate()
                    }
                }
            } catch (err) {
                // ignore transient polling errors
            }
        }

        presenceIntervalRef.current = setInterval(checkPresence, 4000)
        return () => {
            if (presenceIntervalRef.current) clearInterval(presenceIntervalRef.current)
        }
    }, [roomData, callEnded, doctorNoShow, doctorJoined, activeToken, appointmentId, backendUrl, handleDoctorNoShowAutoEscalate])

    // Send WebRTC Signal to server
    const sendSignal = useCallback(async (signal) => {
        try {
            await axios.post(
                `${backendUrl}/api/appointment/video/signal/${appointmentId}`,
                { signal },
                { headers: { token: activeToken } }
            )
        } catch (err) {
            console.error('Failed to send signal:', err)
        }
    }, [activeToken, appointmentId, backendUrl])

    // Initialize WebRTC and Local Media
    useEffect(() => {
        if (!roomData || callEnded) return

        let pc = null

        const startCall = async () => {
            try {
                // Initialize PeerConnection
                pc = new RTCPeerConnection(RTC_CONFIG)
                peerConnectionRef.current = pc

                pc.onconnectionstatechange = () => {
                    if (pc.connectionState === 'connected') {
                        setConnectionStatus('Encrypted P2P Connected')
                    } else if (pc.connectionState === 'connecting') {
                        setConnectionStatus('Connecting to peer...')
                    } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
                        setConnectionStatus('Reconnecting...')
                    }
                }

                pc.onicecandidate = (event) => {
                    if (event.candidate) {
                        sendSignal({ type: 'candidate', candidate: event.candidate })
                    }
                }

                pc.ontrack = (event) => {
                    if (remoteVideoRef.current && event.streams[0]) {
                        remoteVideoRef.current.srcObject = event.streams[0]
                        setConnectionStatus('Live Consultation Active')
                    }
                }

                // Acquire Camera & Microphone
                try {
                    const stream = await navigator.mediaDevices.getUserMedia({
                        video: true,
                        audio: true
                    })
                    localStreamRef.current = stream
                    if (localVideoRef.current) {
                        localVideoRef.current.srcObject = stream
                    }
                    stream.getTracks().forEach((track) => pc.addTrack(track, stream))
                } catch (mediaErr) {
                    console.warn('Camera/Microphone access not available:', mediaErr)
                    setConnectionStatus('Waiting for participant (Audio/Video Simulated Mode)')
                }

                // If Role is Doctor, Doctor initiates the WebRTC offer
                if (roomData.role === 'doctor') {
                    const offer = await pc.createOffer()
                    await pc.setLocalDescription(offer)
                    await sendSignal({ type: 'offer', sdp: offer.sdp })
                    setConnectionStatus('Waiting for patient to join...')
                } else {
                    setConnectionStatus('Connecting to doctor...')
                }

                // Start signaling polling
                pollingIntervalRef.current = setInterval(async () => {
                    try {
                        const { data } = await axios.get(
                            `${backendUrl}/api/appointment/video/signal/${appointmentId}?since=${lastSignalTimestampRef.current}`,
                            { headers: { token: activeToken } }
                        )

                        if (data.success && Array.isArray(data.signals) && data.signals.length > 0) {
                            lastSignalTimestampRef.current = data.latestTimestamp || Date.now()

                            for (const sigItem of data.signals) {
                                const sig = sigItem.signal
                                if (!sig || !peerConnectionRef.current) continue

                                if (sig.type === 'offer' && roomData.role !== 'doctor') {
                                    await peerConnectionRef.current.setRemoteDescription(
                                        new RTCSessionDescription({ type: 'offer', sdp: sig.sdp })
                                    )
                                    const answer = await peerConnectionRef.current.createAnswer()
                                    await peerConnectionRef.current.setLocalDescription(answer)
                                    await sendSignal({ type: 'answer', sdp: answer.sdp })
                                    setConnectionStatus('Live Consultation Active')
                                } else if (sig.type === 'answer' && roomData.role === 'doctor') {
                                    if (peerConnectionRef.current.signalingState !== 'stable') {
                                        await peerConnectionRef.current.setRemoteDescription(
                                            new RTCSessionDescription({ type: 'answer', sdp: sig.sdp })
                                        )
                                        setConnectionStatus('Live Consultation Active')
                                    }
                                } else if (sig.type === 'candidate' && sig.candidate) {
                                    try {
                                        await peerConnectionRef.current.addIceCandidate(
                                            new RTCIceCandidate(sig.candidate)
                                        )
                                    } catch (e) {
                                        console.warn('Error adding ICE candidate:', e)
                                    }
                                }
                            }
                        }
                    } catch (pollErr) {
                        console.error('Signaling poll error:', pollErr)
                    }
                }, 2000)
            } catch (err) {
                console.error('Error starting video call:', err)
                setConnectionStatus('Room Ready (Waiting for Peer)')
            }
        }

        startCall()

        return () => {
            if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current)
            if (localStreamRef.current) {
                localStreamRef.current.getTracks().forEach((track) => track.stop())
            }
            if (peerConnectionRef.current) {
                peerConnectionRef.current.close()
            }
        }
    }, [roomData, callEnded, sendSignal, activeToken, appointmentId, backendUrl])

    // Toggle Mute
    const toggleMute = () => {
        if (localStreamRef.current) {
            const audioTrack = localStreamRef.current.getAudioTracks()[0]
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled
                setIsMuted(!audioTrack.enabled)
            }
        } else {
            setIsMuted((prev) => !prev)
        }
    }

    // Toggle Video
    const toggleVideo = () => {
        if (localStreamRef.current) {
            const videoTrack = localStreamRef.current.getVideoTracks()[0]
            if (videoTrack) {
                videoTrack.enabled = !videoTrack.enabled
                setIsVideoOff(!videoTrack.enabled)
            }
        } else {
            setIsVideoOff((prev) => !prev)
        }
    }

    // End Call Handler
    const handleEndCall = async () => {
        try {
            if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current)
            if (localStreamRef.current) {
                localStreamRef.current.getTracks().forEach((t) => t.stop())
            }
            if (peerConnectionRef.current) {
                peerConnectionRef.current.close()
            }

            await axios.post(
                `${backendUrl}/api/appointment/video/end/${appointmentId}`,
                {},
                { headers: { token: activeToken } }
            )

            setCallEnded(true)
            toast.info('Video consultation ended.')
        } catch (error) {
            console.error('Error ending call:', error)
            setCallEnded(true)
        }
    }

    // Doctor Adds Medicine to Prescription Form
    const handleAddMedicine = () => {
        setPrescriptionForm((prev) => ({
            ...prev,
            medicines: [
                ...prev.medicines,
                { name: '', dosage: '', frequency: '', duration: '', instructions: '' }
            ]
        }))
    }

    const handleMedicineChange = (index, field, value) => {
        setPrescriptionForm((prev) => {
            const copy = [...prev.medicines]
            copy[index] = { ...copy[index], [field]: value }
            return { ...prev, medicines: copy }
        })
    }

    // Doctor Submits Prescription
    const handleSavePrescription = async (e) => {
        e.preventDefault()
        setSavingPrescription(true)
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/doctor/appointments/${appointmentId}/prescription`,
                {
                    diagnosis: prescriptionForm.diagnosis,
                    medicines: prescriptionForm.medicines.filter((m) => m.name.trim()),
                    testsRecommended: prescriptionForm.testsRecommended
                        ? prescriptionForm.testsRecommended.split(',').map((t) => t.trim())
                        : [],
                    advice: prescriptionForm.advice,
                    safetyNotes: prescriptionForm.safetyNotes
                },
                { headers: { token: dToken } }
            )

            if (data.success) {
                toast.success('Digital prescription issued and sent to patient!')
                setShowPrescriptionModal(false)
            } else {
                toast.error(data.message || 'Failed to issue prescription')
            }
        } catch (error) {
            console.error('Prescription issue error:', error)
            toast.error(error.response?.data?.message || 'Failed to issue prescription')
        } finally {
            setSavingPrescription(false)
        }
    }

    // Handle Return Navigation
    const handleReturn = () => {
        if (roomData?.role === 'doctor') {
            navigate('/doctor/appointments')
        } else {
            navigate('/my-appointments')
        }
    }

    if (loading) {
        return (
            <div className='min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white p-4'>
                <div className='w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4'></div>
                <h2 className='text-lg font-semibold'>Connecting to Secure Video Room...</h2>
                <p className='text-xs text-gray-400 mt-1'>Verifying authorization and end-to-end encryption</p>
            </div>
        )
    }

    if (accessError) {
        return (
            <div className='min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-center'>
                <div className='bg-slate-800 border border-slate-700 max-w-md w-full rounded-3xl p-8 text-white shadow-xl'>
                    <AlertCircle className={`w-12 h-12 ${isPaymentRequired ? 'text-amber-500' : 'text-rose-500'} mx-auto mb-4`} />
                    <h2 className='text-xl font-bold mb-2'>
                        {isPaymentRequired ? 'Consultation Fee Payment Required' : 'Consultation Unavailable'}
                    </h2>
                    <p className='text-xs text-gray-300 mb-6 leading-relaxed'>{accessError}</p>
                    <div className='flex flex-col gap-2.5'>
                        {isPaymentRequired && (
                            <button
                                onClick={() => navigate('/my-appointments')}
                                className='w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-3 px-4 rounded-xl transition shadow-md'
                            >
                                Complete Payment on My Appointments
                            </button>
                        )}
                        <button
                            onClick={() => navigate('/my-appointments')}
                            className='w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 px-4 rounded-xl transition'
                        >
                            Return to My Appointments
                        </button>
                        <button
                            onClick={() => navigate('/')}
                            className='text-xs text-gray-400 hover:text-white py-1 transition'
                        >
                            Return to Homepage
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    if (doctorNoShow) {
        return (
            <div className='min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-center text-white'>
                <div className='bg-slate-900 border border-amber-500/50 max-w-lg w-full rounded-3xl p-8 shadow-2xl relative'>
                    <div className='w-16 h-16 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-4 border border-amber-500/30'>
                        <Clock className='w-8 h-8 animate-pulse' />
                    </div>
                    <span className='px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30'>
                        Grace Period Expired • Escalated to Admin
                    </span>
                    <h2 className='text-2xl font-bold mt-3 mb-2 text-white'>Doctor Has Not Joined</h2>
                    <p className='text-xs text-slate-300 mb-6 leading-relaxed'>
                        Dr. {roomData?.doctor?.name || 'Your doctor'} was scheduled for this online consultation ({roomData?.appointmentDate} at {roomData?.appointmentTime}), but did not join the video room within the grace period. We apologize for the inconvenience.
                    </p>

                    <div className='p-4 bg-slate-800/80 rounded-2xl border border-slate-700 text-left text-xs text-slate-300 mb-6'>
                        <div className='flex items-center justify-between font-bold text-amber-400 mb-1'>
                            <span>Administrative Support Ticket Created</span>
                            <span className='text-[10px] bg-amber-400/20 px-2 py-0.5 rounded'>Auto-Flagged</span>
                        </div>
                        <p className='text-[11px] text-slate-400 leading-relaxed'>
                            Our clinical administration team has been automatically alerted of this absence and will review this consultation. You may reschedule your slot or request a full refund immediately below.
                        </p>
                    </div>

                    <div className='flex flex-col gap-3'>
                        <button
                            type='button'
                            onClick={() => navigate('/my-appointments')}
                            className='w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-3 px-4 rounded-xl transition shadow-md'
                        >
                            Reschedule Consultation
                        </button>
                        <button
                            type='button'
                            onClick={handleRequestRefund}
                            disabled={refundRequested}
                            className={`w-full py-3 px-4 rounded-xl text-xs font-semibold transition ${
                                refundRequested
                                    ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-700'
                                    : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700'
                            }`}
                        >
                            {refundRequested ? '✓ Refund Request Logged with Admin' : 'Request Full Refund'}
                        </button>
                        <button
                            type='button'
                            onClick={() => navigate('/my-appointments')}
                            className='text-xs text-slate-400 hover:text-white py-1 transition'
                        >
                            Return to My Appointments
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    if (callEnded) {
        return (
            <div className='min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-center text-white'>
                <div className='bg-slate-900 border border-slate-800 max-w-md w-full rounded-3xl p-8 shadow-2xl'>
                    <CheckCircle2 className='w-14 h-14 text-emerald-500 mx-auto mb-4' />
                    <h2 className='text-2xl font-bold mb-1'>Consultation Ended</h2>
                    <p className='text-xs text-gray-400 mb-6'>
                        Total Call Duration: <span className='font-mono font-bold text-white'>{formatTime(callDuration)}</span>
                    </p>
                    <p className='text-xs text-gray-300 mb-6 leading-relaxed'>
                        Thank you for using Prescripto Telehealth. Any prescriptions issued by your doctor are now available on your dashboard.
                    </p>
                    <button
                        onClick={handleReturn}
                        className='w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-3 rounded-full transition shadow-md'
                    >
                        Go to Dashboard
                    </button>
                </div>
            </div>
        )
    }

    const otherPerson =
        roomData.role === 'doctor'
            ? { name: roomData.patient?.name || 'Patient', role: 'Patient' }
            : { name: `Dr. ${roomData.doctor?.name}`, role: roomData.doctor?.speciality || 'Specialist' }

    return (
        <div className='min-h-screen bg-slate-950 text-white flex flex-col justify-between select-none relative overflow-hidden'>
            {/* Top Navigation Bar */}
            <div className='px-6 py-4 bg-slate-900/80 backdrop-blur-md border-b border-slate-800/80 flex items-center justify-between z-20'>
                <div className='flex items-center gap-3'>
                    <button
                        onClick={handleReturn}
                        className='p-2 hover:bg-slate-800 rounded-xl transition text-gray-400 hover:text-white'
                        title='Back to Dashboard'
                    >
                        <ArrowLeft className='w-4 h-4' />
                    </button>
                    <div>
                        <div className='flex items-center gap-2'>
                            <h1 className='text-sm sm:text-base font-bold'>{otherPerson.name}</h1>
                            <span className='text-[10px] uppercase font-bold bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full'>
                                {otherPerson.role}
                            </span>
                        </div>
                        <div className='flex items-center gap-2 text-xs text-gray-400 mt-0.5'>
                            <span className='inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse'></span>
                            <span>{connectionStatus}</span>
                        </div>
                    </div>
                </div>

                <div className='flex items-center gap-4 text-xs'>
                    <div className='flex items-center gap-1.5 bg-slate-800/80 border border-slate-700/60 px-3 py-1.5 rounded-full'>
                        <Clock className='w-3.5 h-3.5 text-blue-400' />
                        <span className='font-mono font-bold'>{formatTime(callDuration)}</span>
                    </div>
                    <div className='hidden sm:flex items-center gap-1 text-[11px] text-emerald-400 bg-emerald-950/60 border border-emerald-800/50 px-2.5 py-1 rounded-full'>
                        <ShieldCheck className='w-3.5 h-3.5' />
                        <span>Encrypted Telehealth</span>
                    </div>
                </div>
            </div>

            {/* Video Streams Canvas */}
            <div className='flex-1 relative flex items-center justify-center p-4'>
                {/* Main Remote Video Stream */}
                <div className='w-full h-full max-w-5xl max-h-[75vh] bg-slate-900 rounded-3xl border border-slate-800 overflow-hidden relative shadow-2xl flex items-center justify-center'>
                    <video
                        ref={remoteVideoRef}
                        autoPlay
                        playsInline
                        className='w-full h-full object-cover'
                    />

                    {/* Remote Participant Placeholder if video is not streaming */}
                    <div className='absolute inset-0 flex flex-col items-center justify-center pointer-events-none -z-0 opacity-60'>
                        <div className='w-24 h-24 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-3xl font-bold text-gray-400 mb-3 shadow-inner'>
                            {otherPerson.name.charAt(0) || <User className='w-10 h-10' />}
                        </div>
                        <p className='text-sm font-semibold text-gray-300'>{otherPerson.name}</p>
                        <p className='text-xs text-gray-500 mt-0.5'>{connectionStatus}</p>
                    </div>

                    {/* Picture-in-Picture Local Video Stream */}
                    <div className='absolute bottom-4 right-4 w-36 h-48 sm:w-48 sm:h-64 bg-slate-950 rounded-2xl border-2 border-slate-700 overflow-hidden shadow-2xl z-10'>
                        <video
                            ref={localVideoRef}
                            autoPlay
                            playsInline
                            muted
                            className={`w-full h-full object-cover ${isVideoOff ? 'hidden' : 'block'}`}
                        />
                        {isVideoOff && (
                            <div className='w-full h-full flex flex-col items-center justify-center bg-slate-900 text-gray-400 text-xs'>
                                <VideoOff className='w-6 h-6 mb-1' />
                                <span>Camera Off</span>
                            </div>
                        )}
                        <span className='absolute bottom-2 left-2 text-[10px] font-semibold bg-black/60 px-2 py-0.5 rounded text-gray-200'>
                            You {isMuted && '• Muted'}
                        </span>
                    </div>
                </div>
            </div>

            {/* In-Call Controls Bar */}
            <div className='px-6 py-4 bg-slate-900/90 backdrop-blur-md border-t border-slate-800/80 flex items-center justify-center gap-4 z-20'>
                {/* Mute Button */}
                <button
                    onClick={toggleMute}
                    className={`p-3.5 rounded-full transition shadow-md ${
                        isMuted
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-slate-800 hover:bg-slate-700 text-gray-200'
                    }`}
                    title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                >
                    {isMuted ? <MicOff className='w-5 h-5' /> : <Mic className='w-5 h-5' />}
                </button>

                {/* Video Button */}
                <button
                    onClick={toggleVideo}
                    className={`p-3.5 rounded-full transition shadow-md ${
                        isVideoOff
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-slate-800 hover:bg-slate-700 text-gray-200'
                    }`}
                    title={isVideoOff ? 'Turn Camera On' : 'Turn Camera Off'}
                >
                    {isVideoOff ? <VideoOff className='w-5 h-5' /> : <VideoIcon className='w-5 h-5' />}
                </button>

                {/* Doctor Prescription Action Button */}
                {roomData.role === 'doctor' && (
                    <button
                        onClick={() => setShowPrescriptionModal(true)}
                        className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-3 rounded-full flex items-center gap-2 transition shadow-md'
                        title='Write Digital Prescription'
                    >
                        <FileText className='w-4 h-4' />
                        <span className='hidden sm:inline'>Issue Prescription</span>
                    </button>
                )}

                {/* End Call Button */}
                <button
                    onClick={handleEndCall}
                    className='bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs px-6 py-3.5 rounded-full flex items-center gap-2 transition shadow-lg hover:shadow-rose-900/50'
                    title='End Consultation'
                >
                    <PhoneOff className='w-5 h-5' />
                    <span>Leave Call</span>
                </button>
            </div>

            {/* Doctor Issue Prescription Modal */}
            {showPrescriptionModal && (
                <div className='fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto'>
                    <div className='bg-slate-900 border border-slate-700 rounded-3xl max-w-2xl w-full p-6 text-white shadow-2xl my-8 max-h-[90vh] overflow-y-auto'>
                        <div className='flex items-center justify-between pb-3 border-b border-slate-800 mb-4'>
                            <div>
                                <h3 className='text-lg font-bold text-white'>Issue Digital Prescription</h3>
                                <p className='text-xs text-gray-400'>
                                    For patient: <span className='text-blue-400 font-semibold'>{roomData.patient?.name}</span>
                                </p>
                            </div>
                            <button
                                onClick={() => setShowPrescriptionModal(false)}
                                className='text-gray-400 hover:text-white text-sm p-1'
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSavePrescription} className='space-y-4 text-xs'>
                            <div>
                                <label className='block font-semibold text-gray-300 mb-1'>Clinical Diagnosis *</label>
                                <input
                                    type='text'
                                    value={prescriptionForm.diagnosis}
                                    onChange={(e) => setPrescriptionForm({ ...prescriptionForm, diagnosis: e.target.value })}
                                    required
                                    placeholder='e.g., Acute Pharyngitis, Seasonal Allergies'
                                    className='w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-blue-500 text-white'
                                />
                            </div>

                            {/* Medicines List */}
                            <div>
                                <div className='flex items-center justify-between mb-2'>
                                    <label className='font-semibold text-gray-300'>Prescribed Medicines</label>
                                    <button
                                        type='button'
                                        onClick={handleAddMedicine}
                                        className='text-blue-400 hover:text-blue-300 font-semibold text-[11px]'
                                    >
                                        + Add Medicine
                                    </button>
                                </div>

                                <div className='space-y-2'>
                                    {prescriptionForm.medicines.map((med, idx) => (
                                        <div key={idx} className='grid grid-cols-2 sm:grid-cols-5 gap-2 bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/60'>
                                            <input
                                                type='text'
                                                placeholder='Medicine Name'
                                                value={med.name}
                                                onChange={(e) => handleMedicineChange(idx, 'name', e.target.value)}
                                                className='bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 outline-none text-white'
                                            />
                                            <input
                                                type='text'
                                                placeholder='Dosage (500mg)'
                                                value={med.dosage}
                                                onChange={(e) => handleMedicineChange(idx, 'dosage', e.target.value)}
                                                className='bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 outline-none text-white'
                                            />
                                            <input
                                                type='text'
                                                placeholder='Frequency (1-0-1)'
                                                value={med.frequency}
                                                onChange={(e) => handleMedicineChange(idx, 'frequency', e.target.value)}
                                                className='bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 outline-none text-white'
                                            />
                                            <input
                                                type='text'
                                                placeholder='Duration (5 days)'
                                                value={med.duration}
                                                onChange={(e) => handleMedicineChange(idx, 'duration', e.target.value)}
                                                className='bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 outline-none text-white'
                                            />
                                            <input
                                                type='text'
                                                placeholder='After food'
                                                value={med.instructions}
                                                onChange={(e) => handleMedicineChange(idx, 'instructions', e.target.value)}
                                                className='bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 outline-none text-white'
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-300 mb-1'>Tests Recommended (Comma separated)</label>
                                <input
                                    type='text'
                                    value={prescriptionForm.testsRecommended}
                                    onChange={(e) => setPrescriptionForm({ ...prescriptionForm, testsRecommended: e.target.value })}
                                    placeholder='e.g., CBC, Serum Electrolytes'
                                    className='w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-blue-500 text-white'
                                />
                            </div>

                            <div>
                                <label className='block font-semibold text-gray-300 mb-1'>Advice & Dietary Recommendations</label>
                                <textarea
                                    value={prescriptionForm.advice}
                                    onChange={(e) => setPrescriptionForm({ ...prescriptionForm, advice: e.target.value })}
                                    rows={2}
                                    placeholder='e.g., Drink warm fluids, avoid cold beverages, rest for 3 days'
                                    className='w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 outline-none focus:border-blue-500 text-white resize-none'
                                />
                            </div>

                            <div className='flex justify-end gap-3 pt-3 border-t border-slate-800'>
                                <button
                                    type='button'
                                    onClick={() => setShowPrescriptionModal(false)}
                                    className='px-4 py-2 rounded-full border border-slate-700 text-gray-300 hover:bg-slate-800 text-xs font-semibold'
                                >
                                    Cancel
                                </button>
                                <button
                                    type='submit'
                                    disabled={savingPrescription}
                                    className='px-6 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-md transition'
                                >
                                    {savingPrescription ? 'Issuing...' : 'Issue Prescription'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default VideoConsultation
