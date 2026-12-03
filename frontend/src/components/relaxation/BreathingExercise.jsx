import { useEffect, useRef, useState } from 'react'

const cycleSteps = [
  { label: 'Inhale', duration: 4 },
  { label: 'Hold', duration: 2 },
  { label: 'Exhale', duration: 6 },
  { label: 'Hold', duration: 2 },
]

const SESSION_SECONDS = 5 * 60
const CYCLE_SECONDS = cycleSteps.reduce((sum, step) => sum + step.duration, 0)

export default function BreathingExercise({ onComplete, isSaving = false }) {
  const [isRunning, setIsRunning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(SESSION_SECONDS)
  const remainingRef = useRef(SESSION_SECONDS)
  const completedRef = useRef(false)
  const hasCompleted = secondsLeft === 0
  const elapsed = SESSION_SECONDS - secondsLeft
  const cyclePosition = elapsed % CYCLE_SECONDS
  const stepIndex = cycleSteps.findIndex((step, index) => (
    cyclePosition < cycleSteps
      .slice(0, index + 1)
      .reduce((sum, currentStep) => sum + currentStep.duration, 0)
  ))
  const activeStep = cycleSteps[stepIndex === -1 ? 0 : stepIndex]
  const secondsInStep = cyclePosition - cycleSteps
    .slice(0, stepIndex === -1 ? 0 : stepIndex)
    .reduce((sum, step) => sum + step.duration, 0)
  const stepSecondsLeft = activeStep.duration - secondsInStep

  useEffect(() => {
    if (!isRunning) return undefined

    const interval = setInterval(() => {
      remainingRef.current = Math.max(0, remainingRef.current - 1)
      setSecondsLeft(remainingRef.current)
      if (remainingRef.current === 0) {
        clearInterval(interval)
        setIsRunning(false)
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [isRunning])

  useEffect(() => {
    if (secondsLeft === 0 && !completedRef.current) {
      completedRef.current = true
      onComplete?.()
    }
  }, [hasCompleted, onComplete, secondsLeft])

  const handleReset = () => {
    setIsRunning(false)
    remainingRef.current = SESSION_SECONDS
    setSecondsLeft(SESSION_SECONDS)
    completedRef.current = false
  }

  return (
    <div className="breathing-panel">
      <div className={`breathing-orb ${activeStep.label.toLowerCase()}`} aria-live="polite">
        <div className="orb-core">
          <span>{activeStep.label}</span>
          <strong>{stepSecondsLeft}s</strong>
        </div>
      </div>
      <p className="timer-display">{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}</p>
      <p className="muted-copy">{hasCompleted ? 'Exercise complete.' : 'Five-minute guided breathing session.'}</p>

      <div className="exercise-actions">
        <button type="button" className="btn btn-primary" disabled={secondsLeft === 0 || hasCompleted || isSaving} onClick={() => setIsRunning((value) => !value)}>
          {isRunning ? 'Pause' : secondsLeft < SESSION_SECONDS ? 'Resume' : 'Start'}
        </button>
        <button type="button" className="btn btn-secondary" disabled={isSaving} onClick={handleReset}>Reset</button>
      </div>
      {isSaving && <p className="muted-copy" role="status">Saving completed session...</p>}
    </div>
  )
}
