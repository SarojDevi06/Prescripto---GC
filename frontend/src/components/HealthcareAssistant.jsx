import React, { useState, useRef, useEffect, useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { AppContext } from '../context/AppContext'
import {
    Bot,
    Send,
    AlertTriangle,
    Stethoscope,
    Sparkles,
    ArrowRight,
    Minimize2,
    Maximize2,
    Mic,
    MicOff,
    Volume2,
    VolumeX,
    Paperclip,
    FileText,
    Download,
    Trash2,
    Plus,
    Clock,
    Globe,
    Shield,
    Eye,
    X,
    Check,
    Edit3,
    Upload,
    History,
    FileCheck,
    Radio
} from 'lucide-react'
import {
    LANGUAGE_OPTIONS,
    getBcp47ForLanguage,
    isSpeechRecognitionSupported,
    isSpeechSynthesisSupported,
    createSpeechRecognizer,
    speakText,
    stopSpeech
} from '../utils/speechUtils'

const HealthcareAssistant = () => {
    const navigate = useNavigate()
    const { backendUrl, token, userData } = useContext(AppContext)

    // UI state
    const [isOpen, setIsOpen] = useState(false)
    const [isExpanded, setIsExpanded] = useState(false)
    const [activeTab, setActiveTab] = useState('chat') // 'chat' | 'history' | 'prescriptions'

    // Language state
    const [selectedLanguage, setSelectedLanguage] = useState(
        () => localStorage.getItem('prescripto_assistant_lang') || 'auto'
    )

    // Chat state
    const [conversationId, setConversationId] = useState(null)
    const [conversationsList, setConversationsList] = useState([])
    const [messages, setMessages] = useState([
        {
            role: 'assistant',
            type: 'intro',
            content:
                'Hello! I am your Prescripto Multilingual AI Health Assistant. How can I help you today? You can ask about symptoms in any language, upload a prescription, or use voice conversation.',
            suggestions: [],
            disclaimer:
                'I am an AI healthcare guide, not a doctor. I provide educational guidance and specialist recommendations only, not medical diagnoses or prescriptions.'
        }
    ])
    const [input, setInput] = useState('')
    const [loading, setLoading] = useState(false)
    const [assistantStatus, setAssistantStatus] = useState(null)

    // Prescription Upload & Analysis state
    const [prescriptionModalOpen, setPrescriptionModalOpen] = useState(false)
    const [uploadedFile, setUploadedFile] = useState(null)
    const [previewUrl, setPreviewUrl] = useState(null)
    const [uploadingPrescription, setUploadingPrescription] = useState(false)
    const [prescriptionData, setPrescriptionData] = useState(null)
    const [activePrescriptionContext, setActivePrescriptionContext] = useState(null)
    const [savedPrescriptionsList, setSavedPrescriptionsList] = useState([])
    const [isSavingPrescription, setIsSavingPrescription] = useState(false)
    const [saveSuccessMessage, setSaveSuccessMessage] = useState('')
    const [viewOriginalModalOpen, setViewOriginalModalOpen] = useState(false)
    const [editingMedicines, setEditingMedicines] = useState(false)

    // Voice & Audio state
    const [isListening, setIsListening] = useState(false)
    const [isSpeaking, setIsSpeaking] = useState(false)
    const [speakingIndex, setSpeakingIndex] = useState(null)
    const [voiceModeActive, setVoiceModeActive] = useState(false)
    const [voiceStatus, setVoiceStatus] = useState('idle') // 'listening' | 'thinking' | 'speaking' | 'idle'

    const messagesEndRef = useRef(null)
    const fileInputRef = useRef(null)
    const speechRecognizerRef = useRef(null)

    // Listen for external trigger events (e.g. from Doctors page / Appointments page)
    useEffect(() => {
        const handleOpenAssistant = (e) => {
            setIsOpen(true)
            if (e?.detail?.mode === 'consultation') {
                setActiveTab('chat')
            }
        }
        window.addEventListener('prescripto:open-assistant', handleOpenAssistant)
        return () => window.removeEventListener('prescripto:open-assistant', handleOpenAssistant)
    }, [])

    // Remember preferred language
    useEffect(() => {
        localStorage.setItem('prescripto_assistant_lang', selectedLanguage)
    }, [selectedLanguage])

    // Fetch assistant capabilities status
    useEffect(() => {
        if (!isOpen) return
        axios
            .get(`${backendUrl}/api/assistant/status`)
            .then(({ data }) => {
                if (data?.success) setAssistantStatus(data)
            })
            .catch(() => {})
    }, [isOpen, backendUrl])

    // Load patient conversations and saved prescriptions if logged in
    useEffect(() => {
        if (!isOpen || !token) return

        // Load chat conversations
        axios
            .get(`${backendUrl}/api/assistant/conversations`, { headers: { token } })
            .then(({ data }) => {
                if (data?.success) setConversationsList(data.conversations || [])
            })
            .catch(() => {})

        // Load saved prescriptions
        axios
            .get(`${backendUrl}/api/assistant/prescriptions`, { headers: { token } })
            .then(({ data }) => {
                if (data?.success) setSavedPrescriptionsList(data.prescriptions || [])
            })
            .catch(() => {})
    }, [isOpen, token, backendUrl])

    // Auto-scroll chat
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }

    useEffect(() => {
        if (isOpen && activeTab === 'chat') {
            scrollToBottom()
        }
    }, [messages, isOpen, activeTab])

    // Clean up audio on close or unmount
    useEffect(() => {
        return () => {
            stopSpeech()
            if (speechRecognizerRef.current) {
                try {
                    speechRecognizerRef.current.abort()
                } catch {}
            }
        }
    }, [])

    // ------------------------------------------------------------------
    // Speech-to-Text (Microphone) Handler
    // ------------------------------------------------------------------
    const startListening = (forVoiceMode = false) => {
        if (!isSpeechRecognitionSupported()) {
            alert('Speech recognition is not supported in this browser. Please use Google Chrome, Edge, or Safari.')
            return
        }

        stopSpeech()
        setIsSpeaking(false)
        setSpeakingIndex(null)

        const langTag = getBcp47ForLanguage(selectedLanguage)

        try {
            if (speechRecognizerRef.current) {
                speechRecognizerRef.current.abort()
            }

            const recognizer = createSpeechRecognizer({
                lang: langTag,
                onResult: (transcript) => {
                    setIsListening(false)
                    if (forVoiceMode) {
                        setVoiceStatus('thinking')
                        handleSendMessage(transcript, true)
                    } else {
                        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript))
                    }
                },
                onError: (err) => {
                    console.warn('Speech error:', err)
                    setIsListening(false)
                    if (forVoiceMode) setVoiceStatus('idle')
                },
                onEnd: () => {
                    setIsListening(false)
                }
            })

            if (recognizer) {
                speechRecognizerRef.current = recognizer
                recognizer.start()
                setIsListening(true)
                if (forVoiceMode) setVoiceStatus('listening')
            }
        } catch (err) {
            console.error('Failed to start speech recognizer:', err)
            setIsListening(false)
        }
    }

    const stopListening = () => {
        if (speechRecognizerRef.current) {
            try {
                speechRecognizerRef.current.stop()
            } catch {}
        }
        setIsListening(false)
    }

    // ------------------------------------------------------------------
    // Text-to-Speech (Speaker) Handler
    // ------------------------------------------------------------------
    const handleSpeakMessage = (text, index) => {
        if (isSpeaking && speakingIndex === index) {
            stopSpeech()
            setIsSpeaking(false)
            setSpeakingIndex(null)
            return
        }

        const langTag = getBcp47ForLanguage(selectedLanguage)

        speakText({
            text,
            lang: langTag,
            onStart: () => {
                setIsSpeaking(true)
                setSpeakingIndex(index)
            },
            onEnd: () => {
                setIsSpeaking(false)
                setSpeakingIndex(null)
            },
            onError: () => {
                setIsSpeaking(false)
                setSpeakingIndex(null)
            }
        })
    }

    // ------------------------------------------------------------------
    // Send Message Handler (Multilingual & Context-Aware)
    // ------------------------------------------------------------------
    const handleSendMessage = async (textToSend, fromVoiceMode = false) => {
        const query = textToSend || input
        if (!query.trim() || loading) return

        const userMsg = { role: 'user', content: query.trim() }
        setMessages((prev) => [...prev, userMsg])
        setInput('')
        setLoading(true)

        const recentHistory = messages.slice(-6).map((m) => ({
            role: m.role,
            content: m.content
        }))

        try {
            const headers = token ? { token } : {}
            const { data } = await axios.post(
                `${backendUrl}/api/assistant/chat`,
                {
                    message: query.trim(),
                    language: selectedLanguage,
                    conversationId,
                    prescriptionContext: activePrescriptionContext,
                    history: recentHistory
                },
                { headers }
            )

            if (data.success) {
                const assistantMsg = {
                    role: 'assistant',
                    type: data.type,
                    content: data.reply,
                    suggestions: data.suggestions || [],
                    disclaimer: data.disclaimer,
                    notice: data.notice || '',
                    languageDetected: data.languageDetected || selectedLanguage
                }

                setMessages((prev) => [...prev, assistantMsg])

                if (data.conversationId) {
                    setConversationId(data.conversationId)
                }

                // If in Voice Conversation Mode, speak the reply aloud and resume listening
                if (fromVoiceMode || voiceModeActive) {
                    setVoiceStatus('speaking')
                    const langTag = getBcp47ForLanguage(selectedLanguage)
                    speakText({
                        text: data.reply,
                        lang: langTag,
                        onStart: () => setIsSpeaking(true),
                        onEnd: () => {
                            setIsSpeaking(false)
                            if (voiceModeActive) {
                                setVoiceStatus('listening')
                                setTimeout(() => {
                                    startListening(true)
                                }, 500)
                            }
                        },
                        onError: () => {
                            setIsSpeaking(false)
                            if (voiceModeActive) {
                                setVoiceStatus('listening')
                                startListening(true)
                            }
                        }
                    })
                }
            } else {
                setMessages((prev) => [
                    ...prev,
                    {
                        role: 'assistant',
                        type: 'error',
                        content: data.message || 'I could not process that request right now.'
                    }
                ])
                if (fromVoiceMode) setVoiceStatus('idle')
            }
        } catch (error) {
            console.error('Assistant error:', error)
            const serverMsg = error.response?.data?.message
            setMessages((prev) => [
                ...prev,
                {
                    role: 'assistant',
                    type: 'error',
                    content: serverMsg || 'Unable to reach the healthcare guide. Please verify your connection.'
                }
            ])
            if (fromVoiceMode) setVoiceStatus('idle')
        } finally {
            setLoading(false)
        }
    }

    // ------------------------------------------------------------------
    // Voice Conversation Mode Toggle
    // ------------------------------------------------------------------
    const toggleVoiceMode = () => {
        if (voiceModeActive) {
            setVoiceModeActive(false)
            setVoiceStatus('idle')
            stopListening()
            stopSpeech()
        } else {
            setVoiceModeActive(true)
            startListening(true)
        }
    }

    // ------------------------------------------------------------------
    // Prescription Upload & Analysis
    // ------------------------------------------------------------------
    const handleFileSelect = (e) => {
        const file = e.target.files?.[0]
        if (!file) return

        const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']
        if (!validTypes.includes(file.mimetype || file.type)) {
            alert('Please select a valid image (JPG, PNG, WEBP) or PDF document.')
            return
        }

        if (file.size > 10 * 1024 * 1024) {
            alert('File is too large. Maximum size allowed is 10 MB.')
            return
        }

        setUploadedFile(file)
        if (file.type.startsWith('image/')) {
            setPreviewUrl(URL.createObjectURL(file))
        } else {
            setPreviewUrl(null)
        }
    }

    const handleUploadPrescriptionSubmit = async () => {
        if (!uploadedFile) return

        const formData = new FormData()
        formData.append('prescription', uploadedFile)
        formData.append('language', selectedLanguage)

        setUploadingPrescription(true)

        try {
            const headers = token
                ? { 'Content-Type': 'multipart/form-data', token }
                : { 'Content-Type': 'multipart/form-data' }

            const { data } = await axios.post(`${backendUrl}/api/assistant/upload-prescription`, formData, {
                headers
            })

            if (data.success) {
                setPrescriptionData({
                    ...data.data,
                    fileUrl: data.fileUrl,
                    fileName: data.fileName,
                    fileType: data.fileType,
                    fileSize: data.fileSize
                })

                // Set context for subsequent chat questions
                const contextSummary = `Prescription for ${data.data.patientName || 'Patient'} by Dr. ${
                    data.data.doctorName || 'Doctor'
                } dated ${data.data.date || 'Recent'}. Advice: ${data.data.advice || 'None'}`
                setActivePrescriptionContext({
                    fileName: data.fileName,
                    summary: contextSummary,
                    medicines: data.data.medicines || []
                })

                // Add card message to chat
                setMessages((prev) => [
                    ...prev,
                    {
                        role: 'assistant',
                        type: 'prescription_analysis',
                        content: `📄 **Prescription Analysis Completed**\n\n${data.data.explanation}\n\n*Uploaded file:* ${data.fileName}`,
                        prescriptionData: data.data,
                        disclaimer: data.data.safetyDisclaimer
                    }
                ])

                setPrescriptionModalOpen(false)
            } else {
                alert(data.message || 'Prescription analysis failed.')
            }
        } catch (error) {
            console.error('Prescription upload error:', error)
            alert(error.response?.data?.message || 'Error uploading prescription. Please try again.')
        } finally {
            setUploadingPrescription(false)
        }
    }

    // Save prescription persistently to patient account in MongoDB
    const handleSavePrescriptionToAccount = async () => {
        if (!token) {
            alert('Please login as a patient to save prescriptions to your account.')
            navigate('/login')
            return
        }

        if (!prescriptionData) return
        setIsSavingPrescription(true)

        try {
            const payload = {
                fileName: prescriptionData.fileName,
                fileType: prescriptionData.fileType,
                fileUrl: prescriptionData.fileUrl,
                fileSize: prescriptionData.fileSize,
                patientName: prescriptionData.patientName,
                doctorName: prescriptionData.doctorName,
                hospitalName: prescriptionData.hospitalName,
                prescriptionDate: prescriptionData.date,
                medicines: prescriptionData.medicines,
                testsRecommended: prescriptionData.testsRecommended,
                advice: prescriptionData.advice,
                unclearItems: prescriptionData.unclearItems,
                rawExtraction: JSON.stringify(prescriptionData)
            }

            const { data } = await axios.post(`${backendUrl}/api/assistant/prescriptions/save`, payload, {
                headers: { token }
            })

            if (data.success) {
                setSaveSuccessMessage('Saved to My Prescriptions!')
                setSavedPrescriptionsList((prev) => [data.prescription, ...prev])
                setTimeout(() => setSaveSuccessMessage(''), 4000)
            }
        } catch (error) {
            console.error('Save prescription error:', error)
            alert(error.response?.data?.message || 'Could not save prescription.')
        } finally {
            setIsSavingPrescription(false)
        }
    }

    // Download structured prescription summary
    const handleDownloadSummary = () => {
        if (!prescriptionData) return

        let summaryText = `PRESCRIPTO - AI PRESCRIPTION SUMMARY\n`
        summaryText += `==============================================\n`
        summaryText += `Date: ${prescriptionData.date || 'Not specified'}\n`
        summaryText += `Patient: ${prescriptionData.patientName || 'Not specified'}\n`
        summaryText += `Doctor: ${prescriptionData.doctorName || 'Not specified'}\n`
        summaryText += `Clinic/Hospital: ${prescriptionData.hospitalName || 'Not specified'}\n`
        summaryText += `\nEXTRACTED MEDICINES:\n`
        summaryText += `----------------------------------------------\n`

        if (prescriptionData.medicines && prescriptionData.medicines.length > 0) {
            prescriptionData.medicines.forEach((med, idx) => {
                summaryText += `${idx + 1}. ${med.name || 'Medicine'} ${med.strength ? `(${med.strength})` : ''}\n`
                summaryText += `   Dosage: ${med.dosage || '-'} | Frequency: ${med.frequency || '-'} | Duration: ${
                    med.duration || '-'
                }\n`
                summaryText += `   Instructions: ${med.instructions || '-'}\n`
                if (med.isUnclear) {
                    summaryText += `   ⚠️ Status: Handwriting unclear. Please verify with pharmacist.\n`
                }
                summaryText += `\n`
            })
        } else {
            summaryText += `No specific medicines legibly deciphered.\n\n`
        }

        if (prescriptionData.testsRecommended?.length > 0) {
            summaryText += `RECOMMENDED TESTS:\n`
            prescriptionData.testsRecommended.forEach((t) => (summaryText += `- ${t}\n`))
            summaryText += `\n`
        }

        if (prescriptionData.advice) {
            summaryText += `DOCTOR'S ADVICE:\n${prescriptionData.advice}\n\n`
        }

        summaryText += `==============================================\n`
        summaryText += `DISCLAIMER: This is an AI-assisted educational transcription.\nAlways verify all medications with your consulting doctor or pharmacist.\n`

        const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `Prescription_Summary_${Date.now()}.txt`
        a.click()
        URL.revokeObjectURL(url)
    }

    // Start a fresh conversation
    const handleStartNewChat = () => {
        stopSpeech()
        setConversationId(null)
        setActivePrescriptionContext(null)
        setPrescriptionData(null)
        setMessages([
            {
                role: 'assistant',
                type: 'intro',
                content:
                    'Starting a new conversation. What health concern, symptom, or prescription would you like guidance on today?',
                suggestions: [],
                disclaimer:
                    'I am an AI healthcare guide, not a doctor. I provide guidance and specialist suggestions only, not diagnoses or prescriptions.'
            }
        ])
        setActiveTab('chat')
    }

    // Load past conversation
    const handleLoadConversation = async (convId) => {
        try {
            setLoading(true)
            const { data } = await axios.get(`${backendUrl}/api/assistant/conversations/${convId}`, {
                headers: { token }
            })
            if (data.success && data.conversation) {
                setConversationId(data.conversation._id)
                setSelectedLanguage(data.conversation.preferredLanguage || 'auto')
                setMessages(
                    data.conversation.messages.map((m) => ({
                        role: m.role,
                        content: m.content,
                        type: m.type,
                        suggestions: m.suggestions || [],
                        disclaimer: m.disclaimer || '',
                        notice: m.notice || ''
                    }))
                )
                if (data.conversation.prescriptionContext?.fileName) {
                    setActivePrescriptionContext(data.conversation.prescriptionContext)
                }
                setActiveTab('chat')
            }
        } catch (err) {
            console.error('Load conversation error:', err)
        } finally {
            setLoading(false)
        }
    }

    // Quick prompts
    const quickPrompts = [
        'How to book an appointment?',
        'Mujhe sar dard aur bukhar hai',
        'Severe skin allergy & rash',
        'Chhati vich dard ho reha hai',
        'Emergency hospital helpline'
    ]

    return (
        <div className='fixed bottom-6 right-6 z-50'>
            {/* Floating Trigger Button */}
            {!isOpen && (
                <button
                    onClick={() => setIsOpen(true)}
                    className='group flex items-center gap-2.5 bg-gradient-to-r from-primary to-indigo-700 hover:from-indigo-600 hover:to-primary text-white p-3.5 sm:px-5 sm:py-3.5 rounded-full shadow-2xl hover:shadow-primary/40 hover:scale-105 transition-all duration-300'
                    aria-label='Open Multilingual Healthcare Assistant'
                >
                    <div className='relative'>
                        <Bot className='w-6 h-6' />
                        <span className='absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-white animate-pulse'></span>
                    </div>
                    <div className='hidden sm:flex flex-col items-start text-left'>
                        <span className='font-bold text-xs uppercase tracking-wider flex items-center gap-1'>
                            AI Health Guide
                            <Sparkles className='w-3 h-3 text-amber-300' />
                        </span>
                        <span className='text-[10px] text-blue-100 font-medium'>Multilingual & Prescription</span>
                    </div>
                </button>
            )}

            {/* Chat Dialog Drawer */}
            {isOpen && (
                <div
                    className={`${
                        isExpanded
                            ? 'fixed inset-4 sm:inset-10 z-50 w-auto h-auto'
                            : 'w-[92vw] sm:w-[460px] h-[640px] max-h-[90vh]'
                    } bg-white rounded-3xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-300`}
                >
                    {/* Header */}
                    <div className='bg-gradient-to-r from-primary via-indigo-700 to-indigo-800 p-3.5 sm:p-4 text-white flex flex-col gap-2'>
                        <div className='flex items-center justify-between'>
                            <div className='flex items-center gap-2.5'>
                                <div className='w-9 h-9 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-xs'>
                                    <Bot className='w-5 h-5 text-white' />
                                </div>
                                <div>
                                    <h3 className='font-bold text-sm flex items-center gap-1.5'>
                                        Prescripto AI Assistant
                                        <span className='bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[9px] px-1.5 py-0.5 rounded-full font-semibold uppercase tracking-wider'>
                                            Live
                                        </span>
                                    </h3>
                                    <p className='text-[10px] text-blue-100 flex items-center gap-1'>
                                        <Sparkles className='w-3 h-3 text-emerald-300' />
                                        {assistantStatus?.enabled
                                            ? `Gemini AI (${assistantStatus.model})`
                                            : 'Multilingual Clinic Guide'}
                                    </p>
                                </div>
                            </div>

                            <div className='flex items-center gap-1.5'>
                                <button
                                    onClick={() => handleStartNewChat()}
                                    title='Start New Consultation'
                                    className='p-1.5 rounded-xl hover:bg-white/20 text-white/90 transition text-xs flex items-center gap-1'
                                >
                                    <Plus className='w-4 h-4' />
                                    <span className='hidden sm:inline text-[11px] font-medium'>New</span>
                                </button>
                                <button
                                    onClick={() => setIsExpanded(!isExpanded)}
                                    title={isExpanded ? 'Restore View' : 'Maximize'}
                                    className='p-1.5 rounded-xl hover:bg-white/20 text-white/90 transition'
                                >
                                    {isExpanded ? <Minimize2 className='w-4 h-4' /> : <Maximize2 className='w-4 h-4' />}
                                </button>
                                <button
                                    onClick={() => setIsOpen(false)}
                                    title='Close'
                                    className='p-1.5 rounded-xl hover:bg-white/20 text-white/90 transition'
                                >
                                    <X className='w-4 h-4' />
                                </button>
                            </div>
                        </div>

                        {/* Subheader Toolbar: Language Selector & Navigation Tabs */}
                        <div className='flex items-center justify-between pt-1 border-t border-white/15 text-xs'>
                            {/* Navigation Tabs */}
                            <div className='flex items-center gap-1 bg-black/20 p-0.5 rounded-xl text-[11px]'>
                                <button
                                    onClick={() => setActiveTab('chat')}
                                    className={`px-2.5 py-1 rounded-lg transition font-medium ${
                                        activeTab === 'chat' ? 'bg-white text-primary shadow-xs' : 'text-blue-100 hover:text-white'
                                    }`}
                                >
                                    Chat
                                </button>
                                {token && (
                                    <>
                                        <button
                                            onClick={() => setActiveTab('history')}
                                            className={`px-2.5 py-1 rounded-lg transition font-medium flex items-center gap-1 ${
                                                activeTab === 'history'
                                                    ? 'bg-white text-primary shadow-xs'
                                                    : 'text-blue-100 hover:text-white'
                                            }`}
                                        >
                                            <History className='w-3 h-3' />
                                            History
                                        </button>
                                        <button
                                            onClick={() => setActiveTab('prescriptions')}
                                            className={`px-2.5 py-1 rounded-lg transition font-medium flex items-center gap-1 ${
                                                activeTab === 'prescriptions'
                                                    ? 'bg-white text-primary shadow-xs'
                                                    : 'text-blue-100 hover:text-white'
                                            }`}
                                        >
                                            <FileCheck className='w-3 h-3' />
                                            My Rx
                                        </button>
                                    </>
                                )}
                            </div>

                            {/* Language Selector Dropdown */}
                            <div className='flex items-center gap-1 bg-black/20 hover:bg-black/30 px-2 py-1 rounded-xl text-white text-[11px] transition'>
                                <Globe className='w-3 h-3 text-blue-200' />
                                <select
                                    value={selectedLanguage}
                                    onChange={(e) => setSelectedLanguage(e.target.value)}
                                    className='bg-transparent text-white text-[11px] outline-none cursor-pointer pr-1 font-medium'
                                    title='Select Preferred Response Language'
                                >
                                    {LANGUAGE_OPTIONS.map((lang) => (
                                        <option key={lang.code} value={lang.code} className='text-gray-900 bg-white'>
                                            {lang.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Active Prescription Context Pill if active */}
                    {activePrescriptionContext && (
                        <div className='px-4 py-1.5 bg-indigo-50 border-b border-indigo-100 text-[11px] text-indigo-900 flex items-center justify-between'>
                            <span className='flex items-center gap-1.5 truncate'>
                                <FileText className='w-3.5 h-3.5 text-primary shrink-0' />
                                <strong className='font-semibold'>Prescription in Chat:</strong>
                                <span className='truncate'>{activePrescriptionContext.fileName}</span>
                            </span>
                            <button
                                onClick={() => setActivePrescriptionContext(null)}
                                className='text-gray-400 hover:text-red-600 transition ml-2'
                                title='Detach Prescription Context'
                            >
                                <X className='w-3.5 h-3.5' />
                            </button>
                        </div>
                    )}

                    {/* Voice Mode Indicator Bar */}
                    {voiceModeActive && (
                        <div className='px-4 py-2 bg-gradient-to-r from-red-600 via-pink-600 to-indigo-600 text-white flex items-center justify-between shadow-xs animate-in fade-in duration-300'>
                            <div className='flex items-center gap-2'>
                                <span className='relative flex h-3 w-3'>
                                    <span className='animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75'></span>
                                    <span className='relative inline-flex rounded-full h-3 w-3 bg-white'></span>
                                </span>
                                <span className='text-xs font-bold tracking-wide flex items-center gap-1'>
                                    <Radio className='w-3.5 h-3.5 animate-pulse' />
                                    Voice Conversation Active:
                                    <span className='capitalize font-medium underline ml-1'>{voiceStatus}...</span>
                                </span>
                            </div>
                            <button
                                onClick={toggleVoiceMode}
                                className='bg-white/20 hover:bg-white text-white hover:text-red-700 px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition'
                            >
                                End Voice Mode
                            </button>
                        </div>
                    )}

                    {/* ============================================================== */}
                    {/* TAB 1: Main Chat Messages Flow */}
                    {/* ============================================================== */}
                    {activeTab === 'chat' && (
                        <div className='flex-1 p-3 sm:p-4 overflow-y-auto flex flex-col gap-3.5 text-xs bg-slate-50/60'>
                            {/* Medical Educational Disclaimer Notice */}
                            <div className='p-2.5 bg-amber-50/90 border border-amber-200/80 rounded-2xl text-[10px] text-amber-900 flex items-start gap-2 shadow-2xs'>
                                <Shield className='w-4 h-4 text-amber-600 shrink-0 mt-0.5' />
                                <div className='leading-tight'>
                                    <strong>Educational Guide Only:</strong> Not a medical diagnosis or prescription. For
                                    life-threatening emergencies, call <strong>112</strong> or <strong>102</strong> immediately.
                                </div>
                            </div>

                            {messages.map((msg, index) => {
                                const isUser = msg.role === 'user'
                                const isEmergency = msg.type === 'emergency'
                                const isPrescriptionCard = msg.type === 'prescription_analysis'

                                return (
                                    <div
                                        key={index}
                                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                                    >
                                        {/* Emergency Alert Banner */}
                                        {isEmergency && (
                                            <div className='mb-2 p-3 bg-red-50 border-2 border-red-500 rounded-2xl text-red-900 w-full flex items-start gap-2.5 shadow-md animate-bounce'>
                                                <AlertTriangle className='w-5 h-5 text-red-600 shrink-0 mt-0.5' />
                                                <div>
                                                    <strong className='font-bold text-xs block text-red-700'>
                                                        EMERGENCY CARE PROTOCOL
                                                    </strong>
                                                    <span className='text-[11px] leading-tight block mt-0.5 font-medium'>
                                                        Immediate action required: Call <strong>112</strong> (National Emergency) or{' '}
                                                        <strong>102</strong> (Ambulance), or rush to the nearest emergency room.
                                                    </span>
                                                    <div className='mt-2 flex items-center gap-2'>
                                                        <a
                                                            href='tel:112'
                                                            className='inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white font-bold px-3 py-1 rounded-lg text-xs transition'
                                                        >
                                                            Call 112
                                                        </a>
                                                        <span className='text-[10px] text-red-700'>
                                                            Mental Health Helpline: <strong>14416</strong> (Tele-MANAS)
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Message Bubble */}
                                        <div
                                            className={`p-3.5 rounded-2xl max-w-[88%] leading-relaxed shadow-2xs ${
                                                isUser
                                                    ? 'bg-primary text-white rounded-br-xs font-medium'
                                                    : isEmergency
                                                    ? 'bg-red-50 text-red-950 border border-red-200 rounded-bl-xs'
                                                    : 'bg-white text-gray-800 border border-gray-200/90 rounded-bl-xs'
                                            }`}
                                        >
                                            <p className='whitespace-pre-wrap'>{msg.content}</p>

                                            {/* AI Notice if fallback */}
                                            {msg.notice && (
                                                <p className='mt-2 text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1'>
                                                    {msg.notice}
                                                </p>
                                            )}

                                            {/* Structured Prescription Mini-Card in Chat */}
                                            {isPrescriptionCard && msg.prescriptionData && (
                                                <div className='mt-3 p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl flex flex-col gap-2'>
                                                    <div className='flex items-center justify-between text-[11px] font-bold text-indigo-950'>
                                                        <span>Extracted Medicines ({msg.prescriptionData.medicines?.length || 0})</span>
                                                        <button
                                                            onClick={() => {
                                                                setPrescriptionData(msg.prescriptionData)
                                                                setViewOriginalModalOpen(true)
                                                            }}
                                                            className='text-primary hover:underline flex items-center gap-1 text-[10px]'
                                                        >
                                                            <Eye className='w-3 h-3' />
                                                            View Document
                                                        </button>
                                                    </div>

                                                    <ul className='space-y-1 text-[11px] text-gray-700'>
                                                        {msg.prescriptionData.medicines?.map((med, mIdx) => (
                                                            <li
                                                                key={mIdx}
                                                                className='flex items-start justify-between bg-white p-1.5 rounded-lg border border-indigo-100'
                                                            >
                                                                <div>
                                                                    <strong className='text-gray-900'>{med.name}</strong>{' '}
                                                                    {med.strength && <span className='text-gray-500'>({med.strength})</span>}
                                                                    <div className='text-[10px] text-gray-500'>
                                                                        {med.dosage || '1 dose'} • {med.frequency || 'Daily'} • {med.instructions || 'After food'}
                                                                    </div>
                                                                </div>
                                                                {med.isUnclear && (
                                                                    <span className='bg-amber-100 text-amber-800 text-[9px] px-1.5 py-0.5 rounded font-medium'>
                                                                        Verify
                                                                    </span>
                                                                )}
                                                            </li>
                                                        ))}
                                                    </ul>

                                                    <div className='flex items-center gap-2 pt-2 border-t border-indigo-100'>
                                                        <button
                                                            onClick={handleDownloadSummary}
                                                            className='inline-flex items-center gap-1 px-2 py-1 bg-white hover:bg-gray-100 text-gray-800 rounded-lg border border-gray-200 text-[10px] font-semibold transition'
                                                        >
                                                            <Download className='w-3 h-3' />
                                                            Download
                                                        </button>
                                                        {token && (
                                                            <button
                                                                onClick={handleSavePrescriptionToAccount}
                                                                disabled={isSavingPrescription}
                                                                className='inline-flex items-center gap-1 px-2.5 py-1 bg-primary hover:bg-indigo-700 text-white rounded-lg text-[10px] font-semibold transition'
                                                            >
                                                                <FileCheck className='w-3 h-3' />
                                                                {isSavingPrescription ? 'Saving...' : 'Save to My Rx'}
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Suggested Specialities with 1-Click Navigation */}
                                            {msg.suggestions && msg.suggestions.length > 0 && (
                                                <div className='mt-3 pt-2.5 border-t border-gray-100 flex flex-col gap-1.5'>
                                                    <span className='text-[10px] font-bold uppercase tracking-wider text-primary'>
                                                        Recommended Medical Specialists:
                                                    </span>
                                                    <div className='flex flex-wrap gap-1.5'>
                                                        {msg.suggestions.map((sug, i) => (
                                                            <button
                                                                key={i}
                                                                onClick={() => {
                                                                    setIsOpen(false)
                                                                    navigate(`/doctors?speciality=${encodeURIComponent(sug.speciality)}`)
                                                                }}
                                                                className='inline-flex items-center gap-1 bg-indigo-50 hover:bg-primary hover:text-white text-primary text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-indigo-100 transition'
                                                            >
                                                                <Stethoscope className='w-3 h-3' />
                                                                {sug.speciality} ({sug.doctorCount} doctors)
                                                                <ArrowRight className='w-3 h-3' />
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Assistant Bubble Actions: Speaker & Disclaimer */}
                                            {!isUser && (
                                                <div className='mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-400'>
                                                    <span className='italic truncate max-w-[220px]'>
                                                        {msg.disclaimer || 'Consult a certified doctor.'}
                                                    </span>

                                                    {/* Text-to-Speech Button */}
                                                    {isSpeechSynthesisSupported() && (
                                                        <button
                                                            onClick={() => handleSpeakMessage(msg.content, index)}
                                                            title={isSpeaking && speakingIndex === index ? 'Stop Speaking' : 'Read Aloud'}
                                                            className={`p-1 rounded-lg transition ${
                                                                isSpeaking && speakingIndex === index
                                                                    ? 'bg-primary text-white animate-pulse'
                                                                    : 'hover:bg-gray-100 text-gray-600'
                                                            }`}
                                                        >
                                                            {isSpeaking && speakingIndex === index ? (
                                                                <VolumeX className='w-3.5 h-3.5' />
                                                            ) : (
                                                                <Volume2 className='w-3.5 h-3.5' />
                                                            )}
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )
                            })}

                            {loading && (
                                <div className='flex items-center gap-2 p-3 bg-white rounded-2xl border border-gray-200 max-w-[70%] text-xs text-gray-400 shadow-2xs'>
                                    <div className='w-2 h-2 rounded-full bg-primary animate-ping'></div>
                                    <span>Thinking and consulting healthcare guidelines...</span>
                                </div>
                            )}

                            {saveSuccessMessage && (
                                <div className='p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] rounded-xl flex items-center gap-2'>
                                    <Check className='w-4 h-4 text-emerald-600' />
                                    {saveSuccessMessage}
                                </div>
                            )}

                            <div ref={messagesEndRef} />
                        </div>
                    )}

                    {/* ============================================================== */}
                    {/* TAB 2: Conversation History */}
                    {/* ============================================================== */}
                    {activeTab === 'history' && (
                        <div className='flex-1 p-4 overflow-y-auto bg-slate-50 text-xs flex flex-col gap-2.5'>
                            <div className='flex items-center justify-between pb-2 border-b border-gray-200'>
                                <h4 className='font-bold text-gray-800 text-xs flex items-center gap-1.5'>
                                    <History className='w-4 h-4 text-primary' />
                                    Your Past Consultations
                                </h4>
                                <button
                                    onClick={handleStartNewChat}
                                    className='px-2.5 py-1 bg-primary text-white rounded-lg text-[11px] font-semibold hover:bg-indigo-700 transition flex items-center gap-1'
                                >
                                    <Plus className='w-3 h-3' />
                                    New Chat
                                </button>
                            </div>

                            {conversationsList.length === 0 ? (
                                <div className='text-center py-12 text-gray-400'>
                                    <Clock className='w-8 h-8 mx-auto mb-2 opacity-40' />
                                    <p>No past conversations recorded yet.</p>
                                </div>
                            ) : (
                                conversationsList.map((conv) => (
                                    <div
                                        key={conv._id}
                                        onClick={() => handleLoadConversation(conv._id)}
                                        className='p-3 bg-white rounded-2xl border border-gray-200 hover:border-primary cursor-pointer transition shadow-2xs flex items-start justify-between group'
                                    >
                                        <div className='flex-1 min-w-0 pr-2'>
                                            <h5 className='font-bold text-gray-900 truncate'>{conv.title}</h5>
                                            <p className='text-[11px] text-gray-500 truncate mt-0.5'>{conv.lastMessage || 'No preview'}</p>
                                            <div className='flex items-center gap-2 mt-1.5 text-[10px] text-gray-400'>
                                                <span>{new Date(conv.updatedAt).toLocaleDateString()}</span>
                                                <span>•</span>
                                                <span>{conv.messageCount} messages</span>
                                                {conv.hasPrescription && (
                                                    <span className='bg-indigo-50 text-primary font-medium px-1.5 rounded'>
                                                        Prescription attached
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <button
                                            onClick={async (e) => {
                                                e.stopPropagation()
                                                if (!window.confirm('Delete this conversation?')) return
                                                try {
                                                    await axios.delete(`${backendUrl}/api/assistant/conversations/${conv._id}`, {
                                                        headers: { token }
                                                    })
                                                    setConversationsList((prev) => prev.filter((c) => c._id !== conv._id))
                                                    if (conversationId === conv._id) handleStartNewChat()
                                                } catch {}
                                            }}
                                            className='p-1.5 text-gray-400 hover:text-red-600 rounded-lg transition opacity-0 group-hover:opacity-100'
                                            title='Delete Conversation'
                                        >
                                            <Trash2 className='w-3.5 h-3.5' />
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* ============================================================== */}
                    {/* TAB 3: Saved Prescriptions */}
                    {/* ============================================================== */}
                    {activeTab === 'prescriptions' && (
                        <div className='flex-1 p-4 overflow-y-auto bg-slate-50 text-xs flex flex-col gap-2.5'>
                            <div className='flex items-center justify-between pb-2 border-b border-gray-200'>
                                <h4 className='font-bold text-gray-800 text-xs flex items-center gap-1.5'>
                                    <FileCheck className='w-4 h-4 text-primary' />
                                    My Saved Prescriptions ({savedPrescriptionsList.length})
                                </h4>
                                <button
                                    onClick={() => setPrescriptionModalOpen(true)}
                                    className='px-2.5 py-1 bg-primary text-white rounded-lg text-[11px] font-semibold hover:bg-indigo-700 transition flex items-center gap-1'
                                >
                                    <Upload className='w-3 h-3' />
                                    Upload New
                                </button>
                            </div>

                            {savedPrescriptionsList.length === 0 ? (
                                <div className='text-center py-12 text-gray-400'>
                                    <FileText className='w-8 h-8 mx-auto mb-2 opacity-40' />
                                    <p>No saved prescriptions found in your account.</p>
                                    <button
                                        onClick={() => setPrescriptionModalOpen(true)}
                                        className='mt-3 px-3 py-1.5 bg-primary text-white rounded-xl text-xs font-semibold'
                                    >
                                        Upload Prescription
                                    </button>
                                </div>
                            ) : (
                                savedPrescriptionsList.map((rx) => (
                                    <div
                                        key={rx._id}
                                        className='p-3 bg-white rounded-2xl border border-gray-200 shadow-2xs flex flex-col gap-2'
                                    >
                                        <div className='flex items-start justify-between'>
                                            <div>
                                                <h5 className='font-bold text-gray-900'>{rx.fileName}</h5>
                                                <p className='text-[11px] text-gray-600'>
                                                    {rx.doctorName ? `Dr. ${rx.doctorName}` : 'Doctor Unspecified'}{' '}
                                                    {rx.prescriptionDate && `• Date: ${rx.prescriptionDate}`}
                                                </p>
                                            </div>
                                            <button
                                                onClick={async () => {
                                                    if (!window.confirm('Delete this saved prescription?')) return
                                                    try {
                                                        await axios.delete(`${backendUrl}/api/assistant/prescriptions/${rx._id}`, {
                                                            headers: { token }
                                                        })
                                                        setSavedPrescriptionsList((prev) => prev.filter((p) => p._id !== rx._id))
                                                    } catch {}
                                                }}
                                                className='text-gray-400 hover:text-red-600 p-1'
                                                title='Delete Prescription'
                                            >
                                                <Trash2 className='w-3.5 h-3.5' />
                                            </button>
                                        </div>

                                        {rx.medicines?.length > 0 && (
                                            <div className='p-2 bg-gray-50 rounded-xl text-[11px] text-gray-700'>
                                                <strong className='text-gray-900 text-[10px] uppercase tracking-wider block mb-1'>
                                                    Prescribed Medicines:
                                                </strong>
                                                <div className='flex flex-wrap gap-1'>
                                                    {rx.medicines.map((m, idx) => (
                                                        <span
                                                            key={idx}
                                                            className='bg-white px-2 py-0.5 rounded-md border border-gray-200 text-[10px]'
                                                        >
                                                            {m.name} {m.strength && `(${m.strength})`}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        <div className='flex items-center gap-2 pt-1'>
                                            <button
                                                onClick={() => {
                                                    setActivePrescriptionContext({
                                                        fileName: rx.fileName,
                                                        summary: `Saved prescription for ${rx.patientName || 'patient'} by ${rx.doctorName || 'doctor'}`,
                                                        medicines: rx.medicines || []
                                                    })
                                                    setActiveTab('chat')
                                                    handleSendMessage(
                                                        `Explain the medicines in my prescription "${rx.fileName}" in simple terms.`
                                                    )
                                                }}
                                                className='px-2 py-1 bg-indigo-50 hover:bg-primary hover:text-white text-primary text-[10px] font-semibold rounded-lg transition'
                                            >
                                                Ask AI About This
                                            </button>
                                            {rx.fileUrl && (
                                                <a
                                                    href={rx.fileUrl.startsWith('http') ? rx.fileUrl : `${backendUrl}${rx.fileUrl}`}
                                                    target='_blank'
                                                    rel='noopener noreferrer'
                                                    className='px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-semibold rounded-lg transition flex items-center gap-1'
                                                >
                                                    <Eye className='w-3 h-3' />
                                                    View Original
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* Quick Suggestion Chips (when chat is empty/fresh) */}
                    {activeTab === 'chat' && messages.length <= 2 && (
                        <div className='px-3 py-2 bg-white border-t border-gray-100 flex items-center gap-1.5 overflow-x-auto text-[11px]'>
                            {quickPrompts.map((chip, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => handleSendMessage(chip)}
                                    className='px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 whitespace-nowrap transition'
                                >
                                    {chip}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Chat Input & Voice Toolbar */}
                    {activeTab === 'chat' && (
                        <div className='p-3 bg-white border-t border-gray-200 flex flex-col gap-2'>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault()
                                    handleSendMessage()
                                }}
                                className='flex items-center gap-1.5'
                            >
                                {/* Upload Prescription Button */}
                                <button
                                    type='button'
                                    onClick={() => setPrescriptionModalOpen(true)}
                                    title='Upload Prescription (Image or PDF)'
                                    className='p-2 bg-gray-100 hover:bg-indigo-50 hover:text-primary text-gray-600 rounded-xl transition shrink-0'
                                >
                                    <Paperclip className='w-4 h-4' />
                                </button>

                                {/* Voice Conversation Mode Button */}
                                <button
                                    type='button'
                                    onClick={toggleVoiceMode}
                                    title={voiceModeActive ? 'Stop Voice Conversation' : 'Start Voice Conversation'}
                                    className={`p-2 rounded-xl transition shrink-0 flex items-center gap-1 ${
                                        voiceModeActive
                                            ? 'bg-red-600 text-white animate-pulse'
                                            : 'bg-gray-100 hover:bg-indigo-50 hover:text-primary text-gray-600'
                                    }`}
                                >
                                    <Radio className='w-4 h-4' />
                                    <span className='hidden sm:inline text-[10px] font-bold'>Voice</span>
                                </button>

                                {/* Speech-to-Text Microphone Button */}
                                {isSpeechRecognitionSupported() && (
                                    <button
                                        type='button'
                                        onClick={isListening ? stopListening : () => startListening(false)}
                                        title={isListening ? 'Stop Listening' : 'Speak into input'}
                                        className={`p-2 rounded-xl transition shrink-0 ${
                                            isListening
                                                ? 'bg-red-500 text-white animate-bounce shadow-md'
                                                : 'bg-gray-100 hover:bg-indigo-50 hover:text-primary text-gray-600'
                                        }`}
                                    >
                                        {isListening ? <MicOff className='w-4 h-4' /> : <Mic className='w-4 h-4' />}
                                    </button>
                                )}

                                {/* Message Input */}
                                <input
                                    type='text'
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    placeholder={
                                        selectedLanguage === 'hi'
                                            ? 'लक्षण या डॉक्टर के बारे में पूछें...'
                                            : selectedLanguage === 'hinglish'
                                            ? 'Symptoms ya doctor ke bare me poochein...'
                                            : selectedLanguage === 'pa'
                                            ? 'ਆਪਣੇ ਲੱਛਣਾਂ ਜਾਂ ਡਾਕਟਰ ਬਾਰੇ ਪੁੱਛੋ...'
                                            : 'Ask about symptoms, prescription, or doctors...'
                                    }
                                    maxLength={2000}
                                    className='flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs outline-none focus:border-primary focus:bg-white transition'
                                />

                                {/* Send Button */}
                                <button
                                    type='submit'
                                    disabled={loading || !input.trim()}
                                    className='p-2 bg-primary hover:bg-indigo-700 text-white rounded-xl shadow-xs transition disabled:opacity-40 shrink-0'
                                >
                                    <Send className='w-4 h-4' />
                                </button>
                            </form>
                        </div>
                    )}
                </div>
            )}

            {/* ============================================================== */}
            {/* MODAL 1: Upload Prescription Modal */}
            {/* ============================================================== */}
            {prescriptionModalOpen && (
                <div className='fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in'>
                    <div className='bg-white w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-gray-200 flex flex-col gap-4'>
                        <div className='flex items-center justify-between border-b pb-3'>
                            <div className='flex items-center gap-2'>
                                <FileText className='w-5 h-5 text-primary' />
                                <h3 className='font-bold text-base text-gray-900'>Upload Doctor's Prescription</h3>
                            </div>
                            <button
                                onClick={() => {
                                    setPrescriptionModalOpen(false)
                                    setUploadedFile(null)
                                    setPreviewUrl(null)
                                }}
                                className='p-1 text-gray-400 hover:text-gray-700'
                            >
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        {/* Privacy & Safety Consent Note */}
                        <div className='p-3 bg-blue-50 border border-blue-200 rounded-2xl text-[11px] text-blue-900 flex items-start gap-2'>
                            <Shield className='w-4 h-4 text-primary shrink-0 mt-0.5' />
                            <div>
                                <strong>Secure Health Record Processing:</strong> Prescriptions are analyzed using Google Gemini
                                Vision for your personal guidance only. Handwriting OCR may have errors; never alter medications
                                without consulting your doctor or pharmacist.
                            </div>
                        </div>

                        {/* File Upload Area */}
                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className='border-2 border-dashed border-gray-300 hover:border-primary rounded-2xl p-6 text-center cursor-pointer transition bg-gray-50/50 flex flex-col items-center justify-center gap-2'
                        >
                            <input
                                ref={fileInputRef}
                                type='file'
                                accept='image/jpeg,image/png,image/webp,application/pdf'
                                onChange={handleFileSelect}
                                className='hidden'
                            />

                            <Upload className='w-8 h-8 text-primary' />
                            <p className='text-xs font-semibold text-gray-800'>
                                Click to browse or drop prescription file here
                            </p>
                            <p className='text-[10px] text-gray-400'>
                                Supported formats: JPG, PNG, WEBP, or PDF document (Max 10 MB)
                            </p>
                        </div>

                        {/* Selected File Preview */}
                        {uploadedFile && (
                            <div className='p-3 bg-gray-50 border border-gray-200 rounded-2xl flex items-center justify-between'>
                                <div className='flex items-center gap-3 truncate'>
                                    {previewUrl ? (
                                        <img
                                            src={previewUrl}
                                            alt='Prescription Preview'
                                            className='w-12 h-12 rounded-lg object-cover border'
                                        />
                                    ) : (
                                        <div className='w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center text-red-600 font-bold text-xs'>
                                            PDF
                                        </div>
                                    )}
                                    <div className='truncate'>
                                        <p className='text-xs font-bold text-gray-900 truncate'>{uploadedFile.name}</p>
                                        <p className='text-[10px] text-gray-500'>
                                            {(uploadedFile.size / 1024 / 1024).toFixed(2)} MB • {uploadedFile.type}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        setUploadedFile(null)
                                        setPreviewUrl(null)
                                    }}
                                    className='text-red-500 hover:text-red-700 p-1 text-xs'
                                >
                                    <Trash2 className='w-4 h-4' />
                                </button>
                            </div>
                        )}

                        <div className='flex items-center justify-end gap-2 pt-2'>
                            <button
                                onClick={() => {
                                    setPrescriptionModalOpen(false)
                                    setUploadedFile(null)
                                }}
                                className='px-4 py-2 border border-gray-300 rounded-xl text-xs font-medium text-gray-700 hover:bg-gray-50'
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleUploadPrescriptionSubmit}
                                disabled={!uploadedFile || uploadingPrescription}
                                className='px-5 py-2 bg-primary hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs disabled:opacity-40 transition flex items-center gap-1.5'
                            >
                                {uploadingPrescription ? (
                                    <>
                                        <div className='w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin'></div>
                                        Analyzing with Gemini Vision...
                                    </>
                                ) : (
                                    'Analyze Prescription'
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* MODAL 2: View Original Prescription Modal */}
            {/* ============================================================== */}
            {viewOriginalModalOpen && prescriptionData && (
                <div className='fixed inset-0 z-60 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in'>
                    <div className='bg-white w-full max-w-3xl max-h-[90vh] rounded-3xl p-6 shadow-2xl flex flex-col gap-4 overflow-hidden'>
                        <div className='flex items-center justify-between border-b pb-3'>
                            <div>
                                <h3 className='font-bold text-base text-gray-900'>Prescription Document Details</h3>
                                <p className='text-xs text-gray-500'>{prescriptionData.fileName}</p>
                            </div>
                            <button onClick={() => setViewOriginalModalOpen(false)} className='p-1 text-gray-400 hover:text-gray-700'>
                                <X className='w-5 h-5' />
                            </button>
                        </div>

                        <div className='flex-1 overflow-y-auto flex flex-col sm:flex-row gap-4'>
                            {/* Original Document / Preview */}
                            <div className='sm:w-1/2 bg-gray-100 rounded-2xl p-2 flex items-center justify-center border overflow-hidden min-h-[220px]'>
                                {prescriptionData.fileUrl ? (
                                    prescriptionData.fileType?.includes('pdf') ? (
                                        <iframe
                                            src={
                                                prescriptionData.fileUrl.startsWith('http')
                                                    ? prescriptionData.fileUrl
                                                    : `${backendUrl}${prescriptionData.fileUrl}`
                                            }
                                            title='Prescription PDF'
                                            className='w-full h-80 rounded-lg'
                                        />
                                    ) : (
                                        <img
                                            src={
                                                prescriptionData.fileUrl.startsWith('http')
                                                    ? prescriptionData.fileUrl
                                                    : `${backendUrl}${prescriptionData.fileUrl}`
                                            }
                                            alt='Prescription'
                                            className='max-h-80 w-auto rounded-lg object-contain'
                                        />
                                    )
                                ) : (
                                    <span className='text-xs text-gray-400'>Preview not available</span>
                                )}
                            </div>

                            {/* Extracted Information Summary */}
                            <div className='sm:w-1/2 flex flex-col gap-3 text-xs'>
                                <div className='grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded-2xl border text-[11px]'>
                                    <div>
                                        <span className='text-gray-400 block'>Patient Name</span>
                                        <strong className='text-gray-800'>{prescriptionData.patientName || 'Unspecified'}</strong>
                                    </div>
                                    <div>
                                        <span className='text-gray-400 block'>Doctor Name</span>
                                        <strong className='text-gray-800'>{prescriptionData.doctorName || 'Unspecified'}</strong>
                                    </div>
                                    <div>
                                        <span className='text-gray-400 block'>Hospital / Clinic</span>
                                        <strong className='text-gray-800'>{prescriptionData.hospitalName || 'Unspecified'}</strong>
                                    </div>
                                    <div>
                                        <span className='text-gray-400 block'>Date</span>
                                        <strong className='text-gray-800'>{prescriptionData.date || 'Unspecified'}</strong>
                                    </div>
                                </div>

                                {/* Medicines Table */}
                                <div>
                                    <div className='flex items-center justify-between mb-1.5'>
                                        <strong className='text-gray-900 font-bold'>
                                            Extracted Medicines ({prescriptionData.medicines?.length || 0})
                                        </strong>
                                        <button
                                            onClick={() => setEditingMedicines(!editingMedicines)}
                                            className='text-[10px] text-primary flex items-center gap-1 font-semibold hover:underline'
                                        >
                                            <Edit3 className='w-3 h-3' />
                                            {editingMedicines ? 'Done Editing' : 'Edit Text'}
                                        </button>
                                    </div>

                                    <div className='max-h-48 overflow-y-auto space-y-2 pr-1'>
                                        {prescriptionData.medicines?.map((med, idx) => (
                                            <div key={idx} className='p-2 bg-white rounded-xl border border-gray-200 shadow-2xs text-[11px]'>
                                                {editingMedicines ? (
                                                    <div className='flex flex-col gap-1'>
                                                        <input
                                                            type='text'
                                                            value={med.name}
                                                            onChange={(e) => {
                                                                const updated = [...prescriptionData.medicines]
                                                                updated[idx].name = e.target.value
                                                                setPrescriptionData({ ...prescriptionData, medicines: updated })
                                                            }}
                                                            className='p-1 border rounded text-xs font-semibold'
                                                            placeholder='Medicine Name'
                                                        />
                                                        <div className='grid grid-cols-2 gap-1'>
                                                            <input
                                                                type='text'
                                                                value={med.dosage || ''}
                                                                onChange={(e) => {
                                                                    const updated = [...prescriptionData.medicines]
                                                                    updated[idx].dosage = e.target.value
                                                                    setPrescriptionData({ ...prescriptionData, medicines: updated })
                                                                }}
                                                                className='p-1 border rounded text-[10px]'
                                                                placeholder='Dosage'
                                                            />
                                                            <input
                                                                type='text'
                                                                value={med.instructions || ''}
                                                                onChange={(e) => {
                                                                    const updated = [...prescriptionData.medicines]
                                                                    updated[idx].instructions = e.target.value
                                                                    setPrescriptionData({ ...prescriptionData, medicines: updated })
                                                                }}
                                                                className='p-1 border rounded text-[10px]'
                                                                placeholder='Instructions (e.g. after food)'
                                                            />
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div>
                                                        <div className='flex items-center justify-between'>
                                                            <span className='font-bold text-gray-900'>{med.name}</span>
                                                            {med.strength && <span className='text-gray-500 font-medium'>{med.strength}</span>}
                                                        </div>
                                                        <div className='text-gray-600 text-[10px] mt-0.5'>
                                                            Dosage: {med.dosage || '-'} • Frequency: {med.frequency || '-'} • Duration:{' '}
                                                            {med.duration || '-'}
                                                        </div>
                                                        <div className='text-indigo-700 text-[10px] mt-0.5 font-medium'>
                                                            Instructions: {med.instructions || '-'}
                                                        </div>
                                                        {med.isUnclear && (
                                                            <div className='mt-1 text-[9px] text-amber-800 bg-amber-50 p-1 rounded border border-amber-200'>
                                                                ⚠️ Handwriting was unclear. Please verify with pharmacist.
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {prescriptionData.advice && (
                                    <div className='p-2.5 bg-blue-50/50 rounded-xl border border-blue-100'>
                                        <strong className='text-blue-900 font-bold block mb-0.5'>Doctor's Notes & Advice:</strong>
                                        <p className='text-gray-700 leading-relaxed text-[11px]'>{prescriptionData.advice}</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className='flex items-center justify-between pt-3 border-t'>
                            <button
                                onClick={handleDownloadSummary}
                                className='px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-semibold flex items-center gap-1.5'
                            >
                                <Download className='w-3.5 h-3.5' />
                                Download Summary
                            </button>

                            <div className='flex items-center gap-2'>
                                {token && (
                                    <button
                                        onClick={handleSavePrescriptionToAccount}
                                        disabled={isSavingPrescription}
                                        className='px-4 py-2 bg-primary hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5'
                                    >
                                        <FileCheck className='w-3.5 h-3.5' />
                                        {isSavingPrescription ? 'Saving...' : 'Save to My Prescriptions'}
                                    </button>
                                )}
                                <button
                                    onClick={() => setViewOriginalModalOpen(false)}
                                    className='px-4 py-2 border rounded-xl text-xs font-medium text-gray-700 hover:bg-gray-50'
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default HealthcareAssistant
