export default function StressSummary({ summary }) {
  return (
    <div className="sleep-overview-card">
      <div className="panel-header">
        <h3>Stress Summary</h3>
      </div>
      <div className="sleep-stat-grid">
        <div className="mini-metric">
          <span>Latest self-report</span>
          <strong>{summary?.currentStressLevel || 'Not enough data'}</strong>
        </div>
        <div className="mini-metric">
          <span>Average rating</span>
          <strong>{summary?.averageRating == null ? 'Not enough data' : `${summary.averageRating}/5`}</strong>
        </div>
        <div className="mini-metric">
          <span>Check-ins</span>
          <strong>{summary?.checkIns ?? 0}</strong>
        </div>
      </div>
      <p className="muted-copy tracking-summary-note">{summary?.trend || 'Not enough recorded check-ins to compare.'}</p>
      <p className="muted-copy tracking-summary-note">Ratings are self-reported wellness observations, not clinical measurements.</p>
    </div>
  )
}
