import { useCallback } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

import MeditationTimer from '../components/relaxation/MeditationTimer'
import RelaxationHistoryPanel from '../components/relaxation/RelaxationHistoryPanel'
import useRelaxationTracking from '../hooks/useRelaxationTracking'

export default function MeditationPage() {
  const { completeSession, sessions, loading, saving, error, success } = useRelaxationTracking()
  const handleComplete = useCallback(
    (durationMinutes) => completeSession('meditation', durationMinutes),
    [completeSession],
  )

  return (
    <div className="shell-container narrow-shell">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Meditation</div>
          <h1>Meditation</h1>
        </div>
        <Link to="/sleep-stress" className="text-link back-link">
          <ArrowLeft size={16} /> Sleep & Stress
        </Link>
      </div>

      {error && <div className="form-alert error" role="alert">{error}</div>}
      {success && <div className="form-alert success" role="status">{success}</div>}
      <div className="relaxation-stacked-layout">
        <MeditationTimer onComplete={handleComplete} isSaving={saving} />
        <RelaxationHistoryPanel sessions={sessions} loading={loading} />
      </div>
    </div>
  )
}
