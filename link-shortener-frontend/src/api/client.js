import axios from 'axios'
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from '../utils/authStorage'

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

const api = axios.create({ baseURL, timeout: 25000 })

let refreshPromise = null

const refreshSession = async () => {
  const refreshToken = getRefreshToken()
  if (!refreshToken) throw new Error('Нет refresh-токена')
  const response = await axios.post(`${baseURL}/auth/refresh`, { refreshToken })
  saveTokens({ token: response.data.token, refreshToken: response.data.refreshToken })
  return response.data.token
}

api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const status = error.response?.status
    const isAuthRequest = typeof original?.url === 'string' && original.url.includes('/auth/')

    if (status === 401 && original && !original.retried && !isAuthRequest) {
      original.retried = true
      try {
        refreshPromise = refreshPromise || refreshSession()
        const token = await refreshPromise
        refreshPromise = null
        original.headers = original.headers || {}
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      } catch (refreshError) {
        refreshPromise = null
        clearTokens()
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('auth:expired'))
        return Promise.reject(refreshError)
      }
    }

    return Promise.reject(error)
  },
)

export const getApiError = (error, fallback = 'Не удалось выполнить запрос') =>
  error?.response?.data?.error || error?.response?.data?.message || error?.message || fallback

export default api
