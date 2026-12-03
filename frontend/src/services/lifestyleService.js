import api from './api'

export const getLifestyleRecommendations = async () => {
  const response = await api.get('/lifestyle/recommendations')
  return response.data?.data || null
}

export const getActivityLogs = async () => {
  const response = await api.get('/lifestyle/activity')
  return response.data?.data?.activityLogs || []
}

export const logActivity = async (payload) => {
  const response = await api.post('/lifestyle/activity', payload)
  return response.data?.data?.activity || null
}
