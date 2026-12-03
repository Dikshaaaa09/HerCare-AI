import { useCallback } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

import MindfulnessTimer from '../components/relaxation/MindfulnessTimer'
import RelaxationHistoryPanel from '../components/relaxation/RelaxationHistoryPanel'
import useRelaxationTracking from '../hooks/useRelaxationTracking'

export default function MindfulnessPage() {
  const { completeSession, sessions, loading, saving, error, success } = useRelaxationTracking()
  const handleComplete = useCallback(
    () => completeSession('mindfulness', 1),
    [completeSession],
  )

  return (
    <div className="shell-container narrow-shell">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Mindfulness</div>
          <h1>60-Second Mindfulness</h1>
        </div>
        <Link to="/sleep-stress" className="text-link back-link">
          <ArrowLeft size={16} /> Sleep & Stress
        </Link>
      </div>

      {error && <div className="form-alert error" role="alert">{error}</div>}
      {success && <div className="form-alert success" role="status">{success}</div>}
      <div className="two-column-layout">
        <div className="info-panel centered-panel">
          <ol className="check-list steps-list">
            <li>Notice your surroundings.</li>
            <li>Take a slow breath.</li>
            <li>Notice how your body feels.</li>
            <li>Bring your attention back to the present moment.</li>
          </ol>
          <MindfulnessTimer onComplete={handleComplete} isSaving={saving} />
        </div>
        <RelaxationHistoryPanel sessions={sessions} loading={loading} />
      </div>
    </div>
  )
}
