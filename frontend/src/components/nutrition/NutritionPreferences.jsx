import { Link } from 'react-router-dom'

export default function NutritionPreferences({ dietType, allergies, foodPreferences }) {
  return (
    <div className="info-panel nutrition-pref-card">
      <div className="panel-header">
        <h3>Current preferences</h3>
      </div>
      <div className="preference-list">
        <div className="pref-item">
          <span>Diet type:</span>
          <strong>{dietType || 'Not recorded'}</strong>
        </div>
        <div className="pref-item">
          <span>Food preferences:</span>
          <strong>{foodPreferences?.length ? foodPreferences.join(', ') : 'Not recorded'}</strong>
        </div>
        <div className="pref-item">
          <span>Allergies:</span>
          <strong>{allergies?.length ? allergies.join(', ') : 'None recorded'}</strong>
        </div>
      </div>
      <Link to="/profile-setup" className="btn btn-secondary small-inline-btn" style={{ marginTop: 'auto' }}>
        Update Preferences
      </Link>
    </div>
  )
}
