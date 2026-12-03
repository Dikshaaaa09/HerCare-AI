export default function PreventiveSection({ icon, title, description, children }) {
  return (
    <div className="preventive-section-card">
      <div className="preventive-card-header">
        <span className="preventive-icon">{icon}</span>
        <h3>{title}</h3>
      </div>
      <p>{description}</p>
      {children}
    </div>
  )
}
