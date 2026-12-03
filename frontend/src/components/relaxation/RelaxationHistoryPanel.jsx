import SessionHistory from './SessionHistory'

export default function RelaxationHistoryPanel({ sessions, loading }) {
  if (loading) {
    return <section className="info-panel" aria-live="polite">Loading completed sessions...</section>
  }

  return <SessionHistory sessions={sessions?.filter((session) => session.completed === true) || []} />
}
