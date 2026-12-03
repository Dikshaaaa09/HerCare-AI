import { useState } from 'react'
import { logMeal } from '../../services/nutritionService'

export default function MealForm({ onMealAdded }) {
  const [mealType, setMealType] = useState('breakfast')
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Please enter a meal name before logging.')
      return
    }
    setError('')
    setSaving(true)
    try {
      await logMeal({ mealType, name: trimmedName, notes: notes.trim() })
      if (onMealAdded) await onMealAdded()
      setName('')
      setNotes('')
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to log this meal right now.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="info-panel nutrition-log-card">
      <div className="panel-header">
        <h3>Log a Meal</h3>
      </div>
      {error && <div className="form-alert error" role="alert">{error}</div>}
      <form onSubmit={handleSubmit} className="nutrition-meal-form" noValidate>
        <div className="input-group">
          <label htmlFor="nutrition-meal-type">Meal Type</label>
          <select id="nutrition-meal-type" value={mealType} onChange={(e) => setMealType(e.target.value)}>
            <option value="breakfast">Breakfast</option>
            <option value="snack">Mid-Morning Snack</option>
            <option value="lunch">Lunch</option>
            <option value="eveningSnack">Evening Snack</option>
            <option value="dinner">Dinner</option>
          </select>
        </div>
        <div className="input-group">
          <label htmlFor="nutrition-meal-name">Meal Name</label>
          <input
            id="nutrition-meal-name"
            type="text"
            value={name}
            placeholder="e.g., Moong Dal Chilla or Grilled Chicken Bowl"
            onChange={(e) => {
              setName(e.target.value)
              if (error) setError('')
            }}
          />
        </div>
        <div className="input-group">
          <label htmlFor="nutrition-meal-notes">Notes (optional)</label>
          <textarea
            id="nutrition-meal-notes"
            value={notes}
            placeholder="Portion size, prep notes, or how you felt"
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Adding Meal...' : 'Add Meal'}
        </button>
      </form>
    </div>
  )
}
