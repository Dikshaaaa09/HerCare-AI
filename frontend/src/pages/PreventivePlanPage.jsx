import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import PreventivePlan from '../components/preventive/PreventivePlan'
import { getPreventivePlan } from '../services/preventivePlanService'

export default function PreventivePlanPage() {
  const navigate = useNavigate()
  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const response = await getPreventivePlan()
        setPlan(response)
      } catch (requestError) {
        if (requestError?.response?.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        const message = requestError?.response?.data?.message || 'Unable to load the preventive plan.'
        setError(message)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [navigate])

  if (loading) {
    return <div className="loading-screen">Creating your personalized preventive plan...</div>
  }

  if (error) {
    return (
      <div className="shell-container narrow-shell">
        <div className="empty-state-panel">
          <h2>{error}</h2>
          <p>Complete your profile to receive personalized guidance.</p>
          <Link to="/profile-setup" className="btn btn-primary">Complete Profile</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="shell-container">
      <div className="page-header-row">
        <div className="page-header-block">
          <div className="eyebrow">Preventive plan</div>
          <h1>Your Personalized Preventive Plan</h1>
        </div>
        <Link to="/dashboard" className="text-link back-link">
          <ArrowLeft size={16} /> Dashboard
        </Link>
      </div>

      <PreventivePlan plan={plan} />
    </div>
  )
}
