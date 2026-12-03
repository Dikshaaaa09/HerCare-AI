import { useEffect, useState } from 'react'
import { ArrowLeft, Clock3 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { getHealthTimeline } from '../services/timelineService'

const filterButtons = [
  { value: '', label: 'All' },
  { value: 'risk', label: 'Risk' },
  { value: 'cycle_symptoms', label: 'Cycle & Symptoms' },
  { value: 'habits_relaxation', label: 'Habits & Relaxation' },
]

export default function HealthTimelinePage() {
  const navigate = useNavigate()
  const [category, setCategory] = useState('')
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    getHealthTimeline(category)
      .then((items) => {
        if (active) {
          setEvents(items)
          setError('')
        }
      })
      .catch((requestError) => {
        if (requestError.response?.status === 401) navigate('/login', { replace: true })
        else if (active) setError(requestError.response?.data?.message || 'Unable to load your health timeline.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [category, navigate])

  return (
    <div className="shell-container">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Health timeline</div>
          <h1>Your recorded wellness events</h1>
          <p className="subtitle-copy">A unified chronological view of your Risk Assessments, Cycle &amp; Symptoms, Habits, and Completed Goals.</p>
        </div>
        <Link to="/dashboard" className="text-link back-link"><ArrowLeft size={16} /> Dashboard</Link>
      </div>

      {error && <div className="form-alert error" role="alert">{error}</div>}
      <div className="exercise-actions" role="group" aria-label="Filter timeline by category" style={{ marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {filterButtons.map((item) => (
          <button
            key={item.value || 'all'}
            type="button"
            className={`btn ${category === item.value ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setError('')
              setCategory(item.value)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? <div className="loading-screen">Loading your timeline...</div> : events.length === 0 ? (
        <div className="empty-card">
          <h2>No recorded events in this view</h2>
          <p>Risk assessments, menstrual/symptom logs, sleep &amp; stress check-ins, meals, activity, relaxation sessions, and completed goals will appear here.</p>
        </div>
      ) : (
        <ol className="health-timeline">
          {events.map((event) => (
            <li className="timeline-event" key={event.id}>
              <span className={`timeline-marker timeline-${event.category}`}><Clock3 size={16} /></span>
              <article className="info-panel">
                <div className="timeline-event-heading"><div><span className="eyebrow">{event.eventType}</span><h2>{event.eventDate?.slice(0, 10) || 'Date not recorded'}</h2></div><span className={`timeline-category-label timeline-label-${event.category}`}>{event.category}</span></div>
                <p>{event.description}</p>
                <Link to={event.route} className="text-link">View tracking records</Link>
              </article>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
