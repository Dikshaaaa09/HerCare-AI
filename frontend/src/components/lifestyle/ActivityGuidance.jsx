export default function ActivityGuidance({ guidance = [] }) {
  return (
    <div className="info-panel">
      <div className="panel-header">
        <h3>Personalized activity guidance</h3>
      </div>
      <ul className="check-list">
        {guidance.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}
