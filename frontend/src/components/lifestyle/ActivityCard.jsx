export default function ActivityCard({ label, value }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value || 'Not recorded yet'}</strong>
    </div>
  )
}
