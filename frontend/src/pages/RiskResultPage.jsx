import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Gauge, Sparkles } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fetchRiskHistory } from '../services/riskService'

const buildFallbackStructuredPlan = (snapshot) => {
  const s = snapshot && typeof snapshot === 'object' ? snapshot : {}
  const dietType = s.dietType || 'Balanced'
  const allergies = Array.isArray(s.allergies)
    ? s.allergies.filter((a) => a && String(a).toLowerCase() !== 'none')
    : []
  const allergyClause = allergies.length ? `excluding ${allergies.join(', ')}` : 'no listed food allergies'
  const bmiNum = Number(s.bmi)
  const hasBmi = Number.isFinite(bmiNum) && bmiNum > 0
  const activity = s.activityLevel || 'Moderately Active'
  const sleep = s.sleepHours || '7–8 hours'
  const stress = s.stressLevel || 'Moderate'
  const cycleCtx = [s.cycleRegularity, s.cycleLength ? `${s.cycleLength} days` : null].filter(Boolean).join(' · ')
  const symptoms = Array.isArray(s.symptoms)
    ? s.symptoms.filter((sym) => sym && String(sym).toLowerCase() !== 'none')
    : []

  const bmiAction = hasBmi && bmiNum < 18.5
    ? `At BMI ${bmiNum.toFixed(1)}, focus on nourishing, adequate-calorie ${dietType} meals with steady protein and healthy fats (${allergyClause})—avoid restrictive dieting.`
    : hasBmi && bmiNum >= 25
      ? `At BMI ${bmiNum.toFixed(1)}, build portion-balanced, high-fiber, low-GI ${dietType} plates (${allergyClause}) to support insulin sensitivity.`
      : `Pair low-GI complex carbs with balanced ${dietType} protein at every meal (${allergyClause}) for steady daily energy.`

  const movementActions = /sedentary/i.test(activity)
    ? ['Walk 15 minutes after lunch or dinner 5 days/week to blunt post-meal glucose spikes.', 'Add 10 minutes of gentle stretching 3 mornings/week.']
    : /lightly/i.test(activity)
      ? ['Build to 30 minutes of brisk walking or yoga 4 days/week.', 'Add 2 short 15-minute strength sessions weekly.']
      : ['Maintain 35–45 minutes of balanced movement 4–5 days/week.', 'Include 1–2 restorative recovery days weekly.']

  const lowSleep = /(less than 5|<5|5–6|5-6|6–7|6-7)/i.test(sleep)
  const sleepActions = [
    lowSleep
      ? `With ${sleep} of sleep, start a screen-free wind-down 45 minutes before bed toward a 7–8 hour target.`
      : `Protect your ${sleep} sleep window with consistent bedtime and wake-up hours.`,
    /(high|moderate)/i.test(stress)
      ? `With ${stress} stress, complete a 5-minute Mindful Breathing session in Relaxation once daily.`
      : `Keep ${stress} stress steady with brief 5-minute mindfulness check-ins during busy weeks.`,
  ]

  return {
    nutritionPlan: {
      title: 'Nutrition & Blood-Sugar Prevention Plan',
      context: `${dietType} · ${allergyClause}${hasBmi ? ` · BMI ${bmiNum.toFixed(1)}` : ''}`,
      actions: [bmiAction, 'Drink 8 glasses (2–2.5L) of water daily and swap refined carbs for oats, millets, or whole grains.'],
    },
    movementRoutine: {
      title: 'Daily Movement & Insulin-Sensitivity Routine',
      context: activity,
      actions: movementActions,
    },
    sleepStressPlan: {
      title: 'Sleep & Stress (Cortisol) Recovery Plan',
      context: `${sleep} · ${stress} stress`,
      actions: sleepActions,
    },
    cycleSymptomWatchlist: {
      title: 'Cycle & Symptom Prevention Watchlist',
      context: (cycleCtx || 'Cycle recorded') + (symptoms.length ? ` · Symptoms: ${symptoms.slice(0, 3).join(', ')}` : ''),
      actions: [
        `Log period start/end dates and flow for your ${cycleCtx || 'cycle pattern'} in Menstrual Tracking.`,
        ...(symptoms.length ? [`Track severity (1–5) for ${symptoms.slice(0, 4).join(', ')} in Symptom Tracking.`] : []),
        'Clinical threshold: Share your HerCare AI Report with a gynecologist if cycles remain >35 days, <21 days, or symptoms worsen.',
      ],
    },
    starterChecklist: {
      title: 'Your 7-Day Starter Prevention Checklist',
      items: [
        /sedentary/i.test(activity) ? 'Complete 5 post-meal 15-minute walks this week.' : 'Log 4 movement sessions this week in Lifestyle.',
        lowSleep ? 'Log sleep 7/7 nights aiming toward 7+ hours.' : 'Log sleep 5/7 nights to maintain your routine.',
        'Finish 3 Mindful Breathing sessions (5 min each) this week.',
        `Log balanced ${dietType} meals (${allergyClause}) and 8 glasses of water on 5+ days.`,
      ],
    },
  }
}

