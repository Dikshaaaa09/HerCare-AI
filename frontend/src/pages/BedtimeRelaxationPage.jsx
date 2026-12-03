import { useCallback } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

import BedtimeRelaxation from '../components/relaxation/BedtimeRelaxation'
import RelaxationHistoryPanel from '../components/relaxation/RelaxationHistoryPanel'
import useRelaxationTracking from '../hooks/useRelaxationTracking'

export default function BedtimeRelaxationPage() {
  const { completeSession, sessions, loading, saving, error, success } = useRelaxationTracking()
  const handleComplete = useCallback(
    () => completeSession('bedtime relaxation', 5),
    [completeSession],
  )

  return (
    <div className="shell-container narrow-shell">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Bedtime Relaxation</div>
          <h1>Bedtime Relaxation</h1>
        </div>
        <Link to="/sleep-stress" className="text-link back-link">
          <ArrowLeft size={16} /> Sleep & Stress
        </Link>
      </div>

      {error && <div className="form-alert error" role="alert">{error}</div>}
      {success && <div className="form-alert success" role="status">{success}</div>}
      <div className="relaxation-stacked-layout">
        <div className="info-panel centered-panel">
          <BedtimeRelaxation onComplete={handleComplete} isSaving={saving} />
        </div>
        <RelaxationHistoryPanel sessions={sessions} loading={loading} />
      </div>
    </div>
  )
}
