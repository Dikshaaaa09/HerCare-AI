import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { deletePeriod, getPeriodSummary, getPeriods, savePeriod, updatePeriod } from '../services/menstrualService'

const today = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const formatDay = (year, month, day) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`

const periodIncludesDate = (period, value) => (
  value >= period.startDate && value <= (period.endDate || period.startDate)
)

export default function MenstrualTrackingPage() {
  const navigate = useNavigate()
  const [periods, setPeriods] = useState([])
  const [summary, setSummary] = useState(null)
  const [selectedDate, setSelectedDate] = useState(today())
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const current = new Date()
    return new Date(current.getFullYear(), current.getMonth(), 1)
  })
  const [form, setForm] = useState({ startDate: today(), endDate: '', flow: '', notes: '' })
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadData = useCallback(async () => {
    try {
      const [nextPeriods, nextSummary] = await Promise.all([getPeriods(), getPeriodSummary()])
      setError('')
      setPeriods(nextPeriods)
      setSummary(nextSummary)
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate('/login', { replace: true })
        return
      }
      setError(requestError.response?.data?.message || 'Unable to load period records.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => { loadData() }, [loadData])

  const calendarDays = useMemo(() => {
    const year = visibleMonth.getFullYear()
    const month = visibleMonth.getMonth()
    const firstDay = new Date(year, month, 1)
    const leadingDays = (firstDay.getDay() + 6) % 7
    const totalDays = new Date(year, month + 1, 0).getDate()
    const cells = []
    for (let index = 0; index < leadingDays; index += 1) cells.push(null)
    for (let day = 1; day <= totalDays; day += 1) cells.push(formatDay(year, month, day))
    return cells
  }, [visibleMonth])

  const selectedRecords = periods.filter((period) => periodIncludesDate(period, selectedDate))

  const beginEdit = (period) => {
    setEditing(period)
    setForm({ startDate: period.startDate, endDate: period.endDate || '', flow: period.flow || '', notes: period.notes || '' })
    setError('')
    setSuccess('')
  }

  const cancelEdit = () => {
    setEditing(null)
    setForm({ startDate: today(), endDate: '', flow: '', notes: '' })
  }

  const handleSave = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    const payload = { ...form, endDate: form.endDate || null }
    try {
      if (editing) {
        await updatePeriod(editing.id, payload)
        setSuccess('Period record updated.')
      } else {
        await savePeriod(payload)
        setSuccess('Period record saved.')
      }
      cancelEdit()
      await loadData()
    } catch (requestError) {
      if (requestError.response?.status === 401) navigate('/login', { replace: true })
      else setError(requestError.response?.data?.message || 'Unable to save this period record.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (period) => {
    if (!window.confirm(`Delete the period record starting ${period.startDate}?`)) return
    setError('')
    setSuccess('')
    try {
      await deletePeriod(period.id)
      setSuccess('Period record deleted.')
      if (editing?.id === period.id) cancelEdit()
      await loadData()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to delete this period record.')
    }
  }

  if (loading) return <div className="loading-screen">Loading period history...</div>

  return (
    <div className="shell-container">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Menstrual tracking</div>
          <h1>Recorded period history</h1>
          <p className="subtitle-copy">Track dates you choose to record. This calendar does not predict periods, ovulation, or fertility.</p>
        </div>
        <Link to="/dashboard" className="text-link back-link"><ArrowLeft size={16} /> Dashboard</Link>
      </div>

      {error && <div className="form-alert error" role="alert">{error}</div>}
      {success && <div className="form-alert success" role="status">{success}</div>}

      <section className="tracking-summary-grid">
        <article className="tracking-summary-card"><span>Recorded periods</span><strong>{summary?.recordedPeriods ?? 0}</strong></article>
        <article className="tracking-summary-card"><span>Average cycle length</span><strong>{summary?.averageCycleLengthDays == null ? 'Not enough data' : `${summary.averageCycleLengthDays} days`}</strong></article>
        <article className="tracking-summary-card"><span>Last recorded start</span><strong>{summary?.lastRecordedPeriod?.startDate || 'No records yet'}</strong></article>
      </section>
      {summary?.irregularityAlert?.isIrregular && (
        <div className="form-alert error" role="alert">
          <strong>Irregularity Alert:</strong> {summary.irregularityAlert.message}
        </div>
      )}
      <p className="muted-copy">{summary?.message || 'Historical records only. No medical classification or prediction is provided.'}</p>

      <div className="tracking-two-column">
        <section className="info-panel">
          <div className="tracking-calendar-heading">
            <button type="button" className="icon-button" aria-label="Previous month" onClick={() => setVisibleMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft /></button>
            <h2>{visibleMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
            <button type="button" className="icon-button" aria-label="Next month" onClick={() => setVisibleMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight /></button>
          </div>
          <div className="tracking-calendar" role="grid" aria-label="Period history calendar">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => <span className="calendar-weekday" key={name}>{name}</span>)}
            {calendarDays.map((day, index) => {
              if (!day) return <span className="calendar-empty" key={`empty-${index}`} />
              const hasPeriod = periods.some((period) => periodIncludesDate(period, day))
              const isStart = periods.some((period) => period.startDate === day)
              return (
                <button
                  type="button"
                  role="gridcell"
                  aria-pressed={selectedDate === day}
                  aria-label={`${day}${hasPeriod ? ', recorded period day' : ''}${isStart ? ', period start' : ''}`}
                  className={`calendar-day${hasPeriod ? ' recorded-period-day' : ''}${isStart ? ' period-start-day' : ''}${selectedDate === day ? ' selected-day' : ''}`}
                  key={day}
                  onClick={() => setSelectedDate(day)}
                >
                  {Number(day.slice(-2))}
                </button>
              )
            })}
          </div>
          <div className="tracking-legend"><span className="legend-dot" /> Recorded period day <span className="legend-start">S</span> Recorded start</div>
          <div className="tracking-selected-date">
            <h3>{selectedDate}</h3>
            {selectedRecords.length === 0 ? <p>No period record includes this selected date.</p> : selectedRecords.map((period) => (
              <p key={period.id}>Recorded period: {period.startDate}{period.endDate ? ` to ${period.endDate}` : ' (end date not recorded)'}</p>
            ))}
          </div>
        </section>

        <section className="info-panel">
          <div className="panel-header"><h2>{editing ? 'Edit period record' : 'Record a period'}</h2></div>
          <form className="stacked-form" onSubmit={handleSave}>
            <label><span>Period start date</span><input type="date" value={form.startDate} max={today()} onChange={(event) => setForm((current) => ({ ...current, startDate: event.target.value }))} required /></label>
            <label><span>Period end date (optional)</span><input type="date" value={form.endDate} min={form.startDate || undefined} max={today()} onChange={(event) => setForm((current) => ({ ...current, endDate: event.target.value }))} /></label>
            <label>
              <span>Flow level (optional)</span>
              <select value={form.flow} onChange={(event) => setForm((current) => ({ ...current, flow: event.target.value }))}>
                <option value="">Not recorded</option>
                <option value="Spotting">Spotting</option>
                <option value="Light">Light</option>
                <option value="Moderate">Moderate</option>
                <option value="Heavy">Heavy</option>
              </select>
            </label>
            <label><span>Optional note</span><textarea rows="3" maxLength="2000" value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} /></label>
            <div className="exercise-actions">
              <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving...' : editing ? 'Update record' : 'Save period'}</button>
              {editing && <button className="btn btn-secondary" type="button" onClick={cancelEdit}>Cancel edit</button>}
            </div>
          </form>
        </section>
      </div>

      <section className="info-panel tracking-history-panel">
        <div className="panel-header"><h2>Cycle history</h2></div>
        {periods.length === 0 ? <p className="empty-card">No period records yet. Recorded dates will appear here and on the calendar.</p> : (
          <div className="tracking-record-list">
            {[...periods].reverse().map((period) => {
              const associatedCycle = summary?.cycleLengths?.find((cycle) => cycle.toDate === period.startDate)
              return (
                <article className="tracking-record" key={period.id}>
                  <div>
                    <strong>Start: {period.startDate}</strong>
                    <p>{period.endDate ? `End: ${period.endDate}` : 'End date not recorded'}{period.flow ? ` · Flow: ${period.flow}` : ''}{associatedCycle?.cycleLengthDays ? ` · Historical cycle: ${associatedCycle.cycleLengthDays} days` : associatedCycle?.overlap ? ' · Overlapping dates; cycle interval not calculated' : ''}</p>
                    {period.notes && <p>{period.notes}</p>}
                  </div>
                  <div className="tracking-actions">
                    <button className="btn btn-secondary" type="button" onClick={() => beginEdit(period)}>Edit</button>
                    <button className="btn btn-secondary" type="button" onClick={() => handleDelete(period)}>Delete</button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
        <p className="muted-copy">Historical cycle lengths use the difference between consecutive recorded start dates. They are not predictions or diagnoses.</p>
      </section>
    </div>
  )
}
