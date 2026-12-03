export default function SessionHistory({ sessions }) {
  if (!sessions || sessions.length === 0) {
    return (
      <div className="empty-card">
        <h3>No completed sessions yet.</h3>
        <p>Completed sessions you choose to save will appear here.</p>
      </div>
    )
  }

  return (
    <div className="info-panel">
      <div className="panel-header">
        <h3>Recent Sessions</h3>
      </div>
      <ul className="session-list">
        {sessions.map((session) => (
          <li key={session.id || session.date}>
            <div>
              <strong>{session.sessionType}</strong>
              <small>{session.completedAt ? new Date(session.completedAt).toLocaleString() : session.date}</small>
            </div>
            <span>{session.durationMinutes} min</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
