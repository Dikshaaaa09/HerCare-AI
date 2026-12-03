export default function SleepGuidance({ items }) {
  if (!items || items.length === 0) {
    return null
  }

  return (
    <div className="info-panel">
      <div className="panel-header">
        <h3>Sleep Hygiene Guidance</h3>
      </div>
      <ul className="check-list">
        {items.map((item, index) => (
          <li key={`${item}-${index}`}>{item}</li>
        ))}
      </ul>
    </div>
  )
}
