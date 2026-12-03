import { useEffect, useRef, useState } from 'react'

export default function MindfulnessTimer({ durationSeconds = 60, onComplete, isSaving = false }) {
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds)
  const [isRunning, setIsRunning] = useState(false)
  const [hasStarted, setHasStarted] = useState(false)
  const completedRef = useRef(false)

  useEffect(() => {
    if (!isRunning) return undefined

    const interval = setInterval(() => {
      setSecondsLeft((value) => {
        if (value <= 1) {
          return 0
        }
        return value - 1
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
    setIsRunning(false)
    setSecondsLeft(durationSeconds)
    setHasStarted(false)
    completedRef.current = false
  }

  return (
    <div className="timer-panel">
      <h3>60-Second Mindfulness</h3>
      <div className="timer-display">{secondsLeft}s</div>
      <div className="exercise-actions">
        <button className="btn btn-primary" type="button" disabled={secondsLeft === 0 || isSaving} onClick={() => {
          setIsRunning((value) => !value)
          setHasStarted(true)
        }}>
          {isRunning ? 'Pause' : hasStarted ? 'Resume' : 'Start'}
        </button>
        <button className="btn btn-secondary" type="button" disabled={isSaving} onClick={handleReset}>Reset</button>
      </div>
      {secondsLeft === 0 && <p className="muted-copy">Mindfulness session complete.</p>}
      {isSaving && <p className="muted-copy" role="status">Saving completed session...</p>}
    </div>
  )
}
