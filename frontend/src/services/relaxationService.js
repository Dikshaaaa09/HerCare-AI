import api from './api'

export const getRelaxationHistory = async () => {
  const response = await api.get('/relaxation/history')
  return response.data?.data?.sessions || []
}

export const logRelaxationSession = async (payload) => {
  const response = await api.post('/relaxation/session', payload)
  return response.data?.data?.session || null
}

export const getRelaxationSummary = async () => {
  const response = await api.get('/relaxation/summary')
  return response.data?.data?.summary || null
}

export const getRelaxationRecommendation = async () => {
  const response = await api.get('/relaxation/recommendation')
  return response.data?.data?.recommendation || null
}
