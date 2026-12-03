export default function SleepOverview({ summary }) {
  const averageSleep = typeof summary?.averageSleepHours === 'number' ? `${summary.averageSleepHours} hrs` : 'Not enough data'

  return (
    <div className="sleep-overview-card">
      <div className="panel-header">
        <h3>Sleep Overview</h3>
      </div>
      <div className="sleep-stat-grid">
        <div className="mini-metric">
          <span>Average Sleep</span>
          <strong>{averageSleep}</strong>
        </div>
        <div className="mini-metric">
          <span>Recorded-duration comparison</span>
          <strong>{summary?.sleepTrend || 'Not enough recorded nights to compare.'}</strong>
        </div>
        <p className="muted-copy tracking-summary-note">Average and comparison use records from the selected date range; they do not indicate health improvement.</p>
        {Object.keys(summary?.sleepQualityCounts || {}).length > 0 && (
          <p className="muted-copy tracking-summary-note">Sleep-quality entries: {Object.entries(summary.sleepQualityCounts).map(([quality, count]) => `${quality}: ${count}`).join(' · ')}</p>
        )}
        <div className="mini-metric">
          <span>Logged Days</span>
          <strong>{summary?.loggedDays ?? 0}</strong>
        </div>
      </div>
    </div>
  )
}
