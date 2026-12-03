import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import RelaxationCard from '../components/relaxation/RelaxationCard';
import { getRelaxationSummary } from '../services/relaxationService';

export default function RelaxationPage() {
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    getRelaxationSummary()
      .then((data) => setSummary(data))
      .catch(() => setSummary(null));
  }, []);

  return (
    <div className="shell-container narrow-shell">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Relaxation</div>
          <h1>Relaxation</h1>
          <p className="subtitle-copy">
            Completed sessions: <strong>{summary?.totalSessions ?? 0}</strong>
            {summary?.totalMinutes ? ` · ${summary.totalMinutes} total minutes` : ''}
          </p>
        </div>
        <Link to="/dashboard" className="text-link back-link">
          <ArrowLeft size={16} /> Dashboard
        </Link>
      </div>
      <div className="relaxation-grid">
        <RelaxationCard
          title="Mindful Breathing"
          description="Guided breathing exercises"
          icon="🌬️"
          to="/relaxation/breathing"
        />
        <RelaxationCard
          title="Short Meditation"
          description="Guided short meditation"
          icon="🧘"
          to="/relaxation/meditation"
        />
        <RelaxationCard
          title="Gentle Body Relaxation"
          description="Relax your body with guided steps"
          icon="🤲"
          to="/relaxation/bedtime"
        />
        <RelaxationCard
          title="Calm Memory Match"
          description="Memory game for mindful focus"
          icon="🃏"
          to="/relaxation/memory"
        />
      </div>
    </div>
  );
}
