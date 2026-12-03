export default function StressChart({ records }) {
  if (!records || records.length === 0) {
    return (
      <div className="info-panel sleep-stress-chart-card">
        <div className="panel-header">
          <h3>Stress Ratings Trend</h3>
        </div>
        <p className="muted-copy">No stress check-ins yet in this date range. Log a check-in above to view trends.</p>
      </div>
    )
  }

  const recent = records.slice(-7)

  return (
    <div className="info-panel sleep-stress-chart-card">
      <div className="panel-header">
        <h3>Stress Ratings Trend</h3>
      </div>
      <div className="stress-rating-chart" role="list" aria-label="Recorded self-reported stress ratings from 1 to 5">
        {recent.map((item) => (
          <div key={item.id} className="stress-rating-row" role="listitem">
            <span>{item.date?.slice(5)} {item.time || ''}</span>
            <div className="frequency-track"><div style={{ width: `${Math.max(0, Math.min(100, (Number(item.stressScore) / 5) * 100))}%` }} /></div>
            <strong>{item.stressScore}/5</strong>
          </div>
        ))}
      </div>
    </div>
  )
}
