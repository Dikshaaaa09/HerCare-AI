import api from './api'

export const getAdaptiveStatus = async () => {
  const response = await api.get('/adaptive/status')
  return response.data?.data
}

export const getAdaptivePlan = async () => {
  const response = await api.get('/adaptive/plan')
  return response.data?.data?.plan
}

export const generateAdaptivePlan = async () => {
  const response = await api.post('/adaptive/generate')
  return response.data?.data
}

export const getAdaptiveHistory = async (limit = 30) => {
  const response = await api.get('/adaptive/history', { params: { limit } })
  return response.data?.data?.history || []
}

export const submitRecommendationFeedback = async (payload) => {
  const response = await api.post('/adaptive/feedback', payload)
  return response.data?.data?.feedback
}
