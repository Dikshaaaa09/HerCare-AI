import { useState } from 'react'

const today = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const emptyForm = () => ({
  date: today(),
  bedtime: '23:00',
  wakeTime: '07:00',
  sleepQuality: '',
  notes: '',
})

export default function SleepLogForm({ onSubmit, isSaving, initialValue, onCancel }) {
  const [form, setForm] = useState(() => initialValue ? { ...emptyForm(), ...initialValue } : emptyForm())

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    onSubmit(form)
  }

  return (
    <form className="stacked-form" onSubmit={handleSubmit}>
      <div className="input-row two-col">
        <label>
          <span>Sleep date</span>
          <input type="date" name="date" value={form.date} max={today()} onChange={handleChange} required />
        </label>
        <label>
          <span>Sleep quality (optional)</span>
          <select name="sleepQuality" value={form.sleepQuality || ''} onChange={handleChange}>
            <option value="">Not recorded</option>
            <option value="Poor">Poor</option>
            <option value="Fair">Fair</option>
            <option value="Good">Good</option>
            <option value="Very Good">Very Good</option>
          </select>
        </label>
      </div>

      <div className="input-row two-col">
        <label>
          <span>Bedtime</span>
          <input type="time" name="bedtime" value={form.bedtime} onChange={handleChange} required />
        </label>
        <label>
          <span>Wake-up time</span>
          <input type="time" name="wakeTime" value={form.wakeTime} onChange={handleChange} required />
        </label>
      </div>

      <label>
        <span>Optional note</span>
        <textarea name="notes" rows="2" maxLength="2000" value={form.notes || ''} onChange={handleChange} />
      </label>

      <div className="exercise-actions">
        <button className="btn btn-primary" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : initialValue ? 'Update sleep record' : 'Log sleep'}
        </button>
        {initialValue && <button className="btn btn-secondary" type="button" onClick={onCancel}>Cancel edit</button>}
      </div>
    </form>
  )
}
