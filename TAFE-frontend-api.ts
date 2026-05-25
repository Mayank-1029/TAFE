import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios'
import store from '../store/store'
import { logout } from '../store/authSlice'
import { addToast } from '../store/uiSlice'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('authToken')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error: AxiosError) => {
    return Promise.reject(error)
  },
)

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response.data
  },
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      // Unauthorized - logout user
      store.dispatch(logout())
      store.dispatch(
        addToast({
          message: 'Session expired. Please login again.',
          type: 'error',
          duration: 3000,
        }),
      )
    }

    if (error.response?.status === 403) {
      store.dispatch(
        addToast({
          message: 'You do not have permission to perform this action.',
          type: 'error',
          duration: 3000,
        }),
      )
    }

    if (error.response?.status === 500) {
      store.dispatch(
        addToast({
          message: 'Server error. Please try again later.',
          type: 'error',
          duration: 3000,
        }),
      )
    }

    if (!error.response) {
      store.dispatch(
        addToast({
          message: 'Network error. Please check your connection.',
          type: 'error',
          duration: 3000,
        }),
      )
    }

    return Promise.reject(error)
  },
)

export default api
