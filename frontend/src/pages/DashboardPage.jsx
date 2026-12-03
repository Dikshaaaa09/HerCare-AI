import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowRight, BrainCircuit, ChartColumn, FileText, HeartPulse, MoonStar, ShieldCheck, User2, Weight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import { getProgressSummary, getProgressTrends } from '../services/progressService'
import { getGoals } from '../services/goalService'
import { getAdaptiveHistory, getAdaptivePlan } from '../services/adaptiveService'
import { getHealthTimeline } from '../services/timelineService'

// --- Circular Wellness Ring ---
function WellnessRing({ score }) {
  const radius = 44
  const circumference = 2 * Math.PI * radius
  const pct = Math.max(0, Math.min(100, score ?? 0))
  const offset = circumference - (pct / 100) * circumference
  return (
    <svg className="wellness-ring" viewBox="0 0 100 100" aria-label={`Wellness score: ${pct} out of 100`}>
      <circle className="wellness-ring-bg" cx="50" cy="50" r={radius} />
      <circle
        className="wellness-ring-fill"
        cx="50"
        cy="50"
        r={radius}
        style={{ strokeDasharray: circumference, strokeDashoffset: offset }}
      />
      <g className="wellness-ring-center">
        <text className="wellness-ring-text" x="50" y="49" textAnchor="middle">{pct}</text>
        <text className="wellness-ring-sub" x="50" y="64" textAnchor="middle">/100</text>
      </g>
    </svg>
  )
}

// --- Mini 7-Day Bar Chart ---
function MiniBarChart({ days }) {
  if (!days || days.length === 0) return <p className="muted-copy" style={{ marginTop: '10px' }}>No sleep logs recorded in the last 7 days yet.</p>
  const sleepDays = days.filter((d) => d.sleepDurationMinutes != null)
  if (sleepDays.length === 0) return <p className="muted-copy" style={{ marginTop: '10px' }}>No sleep durations recorded in the last 7 days yet.</p>
  const maxVal = Math.max(...sleepDays.map((d) => d.sleepDurationMinutes))
  return (
    <div className="dash-mini-chart" role="img" aria-label="7-day sleep bar chart">
      {sleepDays.map((d) => {
        const hrs = (d.sleepDurationMinutes / 60).toFixed(1)
        const pct = maxVal > 0 ? Math.round((d.sleepDurationMinutes / maxVal) * 100) : 0
        return (
          <div key={d.date} className="dash-mini-bar-col" title={`${d.date}: ${hrs} hrs`}>
            <div className="dash-mini-bar-wrap">
              <div className="dash-mini-bar" style={{ height: `${pct}%` }} />
            </div>
            <span className="dash-mini-bar-label">{d.date.slice(5)}</span>
          </div>
        )
      })}
    </div>
  )
}

// --- Goal progress bar ---
function GoalProgressBar({ goal }) {
  const pct = goal.progress?.progressPercent ?? 0
  return (
    <div className="dash-goal-bar-wrap">
      <div className="dash-goal-bar-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="dash-goal-bar-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="dash-goal-bar-pct">{pct}%</span>
    </div>
  )
}

