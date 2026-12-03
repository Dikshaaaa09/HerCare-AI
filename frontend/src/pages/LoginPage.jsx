import { Eye, EyeOff, HeartPulse } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()
  const registrationSuccess = location.state?.registrationSuccess
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [formData, setFormData] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [apiError, setApiError] = useState('')

  const validate = () => {
    const nextErrors = {}

    if (!formData.email.trim()) {
      nextErrors.email = 'Email is required.'
    } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(formData.email)) {
      nextErrors.email = 'Please enter a valid email address.'
    }

    if (!formData.password) {
      nextErrors.password = 'Password is required.'
    }

    return nextErrors
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: '' }))
    setApiError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validate()
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setIsSubmitting(true)
    setApiError('')

    try {
      const response = await login({ ...formData, rememberMe })
      const hasProfile = Boolean(
        response?.data?.data?.hasProfile ?? response?.data?.data?.user?.hasProfile,
      )
      const destination =
        location.state?.from?.pathname || (hasProfile ? '/dashboard' : '/profile-setup')
      navigate(destination, { replace: true })
    } catch (error) {
      setApiError(
        error.response?.data?.message
          || (error.request
            ? 'Unable to reach the HerCare API. Check that the Flask backend is running.'
            : 'Unable to log in right now.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-page-shell">
      <div className="auth-visual-panel">
        <div className="auth-visual-content">
          <Logo />
          <span className="eyebrow brand-eyebrow">HerCare AI</span>
          <h1>Personalized preventive care for everyday wellbeing.</h1>
          <p>
            A calmer, informed approach to understanding PCOS-related risk factors and building
            healthier routines for your life.
          </p>
          <div className="visual-pill">
            <HeartPulse size={18} />
            Wellness support, simplified.
          </div>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card">
          <div className="auth-heading">
            <h2>Welcome Back</h2>
            <p>Continue your personalized preventive healthcare journey.</p>
          </div>

          {registrationSuccess && (
            <div className="form-alert success">Account created successfully. Please log in.</div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="input-group">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                className={errors.email ? 'input-error' : ''}
                placeholder="you@example.com"
              />
              {errors.email && <span className="field-error">{errors.email}</span>}
            </div>

            <div className="input-group">
              <label htmlFor="password">Password</label>
              <div className="password-field">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={handleChange}
                  className={errors.password ? 'input-error' : ''}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <span className="field-error">{errors.password}</span>}
            </div>

            <div className="auth-row">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                />
                <span>Remember me</span>
              </label>
              <a href="#" className="text-link">Forgot password?</a>
            </div>

            {apiError && <div className="form-alert error">{apiError}</div>}

            <button type="submit" className="btn btn-primary auth-submit" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in...' : 'Login'}
            </button>
          </form>

          <p className="auth-switcher">
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
