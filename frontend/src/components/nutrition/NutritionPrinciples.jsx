export default function NutritionPrinciples({ items = [] }) {
  return (
    <div className="info-panel">
      <div className="panel-header">
        <h3>Healthy Eating Principles</h3>
      </div>
      <ul className="check-list">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}
