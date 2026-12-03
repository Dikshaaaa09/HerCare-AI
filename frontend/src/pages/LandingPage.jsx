import {
  ArrowRight,
  CheckCircle2,
  HeartPulse,
  Leaf,
  Menu,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TimerReset,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import Logo from '../components/Logo'

const featureCards = [
  { title: 'AI Risk Assessment', tag: 'Model unavailable', path: '/risk-assessment', icon: HeartPulse },
  { title: 'Explainable AI', tag: 'Coming Soon', icon: ShieldCheck },
  { title: 'Personalized Nutrition', tag: 'Rules verified', path: '/nutrition', icon: Leaf },
  { title: 'Lifestyle Guidance', tag: 'Coming Soon', path: '/lifestyle', icon: TimerReset },
  { title: 'Sleep & Stress', tag: 'Sleep API verified', path: '/sleep-stress', icon: Sparkles },
  { title: 'Menstrual Tracking', tag: 'Coming Soon', path: '/menstrual-tracking', icon: Stethoscope },
  { title: 'Symptom Tracking', tag: 'Coming Soon', path: '/symptom-tracking', icon: HeartPulse },
  { title: 'Progress Tracking', tag: 'Service verified', path: '/progress', icon: CheckCircle2 },
  { title: 'Goals', tag: 'Service verified', path: '/goals', icon: CheckCircle2 },
  { title: 'Adaptive Recommendations', tag: 'Service verified', path: '/adaptive-plan', icon: ArrowRight },
]

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <div className="page-shell landing-page">
      <header className="topbar">
        <div className="container nav-container">
          <Link to="/" className="brand-wrap" aria-label="HerCare AI home">
            <Logo />
            <div>
              <div className="brand-name">HerCare AI</div>
            </div>
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            <a href="#home">Home</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#features">Features</a>
            <a href="#about">About</a>
            <Link to="/login">Login</Link>
            <Link to="/register" className="btn btn-primary nav-cta">Get Started</Link>
          </nav>

          <button
            type="button"
            className="mobile-menu-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav className="mobile-nav" aria-label="Mobile navigation">
            <div className="container mobile-nav-inner">
              <a href="#home" onClick={() => setMobileMenuOpen(false)}>Home</a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
              <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
              <a href="#about" onClick={() => setMobileMenuOpen(false)}>About</a>
              <Link to="/login" onClick={() => setMobileMenuOpen(false)}>Login</Link>
              <Link to="/register" className="btn btn-primary" onClick={() => setMobileMenuOpen(false)}>Get Started</Link>
            </div>
          </nav>
        )}
      </header>

      <main>
        <section className="hero-section" id="home">
          <div className="container hero-grid">
            <div className="hero-copy fade-up">
              <span className="eyebrow">Personalized Preventive Healthcare</span>
              <h1>Your Health. Your Lifestyle. Your Personalized Plan.</h1>
              <p>
                An AI-assisted preventive healthcare platform designed to help you understand
                PCOS-related risk factors and build healthier daily habits through personalized
                nutrition, lifestyle, sleep and stress guidance.
              </p>
              <div className="hero-actions">
                <Link to="/register" className="btn btn-primary">Get Started</Link>
                <a href="#how-it-works" className="btn btn-secondary">How It Works</a>
              </div>
            </div>

            <div className="hero-visual fade-up delayed">
              <div className="dashboard-card main-card">
                <div className="dashboard-header">
                  <span className="dot pastel-pink" />
                  <span className="dot pastel-purple" />
                  <span className="dot pastel-gold" />
                </div>
                <div className="dashboard-body">
                  <div className="risk-score">
                    <span>Personalized wellness</span>
                    <strong>Built around you</strong>
                  </div>
                  <div className="metric-grid">
                    <div className="metric-box">
                      <span>Nutrition</span>
                      <strong>Preference-led</strong>
                    </div>
                    <div className="metric-box">
                      <span>Lifestyle</span>
                      <strong>Habit-focused</strong>
                    </div>
                    <div className="metric-box">
                      <span>Sleep</span>
                      <strong>Track patterns</strong>
                    </div>
                    <div className="metric-box">
                      <span>Stress</span>
                      <strong>Find support</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="floating-chip chip-left">Personalized plan</div>
              <div className="floating-chip chip-right">Wellness overview</div>
            </div>
          </div>
        </section>

        <section className="info-section">
          <div className="container narrow">
            <div className="section-heading centered">
              <span className="eyebrow">Preventive care</span>
              <h2>Prevention Starts With Understanding</h2>
              <p>
                PCOS-related health is influenced by many daily habits, symptoms, sleep patterns,
                and lifestyle choices. HerCare AI brings these factors together to help you build a
                more informed and supportive wellness routine.
              </p>
            </div>

            <div className="three-card-row">
              <div className="mini-card">
                <span className="card-icon">01</span>
                <h3>Understand</h3>
                <p>Explore your patterns, habits, and personal wellness context.</p>
              </div>
              <div className="mini-card">
                <span className="card-icon">02</span>
                <h3>Personalize</h3>
                <p>Receive guidance shaped around your routine, symptoms, and goals.</p>
              </div>
              <div className="mini-card">
                <span className="card-icon">03</span>
                <h3>Track</h3>
                <p>Monitor progress and continue improving with sustainable care.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="steps-section" id="how-it-works">
          <div className="container">
            <div className="section-heading centered">
              <span className="eyebrow">How it works</span>
              <h2>Your health journey, step by step</h2>
            </div>

            <div className="timeline-grid">
              <div className="timeline-item">
                <div className="step-number">01</div>
                <h3>Create Your Profile</h3>
              </div>
              <div className="timeline-item">
                <div className="step-number">02</div>
                <h3>Understand Your Risk</h3>
              </div>
              <div className="timeline-item">
                <div className="step-number">03</div>
                <h3>Get Personalized Guidance</h3>
              </div>
              <div className="timeline-item">
                <div className="step-number">04</div>
                <h3>Track Your Progress</h3>
              </div>
            </div>
          </div>
        </section>

        <section className="features-section" id="features">
          <div className="container">
            <div className="section-heading centered">
              <span className="eyebrow">Features</span>
              <h2>Support designed for everyday preventive care</h2>
            </div>

            <div className="feature-grid">
              {featureCards.map(({ title, tag, path, icon: Icon }) => {
                const content = (
                  <>
                    <div className="feature-header">
                      <div className="feature-icon">
                        <Icon size={18} />
                      </div>
                      <span className="feature-tag">{tag}</span>
                    </div>
                    <h3>{title}</h3>
                  </>
                )

                return path ? (
                  <Link className="feature-card feature-card-link" key={title} to={path}>
                    {content}
                  </Link>
                ) : (
                  <div className="feature-card" key={title}>
                    {content}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <section className="care-plan-section" id="about">
          <div className="container">
            <div className="care-plan-box">
              <div className="care-plan-copy">
                <span className="eyebrow">Wellness planning</span>
                <h2>Nutrition + Lifestyle + Sleep + Stress + Tracking</h2>
                <p>
                  A calmer, more evidence-informed approach to daily health decisions for women who
                  want to support their wellbeing proactively.
                </p>
              </div>
              <div className="plan-arrow">↓</div>
              <div className="plan-result">Personalized Preventive Plan</div>
            </div>
          </div>
        </section>

        <section className="disclaimer-section">
          <div className="container disclaimer-box">
            <p>
              This platform is intended for educational, wellness and preventive decision-support
              purposes only. It does not diagnose, treat or replace professional medical advice.
              Please consult a qualified healthcare professional for medical concerns.
            </p>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <div className="footer-brand">
              <Logo dark />
              <div>
                <strong>HerCare AI</strong>
                <span>Personalized Preventive Healthcare for PCOS</span>
              </div>
            </div>
          </div>

          <div>
            <h4>Quick Links</h4>
            <ul>
              <li><a href="#home">Home</a></li>
              <li><a href="#how-it-works">How It Works</a></li>
              <li><a href="#features">Features</a></li>
              <li><Link to="/login">Login</Link></li>
              <li><Link to="/register">Register</Link></li>
            </ul>
          </div>

          <div>
            <h4>Privacy</h4>
            <ul>
              <li><a href="#">Terms</a></li>
              <li><a href="#">Privacy Policy</a></li>
            </ul>
          </div>
        </div>

        <div className="container footer-bottom">
          <span>© 2026 HerCare AI. All rights reserved.</span>
        </div>
      </footer>
    </div>
  )
}
