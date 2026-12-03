export default function LifestyleHeader({ title = 'Personalized Lifestyle', subtitle = 'Build sustainable activity and healthy daily habits.' }) {
  return (
    <div className="page-header-block">
      <div className="eyebrow">Lifestyle guidance</div>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </div>
  )
}
