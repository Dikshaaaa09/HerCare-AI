import { useCallback } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

import BodyRelaxation from '../components/relaxation/BodyRelaxation'
import RelaxationHistoryPanel from '../components/relaxation/RelaxationHistoryPanel'
import useRelaxationTracking from '../hooks/useRelaxationTracking'

export default function BodyRelaxationPage() {
  const { completeSession, sessions, loading, saving, error, success } = useRelaxationTracking()
  const handleComplete = useCallback(
    () => completeSession('body relaxation', 5),
    [completeSession]
  )

  return (
    <div className="shell-container narrow-shell">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Gentle Body Relaxation</div>
          <h1>Gentle Body Relaxation</h1>
        </div>
        <Link to="/sleep-stress" className="text-link back-link">
          <ArrowLeft size={16} /> Sleep &amp; Stress
        </Link>
      </div>

      {error && <div className="form-alert error" role="alert">{error}</div>}
      {success && <div className="form-alert success" role="status">{success}</div>}
      <div className="relaxation-stacked-layout">
        <div className="info-panel centered-panel">
          <p className="muted-copy">A gentle guided body relaxation routine to release tension.</p>
          <BodyRelaxation onComplete={handleComplete} isSaving={saving} />
        </div>
        <RelaxationHistoryPanel sessions={sessions} loading={loading} />
      </div>
    </div>
  )
}
