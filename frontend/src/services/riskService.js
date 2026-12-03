import api from './api'

export const fetchCurrentProfile = async () => {
  const response = await api.get('/profile')
  return response.data?.data?.profile || null
}

export const runRiskAssessment = async (payload = {}) => {
  const response = await api.post('/risk-assessment', payload)
  return response.data?.data?.assessment || null
}

export const fetchRiskHistory = async () => {
  const response = await api.get('/risk-assessment/history')
  return response.data?.data?.history || []
}
