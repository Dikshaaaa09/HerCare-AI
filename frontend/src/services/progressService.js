import api from './api'

export const getProgressSummary = async (days = 30) => {
  const response = await api.get('/progress/summary', { params: { days } })
  return response.data?.data?.summary
}

export const getProgressTrends = async (days = 30) => {
  const response = await api.get('/progress/trends', { params: { days } })
  return response.data?.data?.trends
}
