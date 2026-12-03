import api from './api'

export const getWellnessReport = async () => {
  const response = await api.get('/reports')
  return response.data?.data?.report || null
}
