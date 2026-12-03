import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { generateAdaptivePlan, getAdaptivePlan, getAdaptiveStatus, submitRecommendationFeedback } from '../services/adaptiveService'

function formatRecommendationText(item) {
  const isRiskFocus = item.category?.startsWith('Risk Focus:')
  const factorName = isRiskFocus ? item.category.replace('Risk Focus:', '').trim() : ''
  const recommendation = isRiskFocus && /SHAP/i.test(item.recommendation || '')
    ? `Focus on gentle daily habits to support ${factorName || 'daily habits'}.`
    : item.recommendation
  const reason = isRiskFocus && /compared to baseline|ML \+ SHAP/i.test(item.reason || '')
    ? 'Identified as a key focus area in your latest risk assessment—steady routines help support hormonal balance.'
    : item.reason
  return { recommendation, reason }
}

function RecommendationCard({ item, onFeedback, feedbackBusy }) {
  const feedback = item.feedback
  const { recommendation, reason } = formatRecommendationText(item)

  return (
    <article className="adaptive-recommendation-card">
      <div className="goal-card-heading"><span className="timeline-category-label">{item.category}</span>{item.adaptationDate && <time dateTime={item.adaptationDate}>Adapted {new Date(item.adaptationDate).toLocaleString()}</time>}</div>
      {item.previousRecommendation && (
        <div className="adaptation-comparison">
          <p><strong>Previous recommendation</strong><br />{item.previousRecommendation}</p>
          <p><strong>Updated recommendation</strong><br />{item.updatedRecommendation}</p>
          <p><strong>Reason</strong><br />{item.adaptationReason}</p>
        </div>
      )}
      <p className="adaptive-recommendation-text">{recommendation}</p>
      <p>{reason}</p>
      {item.actionRoute && (
        <div style={{ marginBottom: '0.75rem' }}>
          <Link to={item.actionRoute} className="btn btn-primary">{item.actionLabel || 'Take Action'}</Link>
        </div>
      )}
      <h3>Evidence used</h3>
      <ul className="evidence-list">{item.evidence?.map((evidence, index) => <li key={`${evidence.label}-${index}`}><strong>{evidence.label}:</strong> {Array.isArray(evidence.value) ? evidence.value.join(', ') : evidence.value}</li>)}</ul>
      {feedback ? (
        <p className="feedback-saved" role="status">Feedback recorded: {feedback.rating.replace('_', ' ')}{feedback.reason ? ` — ${feedback.reason}` : ''}</p>
      ) : (
        <div className="feedback-form">
          <div className="exercise-actions">
            {['Completed', 'Helpful', 'Skip'].map((quickOption) => (
              <button
                key={quickOption}
                type="button"
                className="btn btn-secondary"
                disabled={feedbackBusy}
                onClick={() => onFeedback({ recommendationId: item.id, rating: quickOption, reason: null, reasonNote: '' })}
              >
                {quickOption}
              </button>
            ))}
          </div>
        </div>
      )}
    </article>
  )
}

export default function AdaptivePlanPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState(null)
  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [feedbackBusy, setFeedbackBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [nextStatus, nextPlan] = await Promise.all([getAdaptiveStatus(), getAdaptivePlan()])
      setStatus(nextStatus)
      setPlan(nextPlan)
    } catch (requestError) {
      if (requestError?.response?.status === 401) navigate('/login', { replace: true })
      else setError(requestError?.response?.data?.message || 'Unable to load adaptive recommendations.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => { load() }, [load])

  const generate = async () => {
    setGenerating(true)
    setError('')
    setNotice('')
    try {
      const result = await generateAdaptivePlan()
      setPlan(result.plan)
      setNotice(result.created ? 'A new plan was generated from your recorded data.' : 'No new evidence was found; the existing plan remains unchanged.')
      setStatus(await getAdaptiveStatus())
    } catch (requestError) {
      if (requestError?.response?.status === 401) navigate('/login', { replace: true })
      else setError(requestError?.response?.data?.message || 'Unable to generate recommendations.')
    } finally {
      setGenerating(false)
    }
  }

  const saveFeedback = async (payload) => {
    setFeedbackBusy(true)
    setError('')
    try {
      await submitRecommendationFeedback(payload)
      setNotice('Feedback saved. It will be considered the next time you request a plan.')
      await load()
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to save recommendation feedback.')
      throw requestError
    } finally {
      setFeedbackBusy(false)
    }
  }

  return (
    <div className="shell-container">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Adaptive plan</div>
          <h1>Recommendations shaped by your records</h1>
          <p className="subtitle-copy">Personalized preventive actions updated from your latest sleep, stress, nutrition, symptoms, goals, and feedback.</p>
        </div>
        <Link to="/dashboard" className="text-link back-link"><ArrowLeft size={16} /> Dashboard</Link>
      </div>
      {error && <div className="form-alert error" role="alert">{error}</div>}
      {notice && <div className="form-alert success" role="status">{notice}</div>}
      {loading ? <div className="loading-screen">Reviewing saved recommendations...</div> : (
        <>
          {status && (
            <div className="adaptive-status">
              <span className={`adaptive-status-dot ${status.status}`} />
              {status.status === 'insufficient' ? status.message : 'Your personalized plan is up to date'}
              <small>{status.recordCount} recorded item(s) in the last 90 days · Click Generate plan anytime to refresh</small>
            </div>
          )}
          <div className="adaptive-toolbar" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-primary" type="button" disabled={generating || status?.status === 'insufficient'} onClick={generate}>
              <Sparkles size={16} />{generating ? 'Generating...' : 'Generate plan'}
            </button>
          </div>
          {plan?.status === 'insufficient' ? <div className="empty-card"><h2>Insufficient data for adaptive recommendations.</h2><p>Continue using the existing trackers. The system will not make up records or recommendations from missing history.</p></div> : plan?.recommendations?.length ? (
            <>
              {!plan.id && <p className="muted-copy">Preview only. Generate and save a plan before submitting feedback.</p>}
              <div className="adaptive-card-grid">{plan.recommendations.map((item) => <RecommendationCard key={item.id} item={item} onFeedback={saveFeedback} feedbackBusy={feedbackBusy} />)}</div>
              <p className="muted-copy adaptive-disclaimer">Suggestions are educational and do not claim medical improvement. Goal suggestions never change your goals automatically.</p>
            </>
          ) : <div className="empty-card"><h2>No plan has been generated yet</h2><p>Request a plan to review the current evidence from your saved records.</p></div>}
        </>
      )}
    </div>
  )
}
