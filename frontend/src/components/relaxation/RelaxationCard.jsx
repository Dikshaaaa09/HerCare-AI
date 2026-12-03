import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function RelaxationCard({ title, description, icon, to }) {
  return (
    <div className="relaxation-card">
      <div className="relaxation-header">
        <span>{icon}</span>
        <h3>{title}</h3>
      </div>
      <p>{description}</p>
      <Link to={to} className="text-link small-link">
        Open <ArrowRight size={14} />
      </Link>
    </div>
  )
}
