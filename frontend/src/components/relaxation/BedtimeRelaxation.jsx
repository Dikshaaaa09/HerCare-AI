import { useEffect, useRef, useState } from 'react'

const steps = [
  'Put away unnecessary distractions.',
  'Sit or lie comfortably.',
  'Take slow breaths and settle your shoulders.',
  'Relax different parts of the body.',
  'Focus on calm breathing until your muscles feel lighter.',
]

const SESSION_SECONDS = 5 * 60

export default function BedtimeRelaxation({ onComplete, isSaving = false }) {
  const [secondsLeft, setSecondsLeft] = useState(SESSION_SECONDS)
  const [isRunning, setIsRunning] = useState(false)
  const [hasStarted, setHasStarted] = useState(false)
  const completedRef = useRef(false)
  const stepIndex = Math.min(steps.length - 1, Math.floor((SESSION_SECONDS - secondsLeft) / 60))

  useEffect(() => {
    if (!isRunning) return undefined

    const interval = setInterval(() => {
      setSecondsLeft((current) => {
        if (current <= 1) {
          return 0
        }
        return current - 1
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [isRunning])

  useEffect(() => {
    if (secondsLeft === 0 && !completedRef.current) {
      completedRef.current = true
      setIsRunning(false)
      onComplete?.()
    }
  }, [onComplete, secondsLeft])

  const handleReset = () => {
    setSecondsLeft(SESSION_SECONDS)
    setIsRunning(false)
    setHasStarted(false)
    completedRef.current = false
  }

  return (
    <div className="timer-panel">
      <h3>Bedtime Relaxation</h3>
      <div className="timer-display">{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}</div>
      <p className="routine-step">{steps[stepIndex]}</p>
      <div className="exercise-actions">
        <button className="btn btn-primary" type="button" disabled={secondsLeft === 0 || isSaving} onClick={() => {
          setIsRunning((value) => !value)
          setHasStarted(true)
        }}>
          {isRunning ? 'Pause' : hasStarted ? 'Resume' : 'Start'}
        </button>
        <button className="btn btn-secondary" type="button" disabled={isSaving} onClick={handleReset}>Reset</button>
      </div>
      {secondsLeft === 0 && <p className="muted-copy">Bedtime relaxation complete.</p>}
      {isSaving && <p className="muted-copy" role="status">Saving completed session...</p>}
    </div>
  )
}
