import { useEffect, useRef, useState } from 'react'

// Steps for gentle body relaxation
const steps = [
  'Sit or lie down comfortably.',
  'Take slow, deep breaths and relax your shoulders.',
  'Tense and release your arms, hold for a few seconds.',
  'Tense and release your neck and facial muscles.',
  'Tense and release your legs, starting from calves up to thighs.',
  'Take a final deep breath and feel the whole body relax.',
]

const SESSION_SECONDS = 5 * 60 // 5‑minute session

export default function BodyRelaxation({ onComplete, isSaving = false }) {
  const [secondsLeft, setSecondsLeft] = useState(SESSION_SECONDS)
  const [isRunning, setIsRunning] = useState(false)
  const [hasStarted, setHasStarted] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const completedRef = useRef(false)

  // Timer effect
  useEffect(() => {
    if (!isRunning) return undefined
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        const next = Math.max(0, prev - 1)
        // Advance step every minute
        const elapsed = SESSION_SECONDS - next
        const newStep = Math.min(steps.length - 1, Math.floor(elapsed / 60))
        setStepIndex(newStep)
        return next
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [isRunning])

  // Completion handling
  useEffect(() => {
    if (secondsLeft === 0 && !completedRef.current) {
      completedRef.current = true
      setIsRunning(false)
      onComplete?.()
    }
  }, [secondsLeft, onComplete])

  const handleReset = () => {
    setSecondsLeft(SESSION_SECONDS)
    setIsRunning(false)
    setHasStarted(false)
    setStepIndex(0)
    completedRef.current = false
  }

  const handlePrev = () => {
    setStepIndex((i) => Math.max(0, i - 1))
  }
  const handleNext = () => {
    setStepIndex((i) => Math.min(steps.length - 1, i + 1))
  }

  return (
    <div className="relaxation-body-panel">
      <div className="timer-display">
        {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
      </div>
      <p className="routine-step">{steps[stepIndex]}</p>
      <div className="exercise-actions">
        <button
          className="btn btn-primary"
          disabled={secondsLeft === 0 || isSaving}
          onClick={() => {
            setIsRunning((v) => !v)
            setHasStarted(true)
          }}
        >
          {isRunning ? 'Pause' : hasStarted ? 'Resume' : 'Start'}
        </button>
        <button className="btn btn-secondary" disabled={isSaving} onClick={handleReset}>Reset</button>
        <button className="btn btn-outline" onClick={handlePrev} disabled={stepIndex === 0}>Previous</button>
        <button className="btn btn-outline" onClick={handleNext} disabled={stepIndex === steps.length - 1}>Next</button>
      </div>
      {secondsLeft === 0 && (
        <p className="muted-copy">Gentle body relaxation complete.</p>
      )}
      {isSaving && (
        <p className="muted-copy" role="status">Saving completed session...</p>
      )}
    </div>
  )
}
