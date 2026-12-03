import api from './api'

export const getNutritionRecommendations = async () => {
  const response = await api.get('/nutrition/recommendations')
  return response.data?.data || null
}

// Meal‑tracking API helpers
export const logMeal = async (payload) => {
  const response = await api.post('/nutrition/meals', payload)
  return response.data?.data?.meal || null
}

export const getMeals = async (date) => {
  const response = await api.get(`/nutrition/meals?date=${date}`)
  return response.data?.data?.meals || []
}

export const updateMeal = async (id, payload) => {
  const response = await api.put(`/nutrition/meals/${id}`, payload)
  return response.data?.data?.meal || null
}

export const deleteMeal = async (id) => {
  const response = await api.delete(`/nutrition/meals/${id}`)
  return response.data?.success
}

export const getWaterIntake = async (date) => {
  const response = await api.get(`/nutrition/water?date=${date}`)
  return response.data?.data?.water || { date, glasses: 0 }
}

export const logWaterIntake = async (date, glasses) => {
  const response = await api.post('/nutrition/water', { date, glasses })
  return response.data?.data?.water || { date, glasses }
}
