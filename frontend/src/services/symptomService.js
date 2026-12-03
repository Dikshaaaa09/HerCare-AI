import api from './api'

export const getSymptomLogs = async (params = {}) => {
  const response = await api.get('/symptoms', { params })
  return response.data?.data?.symptomLogs || []
}

export const getSymptomSummary = async (params = {}) => {
  const response = await api.get('/symptoms/summary', { params })
  return response.data?.data?.summary || null
}

export const saveSymptomLog = async (payload) => {
  const response = await api.post('/symptoms', payload)
  return response.data?.data?.symptomLog || null
}

export const updateSymptomLog = async (id, payload) => {
  const response = await api.put(`/symptoms/${encodeURIComponent(id)}`, payload)
  return response.data?.data?.symptomLog || null
}

export const deleteSymptomLog = async (id) => {
  const response = await api.delete(`/symptoms/${encodeURIComponent(id)}`)
  return response.data?.success === true
}
