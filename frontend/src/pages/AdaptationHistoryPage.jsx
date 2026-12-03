import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { getAdaptiveHistory } from '../services/adaptiveService'

export default function AdaptationHistoryPage() {
  const navigate = useNavigate()
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setHistory(await getAdaptiveHistory())
    } catch (requestError) {
      if (requestError?.response?.status === 401) navigate('/login', { replace: true })
      else setError(requestError?.response?.data?.message || 'Unable to load adaptation history.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => { load() }, [load])
  const allEntries = history.flatMap((plan) => (plan.recommendations || [])
    .map((item) => ({ ...item, planCreatedAt: plan.createdAt })))

  return (
    <div className="shell-container">
      <div className="page-header-row"><div className="page-header-block"><div className="eyebrow">Adaptation history</div><h1>Recommendation history &amp; feedback</h1><p className="subtitle-copy">Past adaptive recommendations and your recorded feedback from MongoDB.</p></div><Link to="/adaptive-plan" className="text-link back-link"><ArrowLeft size={16} /> Adaptive plan</Link></div>
      {error && <div className="form-alert error" role="alert">{error}</div>}
      {loading ? <div className="loading-screen">Loading recommendation history...</div> : allEntries.length ? (
        <div className="adaptation-history-list">{allEntries.map((item) => (
          <article className="info-panel" key={item.id}>
            <div className="goal-card-heading"><span className="timeline-category-label">{item.category}</span><time dateTime={item.adaptationDate || item.planCreatedAt}>{new Date(item.adaptationDate || item.planCreatedAt).toLocaleString()}</time></div>
            {item.previousRecommendation && item.updatedRecommendation ? (
              <div className="adaptation-comparison"><p><strong>Previous recommendation</strong><br />{item.previousRecommendation}</p><p><strong>Updated recommendation</strong><br />{item.updatedRecommendation}</p></div>
            ) : (
              <p><strong>Recommendation:</strong> {item.recommendation}</p>
            )}
            <p><strong>Reason:</strong> {item.adaptationReason || item.reason}</p>
            {item.feedback && <p className="feedback-saved">Feedback: {item.feedback.rating.replace('_', ' ')}</p>}
            <h3>Evidence recorded at generation</h3>
            <ul className="evidence-list">{item.evidence?.map((evidence, index) => <li key={`${evidence.label}-${index}`}><strong>{evidence.label}:</strong> {Array.isArray(evidence.value) ? evidence.value.join(', ') : evidence.value}</li>)}</ul>
          </article>
        ))}</div>
      ) : <div className="empty-card"><h2>No recommendation history saved yet</h2><p>Generate an adaptive plan to review recommendations and feedback history here.</p><Link to="/adaptive-plan" className="btn btn-primary">Open adaptive plan</Link></div>}
    </div>
  )
}
