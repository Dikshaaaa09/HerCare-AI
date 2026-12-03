import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { deleteSymptomLog, getSymptomLogs, getSymptomSummary, saveSymptomLog, updateSymptomLog } from '../services/symptomService'

const CATEGORIES = ['Acne', 'Fatigue', 'Cramps', 'Mood swings', 'Hair fall', 'Cravings', 'Bloating', 'Hair changes', 'Mood changes', 'Menstrual discomfort', 'Other']
const today = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
const emptyForm = () => ({ date: today(), symptoms: [], customSymptom: '', severity: '', notes: '' })

export default function SymptomTrackingPage() {
  const navigate = useNavigate()
  const [logs, setLogs] = useState([])
  const [summary, setSummary] = useState(null)
  const [filters, setFilters] = useState({ from: '', to: '', category: '' })
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadData = useCallback(async (filterValues = filters) => {
    const params = Object.fromEntries(Object.entries(filterValues).filter(([, value]) => value))
    try {
      const [nextLogs, nextSummary] = await Promise.all([
        getSymptomLogs(params),
        getSymptomSummary(params),
      ])
      setError('')
      setLogs(nextLogs)
      setSummary(nextSummary)
    } catch (requestError) {
      if (requestError.response?.status === 401) navigate('/login', { replace: true })
      else setError(requestError.response?.data?.message || 'Unable to load symptom records.')
    } finally {
      setLoading(false)
    }
  }, [filters, navigate])

  useEffect(() => { loadData(filters) }, [filters, loadData])

  const toggleSymptom = (symptom) => {
    setForm((current) => ({
      ...current,
      symptoms: current.symptoms.includes(symptom)
        ? current.symptoms.filter((value) => value !== symptom)
        : [...current.symptoms, symptom],
    }))
  }

  const resetForm = () => {
    setEditing(null)
    setForm(emptyForm())
  }

  const handleSave = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const customItems = (form.customSymptom || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
      const combinedSymptoms = Array.from(new Set([...(form.symptoms || []), ...customItems]))
      const payload = {
        date: form.date,
        symptoms: combinedSymptoms,
        severity: form.severity === '' ? null : Number(form.severity),
        notes: form.notes,
      }
      if (editing) {
        await updateSymptomLog(editing.id, payload)
        setSuccess('Symptom log updated.')
      } else {
        await saveSymptomLog(payload)
        setSuccess('Symptom log saved.')
      }
      resetForm()
      await loadData()
    } catch (requestError) {
      if (requestError.response?.status === 401) navigate('/login', { replace: true })
      else setError(requestError.response?.data?.message || 'Unable to save this symptom log.')
    } finally {
      setSaving(false)
    }
  }

  const beginEdit = (log) => {
    setEditing(log)
    const logSymptoms = log.symptoms || []
    const presetSymptoms = logSymptoms.filter((s) => CATEGORIES.includes(s))
    const customSymptoms = logSymptoms.filter((s) => !CATEGORIES.includes(s))
    setForm({
      date: log.date,
      symptoms: presetSymptoms,
      customSymptom: customSymptoms.join(', '),
      severity: log.severity == null ? '' : String(log.severity),
      notes: log.notes || '',
    })
    setError('')
    setSuccess('')
  }

  const handleDelete = async (log) => {
    if (!window.confirm(`Delete the symptom log for ${log.date}?`)) return
    setError('')
    setSuccess('')
    try {
      await deleteSymptomLog(log.id)
      setSuccess('Symptom log deleted.')
      if (editing?.id === log.id) resetForm()
      await loadData()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to delete the symptom log.')
    }
  }

  if (loading) return <div className="loading-screen">Loading symptom records...</div>

  const frequencyEntries = Object.entries(summary?.symptomFrequency || {})
  const maxFrequency = Math.max(1, ...frequencyEntries.map(([, count]) => count))

  return (
    <div className="shell-container symptom-page-shell">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Symptom tracking</div>
          <h1>Your symptom log</h1>
          <p className="subtitle-copy">Record only what you choose to track. Symptoms and their frequency do not diagnose a condition.</p>
        </div>
        <Link to="/dashboard" className="text-link back-link"><ArrowLeft size={16} /> Dashboard</Link>
      </div>

      {error && <div className="form-alert error" role="alert">{error}</div>}
      {success && <div className="form-alert success" role="status">{success}</div>}

      <div className="tracking-two-column symptom-top-grid">
        <section className="info-panel symptom-compact-panel">
          <div className="panel-header"><h2>{editing ? 'Edit symptom log' : 'Add symptom log'}</h2></div>
          <form className="stacked-form symptom-compact-form" onSubmit={handleSave}>
            <div className="input-row two-col">
              <label><span>Date</span><input type="date" value={form.date} max={today()} onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))} required /></label>
              <label>
                <span>Optional severity (1–5)</span>
                <select value={form.severity} onChange={(event) => setForm((current) => ({ ...current, severity: event.target.value }))}>
                  <option value="">Not recorded</option>
                  <option value="1">1 — Very mild</option>
                  <option value="2">2 — Mild</option>
                  <option value="3">3 — Moderate</option>
                  <option value="4">4 — High</option>
                  <option value="5">5 — Severe</option>
                </select>
              </label>
            </div>
            <fieldset className="tracking-fieldset">
              <legend>Choose any symptoms you wish to record</legend>
              <div className="symptom-pill-group">
                {CATEGORIES.map((symptom) => {
                  const selected = form.symptoms.includes(symptom)
                  return (
                    <button
                      type="button"
                      key={symptom}
                      aria-pressed={selected}
                      className={`symptom-pill-chip ${selected ? 'selected' : ''}`}
                      onClick={() => toggleSymptom(symptom)}
                    >
                      {selected ? `✓ ${symptom}` : symptom}
                    </button>
                  )
                })}
              </div>
              <div className="symptom-custom-input-wrap">
                <label htmlFor="personalized-symptom">Personalized symptom (optional)</label>
                <input
                  id="personalized-symptom"
                  type="text"
                  maxLength={200}
                  placeholder="e.g., Headache, Lower back pain, Dizziness"
                  value={form.customSymptom}
                  onChange={(event) => setForm((current) => ({ ...current, customSymptom: event.target.value }))}
                />
              </div>
            </fieldset>
            <label><span>Optional note</span><textarea rows="2" maxLength="2000" value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} /></label>
            <p className="muted-copy" style={{ margin: 0, fontSize: '0.84rem' }}>Severity is subjective and self-reported, not a clinical measurement.</p>
            <div className="exercise-actions">
              <button className="btn btn-primary" type="submit" disabled={saving || (form.symptoms.length === 0 && !form.customSymptom.trim())}>{saving ? 'Saving...' : editing ? 'Update log' : 'Save log'}</button>
              {editing && <button className="btn btn-secondary" type="button" onClick={resetForm}>Cancel edit</button>}
            </div>
          </form>
        </section>

        <section className="panel-stack symptom-freq-col">
          <section className="info-panel symptom-compact-panel">
            <div className="panel-header"><h2>Historical symptom frequency</h2></div>
            {(summary?.topRecurringSymptoms || []).length > 0 && (
              <div className="tracking-severity-grid" style={{ marginBottom: '0.75rem' }}>
                <span><strong>Top recurring:</strong></span>
                {summary.topRecurringSymptoms.map((item) => (
                  <span key={item.symptom}><strong>{item.symptom}</strong> ({item.count})</span>
                ))}
              </div>
            )}
            {frequencyEntries.length === 0 ? <p className="empty-card">No symptom records in this filter.</p> : (
              <div className="frequency-chart">
                {frequencyEntries.map(([name, count]) => (
                  <div className="frequency-row" key={name}>
                    <span>{name}</span><div className="frequency-track"><div style={{ width: `${(count / maxFrequency) * 100}%` }} /></div><strong>{count}</strong>
                  </div>
                ))}
              </div>
            )}
            <h3>Severity distribution</h3>
            <div className="tracking-severity-grid">
              {Object.entries(summary?.severityDistribution || {}).map(([level, count]) => <span key={level}>{level}: <strong>{count}</strong></span>)}
            </div>
            <h3>Historical logs by month</h3>
            <div className="tracking-severity-grid">
              {Object.entries(summary?.historicalLogsByMonth || {}).map(([month, count]) => <span key={month}>{month}: <strong>{count}</strong></span>)}
            </div>
          </section>
        </section>
      </div>

      <section className="info-panel tracking-history-panel symptom-compact-panel">
        <div className="panel-header"><h2>Symptom history</h2></div>
        <div className="tracking-date-filter">
          <label>From <input type="date" value={filters.from} max={filters.to || today()} onChange={(event) => {
            const next = { ...filters, from: event.target.value }
            setFilters(next)
          }} /></label>
          <label>To <input type="date" value={filters.to} min={filters.from || undefined} max={today()} onChange={(event) => {
            const next = { ...filters, to: event.target.value }
            setFilters(next)
          }} /></label>
          <label>Symptom <select value={filters.category} onChange={(event) => {
            const next = { ...filters, category: event.target.value }
            setFilters(next)
          }}><option value="">All symptoms</option>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
        </div>
        {logs.length === 0 ? <p className="empty-card">No symptom records match your filters.</p> : (
          <div className="tracking-record-list symptom-history-scroll">
            {[...logs].reverse().map((log) => (
              <article className="tracking-record" key={log.id}>
                <div>
                  <strong>{log.date}</strong>
                  <p>{(log.symptoms || []).join(', ')}</p>
                  <p>{log.severity ? `Severity ${log.severity}/5` : 'Severity not recorded'}{log.notes ? ` · ${log.notes}` : ''}</p>
                </div>
                <div className="tracking-actions">
                  <button className="btn btn-secondary" type="button" onClick={() => beginEdit(log)}>Edit</button>
                  <button className="btn btn-secondary" type="button" onClick={() => handleDelete(log)}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
