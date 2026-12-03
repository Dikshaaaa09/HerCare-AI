import React, { useEffect, useRef, useState } from 'react'

import './MemoryMatch.css'

const ALL_SYMBOLS = ['🌸', '🌿', '⭐', '💖', '🕊️', '🌙']

const createDeck = (pairCount) => {
  const symbols = ALL_SYMBOLS.slice(0, pairCount)
  const deck = symbols.flatMap((sym) => [
    { id: `${sym}-1`, symbol: sym, matched: false },
    { id: `${sym}-2`, symbol: sym, matched: false },
  ])
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

export default function MemoryMatch({ onComplete, isSaving = false }) {
  const [mode, setMode] = useState('easy') // 'easy' => 4 pairs (8 cards), 'challenge' => 6 pairs (12 cards)
  const [deck, setDeck] = useState(() => createDeck(4))
  const [flipped, setFlipped] = useState([])
  const [moves, setMoves] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [timerRunning, setTimerRunning] = useState(false)
  const [completed, setCompleted] = useState(false)
  const completedRef = useRef(false)
  const lockRef = useRef(false)

  useEffect(() => {
    if (!timerRunning) return undefined
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(interval)
  }, [timerRunning])

  useEffect(() => {
    if (deck.every((c) => c.matched) && !completedRef.current) {
      completedRef.current = true
      setCompleted(true)
      setTimerRunning(false)
      const minutes = Math.max(1, Math.ceil(seconds / 60))
      onComplete?.(minutes, moves)
    }
  }, [deck, seconds, moves, onComplete])

  const resetBoard = (targetMode = mode) => {
    const pairCount = targetMode === 'easy' ? 4 : 6
    lockRef.current = false
    setDeck(createDeck(pairCount))
    setFlipped([])
    setMoves(0)
    setSeconds(0)
    setTimerRunning(false)
    setCompleted(false)
    completedRef.current = false
  }

  const handleModeChange = (nextMode) => {
    if (nextMode === mode) return
    setMode(nextMode)
    resetBoard(nextMode)
  }

  const handleCardClick = (card) => {
    if (lockRef.current || card.matched || flipped.includes(card.id) || completed) return
    if (!timerRunning) setTimerRunning(true)
    const newFlipped = [...flipped, card.id]
    setFlipped(newFlipped)
    if (newFlipped.length === 2) {
      setMoves((m) => m + 1)
      const [firstId, secondId] = newFlipped
      const first = deck.find((c) => c.id === firstId)
      const second = deck.find((c) => c.id === secondId)
      if (first.symbol === second.symbol) {
        setDeck((d) => d.map((c) => (c.id === first.id || c.id === second.id ? { ...c, matched: true } : c)))
        setFlipped([])
      } else {
        lockRef.current = true
        setTimeout(() => {
          setFlipped([])
          lockRef.current = false
        }, 700)
      }
    }
  }

  return (
    <div className="memory-match-panel">
      <div className="mode-select" role="group" aria-label="Memory Match difficulty">
        <button
          type="button"
          className={mode === 'easy' ? 'active' : ''}
          onClick={() => handleModeChange('easy')}
        >
          4 Pairs (8 Cards)
        </button>
        <button
          type="button"
          className={mode === 'challenge' ? 'active' : ''}
          onClick={() => handleModeChange('challenge')}
        >
          6 Pairs (12 Cards)
        </button>
      </div>

      <div className="info-row">
        <span>{mode === 'easy' ? '4 Pairs (8 Cards)' : '6 Pairs (12 Cards)'}</span>
        <span>Moves: {moves}</span>
        <span>Time: {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
      </div>

      <div className={`grid ${mode === 'challenge' ? 'grid-six-pairs' : ''}`}>
        {deck.map((card) => {
          const isFlipped = flipped.includes(card.id) || card.matched
          return (
            <button
              key={card.id}
              type="button"
              aria-label={isFlipped ? `Card ${card.symbol}${card.matched ? ', matched' : ''}` : 'Hidden memory card'}
              className={`card ${isFlipped ? 'flipped' : ''} ${card.matched ? 'matched' : ''}`}
              onClick={() => handleCardClick(card)}
            >
              <span className="card-inner">
                <span className="card-face card-back" aria-hidden="true">✦</span>
                <span className="card-face card-front" aria-hidden="true">{card.symbol}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="exercise-actions">
        <button type="button" className="btn btn-primary" onClick={() => resetBoard(mode)} disabled={isSaving}>
          Restart
        </button>
      </div>
      {completed && <p className="muted-copy" style={{ marginTop: '0.75rem' }}>All pairs found! Well done 🌸</p>}
      {isSaving && <p className="muted-copy" role="status">Saving completed session…</p>}
    </div>
  )
}
