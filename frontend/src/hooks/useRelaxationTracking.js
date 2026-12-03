import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { getRelaxationHistory, logRelaxationSession } from '../services/relaxationService'

export default function useRelaxationTracking() {
  const navigate = useNavigate()
  const [sessions, setSessions] = useState(null)
  const loading = sessions === null
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadHistory = useCallback(async () => {
    try {
      setSessions(await getRelaxationHistory())
    } catch (requestError) {
      setSessions((current) => current || [])
      if (requestError?.response?.status === 401) {
        navigate('/login', { replace: true })
      } else {
        setError(requestError.response?.data?.message || 'Unable to load completed session history.')
      }
    }
  }, [navigate])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const completeSession = useCallback(async (sessionType, durationMinutes, extra = {}) => {
    setError('')
    setSuccess('')
    setSaving(true)
    try {
      await logRelaxationSession({ sessionType, durationMinutes, completed: true, ...extra })
      setSuccess('Completed session saved.')
      await loadHistory()
    } catch (requestError) {
      if (requestError?.response?.status === 401) {
        navigate('/login', { replace: true })
      } else {
        setError(requestError.response?.data?.message || 'The completed session could not be saved.')
      }
    } finally {
      setSaving(false)
    }
  }, [loadHistory, navigate])

  return { sessions, loading, saving, error, success, completeSession }
}
