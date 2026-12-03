import MealCard from './MealCard'

export default function MealSection({ title, meals = [] }) {
  return (
    <section className="meal-section">
      <div className="meal-header-row">
        <h3>{title}</h3>
      </div>
      {meals.length === 0 ? (
        <p className="empty-inline">No tailored suggestions yet for this meal.</p>
      ) : (
        <div className="meal-grid">
          {meals.map((meal) => (
            <MealCard key={meal.foodId || meal.name} meal={meal} />
          ))}
        </div>
      )}
    </section>
  )
}
