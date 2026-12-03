import api from './api'

export const getSleepLogs = async () => {
  const response = await api.get('/sleep')
  return response.data?.data?.sleepLogs || []
}

export const logSleep = async (payload) => {
  const response = await api.post('/sleep', payload)
  return response.data?.data?.sleep || null
}

export const updateSleep = async (id, payload) => {
  const response = await api.put(`/sleep/${encodeURIComponent(id)}`, payload)
  return response.data?.data?.sleep || null
}

export const deleteSleep = async (id) => {
  const response = await api.delete(`/sleep/${encodeURIComponent(id)}`)
  return response.data?.success === true
}

export const getSleepSummary = async (days = 30) => {
  const response = await api.get('/sleep/summary', { params: { days } })
  return response.data?.data?.summary || null
}
