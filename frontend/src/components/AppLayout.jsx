import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Activity,
  AlignJustify,
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  FileText,
  HeartPulse,
  LayoutDashboard,
  Leaf,
  LogOut,
  MoonStar,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={16} /> },
      { to: '/risk-assessment', label: 'Risk assessment', icon: <ShieldCheck size={16} />, activeAlso: ['/risk-result'] },
    ],
  },
  {
    label: 'Daily Prevention',
    items: [
      { to: '/nutrition', label: 'Nutrition', icon: <Utensils size={16} /> },
      { to: '/lifestyle', label: 'Lifestyle', icon: <Leaf size={16} /> },
      { to: '/sleep-stress', label: 'Sleep & Stress', icon: <MoonStar size={16} /> },
      { to: '/relaxation', label: 'Relaxation', icon: <Sparkles size={16} />, activeAlso: ['/relaxation/breathing', '/relaxation/meditation', '/relaxation/mindfulness', '/relaxation/bedtime', '/relaxation/memory'] },
    ],
  },
  {
    label: 'Health Tracking',
    items: [
      { to: '/menstrual-tracking', label: 'Menstrual tracking', icon: <Activity size={16} /> },
      { to: '/symptom-tracking', label: 'Symptom tracking', icon: <HeartPulse size={16} /> },
    ],
  },
  {
    label: 'Insights & Plan',
    items: [
      { to: '/progress', label: 'Progress', icon: <TrendingUp size={16} /> },
      { to: '/goals', label: 'Goals', icon: <Target size={16} /> },
      { to: '/adaptive-plan', label: 'Adaptive plan', icon: <BrainCircuit size={16} /> },
      { to: '/reports', label: 'Reports', icon: <FileText size={16} /> },
    ],
  },
]

function SidebarContent({ onClose }) {
  const { logout } = useAuth()

  return (
    <>
      <div className="app-sidebar-brand">
        <div className="brand-mark"><HeartPulse size={18} /></div>
        <div>
          <div className="brand-name">HerCare AI</div>
          <small className="app-sidebar-sub">Preventive Wellness</small>
        </div>
        {onClose && (
          <button className="app-sidebar-close-btn" onClick={onClose} aria-label="Close menu">
            <X size={20} />
          </button>
        )}
      </div>

      <nav className="app-sidebar-nav" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="app-sidebar-group">
            <span className="app-sidebar-group-label">{group.label}</span>
            {group.items.map(({ to, label, icon, activeAlso }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onClose}
                className={({ isActive }) => {
                  const extraActive = activeAlso?.some((extra) =>
                    window.location.pathname.startsWith(extra)
                  )
                  return `nav-item app-nav-item${isActive || extraActive ? ' active' : ''}`
                }}
                end={to === '/relaxation'}
              >
                <span className="app-nav-icon">{icon}</span>
                {label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <button className="btn btn-secondary sidebar-logout app-sidebar-logout" onClick={logout}>
        <LogOut size={16} /> Log out
      </button>

    </>
  )
}

const MODULE_JOURNEY = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/risk-assessment', label: 'Risk assessment', matchPrefixes: ['/risk-result'] },
  { to: '/nutrition', label: 'Nutrition' },
  { to: '/lifestyle', label: 'Lifestyle' },
  { to: '/sleep-stress', label: 'Sleep & Stress' },
  { to: '/relaxation', label: 'Relaxation', matchPrefixes: ['/relaxation'] },
  { to: '/menstrual-tracking', label: 'Menstrual tracking' },
  { to: '/symptom-tracking', label: 'Symptom tracking' },
  { to: '/progress', label: 'Progress' },
  { to: '/goals', label: 'Goals', matchPrefixes: ['/goals'] },
  { to: '/adaptive-plan', label: 'Adaptive plan' },
  { to: '/reports', label: 'Reports' },
]

export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { pathname } = useLocation()

  const currentStepIndex = MODULE_JOURNEY.findIndex(
    (step) =>
      step.to === pathname ||
      step.matchPrefixes?.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  )

  const prevStep = currentStepIndex > 0 ? MODULE_JOURNEY[currentStepIndex - 1] : null
  const isLastStep = currentStepIndex === MODULE_JOURNEY.length - 1
  const nextStep =
    currentStepIndex === -1
      ? null
      : isLastStep
        ? { to: '/dashboard', label: 'Back to Dashboard', isLoopBack: true }
        : MODULE_JOURNEY[currentStepIndex + 1]

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app-layout-shell">
      {/* Persistent left sidebar (desktop) */}
      <aside className="app-sidebar dashboard-sidebar" aria-label="Sidebar navigation">
        <SidebarContent />
      </aside>

      {/* Mobile topbar */}
      <div className="app-mobile-topbar no-print">
        <button
          className="app-hamburger"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          aria-expanded={drawerOpen}
        >
          <AlignJustify size={22} />
        </button>
        <div className="app-mobile-brand">
          <HeartPulse size={16} />
          <span>HerCare AI</span>
        </div>
      </div>

      {/* Mobile drawer overlay */}
      {drawerOpen && (
        <>
          <div
            className="app-drawer-overlay"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="app-drawer dashboard-sidebar" aria-label="Mobile navigation">
            <SidebarContent onClose={() => setDrawerOpen(false)} />
          </aside>
        </>
      )}

      {/* Main content */}
      <main className="app-layout-main dashboard-main-panel">
        <Outlet />
        {(prevStep || nextStep) && (
          <nav className="app-step-footer no-print" aria-label="Module navigation">
            {prevStep && (
              <Link
                to={prevStep.to}
                onClick={scrollToTop}
                className="app-step-btn app-step-btn-prev"
              >
                <ArrowLeft size={16} />
                <span>Previous: {prevStep.label}</span>
              </Link>
            )}
            {nextStep && (
              <Link
                to={nextStep.to}
                onClick={scrollToTop}
                className="app-step-btn app-step-btn-next"
              >
                <span>{nextStep.isLoopBack ? nextStep.label : `Next: ${nextStep.label}`}</span>
                <ArrowRight size={16} />
              </Link>
            )}
          </nav>
        )}
      </main>
    </div>
  )
}
