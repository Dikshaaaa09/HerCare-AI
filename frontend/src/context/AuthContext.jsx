import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api, { setAuthToken } from '../services/api'

const AuthContext = createContext(null)

const clearUserScopedData = (userId) => {
  if (userId) {
    const profileDraftKey = `hercare_profile_draft:${userId}`
    const riskResultKey = `hercare_last_risk_result:${userId}`
    localStorage.removeItem(profileDraftKey)
    sessionStorage.removeItem(profileDraftKey)
    localStorage.removeItem(riskResultKey)
    sessionStorage.removeItem(riskResultKey)
  }

  localStorage.removeItem('hercare_profile_draft')
  sessionStorage.removeItem('hercare_profile_draft')
  sessionStorage.removeItem('hercare_last_risk_result')
}

const getStoredToken = () => {
  const localToken = localStorage.getItem('hercare_token')
  if (localToken) return localToken

  const sessionToken = sessionStorage.getItem('hercare_token')
  return sessionToken || null
}

const getStoredUser = () => {
  const localUser = localStorage.getItem('hercare_user')
  if (localUser) {
    try {
      return JSON.parse(localUser)
    } catch {
      return null
    }
  }

  const sessionUser = sessionStorage.getItem('hercare_user')
  if (sessionUser) {
    try {
      return JSON.parse(sessionUser)
    } catch {
      return null
    }
  }

  return null
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken())
  const [user, setUser] = useState(() => getStoredUser())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const handleAuthExpired = () => {
      clearUserScopedData(user?.id)
      setToken(null)
      setUser(null)
      setAuthToken(null)
    }

    window.addEventListener('hercare:auth-expired', handleAuthExpired)
    return () => window.removeEventListener('hercare:auth-expired', handleAuthExpired)
  }, [user?.id])

  useEffect(() => {
    const initializeAuth = async () => {
      if (!token) {
        setLoading(false)
        return
      }

      setAuthToken(token)

      try {
        const response = await api.get('/auth/me')
        const nextUser = response.data?.data?.user
        setUser(nextUser)
      } catch (error) {
        if (error.response?.status !== 401) {
          console.error('Unable to validate the saved session.', error)
        }
      } finally {
        setLoading(false)
      }
    }

    initializeAuth()
  }, [token])

  const persistAuth = useCallback((nextToken, nextUser, rememberMe) => {
    if (user?.id && user.id !== nextUser?.id) {
      clearUserScopedData(user.id)
    }
    clearUserScopedData()
    setAuthToken(nextToken)
    setToken(nextToken)
    setUser(nextUser)

    const storage = rememberMe ? localStorage : sessionStorage
    const otherStorage = rememberMe ? sessionStorage : localStorage

    storage.setItem('hercare_token', nextToken)
    storage.setItem('hercare_user', JSON.stringify(nextUser))
    otherStorage.removeItem('hercare_token')
    otherStorage.removeItem('hercare_user')
  }, [user])

  const register = useCallback(async (payload) => {
    return api.post('/auth/register', payload)
  }, [])

  const login = useCallback(async (payload) => {
    const response = await api.post('/auth/login', payload)
    const { token: newToken, user: nextUser } = response.data.data
    persistAuth(newToken, nextUser, payload.rememberMe)
    return response
  }, [persistAuth])

  const logout = useCallback(() => {
    clearUserScopedData(user?.id)
    setToken(null)
    setUser(null)
    setAuthToken(null)
    localStorage.removeItem('hercare_token')
    localStorage.removeItem('hercare_user')
    sessionStorage.removeItem('hercare_token')
    sessionStorage.removeItem('hercare_user')
  }, [user])

  const value = useMemo(
    () => ({
      token,
      user,
      loading,
      isAuthenticated: Boolean(token),
      login,
      register,
      logout,
    }),
    [token, user, loading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }

  return context
}
