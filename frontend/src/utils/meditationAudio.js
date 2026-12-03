export const MEDITATION_TRACKS = [
  { id: 'piano', label: 'Soft Spa Piano' },
  { id: 'harp', label: 'Calm Lotus Harp' },
  { id: 'bowl', label: 'Warm Singing Bowls' },
  { id: 'pad', label: 'Peaceful Healing Chords' },
  { id: 'kalimba', label: 'Gentle Kalimba Lullaby' },
  { id: 'off', label: 'Mute / Off' },
]

export class MeditationSoundEngine {
  constructor() {
    this.ctx = null
    this.masterGain = null
    this.trackGain = null
    this.warmFilter = null
    this.intervals = []
    this.activeStopCallbacks = []
    this.fadeTimeout = null
    this.volume = 0.5
  }

  _createImpulseResponse(ctx, duration = 3.0, decay = 2.6) {
    const length = Math.floor(ctx.sampleRate * duration)
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch += 1) {
      const channelData = impulse.getChannelData(ch)
      for (let i = 0; i < length; i += 1) {
        const env = Math.pow(1 - i / length, decay)
        channelData[i] = (Math.random() * 2 - 1) * env * 0.45
      }
    }
    return impulse
  }

  _ensureGraph() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) return null
      this.ctx = new AudioCtx()

      this.warmFilter = this.ctx.createBiquadFilter()
      this.warmFilter.type = 'lowpass'
      this.warmFilter.frequency.value = 1100
      this.warmFilter.Q.value = 0.5

      const dryGain = this.ctx.createGain()
      dryGain.gain.value = 0.72

      const convolver = this.ctx.createConvolver()
      convolver.buffer = this._createImpulseResponse(this.ctx, 3.0, 2.6)

      const wetGain = this.ctx.createGain()
      wetGain.gain.value = 0.38

      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = this.volume * 0.55

      this.warmFilter.connect(dryGain)
      this.warmFilter.connect(convolver)
      convolver.connect(wetGain)
      dryGain.connect(this.masterGain)
      wetGain.connect(this.masterGain)
      this.masterGain.connect(this.ctx.destination)
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  setVolume(volume) {
    this.volume = Math.max(0, Math.min(1, Number(volume) || 0))
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.55, this.ctx.currentTime, 0.08)
    }
  }

  _clearTimersAndNodesImmediate() {
    if (this.fadeTimeout) {
      clearTimeout(this.fadeTimeout)
      this.fadeTimeout = null
    }
    for (const id of this.intervals) {
      clearInterval(id)
    }
    this.intervals = []
    for (const cb of this.activeStopCallbacks) {
      try {
        cb()
      } catch {
        // ignore cleanup errors
      }
    }
    this.activeStopCallbacks = []
    if (this.trackGain) {
      try {
        this.trackGain.disconnect()
      } catch {
        // ignore
      }
      this.trackGain = null
    }
  }

  stop(fadeOutSeconds = 0.9) {
    for (const id of this.intervals) {
      clearInterval(id)
    }
    this.intervals = []

    if (!this.ctx || !this.trackGain) {
      this._clearTimersAndNodesImmediate()
      return
    }

    const now = this.ctx.currentTime
    try {
      this.trackGain.gain.cancelScheduledValues(now)
      this.trackGain.gain.setValueAtTime(this.trackGain.gain.value, now)
      this.trackGain.gain.linearRampToValueAtTime(0.0001, now + fadeOutSeconds)
    } catch {
      // ignore scheduling errors
    }

    const callbacksToRun = [...this.activeStopCallbacks]
    const gainToDisconnect = this.trackGain
    this.activeStopCallbacks = []
    this.trackGain = null

    if (this.fadeTimeout) {
      clearTimeout(this.fadeTimeout)
    }
    this.fadeTimeout = setTimeout(() => {
      for (const cb of callbacksToRun) {
        try {
          cb()
        } catch {
          // ignore
        }
      }
      try {
        gainToDisconnect.disconnect()
      } catch {
        // ignore
      }
    }, Math.ceil(fadeOutSeconds * 1000) + 60)
  }

  _playSoftNote(freq, {
    type = 'sine',
    attack = 0.12,
    decay = 3.2,
    peakGain = 0.12,
    delay = 0,
    harmonicRatio = null,
    harmonicGain = 0.03,
  } = {}) {
    const ctx = this.ctx
    const target = this.trackGain
    if (!ctx || !target) return

    const startTime = ctx.currentTime + delay
    const stopTime = startTime + attack + decay + 0.15

    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, startTime)

    env.gain.setValueAtTime(0.0001, startTime)
    env.gain.linearRampToValueAtTime(peakGain, startTime + attack)
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + decay)

    osc.connect(env)
    env.connect(target)
    osc.start(startTime)
    osc.stop(stopTime)

    if (harmonicRatio) {
      const hOsc = ctx.createOscillator()
      const hEnv = ctx.createGain()
      hOsc.type = 'sine'
      hOsc.frequency.setValueAtTime(freq * harmonicRatio, startTime)
      hEnv.gain.setValueAtTime(0.0001, startTime)
      hEnv.gain.linearRampToValueAtTime(harmonicGain, startTime + attack * 1.2)
      hEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + decay * 0.75)
      hOsc.connect(hEnv)
      hEnv.connect(target)
      hOsc.start(startTime)
      hOsc.stop(stopTime)
    }
  }

  start(trackId, volume = this.volume) {
    this._clearTimersAndNodesImmediate()
    if (!trackId || trackId === 'off') return

    const ctx = this._ensureGraph()
    if (!ctx) return
    this.setVolume(volume)

    const trackGain = ctx.createGain()
    const now = ctx.currentTime
    trackGain.gain.setValueAtTime(0.0001, now)
    trackGain.gain.linearRampToValueAtTime(1.0, now + 1.5)
    trackGain.connect(this.warmFilter)
    this.trackGain = trackGain

    // 1. Soft Spa Piano (Cmaj9 -> Am7 -> Fmaj7 -> G6)
    if (trackId === 'piano') {
      const chords = [
        [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
        [110.0, 164.81, 196.0, 261.63, 329.63],  // Am7
        [87.31, 130.81, 174.61, 220.0, 329.63],  // Fmaj7
        [98.0, 146.83, 196.0, 246.94, 329.63],   // G6
      ]
      const melody = [392.0, 440.0, 523.25, 587.33, 659.25]
      let step = 0

      const playPhrase = () => {
        const chord = chords[step % chords.length]
        chord.forEach((f, idx) => {
          this._playSoftNote(f, {
            type: 'triangle',
            attack: 0.14,
            decay: 5.4,
            peakGain: idx === 0 ? 0.11 : 0.065,
            delay: idx * 0.12,
          })
        })
        const m1 = melody[(step * 2) % melody.length]
        const m2 = melody[(step * 2 + 2) % melody.length]
        this._playSoftNote(m1, { type: 'sine', attack: 0.08, decay: 3.0, peakGain: 0.06, delay: 1.8 })
        this._playSoftNote(m2, { type: 'sine', attack: 0.08, decay: 3.2, peakGain: 0.055, delay: 3.6 })
        step += 1
      }

      playPhrase()
      this.intervals.push(setInterval(playPhrase, 6000))
      return
    }

    // 2. Calm Lotus Harp (Pentatonic arpeggios)
    if (trackId === 'harp') {
      const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25]
      const patterns = [
        [0, 2, 3, 5, 4, 3],
        [1, 3, 4, 6, 5, 3],
        [0, 3, 4, 7, 5, 2],
      ]
      let idx = 0

      const playArp = () => {
        const pattern = patterns[idx % patterns.length]
        pattern.forEach((nIdx, i) => {
          this._playSoftNote(notes[nIdx], {
            type: 'sine',
            attack: 0.05,
            decay: 3.6,
            peakGain: 0.085,
            delay: i * 0.72,
            harmonicRatio: 2,
            harmonicGain: 0.018,
          })
        })
        idx += 1
      }

      playArp()
      this.intervals.push(setInterval(playArp, 5400))
      return
    }

    // 3. Warm Singing Bowls (Spaced Tibetan bowl strikes, no constant buzz)
    if (trackId === 'bowl') {
      const bowls = [174.61, 220.0, 261.63, 196.0]
      let idx = 0

      const strikeBowl = () => {
        const base = bowls[idx % bowls.length]
        this._playSoftNote(base, {
          type: 'sine',
          attack: 0.45,
          decay: 5.8,
          peakGain: 0.14,
          harmonicRatio: 2.756,
          harmonicGain: 0.035,
        })
        this._playSoftNote(base * 2, {
          type: 'sine',
          attack: 0.6,
          decay: 4.8,
          peakGain: 0.04,
          delay: 0.15,
        })
        idx += 1
      }

      strikeBowl()
      this.intervals.push(setInterval(strikeBowl, 6500))
      return
    }

    // 4. Peaceful Healing Chords (Slow-breathing ambient pad crossfading every 8s)
    if (trackId === 'pad') {
      const padChords = [
        [130.81, 196.0, 246.94, 329.63], // Cmaj7
        [110.0, 164.81, 220.0, 293.66],  // Asus2
        [146.83, 220.0, 261.63, 329.63], // Dm9
        [98.0, 146.83, 196.0, 293.66],   // Gsus4
      ]
      let idx = 0

      const playPadChord = () => {
        const chord = padChords[idx % padChords.length]
        chord.forEach((f) => {
          this._playSoftNote(f, {
            type: 'triangle',
            attack: 2.2,
            decay: 6.4,
            peakGain: 0.065,
          })
        })
        idx += 1
      }

      playPadChord()
      this.intervals.push(setInterval(playPadChord, 8000))
      return
    }

    // 5. Gentle Kalimba Lullaby
    if (trackId === 'kalimba') {
      const scale = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99]
      const phrases = [
        [0, 2, 4, 2, 3, 1],
        [2, 4, 5, 4, 2, 0],
        [1, 3, 4, 3, 2, 0],
      ]
      let idx = 0

      const playLullaby = () => {
        const phrase = phrases[idx % phrases.length]
        phrase.forEach((nIdx, i) => {
          this._playSoftNote(scale[nIdx], {
            type: 'sine',
            attack: 0.03,
            decay: 2.4,
            peakGain: 0.085,
            delay: i * 0.85,
            harmonicRatio: 3,
            harmonicGain: 0.012,
          })
        })
        idx += 1
      }

      playLullaby()
      this.intervals.push(setInterval(playLullaby, 5800))
    }
  }
}
