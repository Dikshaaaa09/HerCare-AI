import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { createGoal, getGoal, updateGoal } from '../services/goalService'

const categories = [
  'Nutrition',
  'Activity',
  'Sleep',
  'Stress Management',
  'Relaxation',
  'Menstrual Tracking',
  'Symptom Tracking',
  'General Wellness',
]
const emptyGoal = { title: '', category: 'Sleep', description: '', targetCount: 3, targetWindowDays: 7 }

export default function GoalEditorPage() {
  const { id } = useParams()
  const isNew = id === 'new'
  const navigate = useNavigate()
  const [form, setForm] = useState(emptyGoal)
  const [goal, setGoal] = useState(null)
  const [loading, setLoading] = useState(!isNew)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadGoal = useCallback(async () => {
    try {
      const nextGoal = await getGoal(id)
      setGoal(nextGoal)
      setForm({
        title: nextGoal.title,
        category: nextGoal.category,
        description: nextGoal.description || '',
        targetCount: nextGoal.targetCount,
        targetWindowDays: nextGoal.targetWindowDays,
        status: nextGoal.status,
      })
    } catch (requestError) {
      if (requestError?.response?.status === 401) navigate('/login', { replace: true })
      else setError(requestError?.response?.data?.message || 'Unable to load this goal.')
    } finally {
      setLoading(false)
    }
  }, [id, navigate])

  useEffect(() => { if (!isNew) loadGoal() }, [isNew, loadGoal])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = { ...form, targetCount: Number(form.targetCount), targetWindowDays: Number(form.targetWindowDays) }
      if (isNew) await createGoal(payload)
      else await updateGoal(id, payload)
      navigate('/goals', { replace: true })
    } catch (requestError) {
      if (requestError?.response?.status === 401) navigate('/login', { replace: true })
      else setError(requestError?.response?.data?.message || 'Unable to save this goal.')
    } finally {
      setSaving(false)
    }
  }

  const unsupported = ['Nutrition', 'Activity'].includes(form.category)

  if (loading) return <div className="loading-screen">Loading goal...</div>
  return (
    <div className="shell-container narrow-shell">
      <div className="page-header-row">
        <div className="page-header-block"><div className="eyebrow">Goals</div><h1>{isNew ? 'Create a goal' : 'Edit goal'}</h1><p className="subtitle-copy">Choose a measurable personal target. The server calculates progress from records, not a submitted percentage.</p></div>
        <Link to="/goals" className="text-link back-link"><ArrowLeft size={16} /> Goals</Link>
      </div>
      {error && <div className="form-alert error" role="alert">{error}</div>}
      <form className="stacked-form goal-editor-form" onSubmit={handleSubmit}>
        <label><span>Goal title</span><input maxLength="120" required value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} /></label>
        <label><span>Category</span><select value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
        <label><span>Description (optional)</span><textarea maxLength="1000" rows="3" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} /></label>
        <div className="input-row two-col">
          <label><span>Target recorded items</span><input type="number" min="1" max="365" step="1" required value={form.targetCount} onChange={(event) => setForm((current) => ({ ...current, targetCount: event.target.value }))} /></label>
          <label><span>Rolling window</span><select value={form.targetWindowDays} onChange={(event) => setForm((current) => ({ ...current, targetWindowDays: Number(event.target.value) }))}><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option></select></label>
        </div>
        {unsupported ? <p className="form-alert">This category can be saved, but progress is unavailable because no activity or nutrition logging module exists yet.</p> : <p className="muted-copy">Progress counts records in the selected category during the rolling window. Goal status is not changed automatically.</p>}
        {goal && <p className="muted-copy">{goal.progress.message}</p>}
        <div className="exercise-actions"><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving...' : isNew ? 'Create goal' : 'Save changes'}</button><Link className="btn btn-secondary" to="/goals">Cancel</Link></div>
      </form>
    </div>
  )
}
