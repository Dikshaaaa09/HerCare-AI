import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'

import { MEDITATION_TRACKS, MeditationSoundEngine } from '../../utils/meditationAudio'

export default function MeditationTimer({ onComplete, isSaving = false }) {
  const [durationMinutes, setDurationMinutes] = useState(5)
  const totalSeconds = durationMinutes * 60
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds)
  const [isRunning, setIsRunning] = useState(false)
  const [hasStarted, setHasStarted] = useState(false)
  const [selectedTrack, setSelectedTrack] = useState('piano')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [volume, setVolume] = useState(0.5)
  const completedRef = useRef(false)
  const audioRef = useRef(null)

  if (!audioRef.current) {
    audioRef.current = new MeditationSoundEngine()
  }

  useEffect(() => {
    const engine = audioRef.current
    return () => {
      engine.stop()
    }
  }, [])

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
      audioRef.current?.stop()
      onComplete?.(durationMinutes)
    }
  }, [durationMinutes, onComplete, secondsLeft])

  useEffect(() => {
    audioRef.current?.setVolume(volume)
  }, [volume])

  useEffect(() => {
    if (isRunning && soundEnabled && selectedTrack !== 'off') {
      audioRef.current?.start(selectedTrack, volume)
    } else if (!isRunning || !soundEnabled || selectedTrack === 'off') {
      audioRef.current?.stop()
    }
  }, [isRunning, soundEnabled, selectedTrack])

  const formatTime = (value) => {
    const minutes = Math.floor(value / 60)
    const seconds = value % 60
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  }

  const handleReset = () => {
    setIsRunning(false)
    setSecondsLeft(totalSeconds)
    setHasStarted(false)
    completedRef.current = false
    audioRef.current?.stop()
  }

  const handleDurationChange = (event) => {
    const duration = Number(event.target.value)
    setDurationMinutes(duration)
    setSecondsLeft(duration * 60)
    setIsRunning(false)
    setHasStarted(false)
    completedRef.current = false
    audioRef.current?.stop()
  }

  const handleTrackClick = (trackId) => {
    setSelectedTrack(trackId)
    if (trackId === 'off') {
      setSoundEnabled(false)
      audioRef.current?.stop()
    } else {
      setSoundEnabled(true)
      audioRef.current?.start(trackId, volume)
    }
  }

  return (
    <div className="timer-panel meditation-timer-panel">
      <h3>Meditation</h3>
      <label className="timer-duration-select">
        Session length
        <select value={durationMinutes} disabled={hasStarted || isSaving} onChange={handleDurationChange}>
          {[5, 10, 15].map((duration) => <option value={duration} key={duration}>{duration} minutes</option>)}
        </select>
      </label>

      <div className="meditation-soundscape-box">
        <div className="meditation-sound-header">
          <span>Ambient Soundscape</span>
          <button
            type="button"
            className="btn btn-secondary meditation-mute-btn"
            onClick={() => {
              const next = !soundEnabled
              setSoundEnabled(next)
              if (!next) audioRef.current?.stop()
              else if (selectedTrack !== 'off') audioRef.current?.start(selectedTrack, volume)
            }}
          >
            {soundEnabled && selectedTrack !== 'off' ? <><Volume2 size={14} /> Sound On</> : <><VolumeX size={14} /> Sound Off</>}
          </button>
        </div>

        <div className="meditation-track-pills" role="group" aria-label="Meditation soundscape tracks">
          {MEDITATION_TRACKS.map((track) => {
            const active = selectedTrack === track.id && (track.id === 'off' ? !soundEnabled || selectedTrack === 'off' : soundEnabled)
            return (
              <button
                key={track.id}
                type="button"
                className={`meditation-track-pill ${active ? 'active' : ''}`}
                onClick={() => handleTrackClick(track.id)}
              >
                {track.label}
              </button>
            )
          })}
        </div>

        <label className="meditation-volume-row">
          <span>Volume ({Math.round(volume * 100)}%)</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
          />
        </label>
      </div>

      <div className="timer-display">{formatTime(secondsLeft)}</div>
      <div className="exercise-actions">
        <button className="btn btn-primary" type="button" disabled={secondsLeft === 0 || isSaving} onClick={() => {
          setIsRunning((value) => !value)
          setHasStarted(true)
        }}>
          {isRunning ? 'Pause' : hasStarted ? 'Resume' : 'Start'}
        </button>
        <button className="btn btn-secondary" type="button" disabled={isSaving} onClick={handleReset}>Reset</button>
      </div>
      {secondsLeft === 0 && <p className="muted-copy">Session complete.</p>}
      {isSaving && <p className="muted-copy" role="status">Saving completed session...</p>}
    </div>
  )
}
