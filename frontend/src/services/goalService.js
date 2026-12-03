import api from './api'

export const getGoals = async () => {
  const response = await api.get('/goals')
  return response.data?.data?.goals || []
}

export const getGoal = async (id) => {
  const response = await api.get(`/goals/${encodeURIComponent(id)}`)
  return response.data?.data?.goal
}

export const createGoal = async (payload) => {
  const response = await api.post('/goals', payload)
  return response.data?.data?.goal
}

export const updateGoal = async (id, payload) => {
  const response = await api.put(`/goals/${encodeURIComponent(id)}`, payload)
  return response.data?.data?.goal
}

export const deleteGoal = async (id) => {
  const response = await api.delete(`/goals/${encodeURIComponent(id)}`)
  return response.data?.success === true
}

export const getGoalSuggestions = async () => {
  const response = await api.get('/goals/suggestions')
  return response.data?.data?.suggestions || []
}
