import { Link } from 'react-router-dom'

export default function PreventivePlan({ plan }) {
  if (!plan) return null

  return (
    <div className="preventive-plan">
      <div className="preventive-summary-box">
        <h2>Your Personalized Preventive Plan</h2>
        <div className="risk-context-row">
          <span>Estimated Risk</span>
          <strong>{plan.riskContext?.estimatedRisk || 'Not assessed yet'}</strong>
        </div>
      </div>

      <div className="preventive-grid">
        <div className="preventive-section-card">
          <div className="preventive-card-header">
            <span className="preventive-icon">🧠</span>
            <h3>Risk Assessment</h3>
          </div>
          <p>{plan.riskContext?.estimatedRisk || 'Risk assessment not yet completed.'}</p>
          <Link to="/risk-assessment" className="text-link">View Risk Overview</Link>
        </div>

        <div className="preventive-section-card">
          <div className="preventive-card-header">
            <span className="preventive-icon">🥗</span>
            <h3>Nutrition</h3>
          </div>
          <p>{plan.nutrition?.whyTheseRecommendations || 'Personalized nutrition guidance is available.'}</p>
          <Link to="/nutrition" className="text-link">View Nutrition Plan</Link>
        </div>

        <div className="preventive-section-card">
          <div className="preventive-card-header">
            <span className="preventive-icon">🏃</span>
            <h3>Lifestyle</h3>
          </div>
          <p>{plan.lifestyle?.whyTheseRecommendations || 'Personalized lifestyle guidance is available.'}</p>
          <Link to="/lifestyle" className="text-link">View Lifestyle Plan</Link>
        </div>

        <div className="preventive-section-card">
          <div className="preventive-card-header">
            <span className="preventive-icon">😴</span>
            <h3>Sleep</h3>
          </div>
          <p>{plan.sleep?.summary?.message || 'Keep logging your sleep to see your personalized trend.'}</p>
          <Link to="/sleep-stress" className="text-link">View Sleep Insights</Link>
        </div>

        <div className="preventive-section-card">
          <div className="preventive-card-header">
            <span className="preventive-icon">🧘</span>
            <h3>Stress & Relaxation</h3>
          </div>
          <p>{plan.relaxation?.recommendedActivity?.reason || 'Use a short breathing or mindfulness session to reset.'}</p>
          <Link to="/sleep-stress" className="text-link">Open Relaxation Tools</Link>
        </div>
      </div>
    </div>
  )
}
