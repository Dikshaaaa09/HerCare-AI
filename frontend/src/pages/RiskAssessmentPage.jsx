import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowLeft, BrainCircuit, HeartPulse, ShieldCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '../context/AuthContext'
import { fetchCurrentProfile, fetchRiskHistory, runRiskAssessment } from '../services/riskService'

const formatValue = (value, fallback = 'Not available') => {
  if (value === null || value === undefined || value === '') return fallback
  return value
}

export default function RiskAssessmentPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [profile, setProfile] = useState(null)
  const [formOverrides, setFormOverrides] = useState({})
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const nextProfile = await fetchCurrentProfile()
        if (!nextProfile || !nextProfile.profileCompleted) {
          navigate('/profile-setup', { replace: true })
          return
        }

        setProfile(nextProfile)
        setFormOverrides({
          age: nextProfile.age ?? '',
          height: nextProfile.height ?? '',
          weight: nextProfile.weight ?? '',
          cycleLength: nextProfile.cycleLength ?? '',
          cycleRegularity: nextProfile.cycleRegularity ?? 'Regular',
          activityLevel: nextProfile.activityLevel ?? 'Moderately Active',
          sleepHours: nextProfile.sleepHours ?? '7–8 hours',
          stressLevel: nextProfile.stressLevel ?? 'Moderate',
        })
        const nextHistory = await fetchRiskHistory()
        setHistory(nextHistory)
      } catch (requestError) {
        if (requestError?.response?.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        setError('Unable to load your health profile. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    loadProfile()
  }, [navigate])

  const summaryCards = useMemo(
    () => [
      { label: 'Age', value: formatValue(profile?.age) },
      { label: 'BMI', value: formatValue(profile?.bmi) },
      { label: 'Activity', value: formatValue(profile?.activityLevel) },
      { label: 'Sleep', value: formatValue(profile?.sleepHours) },
      { label: 'Stress', value: formatValue(profile?.stressLevel) },
      { label: 'Cycle', value: formatValue(profile?.cycleRegularity) },
    ],
    [profile],
  )

  const handleAssessment = async () => {
    setRunning(true)
    setError('')

    try {
      const payload = {
        ...formOverrides,
        age: formOverrides.age ? Number(formOverrides.age) : profile?.age,
        height: formOverrides.height ? Number(formOverrides.height) : profile?.height,
        weight: formOverrides.weight ? Number(formOverrides.weight) : profile?.weight,
        cycleLength: formOverrides.cycleLength ? Number(formOverrides.cycleLength) : profile?.cycleLength,
      }
      const assessment = await runRiskAssessment(payload)
      if (user?.id) {
        sessionStorage.setItem(`hercare_last_risk_result:${user.id}`, JSON.stringify(assessment))
      }
      navigate('/risk-result', { state: { assessment } })
    } catch (requestError) {
      const message = requestError?.response?.data?.message || 'Unable to run the assessment right now.'
      const reason = requestError?.response?.data?.errors?.reason
      setError(reason ? `${message} ${reason}` : message)
      if (requestError?.response?.status === 401) {
        navigate('/login', { replace: true })
      }
    } finally {
      setRunning(false)
    }
  }

  if (loading) {
    return <div className="loading-screen">Preparing your risk assessment…</div>
  }

  return (
    <div className="shell-container">
      <div className="profile-header">
        <div>
          <div className="eyebrow">Protected workspace</div>
          <h1>Risk assessment</h1>
        </div>
        <Link to="/dashboard" className="text-link">
          <ArrowLeft size={16} /> Back to dashboard
        </Link>
      </div>

      {error && <div className="form-alert error">{error}</div>}

      <div className="risk-summary-panel">
        <div className="risk-summary-copy">
          <div className="icon-spot purple">
            <HeartPulse size={22} />
          </div>
          <div>
            <p className="muted-label">Current health profile</p>
            <h2>Review your profile before running the AI assessment.</h2>
          </div>
        </div>

        <button className="btn btn-primary" onClick={handleAssessment} disabled={running}>
          {running ? 'Running assessment…' : 'Run Risk Assessment'}
        </button>
      </div>

      <div className="summary-grid">
        {summaryCards.map((card) => (
          <div key={card.label} className="stat-card">
            <span>{card.label}</span>
            <strong>{card.value}</strong>
          </div>
        ))}
      </div>

      <div className="info-panel risk-prefill-card">
        <div className="panel-header">
          <h3>Prefilled from your saved profile (adjust if needed)</h3>
          <p className="risk-prefill-subtitle">Review or temporarily adjust these values before running your assessment.</p>
        </div>
        <div className="form-grid two-column">
          <div className="input-group">
            <label htmlFor="risk-age">Age</label>
            <input id="risk-age" type="number" min="18" max="70" value={formOverrides.age ?? ''} onChange={(e) => setFormOverrides((p) => ({ ...p, age: e.target.value }))} />
          </div>
          <div className="input-group">
            <label htmlFor="risk-cycle-length">Cycle Length (days)</label>
            <input id="risk-cycle-length" type="number" min="15" max="90" value={formOverrides.cycleLength ?? ''} onChange={(e) => setFormOverrides((p) => ({ ...p, cycleLength: e.target.value }))} />
          </div>
          <div className="input-group">
            <label htmlFor="risk-cycle-regularity">Cycle Regularity</label>
            <select id="risk-cycle-regularity" value={formOverrides.cycleRegularity ?? 'Regular'} onChange={(e) => setFormOverrides((p) => ({ ...p, cycleRegularity: e.target.value }))}>
              <option value="Regular">Regular</option>
              <option value="Sometimes Irregular">Sometimes Irregular</option>
              <option value="Frequently Irregular">Frequently Irregular</option>
              <option value="Not Sure">Not Sure</option>
            </select>
          </div>
          <div className="input-group">
            <label htmlFor="risk-activity-level">Activity Level</label>
            <select id="risk-activity-level" value={formOverrides.activityLevel ?? 'Moderately Active'} onChange={(e) => setFormOverrides((p) => ({ ...p, activityLevel: e.target.value }))}>
              <option value="Sedentary">Sedentary</option>
              <option value="Lightly Active">Lightly Active</option>
              <option value="Moderately Active">Moderately Active</option>
              <option value="Very Active">Very Active</option>
            </select>
          </div>
        </div>
      </div>

      <div className="history-panel">
        <div className="panel-header">
          <Activity size={18} />
          <h3>Recent history</h3>
        </div>

        {history.length === 0 ? (
          <p className="muted-copy risk-empty">No risk assessments yet. Run your first assessment to begin.</p>
        ) : (
          <div className="history-list">
            {history.slice(0, 4).map((entry) => (
              <div key={entry.id} className="history-item">
                <div>
                  <strong>{entry.riskLevel}</strong>
                  <p>{new Date(entry.assessmentDate).toLocaleString()}</p>
                </div>
                <span>{entry.riskScore != null ? `${Math.round(entry.riskScore * 100)}%` : 'Pending'}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
