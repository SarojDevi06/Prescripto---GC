/**
 * Web Speech API Utilities for Prescripto Multilingual AI Assistant
 * Provides Cross-Browser Speech-to-Text (STT) and Text-to-Speech (TTS)
 */

export const LANGUAGE_OPTIONS = [
    { code: 'auto', name: 'Auto Detect', bcp47: 'en-IN', label: 'Auto Detect (स्वचालित)' },
    { code: 'en', name: 'English', bcp47: 'en-IN', label: 'English (India)' },
    { code: 'hi', name: 'Hindi', bcp47: 'hi-IN', label: 'हिन्दी (Hindi)' },
    { code: 'hinglish', name: 'Hinglish', bcp47: 'hi-IN', label: 'Hinglish (Hindi in Latin Script)' },
    { code: 'pa', name: 'Punjabi', bcp47: 'pa-IN', label: 'ਪੰਜਾਬੀ (Punjabi)' },
    { code: 'ur', name: 'Urdu', bcp47: 'ur-IN', label: 'اردو (Urdu)' },
    { code: 'bn', name: 'Bengali', bcp47: 'bn-IN', label: 'বাংলা (Bengali)' },
    { code: 'ta', name: 'Tamil', bcp47: 'ta-IN', label: 'தமிழ் (Tamil)' },
    { code: 'te', name: 'Telugu', bcp47: 'te-IN', label: 'తెలుగు (Telugu)' },
    { code: 'mr', name: 'Marathi', bcp47: 'mr-IN', label: 'मराठी (Marathi)' },
    { code: 'gu', name: 'Gujarati', bcp47: 'gu-IN', label: 'ગુજરાતી (Gujarati)' },
    { code: 'ml', name: 'Malayalam', bcp47: 'ml-IN', label: 'മലയാളം (Malayalam)' },
    { code: 'kn', name: 'Kannada', bcp47: 'kn-IN', label: 'ಕನ್ನಡ (Kannada)' },
    { code: 'or', name: 'Odia', bcp47: 'or-IN', label: 'ଓଡ଼ିଆ (Odia)' }
]

export const getBcp47ForLanguage = (langCode = 'auto') => {
    const item = LANGUAGE_OPTIONS.find((l) => l.code === langCode)
    return item ? item.bcp47 : 'en-IN'
}

/**
 * Check Speech Recognition Support
 */
export const isSpeechRecognitionSupported = () => {
    return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
}

/**
 * Check Speech Synthesis Support
 */
export const isSpeechSynthesisSupported = () => {
    return typeof window !== 'undefined' && 'speechSynthesis' in window
}

/**
 * Create Speech Recognition Instance
 */
export const createSpeechRecognizer = ({ lang = 'en-IN', onResult, onError, onEnd }) => {
    if (!isSpeechRecognitionSupported()) return null

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()

    recognition.continuous = false
    recognition.interimResults = false
    recognition.lang = lang
    recognition.maxAlternatives = 1

    recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || ''
        if (onResult) onResult(transcript)
    }

    recognition.onerror = (event) => {
        console.warn('Speech recognition error:', event.error)
        if (onError) onError(event.error)
    }

    recognition.onend = () => {
        if (onEnd) onEnd()
    }

    return recognition
}

/**
 * Text-to-Speech Helper
 */
let activeUtterance = null

export const stopSpeech = () => {
    if (isSpeechSynthesisSupported()) {
        try {
            window.speechSynthesis.cancel()
            activeUtterance = null
        } catch {
            // ignore
        }
    }
}

export const pauseSpeech = () => {
    if (isSpeechSynthesisSupported()) {
        try {
            window.speechSynthesis.pause()
        } catch {
            // ignore
        }
    }
}

export const resumeSpeech = () => {
    if (isSpeechSynthesisSupported()) {
        try {
            window.speechSynthesis.resume()
        } catch {
            // ignore
        }
    }
}

export const speakText = ({
    text,
    lang = 'en-IN',
    onStart,
    onEnd,
    onError
}) => {
    if (!isSpeechSynthesisSupported()) {
        if (onError) onError(new Error('Speech synthesis is not supported on this browser.'))
        return false
    }

    stopSpeech()

    if (!text || !text.trim()) return false

    // Clean markdown symbols for cleaner pronunciation
    const cleanText = text
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/`{1,3}(.*?)`{1,3}/g, '$1')
        .replace(/#+\s+/g, '')
        .replace(/\[(.*?)\]\(.*?\)/g, '$1')
        .replace(/⚠️/g, 'Warning: ')
        .slice(0, 1000) // Keep speech readable

    const utterance = new SpeechSynthesisUtterance(cleanText)
    utterance.lang = lang

    // Try finding matching voice
    const voices = window.speechSynthesis.getVoices()
    if (voices && voices.length > 0) {
        const langPrefix = lang.split('-')[0].toLowerCase()
        const match =
            voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
            voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
            voices.find((v) => v.lang.toLowerCase().startsWith('en'))

        if (match) utterance.voice = match
    }

    utterance.rate = 1.0
    utterance.pitch = 1.0

    utterance.onstart = () => {
        activeUtterance = utterance
        if (onStart) onStart()
    }

    utterance.onend = () => {
        activeUtterance = null
        if (onEnd) onEnd()
    }

    utterance.onerror = (e) => {
        activeUtterance = null
        if (onError) onError(e)
    }

    window.speechSynthesis.speak(utterance)
    return true
}
