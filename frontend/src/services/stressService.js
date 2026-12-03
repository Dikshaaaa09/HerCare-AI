import api from './api'

export const getStressLogs = async () => {
  const response = await api.get('/stress')
  return response.data?.data?.stressLogs || []
}

export const logStress = async (payload) => {
  const response = await api.post('/stress', payload)
  return response.data?.data?.stress || null
}

export const updateStress = async (id, payload) => {
  const response = await api.put(`/stress/${encodeURIComponent(id)}`, payload)
  return response.data?.data?.stress || null
}

export const deleteStress = async (id) => {
  const response = await api.delete(`/stress/${encodeURIComponent(id)}`)
  return response.data?.success === true
}

export const getStressSummary = async (days = 30) => {
  const response = await api.get('/stress/summary', { params: { days } })
  return response.data?.data?.summary || null
}