const STAT_ICONS = {
  Age: <User2 size={16} />,
  BMI: <Weight size={16} />,
  Sleep: <MoonStar size={16} />,
  Stress: <HeartPulse size={16} />,
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [overview, setOverview] = useState(null)
  const [trends, setTrends] = useState(null)
  const [goals, setGoals] = useState([])
  const [activity, setActivity] = useState([])
  const [recentPlans, setRecentPlans] = useState([])
  const [livePlan, setLivePlan] = useState(null)
  const [overviewError, setOverviewError] = useState('')

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const response = await api.get('/profile')
        const nextProfile = response.data?.data?.profile
        if (!nextProfile || !nextProfile.profileCompleted) {
          navigate('/profile-setup', { replace: true })
          return
        }
        setProfile(nextProfile)
      } catch (error) {
        if (error.response?.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        console.error('Failed to load dashboard profile', error)
      } finally {
        setLoading(false)
      }
    }
    loadDashboard()
  }, [navigate])

  useEffect(() => {
    const loadOverview = async () => {
      try {
        const [nextOverview, nextTrends, nextGoals, nextActivity, nextPlans, nextLivePlan] = await Promise.all([
          getProgressSummary(7),
          getProgressTrends(7),
          getGoals(),
          getHealthTimeline(),
          getAdaptiveHistory(3),
          getAdaptivePlan().catch(() => null),
        ])
        setOverview(nextOverview)
        setTrends(nextTrends)
        setGoals(nextGoals)
        setActivity(nextActivity.slice(0, 3))
        setRecentPlans(nextPlans)
        setLivePlan(nextLivePlan)
      } catch (error) {
        if (error?.response?.status === 401) navigate('/login', { replace: true })
        else setOverviewError(error?.response?.data?.message || 'Progress and activity are unavailable right now.')
      }
    }
    loadOverview()
  }, [navigate])

  const summaryCards = useMemo(
    () => [
      { label: 'Age', value: profile?.age ?? '—' },
      { label: 'BMI', value: profile?.bmi ?? '—' },
      { label: 'Sleep', value: profile?.sleepHours ?? '—' },
      { label: 'Stress', value: profile?.stressLevel ?? '—' },
    ],
    [profile],
  )

  const activeGoals = useMemo(() => goals.filter((g) => g.status === 'active').slice(0, 3), [goals])

  if (loading) return <div className="loading-screen">Loading your dashboard…</div>

  return (
    <div className="dashboard-main-panel">
        <header className="dashboard-header-row">
          <div>
            <p className="muted-label">Welcome back</p>
            <h1>{user?.name ? `Hello, ${user.name.split(' ')[0]}` : 'Welcome back'}</h1>
          </div>
          <Link to="/risk-assessment" className="btn btn-primary">
            Run risk assessment <ArrowRight size={16} />
          </Link>
        </header>

        {/* Top 4 stat cards with icon badges */}
        <div className="summary-grid">
          {summaryCards.map((card) => (
            <div key={card.label} className="stat-card dash-stat-card">
              <div className="dash-stat-icon">{STAT_ICONS[card.label]}</div>
              <span>{card.label}</span>
              <strong>{card.value}</strong>
            </div>
          ))}
        </div>

        {/* Wellness score + Today's Focus */}
        <div className="feature-panel-grid">
          <div className="feature-panel large">
            <div className="panel-header">
              <ChartColumn size={18} />
              <h3>Weekly Wellness Score (Habit &amp; Prevention Score)</h3>
            </div>
            <div className="dash-wellness-row">
              <WellnessRing score={overview?.weeklyWellnessScore?.score ?? 0} />
              <div>
                <span className="muted-label" style={{ display: 'block', marginBottom: '0.45rem' }}>Last 7 days of logged habits</span>
                <p className="muted-copy">
                  {overview?.weeklyWellnessScore?.disclaimer || 'Habit & Prevention Score calculated from your real logged sleep, activity, nutrition, relaxation, and goals — not a medical diagnosis score.'}
                </p>
              </div>
            </div>
          </div>

          <div className="feature-panel">
            <div className="panel-header">
              <BrainCircuit size={18} />
              <h3>Today&apos;s Preventive Focus</h3>
            </div>
            {livePlan?.recommendations?.length ? (
              <>
                <p><strong>{livePlan.recommendations[0].category}:</strong> {livePlan.recommendations[0].recommendation}</p>
                <p className="muted-copy">{livePlan.recommendations[0].reason}</p>
                <Link to={livePlan.recommendations[0].actionRoute || '/adaptive-plan'} className="btn btn-primary" style={{ marginTop: '0.75rem' }}>
                  {livePlan.recommendations[0].actionLabel || 'Take Action'} <ArrowRight size={14} />
                </Link>
              </>
            ) : (
              <p className="muted-copy">
                Log a daily habit or run your assessment to see today&apos;s focus.
              </p>
            )}
          </div>
        </div>

        {/* 6-card balanced 3x2 quick-access grid */}
        <div className="module-grid">
          <div className="module-card dash-module-card">
            <div className="dash-module-icon"><Activity size={18} /></div>
            <h3>Assessment</h3>
            <p>Review your health inputs and trigger a model-based risk scan.</p>
            <Link to="/risk-assessment" className="text-link small-link">Open assessment</Link>
          </div>

          <div className="module-card dash-module-card">
            <div className="dash-module-icon"><ShieldCheck size={18} /></div>
            <h3>Preventive plan</h3>
            <p>Review your nutrition, lifestyle, sleep, stress, and relaxation guidance together.</p>
            <Link to="/preventive-plan" className="text-link small-link">Open plan</Link>
          </div>

          <div className="module-card dash-module-card">
            <div className="dash-module-icon"><MoonStar size={18} /></div>
            <h3>Sleep &amp; stress</h3>
            <p>Track sleep, stress, and guided relaxation activities with real user data.</p>
            <Link to="/sleep-stress" className="text-link small-link">Open module</Link>
          </div>

          <div className="module-card dash-module-card">
            <div className="dash-module-icon"><Activity size={18} /></div>
            <h3>Menstrual history</h3>
            <p>Review only the period dates you have recorded.</p>
            <Link to="/menstrual-tracking" className="text-link small-link">Open tracking</Link>
          </div>

          <div className="module-card dash-module-card">
            <div className="dash-module-icon"><HeartPulse size={18} /></div>
            <h3>Symptom log</h3>
            <p>Record and review your own symptom observations.</p>
            <Link to="/symptom-tracking" className="text-link small-link">Open tracking</Link>
          </div>

          <div className="module-card dash-module-card">
            <div className="dash-module-icon"><FileText size={18} /></div>
            <h3>Wellness reports</h3>
            <p>Review and export your printable PDF preventive summary.</p>
            <Link to="/reports" className="text-link small-link">Open reports</Link>
          </div>
        </div>

        {overviewError && <div className="form-alert error dashboard-overview-error" role="alert">{overviewError}</div>}

        <section className="dashboard-phase-four-grid" aria-label="Progress and adaptive planning">
          {/* Progress overview with 7-day mini bar chart */}
          <article className="dashboard-insight-card">
            <div className="panel-header"><ChartColumn size={18} /><h2>Progress overview</h2></div>
            {overview ? (
              <>
                <div className="dashboard-progress-metrics">
                  <span>Sleep nights <strong>{overview.sleep.logs}</strong></span>
                  <span>Stress check-ins <strong>{overview.stress.checkIns}</strong></span>
                  <span>Relaxation minutes <strong>{overview.relaxation.recordedMinutes}</strong></span>
                </div>
                <MiniBarChart days={trends?.days} />
              </>
            ) : <p className="muted-copy">{overviewError || 'Loading recorded progress...'}</p>}
            <Link to="/progress" className="text-link small-link">View full progress <ArrowRight size={14} /></Link>
          </article>

          {/* Active goals with slim progress bars */}
          <article className="dashboard-insight-card">
            <div className="panel-header"><Activity size={18} /><h2>Active goals</h2></div>
            {activeGoals.length ? (
              <ul className="dashboard-compact-list">
                {activeGoals.map((goal) => (
                  <li key={goal.id}>
                    <Link to={`/goals/${encodeURIComponent(goal.id)}`}>{goal.title}</Link>
                    <small>{goal.progress?.available ? goal.progress.message : 'Progress unavailable for this category'}</small>
                    {goal.progress?.available && <GoalProgressBar goal={goal} />}
                  </li>
                ))}
              </ul>
            ) : <p className="muted-copy">{overviewError || 'No active goals yet.'}</p>}
            <Link to="/goals" className="text-link small-link">Manage goals <ArrowRight size={14} /></Link>
          </article>

          <article className="dashboard-insight-card">
            <div className="panel-header"><MoonStar size={18} /><h2>Recent health activity</h2></div>
            {activity.length ? (
              <ul className="dashboard-compact-list">
                {activity.map((event) => (
                  <li key={event.id}><strong>{event.eventType}</strong><small>{event.eventDate?.slice(0, 10)} · {event.description}</small></li>
                ))}
              </ul>
            ) : <p className="muted-copy">{overviewError || 'No recent recorded activity.'}</p>}
          </article>

          <article className="dashboard-insight-card">
            <div className="panel-header"><BrainCircuit size={18} /><h2>Recent recommendations</h2></div>
            {recentPlans.flatMap((plan) => plan.recommendations || []).slice(0, 2).length ? (
              <ul className="dashboard-compact-list">
                {recentPlans.flatMap((plan) => plan.recommendations || []).slice(0, 2).map((recommendation) => (
                  <li key={recommendation.id}><strong>{recommendation.category}</strong><small>{recommendation.recommendation}</small></li>
                ))}
              </ul>
            ) : <p className="muted-copy">{overviewError || 'No adaptive plan has been generated yet.'}</p>}
            <Link to="/adaptive-plan" className="text-link small-link">Open adaptive plan <ArrowRight size={14} /></Link>
          </article>
        </section>
    </div>
  )
}
