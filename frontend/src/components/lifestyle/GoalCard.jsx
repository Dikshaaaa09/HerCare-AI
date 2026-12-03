export default function GoalCard({ goal }) {
  if (!goal) return null

  return (
    <div className="goal-card">
      <span>Example/general activity goal</span>
      <strong>{goal.value} {goal.unit}</strong>
      <small>{goal.target}</small>
    </div>
  )
}
