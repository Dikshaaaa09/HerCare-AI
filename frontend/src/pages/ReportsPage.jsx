import { useEffect, useState } from 'react'
import { ArrowLeft, Printer } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { getWellnessReport } from '../services/reportService'

const isModifiableFactor = (feature = '') => {
  const lower = String(feature).trim().toLowerCase()
  return lower !== 'height' && lower !== 'age' && !lower.startsWith('height ') && !lower.startsWith('age ')
}

const isFocusFactor = (factor) => {
  if (typeof factor?.direction === 'string') {
    const dir = factor.direction.toLowerCase()
    return dir.includes('increas') || dir.includes('risk')
  }
  if (typeof factor?.shapValue === 'number') return factor.shapValue > 0
  if (typeof factor?.impact === 'number') return factor.impact > 0
  const exp = String(factor?.explanation || '').toLowerCase()
  return exp.includes('increase') || exp.includes('higher') || exp.includes('elevat')
}

const formatFactorSentence = (factor) => {
  const label = String(factor?.feature || '').toLowerCase()
  if (isFocusFactor(factor)) {
    return `Gentle, consistent habits around ${label} can help balance your wellness pattern.`
  }
  return `Your current ${label} pattern is helping support hormone balance.`
}

export default function ReportsPage() {
  const navigate = useNavigate()
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getWellnessReport()
      .then((data) => {
        setReport(data)
        setError('')
      })
      .catch((requestError) => {
        if (requestError?.response?.status === 401) navigate('/login', { replace: true })
        else setError(requestError?.response?.data?.message || 'Unable to load your preventive wellness report.')
      })
      .finally(() => setLoading(false))
  }, [navigate])

  if (loading) return <div className="loading-screen">Generating your Preventive Wellness Report...</div>

  const modifiableFactors = Array.isArray(report?.latestRiskAssessment?.shapFactors)
    ? report.latestRiskAssessment.shapFactors.filter((factor) => isModifiableFactor(factor?.feature))
    : []

  const stressRatings = report?.sevenDayHabits?.stress?.ratings || []
  const averageStress = stressRatings.length
    ? Number((stressRatings.reduce((sum, item) => sum + item.rating, 0) / stressRatings.length).toFixed(1))
    : null
  const averageSleep = report?.sevenDayHabits?.sleep?.averageDurationHours

  const generatedLabel = report?.generatedAt ? new Date(report.generatedAt).toLocaleString() : 'just now'
  const generatedDateOnly = report?.generatedAt ? new Date(report.generatedAt).toLocaleDateString() : 'Today'

  return (
    <div className="shell-container">
      <div className="reports-screen-only">
        <div className="page-header-row">
          <div className="page-header-block">
            <div className="eyebrow">Preventive wellness report</div>
            <h1>HerCare AI Wellness Summary</h1>
            <p className="subtitle-copy">
              Prepared for {report?.userName || 'You'} · Generated on {generatedLabel} from your personal wellness records.
            </p>
          </div>
          <div className="exercise-actions no-print">
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              <Printer size={16} /> Print / Save as PDF
            </button>
            <Link to="/dashboard" className="text-link back-link"><ArrowLeft size={16} /> Dashboard</Link>
          </div>
        </div>

        {error && <div className="form-alert error" role="alert">{error}</div>}

        {report && (
          <div className="panel-stack">
            <section className="info-panel">
              <div className="panel-header"><h2>Profile Summary</h2></div>
              <div className="summary-grid">
                <div className="stat-card"><span>Age</span><strong>{report.profile?.age ?? '—'}</strong></div>
                <div className="stat-card"><span>BMI</span><strong>{report.profile?.bmi ?? '—'}</strong></div>
                <div className="stat-card"><span>Diet Type</span><strong>{report.profile?.dietType || '—'}</strong></div>
                <div className="stat-card"><span>Activity Level</span><strong>{report.profile?.activityLevel || '—'}</strong></div>
                <div className="stat-card"><span>Cycle Regularity</span><strong>{report.profile?.cycleRegularity || '—'}</strong></div>
                <div className="stat-card"><span>Allergies</span><strong>{report.profile?.allergies?.length ? report.profile.allergies.join(', ') : 'None'}</strong></div>
              </div>
            </section>

            <section className="info-panel">
              <div className="panel-header"><h2>Latest AI Risk Assessment</h2></div>
              {report.latestRiskAssessment ? (
                <>
                  <p>
                    <strong>Observed Risk Pattern:</strong> {report.latestRiskAssessment.riskLevel} (score {report.latestRiskAssessment.riskScore}) · Model: {report.latestRiskAssessment.modelName}
                  </p>
                  {modifiableFactors.length > 0 && (
                    <ul>
                      {modifiableFactors.map((factor, idx) => (
                        <li key={idx}>
                          <strong>{factor.feature}:</strong> {formatFactorSentence(factor)}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p className="muted-copy">No risk assessment recorded yet.</p>
              )}
            </section>

            <section className="info-panel">
              <div className="panel-header"><h2>Menstrual &amp; Symptom Patterns</h2></div>
              <p>
                <strong>Recorded Periods:</strong> {report.menstrualAndSymptoms?.recordedPeriods ?? 0}
                {report.menstrualAndSymptoms?.averageCycleLengthDays != null ? (
                  <>
                    {' · '}
                    <strong>Average Cycle Length:</strong> {report.menstrualAndSymptoms.averageCycleLengthDays} days
                  </>
                ) : null}
                {report.menstrualAndSymptoms?.lastPeriodStart ? ` · Last start: ${report.menstrualAndSymptoms.lastPeriodStart}` : ''}
                {' · '}
                <strong>Symptom Logs:</strong> {report.menstrualAndSymptoms?.symptomLogCount ?? 0}
              </p>
              {report.menstrualAndSymptoms?.topSymptoms?.length ? (
                <div className="tracking-severity-grid">
                  {report.menstrualAndSymptoms.topSymptoms.map((item) => (
                    <span key={item.symptom}><strong>{item.symptom}</strong>: {item.count}</span>
                  ))}
                </div>
              ) : (
                <p className="muted-copy">No symptom patterns recorded yet.</p>
              )}
            </section>

            <section className="info-panel">
              <div className="panel-header"><h2>7-Day Habit Summary</h2></div>
              <div className="summary-grid">
                <div className="stat-card"><span>Weekly Wellness Score</span><strong>{report.sevenDayHabits?.weeklyWellnessScore?.score ?? 0} / 100</strong></div>
                <div className="stat-card">
                  <span>Sleep Logs</span>
                  <strong>{report.sevenDayHabits?.sleep?.logs ?? 0}</strong>
                  {averageSleep != null && <small>Average Sleep: {averageSleep} hrs</small>}
                </div>
                <div className="stat-card">
                  <span>Stress Check-ins</span>
                  <strong>{report.sevenDayHabits?.stress?.checkIns ?? 0}</strong>
                  {averageStress != null && <small>Average Stress: {averageStress} / 5</small>}
                </div>
                <div className="stat-card"><span>Meal Logs</span><strong>{report.sevenDayHabits?.nutrition?.mealLogs ?? 0}</strong></div>
                <div className="stat-card"><span>Activity Minutes</span><strong>{report.sevenDayHabits?.activity?.totalMinutes ?? 0} min</strong></div>
                <div className="stat-card"><span>Relaxation Sessions</span><strong>{report.sevenDayHabits?.relaxation?.completedSessions ?? 0}</strong></div>
              </div>
            </section>

            <section className="info-panel">
              <div className="panel-header"><h2>Active Goals</h2></div>
              {report.activeGoals?.length ? (
                <ul>
                  {report.activeGoals.map((goal) => (
                    <li key={goal.id}>
                      <strong>{goal.title}</strong> ({goal.category}) — {goal.progress?.message || 'In progress'}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted-copy">No active goals set yet.</p>
              )}
            </section>

            <section className="info-panel">
              <div className="panel-header"><h2>Preventive Recommendations</h2></div>
              {report.preventiveRecommendations?.length ? (
                <ul>
                  {report.preventiveRecommendations.map((rec, idx) => (
                    <li key={idx}>
                      <strong>{rec.title}</strong>: {rec.description}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted-copy">Complete your profile or run an assessment to view personalized recommendations.</p>
              )}
            </section>

            <div className="form-alert error" role="note">
              <strong>Disclaimer:</strong> {report.disclaimer}
            </div>
          </div>
        )}
      </div>

      {report && (
        <div className="print-report">
          <header className="print-report-header">
            <div>
              <div className="print-brand">HerCare AI</div>
              <h1 className="print-title">Personal PCOD Preventive Wellness Report</h1>
            </div>
            <div className="print-meta">
              <div><strong>Prepared for:</strong> {report?.userName || 'You'}</div>
              <div><strong>Date Generated:</strong> {generatedDateOnly}</div>
              <div><strong>Report Period:</strong> Last 7 Days</div>
            </div>
          </header>

          <section className="print-section">
            <h2>1. Profile Overview</h2>
            <table className="print-table">
              <tbody>
                <tr>
                  <th>Age</th>
                  <td>{report.profile?.age ?? '—'}</td>
                  <th>BMI</th>
                  <td>{report.profile?.bmi ?? '—'}</td>
                </tr>
                <tr>
                  <th>Diet Type</th>
                  <td>{report.profile?.dietType || '—'}</td>
                  <th>Activity Level</th>
                  <td>{report.profile?.activityLevel || '—'}</td>
                </tr>
                <tr>
                  <th>Cycle Regularity</th>
                  <td>{report.profile?.cycleRegularity || '—'}</td>
                  <th>Allergies</th>
                  <td>{report.profile?.allergies?.length ? report.profile.allergies.join(', ') : 'None'}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section className="print-section">
            <h2>2. AI Risk Assessment Summary</h2>
            {report.latestRiskAssessment ? (
              <>
                <div className="print-summary-strip">
                  <span><strong>Observed Risk Pattern:</strong> {report.latestRiskAssessment.riskLevel}</span>
                  <span><strong>Score:</strong> {report.latestRiskAssessment.riskScore}</span>
                  <span><strong>Model:</strong> {report.latestRiskAssessment.modelName}</span>
                </div>
                {modifiableFactors.length > 0 && (
                  <ul className="print-list">
                    {modifiableFactors.map((factor, idx) => (
                      <li key={idx}>
                        <strong>{factor.feature}:</strong> {formatFactorSentence(factor)}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <p className="print-muted">No risk assessment recorded yet.</p>
            )}
          </section>

          <section className="print-section">
            <h2>3. Menstrual, Symptom &amp; 7-Day Habit Summary</h2>
            <table className="print-table">
              <tbody>
                <tr>
                  <th>Weekly Wellness Score</th>
                  <td>{report.sevenDayHabits?.weeklyWellnessScore?.score ?? 0} / 100</td>
                  <th>Recorded Periods</th>
                  <td>
                    {report.menstrualAndSymptoms?.recordedPeriods ?? 0}
                    {report.menstrualAndSymptoms?.averageCycleLengthDays != null ? ` (Avg: ${report.menstrualAndSymptoms.averageCycleLengthDays} days)` : ''}
                  </td>
                </tr>
                <tr>
                  <th>Sleep Logs (7d)</th>
                  <td>
                    {report.sevenDayHabits?.sleep?.logs ?? 0}
                    {averageSleep != null ? ` (Avg: ${averageSleep} hrs)` : ''}
                  </td>
                  <th>Stress Check-ins (7d)</th>
                  <td>
                    {report.sevenDayHabits?.stress?.checkIns ?? 0}
                    {averageStress != null ? ` (Avg: ${averageStress} / 5)` : ''}
                  </td>
                </tr>
                <tr>
                  <th>Meal Logs (7d)</th>
                  <td>{report.sevenDayHabits?.nutrition?.mealLogs ?? 0}</td>
                  <th>Activity Minutes (7d)</th>
                  <td>{report.sevenDayHabits?.activity?.totalMinutes ?? 0} min</td>
                </tr>
                <tr>
                  <th>Relaxation Sessions (7d)</th>
                  <td>{report.sevenDayHabits?.relaxation?.completedSessions ?? 0}</td>
                  <th>Recurring Symptoms</th>
                  <td>
                    {report.menstrualAndSymptoms?.topSymptoms?.length
                      ? report.menstrualAndSymptoms.topSymptoms.map((item) => `${item.symptom} (${item.count})`).join(', ')
                      : 'None recorded'}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          <section className="print-section">
            <h2>4. Active Preventive Goals</h2>
            {report.activeGoals?.length ? (
              <ul className="print-list">
                {report.activeGoals.map((goal) => (
                  <li key={goal.id}>
                    <strong>{goal.title}</strong> ({goal.category}) — {goal.progress?.message || 'In progress'}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="print-muted">No active goals set yet.</p>
            )}
          </section>

          <section className="print-section">
            <h2>5. Personalized Preventive Action Plan</h2>
            {report.preventiveRecommendations?.length ? (
              <ul className="print-list">
                {report.preventiveRecommendations.map((rec, idx) => (
                  <li key={idx}>
                    <strong>{rec.title}:</strong> {rec.description}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="print-muted">Complete your profile or run an assessment to view personalized recommendations.</p>
            )}
          </section>

          <footer className="print-report-footer">
            <strong>Preventive Wellness Disclaimer:</strong> {report.disclaimer}
          </footer>
        </div>
      )}
    </div>
  )
}
