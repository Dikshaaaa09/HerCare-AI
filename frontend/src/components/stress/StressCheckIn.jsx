import { useState } from 'react'

const today = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const currentTime = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(11, 16)
}

const emptyForm = () => ({
  date: today(),
  time: currentTime(),
  stressScore: 3,
  category: '',
  notes: '',
})

export default function StressCheckIn({ onSubmit, isSaving, initialValue, onCancel }) {
  const [form, setForm] = useState(() => initialValue ? { ...emptyForm(), ...initialValue } : emptyForm())

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: name === 'stressScore' ? Number(value) : value }))
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    onSubmit(form)
  }

  return (
    <form className="stacked-form sleep-stress-form" onSubmit={handleSubmit}>
      <div className="input-row two-col">
        <label>
          <span>Date</span>
          <input type="date" name="date" value={form.date} max={today()} onChange={handleChange} required />
        </label>
        <label>
          <span>Time</span>
          <input type="time" name="time" value={form.time} onChange={handleChange} required />
        </label>
      </div>

      <div className="input-row two-col">
        <label>
          <span>Stress level (1–5)</span>
          <select name="stressScore" value={form.stressScore} onChange={handleChange} required>
            <option value={1}>1 — Very low</option>
            <option value={2}>2 — Low</option>
            <option value={3}>3 — Moderate</option>
            <option value={4}>4 — High</option>
            <option value={5}>5 — Very high</option>
          </select>
        </label>

        <label>
          <span>Stress trigger (optional)</span>
          <select name="category" value={form.category || ''} onChange={handleChange}>
            <option value="">Not recorded</option>
            <option value="Work / Studies">Work / Studies</option>
            <option value="Poor Sleep">Poor Sleep</option>
            <option value="Cycle / Cramps">Cycle / Cramps</option>
            <option value="Late Screen Time">Late Screen Time</option>
            <option value="Personal / Family">Personal / Family</option>
            <option value="Health Worry">Health Worry</option>
            <option value="Other">Other</option>
          </select>
        </label>
      </div>

      <label>
        <span>Optional note</span>
        <textarea name="notes" rows="2" maxLength="2000" value={form.notes || ''} onChange={handleChange} placeholder="What contributed to your stress today?" />
      </label>

      <div className="exercise-actions">
        <button className="btn btn-primary" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : initialValue ? 'Update check-in' : 'Save check-in'}
        </button>
        {initialValue && <button className="btn btn-secondary" type="button" onClick={onCancel}>Cancel edit</button>}
      </div>
    </form>
  )
}
