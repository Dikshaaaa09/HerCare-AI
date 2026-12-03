import axios from 'axios'

const configuredApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')
const API_BASE_URL = configuredApiBaseUrl.replace(/\/api$/i, '')

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
})

export const setAuthToken = (token) => {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`
  } else {
    delete api.defaults.headers.common.Authorization
  }
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      setAuthToken(null)
      localStorage.removeItem('hercare_token')
      localStorage.removeItem('hercare_user')
      sessionStorage.removeItem('hercare_token')
      sessionStorage.removeItem('hercare_user')
      localStorage.removeItem('hercare_profile_draft')
      sessionStorage.removeItem('hercare_profile_draft')
      sessionStorage.removeItem('hercare_last_risk_result')
      window.dispatchEvent(new Event('hercare:auth-expired'))
    }

    return Promise.reject(error)
  },
)

export default api
