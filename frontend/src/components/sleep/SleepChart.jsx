export default function SleepChart({ records }) {
  if (!records || records.length === 0) {
    return (
      <div className="info-panel sleep-stress-chart-card">
        <div className="panel-header">
          <h3>Recorded Nightly Duration</h3>
          <span className="sleep-target-badge">7h target</span>
        </div>
        <p className="muted-copy">No sleep records yet in this date range. Log your sleep above to view trends.</p>
      </div>
    )
  }

  const recent = records.slice(-7)
  const maxDuration = Math.max(...recent.map((item) => Number(item.durationMinutes || 0)), 480)
  const targetPct = Math.round((420 / maxDuration) * 100)

  return (
    <div className="info-panel sleep-stress-chart-card">
      <div className="panel-header">
        <h3>Recorded Nightly Duration</h3>
        <span className="sleep-target-badge">7h target</span>
      </div>
      <div className="bar-chart compact-bar-chart" style={{ position: 'relative' }}>
        <div className="sleep-target-line" style={{ bottom: `${targetPct}%` }} title="7h PCOD target" />
        {recent.map((item) => {
          const mins = Number(item.durationMinutes || 0)
          const height = Math.max(20, (mins / maxDuration) * 100)
          return (
            <div key={item.id || item.date} className="chart-column">
              <div className="chart-bar-wrap compact-bar-wrap">
                <div className="chart-bar" style={{ height: `${height}%` }}>
                  <span>{(mins / 60).toFixed(1)}h</span>
                </div>
              </div>
              <small>{item.date?.slice(5)}</small>
            </div>
          )
        })}
      </div>
    </div>
  )
}
