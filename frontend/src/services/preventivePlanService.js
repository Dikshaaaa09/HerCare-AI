import api from './api'

export const getPreventivePlan = async () => {
  const response = await api.get('/preventive-plan')
  return response.data?.data || null
}
