export default function NutritionHeader({ title = 'Personalized Nutrition', subtitle = 'Build balanced eating habits based on your preferences and lifestyle.' }) {
  return (
    <div className="page-header-block">
      <div className="eyebrow">Nutrition guidance</div>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </div>
  )
}
