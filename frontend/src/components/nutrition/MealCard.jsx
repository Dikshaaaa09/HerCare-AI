import { Plus } from 'lucide-react'

export default function MealCard({ meal, onLogMeal, logging = false }) {
  if (!meal) return null

  return (
    <div className="meal-card nutrition-meal-card">
      <div className="meal-card-top">
        <h4>{meal.name}</h4>
        <div className="meal-badge">{meal.mealType || 'Meal'}</div>
      </div>

      <p className="meal-description">{meal.whySuggested}</p>
      {meal.whyThisHelps && (
        <p className="muted-copy nutrition-why-helps">{meal.whyThisHelps}</p>
      )}

      <div className="nutrition-macro-badges">
        <span className="macro-badge">{meal.calories ?? '--'} kcal</span>
        <span className="macro-badge">Protein: {meal.protein ?? '--'}g</span>
        <span className="macro-badge">Fiber: {meal.fiber ?? '--'}g</span>
        <span className="macro-badge">Carbs: {meal.carbohydrates ?? '--'}g</span>
      </div>

      {onLogMeal && (
        <button
          type="button"
          className="btn btn-secondary nutrition-quick-log-btn"
          disabled={logging}
          onClick={() => onLogMeal(meal)}
        >
          <Plus size={14} /> {logging ? 'Logging...' : '+ Log This Meal'}
        </button>
      )}
    </div>
  )
}
