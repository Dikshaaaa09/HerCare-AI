import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import ActivityCard from '../components/lifestyle/ActivityCard'
import LifestyleHeader from '../components/lifestyle/LifestyleHeader'
import { getActivityLogs, getLifestyleRecommendations, logActivity } from '../services/lifestyleService'

const PRESET_ACTIVITIES = [
  'Walking',
  'Post-Meal Walk',
  'Brisk Walking',
  'Yoga / Surya Namaskar',
  'Stretching & Mobility',
  'Strength Training',
  'Pilates / Core',
  'Dancing / Zumba',
  'Cycling',
  'Jogging / Cardio',
  'Home Workout',
]

const CUSTOM_OPTION = 'Custom Activity (Write your own)'

const today = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export default function LifestylePage() {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [activityLogs, setActivityLogs] = useState([])
  const [form, setForm] = useState({
    date: today(),
    activityType: 'Walking',
    customActivity: '',
    minutes: '30',
    notes: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saveMessage, setSaveMessage] = useState('')
  const [saveError, setSaveError] = useState('')

  const load = useCallback(async () => {
    try {
      const [response, logs] = await Promise.all([
        getLifestyleRecommendations(),
        getActivityLogs(),
      ])
      setData(response)
      setActivityLogs(logs)
      setError('')
    } catch (requestError) {
      if (requestError?.response?.status === 401) {
        navigate('/login', { replace: true })
        return
      }
      const message = requestError?.response?.data?.message || 'Unable to load lifestyle guidance.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    load()
  }, [load])

  const activityOptions = useMemo(() => {
    const prefs = Array.isArray(data?.exercisePreference) ? data.exercisePreference : []
    const combined = [...PRESET_ACTIVITIES]
    for (const pref of prefs) {
      const trimmed = String(pref || '').trim()
      if (trimmed && trimmed.toLowerCase() !== 'other' && !combined.includes(trimmed)) {
        combined.unshift(trimmed)
      }
    }
    return [...combined, CUSTOM_OPTION]
  }, [data?.exercisePreference])

  const isCustomSelected = form.activityType === CUSTOM_OPTION || form.activityType === 'Other'

  const handleLogActivity = async (event) => {
    event.preventDefault()
    setSaveError('')
    setSaveMessage('')

    const resolvedActivity = isCustomSelected ? form.customActivity.trim() : form.activityType.trim()
    if (isCustomSelected && !resolvedActivity) {
      setSaveError('Please enter a custom activity name.')
      return
    }

    const mins = Number(form.minutes)
    if (!Number.isInteger(mins) || mins < 1 || mins > 300) {
      setSaveError('Duration must be a whole number between 1 and 300 minutes.')
      return
    }

    setSaving(true)
    try {
      await logActivity({
        date: form.date,
        activityType: resolvedActivity,
        minutes: mins,
        completed: true,
        notes: form.notes,
      })
      setSaveMessage(`Logged "${resolvedActivity}" (${mins} min).`)
      setForm((prev) => ({ ...prev, customActivity: '', notes: '' }))
      await load()
    } catch (requestError) {
      setSaveError(requestError?.response?.data?.message || 'Unable to save activity log.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="loading-screen">Preparing your lifestyle guidance...</div>
  }

  if (error) {
    return (
      <div className="shell-container narrow-shell">
        <div className="empty-state-panel">
          <h2>{error}</h2>
          <p>Complete your profile to receive personalized guidance.</p>
          <Link to="/profile-setup" className="btn btn-primary">Complete Profile</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="shell-container">
      <div className="page-header-row">
        <LifestyleHeader />
        <Link to="/dashboard" className="text-link back-link">
          <ArrowLeft size={16} /> Dashboard
        </Link>
      </div>

      <div className="summary-grid lifestyle-summary-grid">
        <ActivityCard label="Current Activity Level" value={data?.activityLevel || 'Low'} />
        <ActivityCard label="Exercise Preference" value={Array.isArray(data?.exercisePreference) ? data.exercisePreference.join(', ') : data?.exercisePreference || 'Not recorded yet'} />
        <ActivityCard label="Active Days" value={data?.snapshot?.activeDays || 'Not recorded yet'} />
        <ActivityCard label="Exercise Minutes" value={data?.snapshot?.exerciseMinutes || 'Not recorded yet'} />
      </div>

      <div className="two-column-layout">
        <div className="panel-stack">
          <div className="info-panel lifestyle-log-card">
            <div className="panel-header">
              <h3>Log Daily Activity</h3>
            </div>
            {saveError && <div className="form-alert error" role="alert">{saveError}</div>}
            {saveMessage && <div className="form-alert success" role="status">{saveMessage}</div>}
            <form className="stacked-form" onSubmit={handleLogActivity} noValidate>
              <div className="input-group">
                <label htmlFor="lifestyle-date">Date</label>
                <input
                  id="lifestyle-date"
                  type="date"
                  value={form.date}
                  max={today()}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                  required
                />
              </div>

              <div className="input-group">
                <label htmlFor="lifestyle-activity">Movement / Habit</label>
                <select
                  id="lifestyle-activity"
                  value={form.activityType}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, activityType: e.target.value }))
                    if (saveError) setSaveError('')
                  }}
                >
                  {activityOptions.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>

              {isCustomSelected && (
                <div className="input-group">
                  <label htmlFor="lifestyle-custom-activity">Custom Activity Name</label>
                  <input
                    id="lifestyle-custom-activity"
                    type="text"
                    maxLength={80}
                    placeholder="e.g., Badminton, Swimming, Skipping"
                    value={form.customActivity}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, customActivity: e.target.value }))
                      if (saveError) setSaveError('')
                    }}
                  />
                </div>
              )}

              <div className="input-group">
                <label htmlFor="lifestyle-minutes">Duration (minutes)</label>
                <input
                  id="lifestyle-minutes"
                  type="number"
                  min="1"
                  max="300"
                  value={form.minutes}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, minutes: e.target.value }))
                    if (saveError) setSaveError('')
                  }}
                  required
                />
              </div>

              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Check Off & Save Activity'}
              </button>
            </form>
          </div>
        </div>

        <div className="panel-stack">
          <div className="info-panel">
            <div className="panel-header">
              <h3>Your Current Lifestyle Snapshot</h3>
            </div>
            <div className="preference-list">
              <div className="pref-item">
                <span>Activity level: </span>
                <strong>{data?.snapshot?.activityLevel || 'Not recorded yet'}</strong>
              </div>
              <div className="pref-item">
                <span>Exercise preference: </span>
                <strong>{Array.isArray(data?.snapshot?.exercisePreference) ? data.snapshot.exercisePreference.join(', ') : data?.snapshot?.exercisePreference || 'Not recorded yet'}</strong>
              </div>
              <div className="pref-item">
                <span>Active days: </span>
                <strong>{data?.snapshot?.activeDays || 'Not recorded yet'}</strong>
              </div>
              <div className="pref-item">
                <span>Exercise minutes: </span>
                <strong>{data?.snapshot?.exerciseMinutes || 'Not recorded yet'}</strong>
              </div>
            </div>
          </div>

          <div className="info-panel">
            <div className="panel-header">
              <h3>Recent Logged Activities</h3>
            </div>
            {activityLogs.length === 0 ? (
              <p className="muted-copy">No activities logged yet. Log a movement or habit on the left to start your streak.</p>
            ) : (
              <div className="tracking-record-list">
                {[...activityLogs].reverse().slice(0, 5).map((log) => (
                  <article className="tracking-record" key={log.id}>
                    <div>
                      <strong>{log.date} · {log.activityType}</strong>
                      <p>{log.minutes} minutes completed</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
