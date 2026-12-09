import axios from 'axios'
import { getBackendUrl } from './backendUrl'

const DEFAULT_TIMEOUT_MS = 25000

export const getApiErrorMessage = (error, fallback = 'Unable to complete request. Please try again.') => {
    const serverMessage = error?.response?.data?.message
    if (serverMessage && typeof serverMessage === 'string') {
        return serverMessage
    }

    if (error?.userMessage && typeof error.userMessage === 'string') {
        return error.userMessage
    }

    const status = error?.response?.status
    if (status === 502 || status === 504) {
        return 'Backend server is unreachable or starting up (HTTP ' + status + '). Please verify the backend service is running on port 3000.'
    }
    if (status === 503) {
        return 'Service temporarily unavailable. Please wait a moment and try again.'
    }
    if (error?.code === 'ECONNABORTED') {
        return 'Request timed out while waiting for the server. Please try again.'
    }
    if (!error?.response && error?.request) {
        return 'Cannot reach the backend server. Please ensure the backend is running.'
    }

    return fallback
}

const normalizeApiError = (error) => {
    if (error && !error.userMessage) {
        error.userMessage = getApiErrorMessage(error)
    }
    return Promise.reject(error)
}

export const apiClient = axios.create({
    baseURL: getBackendUrl(),
    timeout: DEFAULT_TIMEOUT_MS,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json'
    }
})

let interceptorsInitialized = false

export const setupApiInterceptors = () => {
    if (interceptorsInitialized) return
    interceptorsInitialized = true

    const resolvedBaseUrl = getBackendUrl()
    axios.defaults.baseURL = resolvedBaseUrl
    axios.defaults.timeout = DEFAULT_TIMEOUT_MS
    axios.defaults.withCredentials = true
    apiClient.defaults.baseURL = resolvedBaseUrl

    axios.interceptors.response.use((response) => response, normalizeApiError)
    apiClient.interceptors.response.use((response) => response, normalizeApiError)
}

setupApiInterceptors()

export default apiClient
