import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, MoonStar, Sparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import SleepChart from '../components/sleep/SleepChart'
import SleepLogForm from '../components/sleep/SleepLogForm'
import StressChart from '../components/stress/StressChart'
import StressCheckIn from '../components/stress/StressCheckIn'
import { deleteSleep, getSleepLogs, logSleep, updateSleep } from '../services/sleepService'
import { deleteStress, getStressLogs, logStress, updateStress } from '../services/stressService'

const today = () => {
  const current = new Date()
  return new Date(current.getTime() - current.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const daysAgoIso = (days) => {
  const d = new Date()
  d.setDate(d.getDate() - (days - 1))
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const withinDates = (record, start, end) => (
  (!start || record.date >= start) && (!end || record.date <= end)
)

const formatSleepQuality = (quality) => {
  if (quality === null || quality === undefined || quality === '') return 'Quality: Not recorded'
  if (/^\d+$/.test(String(quality).trim())) return `Quality: ${quality}/5`
  return `Quality: ${quality}`
}

const stressScoreLabel = (avg) => {
  if (avg == null) return 'No check-ins yet'
  if (avg < 2) return 'Very low'
  if (avg < 2.8) return 'Low'
  if (avg < 3.6) return 'Moderate'
  if (avg < 4.4) return 'High'
  return 'Very high'
}

export default function SleepStressPage() {
  const navigate = useNavigate()
  const [sleepLogs, setSleepLogs] = useState([])
  const [stressLogs, setStressLogs] = useState([])
  const [savingSleep, setSavingSleep] = useState(false)
  const [savingStress, setSavingStress] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [rangeDays, setRangeDays] = useState(7)
  const [sleepFrom, setSleepFrom] = useState('')
  const [sleepTo, setSleepTo] = useState('')
  const [stressFrom, setStressFrom] = useState('')
  const [stressTo, setStressTo] = useState('')
  const [editingSleep, setEditingSleep] = useState(null)
  const [editingStress, setEditingStress] = useState(null)

  const loadData = useCallback(async () => {
    try {
      const [nextLogs, nextStressLogs] = await Promise.all([
        getSleepLogs(),
        getStressLogs(),
      ])
      setError('')
      setSleepLogs(nextLogs)
      setStressLogs(nextStressLogs)
    } catch (requestError) {
      if (requestError?.response?.status === 401) {
        navigate('/login', { replace: true })
        return
      }
      setError(requestError.response?.data?.message || 'Unable to load tracking records.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSleepSubmit = async (values) => {
    setSavingSleep(true)
    setError('')
    setSuccess('')
    try {
      if (editingSleep) {
        await updateSleep(editingSleep.id, values)
        setEditingSleep(null)
        setSuccess('Sleep record updated.')
      } else {
        await logSleep(values)
        setSuccess('Sleep record saved.')
      }
      await loadData()
    } catch (requestError) {
      if (requestError?.response?.status === 401) {
        navigate('/login', { replace: true })
      } else {
        setError(requestError.response?.data?.message || 'Unable to save the sleep record.')
      }
    } finally {
      setSavingSleep(false)
    }
  }

  const handleStressSubmit = async (values) => {
    setSavingStress(true)
    setError('')
    setSuccess('')
    try {
      if (editingStress) {
        await updateStress(editingStress.id, values)
        setEditingStress(null)
        setSuccess('Stress check-in updated.')
      } else {
        await logStress(values)
        setSuccess('Stress check-in saved.')
      }
      await loadData()
    } catch (requestError) {
      if (requestError?.response?.status === 401) {
        navigate('/login', { replace: true })
      } else {
        setError(requestError.response?.data?.message || 'Unable to save the stress check-in.')
      }
    } finally {
      setSavingStress(false)
    }
  }

  const handleDeleteSleep = async (record) => {
    if (!window.confirm(`Delete the sleep record for ${record.date}?`)) return
    setError('')
    setSuccess('')
    try {
      await deleteSleep(record.id)
      setSuccess('Sleep record deleted.')
      await loadData()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to delete the sleep record.')
    }
  }

  const handleDeleteStress = async (record) => {
    if (!window.confirm(`Delete the stress check-in for ${record.date}?`)) return
    setError('')
    setSuccess('')
    try {
      await deleteStress(record.id)
      setSuccess('Stress check-in deleted.')
      await loadData()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to delete the stress check-in.')
    }
  }

  const periodCutoff = useMemo(() => daysAgoIso(rangeDays), [rangeDays])
  const periodSleep = useMemo(
    () => sleepLogs.filter((r) => r.date >= periodCutoff),
    [sleepLogs, periodCutoff],
  )
  const periodStress = useMemo(
    () => stressLogs.filter((r) => r.date >= periodCutoff),
    [stressLogs, periodCutoff],
  )

  const stats = useMemo(() => {
    const durations = periodSleep
      .map((r) => Number(r.durationMinutes))
      .filter((m) => Number.isFinite(m) && m > 0)
    const avgSleepHrs = durations.length
      ? Number((durations.reduce((a, b) => a + b, 0) / durations.length / 60).toFixed(1))
      : null
    const goalMetCount = durations.filter((m) => m >= 420).length

    const scores = periodStress
      .map((r) => Number(r.stressScore))
      .filter((s) => Number.isFinite(s) && s >= 1 && s <= 5)
    const avgStress = scores.length
      ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1))
      : null

    const triggerCounts = {}
    for (const item of periodStress) {
      if (item.category) {
        triggerCounts[item.category] = (triggerCounts[item.category] || 0) + 1
      }
    }
    const topTrigger = Object.keys(triggerCounts).length
      ? Object.entries(triggerCounts).sort((a, b) => b[1] - a[1])[0][0]
      : null

    return {
      avgSleepHrs,
      sleepCount: durations.length,
      goalMetCount,
      avgStress,
      stressCount: scores.length,
      stressLabel: stressScoreLabel(avgStress),
      topTrigger,
    }
  }, [periodSleep, periodStress])

  const insightText = useMemo(() => {
    if (stats.avgSleepHrs !== null && stats.avgSleepHrs < 7) {
      return `Your ${rangeDays}-day average sleep (${stats.avgSleepHrs} hrs) is below the 7-hour PCOD target—short sleep can elevate evening cortisol and reduce insulin sensitivity the next day.`
    }
    if (stats.avgStress !== null && stats.avgStress >= 3) {
      return `Your recent stress average (${stats.avgStress}/5 · ${stats.stressLabel}) can raise cortisol output—taking a 5-minute Mindful Breathing reset helps calm stress and support cycle balance.`
    }
    if (stats.avgSleepHrs !== null) {
      return `Your ${rangeDays}-day sleep average (${stats.avgSleepHrs} hrs) is on track for PCOD hormonal recovery—keep pairing consistent sleep with short daily relaxation.`
    }
    return 'Log your nightly sleep and daily stress check-ins to unlock personalized PCOD cortisol and recovery insights.'
  }, [rangeDays, stats])

  const tonightRoutine = useMemo(() => {
    const actions = []
    if (stats.avgSleepHrs !== null && stats.avgSleepHrs < 7) {
      actions.push(`Shift lights-out 30 minutes earlier tonight to move from ${stats.avgSleepHrs} hrs toward a 7–8 hour sleep window.`)
    } else {
      actions.push('Keep a consistent bedtime and wake-up window tonight to protect your 7–8 hour hormonal recovery rhythm.')
    }

    if (stats.avgStress !== null && stats.avgStress >= 3) {
      actions.push(`Complete one 5-minute Mindful Breathing session before bed to lower ${stats.stressLabel.toLowerCase()} cortisol load.`)
    } else {
      actions.push('Take 3–5 minutes of slow nasal breathing or gentle stretching before sleep to stay ahead of daily stress.')
    }

    if (stats.topTrigger === 'Late Screen Time') {
      actions.push('Put screens away 45 minutes before bed and switch to warm lighting or audio relaxation.')
    } else if (stats.topTrigger === 'Poor Sleep') {
      actions.push('Avoid caffeine after 2 PM and keep your bedroom cool and dark to break the poor-sleep stress loop.')
    } else if (stats.topTrigger === 'Cycle / Cramps') {
      actions.push('Use a warm compress or 5 minutes of Gentle Body Relaxation to ease discomfort before sleeping.')
    } else if (stats.topTrigger) {
      actions.push(`Set a 10-minute buffer tonight to decompress from "${stats.topTrigger}" before getting into bed.`)
    } else {
      actions.push('Dim bright screens 30 minutes before bed and log your bedtime tomorrow morning.')
    }

    return actions
  }, [stats])

  if (loading) {
    return <div className="loading-screen">Loading sleep and stress records...</div>
  }

  const visibleSleep = sleepLogs.filter((record) => withinDates(record, sleepFrom, sleepTo))
  const visibleStress = stressLogs.filter((record) => withinDates(record, stressFrom, stressTo))

  return (
    <div className="shell-container sleep-stress-shell">
      <div className="page-header-row sleep-stress-header">
        <div className="page-header-block">
          <div className="eyebrow">Sleep &amp; Stress</div>
          <h1>Sleep &amp; Stress</h1>
          <p className="subtitle-copy">Track nightly sleep and daily stress triggers to support PCOD cortisol and insulin balance.</p>
        </div>
        <div className="sleep-stress-header-controls">
          <div className="tracking-range" style={{ marginBottom: 0 }}>
            <label htmlFor="summary-days">Summary period</label>
            <select
              id="summary-days"
              value={rangeDays}
              onChange={(event) => setRangeDays(Number(event.target.value))}
            >
              <option value={7}>7 days</option>
              <option value={14}>14 days</option>
              <option value={30}>30 days</option>
            </select>
          </div>
          <Link to="/dashboard" className="text-link back-link"><ArrowLeft size={16} /> Dashboard</Link>
        </div>
      </div>

      {error && <div className="form-alert error" role="alert">{error}</div>}
      {success && <div className="form-alert success" role="status">{success}</div>}

      {/* 4 Sleek Top Stat Cards */}
      <section className="sleep-stress-top-grid">
        <article className="info-panel sleep-stress-stat-card">
          <span>Average Sleep</span>
          <strong>{stats.avgSleepHrs != null ? `${stats.avgSleepHrs} hrs` : '—'}</strong>
          <small className="muted-copy">Last {rangeDays} days</small>
        </article>

        <article className="info-panel sleep-stress-stat-card">
          <span>Nights Logged</span>
          <strong>{stats.sleepCount}</strong>
          <small className="muted-copy">Sleep logs in last {rangeDays} days</small>
        </article>

        <article className="info-panel sleep-stress-stat-card">
          <span>Average Stress</span>
          <strong>{stats.avgStress != null ? `${stats.avgStress} / 5` : '—'}</strong>
          <small className="muted-copy">{stats.avgStress != null ? stats.stressLabel : 'No check-ins yet'}</small>
        </article>

        <article className="info-panel sleep-stress-stat-card">
          <span>Stress Check-ins</span>
          <strong>{stats.stressCount}</strong>
          <small className="muted-copy">Check-ins in last {rangeDays} days</small>
        </article>
      </section>

      {/* Dynamic PCOD Sleep & Cortisol Prevention Insight */}
      <section className="info-panel sleep-cortisol-insight">
        <div className="sleep-insight-copy">
          <div className="panel-header" style={{ marginBottom: '4px' }}>
            <MoonStar size={18} />
            <h3>PCOD Sleep &amp; Cortisol Prevention Insight</h3>
          </div>
          <p className="muted-copy" style={{ margin: 0 }}>{insightText}</p>
        </div>
        <Link to="/relaxation" className="btn btn-primary sleep-insight-btn">
          Open Relaxation <ArrowRight size={14} />
        </Link>
      </section>

      {/* Balanced 2-Column Forms Row */}
      <section className="sleep-stress-two-col">
        <div className="info-panel sleep-stress-form-card">
          <div className="panel-header"><h2>{editingSleep ? 'Edit sleep record' : 'Log Sleep'}</h2></div>
          <SleepLogForm
            key={editingSleep?.id || 'new-sleep'}
            initialValue={editingSleep || undefined}
            onSubmit={handleSleepSubmit}
            isSaving={savingSleep}
            onCancel={() => setEditingSleep(null)}
          />
        </div>

        <div className="info-panel sleep-stress-form-card">
          <div className="panel-header"><h2>{editingStress ? 'Edit stress check-in' : 'Log Stress Check-in'}</h2></div>
          <StressCheckIn
            key={editingStress?.id || 'new-stress'}
            initialValue={editingStress || undefined}
            onSubmit={handleStressSubmit}
            isSaving={savingStress}
            onCancel={() => setEditingStress(null)}
          />
        </div>
      </section>

      {/* Compact Trends Row */}
      <section className="sleep-stress-two-col">
        <SleepChart records={visibleSleep} />
        <StressChart records={visibleStress} />
      </section>

      {/* Compact History Row */}
      <section className="sleep-stress-two-col">
        <div className="info-panel sleep-stress-history-card">
          <div className="panel-header"><h2>Sleep History</h2></div>
          <div className="tracking-date-filter">
            <label>From <input type="date" value={sleepFrom} max={sleepTo || today()} onChange={(event) => setSleepFrom(event.target.value)} /></label>
            <label>To <input type="date" value={sleepTo} min={sleepFrom || undefined} max={today()} onChange={(event) => setSleepTo(event.target.value)} /></label>
          </div>
          {visibleSleep.length === 0 ? <p className="empty-card">No sleep records in this date range.</p> : (
            <div className="tracking-record-list sleep-stress-scroll-list">
              {[...visibleSleep].reverse().map((record) => (
                <article className="tracking-record" key={record.id}>
                  <div>
                    <strong>{record.date}</strong>
                    <p>{record.bedtime} → {record.wakeTime} · {Math.floor(record.durationMinutes / 60)}h {record.durationMinutes % 60}m</p>
                    <p className="muted-copy">{formatSleepQuality(record.sleepQuality)}{record.notes ? ` · ${record.notes}` : ''}</p>
                  </div>
                  <div className="tracking-actions">
                    <button className="btn btn-secondary" type="button" onClick={() => setEditingSleep(record)}>Edit</button>
                    <button className="btn btn-secondary" type="button" onClick={() => handleDeleteSleep(record)}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="info-panel sleep-stress-history-card">
          <div className="panel-header"><h2>Stress History</h2></div>
          <div className="tracking-date-filter">
            <label>From <input type="date" value={stressFrom} max={stressTo || today()} onChange={(event) => setStressFrom(event.target.value)} /></label>
            <label>To <input type="date" value={stressTo} min={stressFrom || undefined} max={today()} onChange={(event) => setStressTo(event.target.value)} /></label>
          </div>
          {visibleStress.length === 0 ? <p className="empty-card">No stress check-ins in this date range.</p> : (
            <div className="tracking-record-list sleep-stress-scroll-list">
              {[...visibleStress].reverse().map((record) => (
                <article className="tracking-record" key={record.id}>
                  <div>
                    <strong>{record.date} · {record.time || '12:00'}</strong>
                    <p>
                      {record.stressScore}/5 — {record.stressLevel}
                      {record.category && <span className="stress-trigger-badge">{record.category}</span>}
                    </p>
                    {record.notes && <p className="muted-copy">{record.notes}</p>}
                  </div>
                  <div className="tracking-actions">
                    <button className="btn btn-secondary" type="button" onClick={() => setEditingStress(record)}>Edit</button>
                    <button className="btn btn-secondary" type="button" onClick={() => handleDeleteStress(record)}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Tonight's Personalized Sleep & Stress Routine */}
      <section className="tonight-routine-card">
        <div className="panel-header" style={{ marginBottom: '10px' }}>
          <Sparkles size={18} />
          <h3>Tonight&apos;s Personalized Sleep &amp; Stress Routine</h3>
        </div>
        <ul className="tonight-routine-list">
          {tonightRoutine.map((step, idx) => (
            <li key={idx}>
              <CheckCircle2 size={16} />
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Single subtle non-diagnostic wellness disclaimer at the bottom */}
      <p className="muted-copy sleep-stress-disclaimer">
        Wellness note: Sleep and stress logs are self-reported tracking observations for preventive habit support, not a clinical diagnosis.
      </p>
    </div>
  )
}
