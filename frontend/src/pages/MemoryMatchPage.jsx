import { useCallback } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

import MemoryMatch from '../components/relaxation/MemoryMatch';
import RelaxationHistoryPanel from '../components/relaxation/RelaxationHistoryPanel';
import useRelaxationTracking from '../hooks/useRelaxationTracking';

export default function MemoryMatchPage() {
  const { completeSession, sessions, loading, saving, error, success } = useRelaxationTracking();
  const handleComplete = useCallback(
    (durationMinutes, moves) => completeSession('memory match', durationMinutes, { moves }),
    [completeSession]
  );

  return (
    <div className="shell-container narrow-shell">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Calm Memory Match</div>
          <h1>Memory Match</h1>
        </div>
        <Link to="/relaxation" className="text-link back-link">
          <ArrowLeft size={16} /> Sleep &amp; Stress
        </Link>
      </div>

      {error && <div className="form-alert error" role="alert">{error}</div>}
      {success && <div className="form-alert success" role="status">{success}</div>}

      <div className="relaxation-stacked-layout">
        <div className="info-panel centered-panel">
          <p className="muted-copy">A simple card‑matching game to improve focus and calm the mind.</p>
          <MemoryMatch onComplete={handleComplete} isSaving={saving} />
        </div>
        <RelaxationHistoryPanel sessions={sessions} loading={loading} />
      </div>
    </div>
  );
}
