import api from './api'

export const getPeriods = async () => {
  const response = await api.get('/menstrual')
  return response.data?.data?.periods || []
}

export const getPeriodSummary = async () => {
  const response = await api.get('/menstrual/summary')
  return response.data?.data?.summary || null
}

export const savePeriod = async (payload) => {
  const response = await api.post('/menstrual', payload)
  return response.data?.data?.period || null
}

export const updatePeriod = async (id, payload) => {
  const response = await api.put(`/menstrual/${encodeURIComponent(id)}`, payload)
  return response.data?.data?.period || null
}

export const deletePeriod = async (id) => {
  const response = await api.delete(`/menstrual/${encodeURIComponent(id)}`)
  return response.data?.success === true
}
