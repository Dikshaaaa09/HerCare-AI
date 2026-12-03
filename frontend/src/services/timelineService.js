import api from './api'

export const getHealthTimeline = async (category = '') => {
  const response = await api.get('/timeline', {
    params: category ? { category } : {},
  })
  return response.data?.data?.events || []
}