export default function RiskResultPage() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [assessment, setAssessment] = useState(state?.assessment || null)
  const [loadingLatest, setLoadingLatest] = useState(!state?.assessment)

  useEffect(() => {
    if (assessment) {
      setLoadingLatest(false)
      return
    }
    const saved = user?.id
      ? sessionStorage.getItem(`hercare_last_risk_result:${user.id}`)
      : null
    if (saved) {
      try {
        const stored = JSON.parse(saved)
        setAssessment({
          available: true,
          ...stored,
          riskScore: stored.riskScore ?? 0,
          riskLevel: stored.riskLevel ?? 'Low',
          modelName: stored.modelName ?? 'Random Forest (PCOS Survey Classifier)',
        })
        setLoadingLatest(false)
        return
      } catch {
        // Fall through to API history lookup
      }
    }

    let active = true
    fetchRiskHistory()
      .then((history) => {
        if (!active) return
        const latest = Array.isArray(history) && history.length > 0 ? history[0] : null
        if (latest) {
          setAssessment({
            available: true,
            ...latest,
            riskScore: latest.riskScore ?? 0,
            riskLevel: latest.riskLevel ?? 'Low',
            modelName: latest.modelName ?? 'Random Forest (PCOS Survey Classifier)',
          })
        }
      })
      .catch(() => {
        // Handled by fallback UI below
      })
      .finally(() => {
        if (active) setLoadingLatest(false)
      })
    return () => { active = false }
  }, [assessment, navigate, user?.id])

  const percent = useMemo(() => {
    if (!assessment?.available || !Number.isFinite(assessment.riskScore)) return null
    return Math.min(100, Math.max(0, Math.round(assessment.riskScore * 100)))
  }, [assessment])

  const narrative = useMemo(() => {
    if (!assessment) return 'No assessment result available.'

    if (!assessment.available) {
      return assessment.message || 'The model is not configured yet, so no clinical prediction is available.'
    }

    if (assessment.riskLevel === 'Low') {
      return 'Your current profile suggests a lower observed risk pattern. Continue regular check-ins and maintain healthy routines.'
    }

    if (assessment.riskLevel === 'Moderate') {
      return 'Your profile shows a moderate pattern that may benefit from closer monitoring and a broader health review.'
    }

    return 'Your profile indicates a higher observed risk pattern. Consider speaking with a clinician and monitoring your symptoms carefully.'
  }, [assessment])

  const structuredPlan = useMemo(() => {
    if (!assessment?.available) return null
    if (assessment?.preventivePlan?.nutritionPlan) return assessment.preventivePlan
    return buildFallbackStructuredPlan(assessment?.inputSnapshot)
  }, [assessment?.available, assessment?.inputSnapshot, assessment?.preventivePlan])

  if (loadingLatest) {
    return <div className="loading-screen">Loading your latest risk result…</div>
  }

  if (!assessment) {
    return (
      <div className="shell-container narrow-shell">
        <div className="empty-state-panel">
          <h2>No recent risk assessment found</h2>
          <p className="muted-copy">Run a new risk assessment to view your ML risk score, SHAP factors, and preventive steps.</p>
          <Link to="/risk-assessment" className="btn btn-primary">Go to Risk Assessment</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="shell-container risk-result-shell">
      <div className="profile-header align-start">
        <div>
          <div className="eyebrow">Your result</div>
          <h1>Risk assessment summary</h1>
        </div>
        <Link to="/risk-assessment" className="text-link">
          <ArrowLeft size={16} /> Back to assessment
        </Link>
      </div>

      {/* Top Compact Hero Card */}
      <div className="risk-result-panel risk-result-hero">
        <div className="risk-meter-wrap">
          <div className="risk-meter" style={{ background: `conic-gradient(${assessment.available ? '#7a5ce7' : '#b9b3d8'} ${(percent ?? 0) * 3.6}deg, rgba(122, 92, 231, 0.12) 0deg)` }}>
            <div className="risk-meter-inner">
              <Gauge size={18} />
              <strong>{percent === null ? '—' : `${percent}%`}</strong>
              <span>{assessment.available ? assessment.riskLevel : 'Not available'}</span>
            </div>
          </div>
        </div>

        <div className="risk-copy">
          <div className="risk-hero-title-row">
            <div className="icon-spot pink">
              <Sparkles size={18} />
            </div>
            <h2>{assessment.available ? 'Assessment complete' : 'Model not configured'}</h2>
          </div>
          <p>{narrative}</p>

          {!assessment.available && (
            <div className="result-meta-row">
              <span>{assessment.message}</span>
            </div>
          )}
        </div>
      </div>

      {/* Personalized Preventive Action Plan (Full Width, 2x2 Pillar Grid with Action Buttons + Compact Checklist) */}
      {assessment.available && structuredPlan && (
        <section className="risk-action-plan-section">
          <div className="panel-header" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px', marginBottom: '0.85rem' }}>
            <h3 style={{ margin: 0 }}>Personalized Preventive Action Plan</h3>
            <p className="muted-copy" style={{ margin: 0 }}>
              Concrete daily prevention steps tailored to your profile and AI risk drivers.
            </p>
          </div>
          <div className="prevention-pillars-grid">
            {[
              {
                pillar: structuredPlan.nutritionPlan,
                route: '/nutrition',
                buttonLabel: 'Open Personalized Nutrition',
              },
              {
                pillar: structuredPlan.movementRoutine,
                route: '/lifestyle',
                buttonLabel: 'Open Lifestyle',
              },
              {
                pillar: structuredPlan.sleepStressPlan,
                route: '/relaxation',
                buttonLabel: 'Open Relaxation',
              },
              {
                pillar: structuredPlan.cycleSymptomWatchlist,
                route: '/menstrual-tracking',
                buttonLabel: 'Open Menstrual Tracking',
                secondaryRoute: Array.isArray(assessment?.inputSnapshot?.symptoms) &&
                  assessment.inputSnapshot.symptoms.some((sym) => sym && String(sym).toLowerCase() !== 'none')
                  ? '/symptom-tracking'
                  : null,
                secondaryLabel: 'Symptom Tracking',
              },
            ]
              .filter((entry) => Boolean(entry.pillar))
              .map(({ pillar, route, buttonLabel, secondaryRoute, secondaryLabel }) => (
                <article className="info-panel prevention-pillar-card" key={pillar.title}>
                  <h4>{pillar.title}</h4>
                  {pillar.context && (
                    <p className="prevention-pillar-context">{pillar.context}</p>
                  )}
                  <ul className="prevention-pillar-list">
                    {(pillar.actions || []).map((action, idx) => (
                      <li key={idx}>{String(action).replace(/\bbalanced\s+Balanced\b/g, 'balanced')}</li>
                    ))}
                  </ul>
                  <div style={{ marginTop: 'auto', paddingTop: '14px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <Link to={route} className="btn btn-secondary prevention-bridge-btn">
                      {buttonLabel} <ArrowRight size={14} />
                    </Link>
                    {secondaryRoute && (
                      <Link to={secondaryRoute} className="text-link small-link">
                        {secondaryLabel}
                      </Link>
                    )}
                  </div>
                </article>
              ))}
          </div>

          {structuredPlan.starterChecklist && (
            <article className="starter-checklist-card">
              <h4>{structuredPlan.starterChecklist.title}</h4>
              <ul className="starter-checklist-grid">
                {(structuredPlan.starterChecklist.items || []).map((item, idx) => (
                  <li key={idx}>
                    <CheckCircle2 size={16} />
                    <span>{String(item).replace(/\bbalanced\s+Balanced\b/g, 'balanced')}</span>
                  </li>
                ))}
              </ul>
            </article>
          )}
          <p className="muted-copy risk-section-note">
            These preventive steps support lifestyle wellness and do not replace clinical advice.
          </p>
        </section>
      )}

      {/* Bottom Action Bar */}
      <div className="result-actions risk-result-actions">
        <Link to="/dashboard" className="btn btn-secondary">Return to dashboard</Link>
        <Link to="/risk-assessment" className="btn btn-primary">Run again</Link>
      </div>

      {/* Warning panel when not available */}
      {!assessment.available && (
        <div className="info-panel warning-panel">
          <div className="panel-header">
            <AlertTriangle size={18} />
            <h3>Important note</h3>
          </div>
          <p className="muted-copy">
            The app is prepared for a real ML model and will use the trained pipeline once a dataset and model are added.
            Until then, the result reflects a safe placeholder state rather than a clinically valid prediction.
          </p>
        </div>
      )}
    </div>
  )
}
