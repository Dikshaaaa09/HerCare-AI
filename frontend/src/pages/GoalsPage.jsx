import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Plus, Sparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { createGoal, deleteGoal, getGoals, getGoalSuggestions, updateGoal } from '../services/goalService'

const STATUS_LABELS = {
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
}

export default function GoalsPage() {
  const navigate = useNavigate()
  const [goals, setGoals] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [activeTab, setActiveTab] = useState(null)
  const [loading, setLoading] = useState(true)
  const [addingTitle, setAddingTitle] = useState('')
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const toastTimerRef = useRef(null)

  const showToast = useCallback((message) => {
    setToast(message)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(''), 5500)
  }, [])

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
  }, [])

  const loadGoals = useCallback(async () => {
    try {
      const [nextGoals, nextSuggestions] = await Promise.all([getGoals(), getGoalSuggestions()])
      setGoals(nextGoals)
      setSuggestions(nextSuggestions)
      setActiveTab((prev) => prev || (nextGoals.length > 0 ? 'my' : 'suggested'))
      setError('')
    } catch (requestError) {
      if (requestError?.response?.status === 401) navigate('/login', { replace: true })
      else setError(requestError?.response?.data?.message || 'Unable to load goals.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => { loadGoals() }, [loadGoals])

  const isSuggestionAdded = (suggestion) => goals.some(
    (goal) => goal.status === 'active'
      && (goal.title || '').trim().toLowerCase() === (suggestion.title || '').trim().toLowerCase()
      && goal.category === suggestion.category,
  )

  const addSuggestedGoal = async (suggestion) => {
    if (isSuggestionAdded(suggestion) || addingTitle === suggestion.title) return
    setError('')
    setAddingTitle(suggestion.title)
    try {
      await createGoal({ ...suggestion, source: 'suggested' })
      await loadGoals()
      showToast('Goal added to My Goals!')
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to add suggested goal.')
    } finally {
      setAddingTitle('')
    }
  }

  const changeStatus = async (goal, status) => {
    if (status === 'completed' && !window.confirm(`Mark “${goal.title}” as completed?`)) return
    setError('')
    try {
      await updateGoal(goal.id, { status })
      await loadGoals()
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to update this goal.')
    }
  }

  const removeGoal = async (goal) => {
    if (!window.confirm(`Delete “${goal.title}”? This cannot be undone.`)) return
    setError('')
    try {
      await deleteGoal(goal.id)
      await loadGoals()
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to delete this goal.')
    }
  }

  const currentTab = activeTab || (goals.length > 0 ? 'my' : 'suggested')

  return (
    <div className="shell-container">
      <div className="page-header-row">
        <div className="page-header-block"><div className="eyebrow">Goals</div><h1>Your wellness goals</h1><p className="subtitle-copy">Progress is calculated from your saved records where a matching tracker exists.</p></div>
        <Link to="/dashboard" className="text-link back-link"><ArrowLeft size={16} /> Dashboard</Link>
      </div>

      {error && <div className="form-alert error" role="alert">{error}</div>}
      {toast && <div className="form-alert success" role="status">{toast}</div>}

      <div className="goals-toolbar">
        <p className="muted-copy">Goals are personal tracking tools, not medical targets. You control status and edits.</p>
        <Link to="/goals/new" className="btn btn-primary"><Plus size={16} /> Create goal</Link>
      </div>

      <div className="nutrition-tabs" role="tablist" aria-label="Goals views">
        <button
          type="button"
          role="tab"
          aria-selected={currentTab === 'my'}
          className={`nutrition-tab-pill ${currentTab === 'my' ? 'active' : ''}`}
          onClick={() => setActiveTab('my')}
        >
          My Goals <span className={`goals-tab-count ${currentTab === 'my' ? 'active' : ''}`}>{goals.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={currentTab === 'suggested'}
          className={`nutrition-tab-pill ${currentTab === 'suggested' ? 'active' : ''}`}
          onClick={() => setActiveTab('suggested')}
        >
          <Sparkles size={14} /> Suggested for You
        </button>
      </div>

      {loading ? <div className="loading-screen">Loading goals...</div> : currentTab === 'my' ? (
        goals.length === 0 ? (
          <div className="empty-card">
            <h2>No goals yet</h2>
            <p>Create a personal goal or pick one from Suggested for You to start tracking.</p>
            <div className="tracking-actions" style={{ justifyContent: 'center' }}>
              <Link to="/goals/new" className="btn btn-primary">Create your first goal</Link>
              <button type="button" className="btn btn-secondary" onClick={() => setActiveTab('suggested')}>Browse Suggested for You</button>
            </div>
          </div>
        ) : (
          <div className="goal-card-grid">
            {goals.map((goal) => (
              <article className="goal-card" key={goal.id}>
                <div className="goal-card-heading">
                  <div className="goal-badge-group">
                    <span className={`goal-status goal-status-${goal.status}`}>{STATUS_LABELS[goal.status] || goal.status}</span>
                    <span className="goal-source-badge">{goal.source === 'suggested' ? 'Suggested' : 'Personal Goal'}</span>
                  </div>
                  <span className="timeline-category-label">{goal.category}</span>
                </div>
                <h2><Link to={`/goals/${encodeURIComponent(goal.id)}`}>{goal.title}</Link></h2>
                {goal.description && <p>{goal.description}</p>}
                {goal.progress.available ? (
                  <>
                    <div className="goal-progress-label"><span>{goal.progress.message}</span><strong>{goal.progress.progressPercent}%</strong></div>
                    <div className="goal-progress-track" role="progressbar" aria-valuenow={goal.progress.progressPercent} aria-valuemin="0" aria-valuemax="100" aria-label={`${goal.title} progress`}><div style={{ width: `${goal.progress.progressPercent}%` }} /></div>
                  </>
                ) : <p className="muted-copy">{goal.progress.message}</p>}
                <div className="tracking-actions">
                  <Link className="btn btn-secondary" to={`/goals/${encodeURIComponent(goal.id)}`}>Edit details</Link>
                  {goal.status === 'active' && <button className="btn btn-secondary" onClick={() => changeStatus(goal, 'paused')}>Pause</button>}
                  {goal.status === 'paused' && <button className="btn btn-secondary" onClick={() => changeStatus(goal, 'active')}>Resume</button>}
                  {goal.status !== 'completed' && <button className="btn btn-secondary" onClick={() => changeStatus(goal, 'completed')}>Complete</button>}
                  <button className="btn btn-secondary" onClick={() => removeGoal(goal)}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : (
        <section className="info-panel" aria-label="Suggested weekly goals">
          <div className="panel-header">
            <div>
              <h2>Suggested for You</h2>
              <p className="muted-copy" style={{ margin: '4px 0 0' }}>Personalized weekly goals based on your profile and recent logs.</p>
            </div>
          </div>
          <div className="goals-suggested-grid">
            {suggestions.slice(0, 4).map((item) => {
              const added = isSuggestionAdded(item)
              const adding = addingTitle === item.title
              return (
                <article className="goal-card goal-suggested-card" key={item.title}>
                  <span className="timeline-category-label">{item.category}</span>
                  <h3>{item.title}</h3>
                  <p className="muted-copy">{item.description}</p>
                  <div className="goal-suggested-footer">
                    <button
                      type="button"
                      disabled={added || adding}
                      className={added ? 'btn btn-goal-added' : 'btn btn-secondary'}
                      onClick={() => addSuggestedGoal(item)}
                    >
                      {added ? <><Check size={14} /> Added ✓</> : adding ? 'Adding...' : <><Plus size={14} /> Add Goal</>}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
