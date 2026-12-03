import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { getProgressSummary, getProgressTrends } from '../services/progressService'

const periods = [7, 30, 90]

export default function ProgressPage() {
  const navigate = useNavigate()
  const [days, setDays] = useState(7)
  const [summary, setSummary] = useState(null)
  const [trends, setTrends] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [nextSummary, nextTrends] = await Promise.all([
        getProgressSummary(days),
        getProgressTrends(days),
      ])
      setSummary(nextSummary)
      setTrends(nextTrends)
    } catch (requestError) {
      if (requestError?.response?.status === 401) {
        navigate('/login', { replace: true })
      } else {
        setError(requestError?.response?.data?.message || 'Unable to load progress from your records.')
      }
    } finally {
      setLoading(false)
    }
  }, [days, navigate])

  useEffect(() => { loadData() }, [loadData])

  return (
    <div className="shell-container">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Progress tracking</div>
          <h1>Your recorded progress</h1>
          <p className="subtitle-copy">A summary of saved records only. Missing days and unrecorded activities are not estimated.</p>
        </div>
        <Link to="/dashboard" className="text-link back-link"><ArrowLeft size={16} /> Dashboard</Link>
      </div>

      <div className="tracking-range">
        <label htmlFor="progress-days">Date range</label>
        <select id="progress-days" value={days} onChange={(event) => setDays(Number(event.target.value))}>
          {periods.map((period) => <option key={period} value={period}>Last {period} days</option>)}
        </select>
        {summary && <span>{summary.from} – {summary.to}</span>}
      </div>

      {error && <div className="form-alert error" role="alert">{error}</div>}
      {loading ? <div className="loading-screen">Loading your recorded progress...</div> : summary && (
        <>
          <section className="info-panel progress-wellness-banner" aria-label="Weekly Wellness Score">
            <div className="progress-wellness-header">
              <div>
                <span className="progress-wellness-label">Weekly Wellness Score</span>
                <p className="muted-copy progress-wellness-note">Habit &amp; Prevention Score (not a medical diagnosis)</p>
              </div>
              <strong className="progress-wellness-value">{summary.weeklyWellnessScore?.score ?? 0} / 100</strong>
            </div>
            <div className="progress-wellness-track" role="progressbar" aria-valuenow={Math.max(0, Math.min(100, summary.weeklyWellnessScore?.score ?? 0))} aria-valuemin={0} aria-valuemax={100}>
              <div className="progress-wellness-fill" style={{ width: `${Math.max(0, Math.min(100, summary.weeklyWellnessScore?.score ?? 0))}%` }} />
            </div>
          </section>

          <div className="progress-metric-grid">
            <article className="tracking-summary-card"><span>Recorded sleep nights</span><strong>{summary.sleep.logs}</strong><small>{summary.sleep.averageDurationHours == null ? 'Average duration unavailable' : `Average ${summary.sleep.averageDurationHours} hours`}</small></article>
            <article className="tracking-summary-card"><span>Stress check-ins</span><strong>{summary.stress.checkIns}</strong><small>Self-reported ratings only</small></article>
            <article className="tracking-summary-card"><span>Completed relaxation</span><strong>{summary.relaxation.completedSessions}</strong><small>{summary.relaxation.recordedMinutes} recorded minutes</small></article>
            <article className="tracking-summary-card"><span>Recorded period starts</span><strong>{summary.menstrual.recordedPeriods}</strong><small>Based on saved period records</small></article>
            <article className="tracking-summary-card"><span>Symptom logs</span><strong>{summary.symptoms.logs}</strong><small>{Object.keys(summary.symptoms.frequency).length} recorded symptom types</small></article>
            <article className="tracking-summary-card"><span>Goals</span><strong>{summary.goals.active} active · {summary.goals.completed} completed</strong><small>{summary.goals.total} total goals</small></article>
          </div>
          <p className="muted-copy">{summary.message}</p>

          <div className="progress-chart-grid">
            <section className="info-panel">
              <h2>Recorded sleep duration</h2>
              {trends?.days?.filter((item) => item.sleepDurationMinutes != null).length ? (
                <div className="progress-bars" role="list" aria-label="Recorded sleep duration by date">
                  {trends.days.filter((item) => item.sleepDurationMinutes != null).map((item) => (
                    <div className="progress-bar-item" key={`sleep-${item.date}`} role="listitem">
                      <span>{item.date.slice(5)}</span>
                      <div className="frequency-track"><div style={{ width: `${Math.min(100, (item.sleepDurationMinutes / 720) * 100)}%` }} /></div>
                      <strong>{(item.sleepDurationMinutes / 60).toFixed(1)}h</strong>
                    </div>
                  ))}
                </div>
              ) : <p className="empty-card">No usable sleep durations were recorded in this period.</p>}
            </section>
            <section className="info-panel">
              <h2>Self-reported stress ratings</h2>
              {trends?.days?.filter((item) => item.stressRatings.length).length ? (
                <div className="progress-bars" role="list" aria-label="Recorded stress ratings by date">
                  {trends.days.filter((item) => item.stressRatings.length).map((item) => {
                    const rating = item.stressRatings[item.stressRatings.length - 1]
                    return <div className="progress-bar-item" key={`stress-${item.date}`} role="listitem"><span>{item.date.slice(5)}</span><div className="frequency-track"><div style={{ width: `${rating * 20}%` }} /></div><strong>{rating}/5</strong></div>
                  })}
                </div>
              ) : <p className="empty-card">No stress ratings were recorded in this period.</p>}
              <p className="muted-copy">Ratings are self-reported observations, not clinical measures or diagnoses.</p>
            </section>
            <section className="info-panel">
              <h2>Activity &amp; relaxation minutes</h2>
              {trends?.days?.filter((item) => (item.activityMinutes || 0) + (item.relaxationMinutes || 0) > 0).length ? (
                <div className="progress-bars" role="list" aria-label="Recorded activity and relaxation minutes by date">
                  {trends.days
                    .filter((item) => (item.activityMinutes || 0) + (item.relaxationMinutes || 0) > 0)
                    .map((item) => {
                      const total = (item.activityMinutes || 0) + (item.relaxationMinutes || 0)
                      return (
                        <div className="progress-bar-item" key={`act-${item.date}`} role="listitem">
                          <span>{item.date.slice(5)}</span>
                          <div className="frequency-track"><div style={{ width: `${Math.min(100, (total / 90) * 100)}%` }} /></div>
                          <strong>{total}m</strong>
                        </div>
                      )
                    })}
                </div>
              ) : <p className="empty-card">No activity or relaxation minutes were recorded in this period.</p>}
            </section>
            <section className="info-panel">
              <div className="panel-header"><h2>Symptom frequency in this period</h2></div>
              {Object.keys(summary.symptoms.frequency).length ? (
                <div className="tracking-severity-grid">
                  {Object.entries(summary.symptoms.frequency).map(([name, count]) => <span key={name}>{name}: <strong>{count}</strong></span>)}
                </div>
              ) : <p className="empty-card">No symptoms were recorded in this period.</p>}
              <p className="muted-copy">Frequency summarizes saved symptom logs only and does not indicate a diagnosis or change in health.</p>
            </section>
          </div>

          <div className="progress-links"><Link className="btn btn-secondary" to="/goals">Manage goals</Link></div>
        </>
      )}
    </div>
  )
}
