// Self-contained horror audio synthesizer using the standard Web Audio API
// No external assets required - zero latency, reliable, and offline-compatible.

const HORROR_AUDIO_URLS: Record<string, string> = {
  jump_scare: '/audio/horror/female_jump_scare_scream.mp3',
  wail: '/audio/horror/female_ghost_wail.mp3',
  sobbing: '/audio/horror/female_ghost_sobbing.mp3',
  calling: '/audio/horror/female_ghost_calling_help.mp3',
  distant_shriek: '/audio/horror/female_ghost_distant_shriek.mp3',
  crying: '/audio/horror/female_crying_mvvoice.mp3',
  shriek: '/audio/horror/female_shriek_piercing.mp3',
  room3_crying: '/audio/horror/female_crying_room3.mp3',
  // 5 Escalating Female Ghost Milestones during Room Challenge
  ghost_event_1: '/audio/horror/milestone_ghost_02_00_wail.wav',
  ghost_event_2: '/audio/horror/milestone_ghost_04_00_manifestation.wav',
  ghost_event_3: '/audio/horror/milestone_ghost_06_00_howl.wav',
  ghost_event_4: '/audio/horror/milestone_ghost_08_00_imploring.wav',
  ghost_event_5: '/audio/horror/milestone_ghost_10_00_transition_scream.wav',
}

export interface GhostMilestoneConfig {
  event: 1 | 2 | 3 | 4 | 5
  key: string
  title: string
  position: [number, number, number]
  volume: number
  refDistance: number
  maxDistance: number
  rolloffFactor: number
}

export const GHOST_MILESTONES: Record<1 | 2 | 3 | 4 | 5, GhostMilestoneConfig> = {
  1: {
    event: 1,
    key: 'ghost_event_1',
    title: 'Eerie Female Ghost Wail',
    position: [0, 1.8, -14.0], // Faint, distant far north end of Grand Corridor
    volume: 0.52,
    refDistance: 2.5,
    maxDistance: 40.0,
    rolloffFactor: 0.70,
  },
  2: {
    event: 2,
    key: 'ghost_event_2',
    title: 'Female Ghost Appearing — Ethereal Manifestation',
    position: [-4.5, 1.8, -8.0], // Left corridor wing near Parlor passage
    volume: 0.66,
    refDistance: 3.0,
    maxDistance: 40.0,
    rolloffFactor: 0.60,
  },
  3: {
    event: 3,
    key: 'ghost_event_3',
    title: 'Haunting Female Wail and Howl',
    position: [4.5, 1.8, -3.0], // East wing near Dining corridor entrance
    volume: 0.78,
    refDistance: 3.5,
    maxDistance: 45.0,
    rolloffFactor: 0.55,
  },
  4: {
    event: 4,
    key: 'ghost_event_4',
    title: 'Female Ghost Seems to Let Out an Imploring Wail',
    position: [0, 1.8, 0.5], // Threatening close position in corridor ahead
    volume: 0.88,
    refDistance: 4.0,
    maxDistance: 50.0,
    rolloffFactor: 0.50,
  },
  5: {
    event: 5,
    key: 'ghost_event_5',
    title: 'Horrified Female Suffering — Dark Scream',
    position: [0, 1.8, 3.5], // Strong foreground presence at Foyer threshold
    volume: 0.95,
    refDistance: 5.0,
    maxDistance: 60.0,
    rolloffFactor: 0.40,
  },
}

class SoundManager {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private ambienceGain: GainNode | null = null
  private droneGain: GainNode | null = null
  private windGain: GainNode | null = null
  private droneOsc1: OscillatorNode | null = null
  private droneOsc2: OscillatorNode | null = null
  private windSource: AudioBufferSourceNode | null = null
  private cachedNoiseBuffer: AudioBuffer | null = null
  private isAmbienceRunning = false
  private isInitialized = false
  private isMuted = false
  private isTutorialMode = true
  private volume = 0.7
  private currentRoom = 'foyer'

  // Horror Audio State
  private horrorBuffers: Map<string, AudioBuffer> = new Map()
  private activeHorrorSources: Set<AudioBufferSourceNode> = new Set()
  private horrorGain: GainNode | null = null
  private ambientEscapeGain: GainNode | null = null
  private ambientCryingSource: AudioBufferSourceNode | null = null
  private isPreloadingHorror = false
  private horrorPreloaded = false
  private isFinalEscapeAudioActive = false
  private hasPlayedJumpScareScream = false
  private lastEscalationMilestone = 61
  private hasPlayedRoom3Crying = false
  private room3CryingGain: GainNode | null = null
  private activeGhostMilestoneSources: Set<AudioBufferSourceNode> = new Set()
  private ghostMilestonesTriggered: [boolean, boolean, boolean, boolean, boolean, boolean] = [
    false, false, false, false, false, false,
  ]

  public init() {
    if (this.isInitialized && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume()
      }
      return
    }

    try {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new AudioCtxClass()

      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime)
      this.masterGain.connect(this.ctx.destination)

      // Ambience bus: Starts disconnected from masterGain for guaranteed silence in Entrance Foyer.
      this.ambienceGain = this.ctx.createGain()
      this.ambienceGain.gain.setValueAtTime(0, this.ctx.currentTime)
      // NOTE: We deliberately do NOT start drone or wind in init().
      // Ambient generators only connect and start outside the Foyer when challenge mode is active.

      // Horror Audio Subsystem
      this.horrorGain = this.ctx.createGain()
      this.horrorGain.gain.setValueAtTime(1.0, this.ctx.currentTime)
      this.horrorGain.connect(this.masterGain)

      this.ambientEscapeGain = this.ctx.createGain()
      this.ambientEscapeGain.gain.setValueAtTime(0, this.ctx.currentTime)
      this.ambientEscapeGain.connect(this.horrorGain)

      this.preloadHorrorAudio()

      this.isInitialized = true
    } catch (e) {
      console.warn('AudioContext not supported or blocked by autoplay policy:', e)
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol))
    if (this.masterGain && this.ctx && !this.isMuted) {
      this.masterGain.gain.linearRampToValueAtTime(this.volume, this.ctx.currentTime + 0.05)
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted
    if (this.masterGain && this.ctx) {
      const target = muted ? 0 : this.volume
      this.masterGain.gain.linearRampToValueAtTime(target, this.ctx.currentTime + 0.05)
    }
    if (muted) {
      this.stopMansionAmbience()
    } else if (this.currentRoom !== 'foyer' && !this.isTutorialMode) {
      this.startMansionAmbience()
    }
  }

  /**
   * Completely stops and physically disconnects all mansion ambient generators.
   * Guarantees true acoustical silence inside Entrance Foyer without relying on gain zeroing alone.
   */
  public stopMansionAmbience(): void {
    this.isAmbienceRunning = false

    // 1. Stop and disconnect drone oscillators
    if (this.droneOsc1) {
      try {
        this.droneOsc1.stop()
        this.droneOsc1.disconnect()
      } catch {}
      this.droneOsc1 = null
    }
    if (this.droneOsc2) {
      try {
        this.droneOsc2.stop()
        this.droneOsc2.disconnect()
      } catch {}
      this.droneOsc2 = null
    }

    // 2. Stop and disconnect wind noise buffer source
    if (this.windSource) {
      try {
        this.windSource.stop()
        this.windSource.disconnect()
      } catch {}
      this.windSource = null
    }

    // 3. Zero and disconnect sub-gain nodes
    if (this.droneGain) {
      try {
        if (this.ctx) {
          this.droneGain.gain.cancelScheduledValues(this.ctx.currentTime)
          this.droneGain.gain.setValueAtTime(0, this.ctx.currentTime)
        }
        this.droneGain.disconnect()
      } catch {}
      this.droneGain = null
    }
    if (this.windGain) {
      try {
        if (this.ctx) {
          this.windGain.gain.cancelScheduledValues(this.ctx.currentTime)
          this.windGain.gain.setValueAtTime(0, this.ctx.currentTime)
        }
        this.windGain.disconnect()
      } catch {}
      this.windGain = null
    }

    // 4. Zero and disconnect main ambience bus from masterGain
    if (this.ambienceGain) {
      try {
        if (this.ctx) {
          this.ambienceGain.gain.cancelScheduledValues(this.ctx.currentTime)
          this.ambienceGain.gain.setValueAtTime(0, this.ctx.currentTime)
        }
        this.ambienceGain.disconnect()
      } catch {}
    }
  }

  /**
   * Starts mansion ambient atmosphere (warm subterranean sub-bass and subtle air draft).
   * Strict guard: Never runs in 'foyer', during tutorial, when muted, or if already running.
   */
  public startMansionAmbience(): void {
    if (!this.ctx) {
      this.init()
    }
    if (!this.ctx || !this.masterGain) return
    if (this.currentRoom === 'foyer' || this.isTutorialMode || this.isMuted || this.isAmbienceRunning) {
      return
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }

    const now = this.ctx.currentTime

    // Ensure ambience master bus is connected to masterGain and faded in smoothly
    if (!this.ambienceGain) {
      this.ambienceGain = this.ctx.createGain()
    }
    try {
      this.ambienceGain.disconnect()
    } catch {}
    this.ambienceGain.gain.cancelScheduledValues(now)
    this.ambienceGain.gain.setValueAtTime(0, now)
    this.ambienceGain.connect(this.masterGain)
    this.ambienceGain.gain.linearRampToValueAtTime(1.0, now + 1.5)

    // Sub-bass drone: pure Sine (48Hz) + gentle Triangle (47.6Hz) through 80Hz Lowpass
    // Completely replaces the harsh 55Hz Sawtooth buzz with musical subterranean rumble
    this.droneGain = this.ctx.createGain()
    this.droneGain.gain.setValueAtTime(0.001, now)
    this.droneGain.gain.linearRampToValueAtTime(0.12, now + 1.5)

    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(80, now)
    filter.Q.setValueAtTime(1.0, now)

    this.droneOsc1 = this.ctx.createOscillator()
    this.droneOsc1.type = 'sine'
    this.droneOsc1.frequency.value = 48.0
    this.droneOsc1.frequency.setValueAtTime(48.0, now)

    this.droneOsc2 = this.ctx.createOscillator()
    this.droneOsc2.type = 'triangle'
    this.droneOsc2.frequency.value = 47.6
    this.droneOsc2.frequency.setValueAtTime(47.6, now)

    this.droneOsc1.connect(filter)
    this.droneOsc2.connect(filter)
    filter.connect(this.droneGain)
    this.droneGain.connect(this.ambienceGain)

    this.droneOsc1.start(now)
    this.droneOsc2.start(now)

    // Eerie ambient air draft: filtered white noise through 240Hz bandpass filter
    if (!this.cachedNoiseBuffer) {
      const bufferSize = this.ctx.sampleRate * 2
      this.cachedNoiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate)
      const output = this.cachedNoiseBuffer.getChannelData(0)
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1
      }
    }

    this.windSource = this.ctx.createBufferSource()
    this.windSource.buffer = this.cachedNoiseBuffer
    this.windSource.loop = true

    const bandpass = this.ctx.createBiquadFilter()
    bandpass.type = 'bandpass'
    bandpass.frequency.setValueAtTime(240, now)
    bandpass.Q.setValueAtTime(1.2, now)

    this.windGain = this.ctx.createGain()
    this.windGain.gain.setValueAtTime(0.001, now)
    this.windGain.gain.linearRampToValueAtTime(0.025, now + 2.0)

    this.windSource.connect(bandpass)
    bandpass.connect(this.windGain)
    this.windGain.connect(this.ambienceGain)

    this.windSource.start(now)

    this.isAmbienceRunning = true
  }

  public setTutorialMode(active: boolean) {
    this.isTutorialMode = active
    if (!this.ctx) {
      this.init()
    }
    if (!this.ctx) return
    if (active || this.currentRoom === 'foyer') {
      this.stopMansionAmbience()
    } else {
      this.startMansionAmbience()
    }
  }

  public isTutorialModeActive(): boolean {
    return this.isTutorialMode
  }

  public setRoomAmbience(room: string) {
    this.currentRoom = room
    if (!this.ctx) {
      this.init()
    }
    if (!this.ctx) return
    if (room === 'foyer') {
      this.stopMansionAmbience()
    } else {
      if (!this.isMuted && !this.isTutorialMode) {
        this.startMansionAmbience()
      } else {
        this.stopMansionAmbience()
      }
    }
  }

  public setAmbienceEnabled(enabled: boolean) {
    if (!this.ctx) return
    if (!enabled || this.currentRoom === 'foyer' || this.isTutorialMode) {
      this.stopMansionAmbience()
    } else {
      this.startMansionAmbience()
    }
  }

  public playFootstep() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // Creaky wooden floorboard footstep sound
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    const filter = this.ctx.createBiquadFilter()

    osc.type = 'triangle'
    const pitch = 70 + Math.random() * 40
    osc.frequency.setValueAtTime(pitch, now)
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.5, now + 0.12)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(250, now)

    gain.gain.setValueAtTime(0.12, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.15)
  }

  public playDoorCreak(open = true) {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // Wood friction squeak / creak
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    const filter = this.ctx.createBiquadFilter()

    osc.type = 'sawtooth'
    const startFreq = open ? 220 : 420
    const endFreq = open ? 480 : 180

    osc.frequency.setValueAtTime(startFreq, now)
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.5)

    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(600, now)
    filter.Q.setValueAtTime(5, now)

    gain.gain.setValueAtTime(0.01, now)
    gain.gain.linearRampToValueAtTime(0.15, now + 0.1)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.6)

    // Latch click sound
    this.playLatchClick(open ? now : now + 0.45)
  }

  private playLatchClick(time: number) {
    if (!this.ctx || !this.masterGain) return
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(800, time)
    osc.frequency.exponentialRampToValueAtTime(80, time + 0.08)

    gain.gain.setValueAtTime(0.25, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.09)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(time)
    osc.stop(time + 0.1)
  }

  public playLockedThud() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(140, now)
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.2)

    gain.gain.setValueAtTime(0.35, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.26)
  }

  public playTeleport() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(260, now)
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.18)

    gain.gain.setValueAtTime(0.01, now)
    gain.gain.linearRampToValueAtTime(0.2, now + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.26)
  }

  public playPianoChord() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // D minor haunting chord: D3 (146.83 Hz), F3 (174.61 Hz), A3 (220.00 Hz), C#4 (277.18 Hz)
    const freqs = [146.83, 174.61, 220.0, 277.18]

    freqs.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator()
      const gain = this.ctx!.createGain()

      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, now)

      gain.gain.setValueAtTime(0.18 / freqs.length, now)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8 + idx * 0.2)

      osc.connect(gain)
      gain.connect(this.masterGain!)

      osc.start(now)
      osc.stop(now + 3.0)
    })
  }

  public playFlashlightClick() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'square'
    osc.frequency.setValueAtTime(1400, now)
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.04)

    gain.gain.setValueAtTime(0.2, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.06)
  }
  public playButtonClick() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, now)
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.05)

    gain.gain.setValueAtTime(0.2, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.07)
  }

  public playTick(urgent = false) {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(urgent ? 1200 : 700, now)
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.04)

    gain.gain.setValueAtTime(urgent ? 0.35 : 0.15, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.06)
  }

  public playCorrectUnlock() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // Resonant celestial harmonic chime (Major triad: C5, E5, G5, C6)
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator()
      const gain = this.ctx!.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.08)

      gain.gain.setValueAtTime(0.001, now)
      gain.gain.linearRampToValueAtTime(0.25, now + idx * 0.08 + 0.04)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 1.8)

      osc.connect(gain)
      gain.connect(this.masterGain!)

      osc.start(now + idx * 0.08)
      osc.stop(now + idx * 0.08 + 2.0)
    })
  }

  public playWrongAnswer() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // Harsh discordant buzzer sting
    const freqs = [180, 192, 135]
    freqs.forEach((freq) => {
      const osc = this.ctx!.createOscillator()
      const gain = this.ctx!.createGain()

      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(freq, now)

      gain.gain.setValueAtTime(0.28, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45)

      osc.connect(gain)
      gain.connect(this.masterGain!)

      osc.start(now)
      osc.stop(now + 0.5)
    })
  }

  public playDeathCollapse() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // Subterranean paradox collapse bass drop
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(160, now)
    osc.frequency.exponentialRampToValueAtTime(25, now + 1.8)

    gain.gain.setValueAtTime(0.4, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.2)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 2.4)
  }

  public playVictory() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // Triumphant orchestral fanfare chords
    const fanfares = [440, 554.37, 659.25, 880]
    fanfares.forEach((f, i) => {
      const osc = this.ctx!.createOscillator()
      const gain = this.ctx!.createGain()

      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, now + i * 0.12)

      gain.gain.setValueAtTime(0.01, now)
      gain.gain.linearRampToValueAtTime(0.3, now + i * 0.12 + 0.06)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 3.0)

      osc.connect(gain)
      gain.connect(this.masterGain!)

      osc.start(now + i * 0.12)
      osc.stop(now + i * 0.12 + 3.2)
    })
  }

  public playGateLock() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // Heavy iron chains and deadbolt slam
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(120, now)
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.3)

    gain.gain.setValueAtTime(0.5, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.4)
  }

  public playDiceRoll() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime
    // Rapid bone/wood clatter impacts
    for (let i = 0; i < 5; i++) {
      const osc = this.ctx.createOscillator()
      const gain = this.ctx.createGain()
      const hitTime = now + i * 0.06 + Math.random() * 0.02

      osc.type = 'triangle'
      osc.frequency.setValueAtTime(450 + Math.random() * 300, hitTime)
      osc.frequency.exponentialRampToValueAtTime(80, hitTime + 0.035)

      gain.gain.setValueAtTime(0.18 / (i + 1), hitTime)
      gain.gain.exponentialRampToValueAtTime(0.001, hitTime + 0.04)

      osc.connect(gain)
      gain.connect(this.masterGain)

      osc.start(hitTime)
      osc.stop(hitTime + 0.05)
    }
  }

  public playCardDraw() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime
    // Crisp card friction slide / flick
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(1800, now)
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.08)

    gain.gain.setValueAtTime(0.14, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.1)
  }

  public playCardFlip() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime
    // Snappy playing card flip / pop
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(1400, now)
    osc.frequency.exponentialRampToValueAtTime(350, now + 0.05)

    gain.gain.setValueAtTime(0.18, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.07)
  }

  public playCardShuffle() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime
    // Rapid mechanical card riffle / shuffle burst
    for (let i = 0; i < 14; i++) {
      const hitTime = now + i * 0.022 + Math.random() * 0.005
      const osc = this.ctx.createOscillator()
      const gain = this.ctx.createGain()

      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(1200 + Math.random() * 600, hitTime)
      osc.frequency.exponentialRampToValueAtTime(280 + Math.random() * 100, hitTime + 0.02)

      gain.gain.setValueAtTime(0.08, hitTime)
      gain.gain.exponentialRampToValueAtTime(0.001, hitTime + 0.022)

      osc.connect(gain)
      gain.connect(this.masterGain)

      osc.start(hitTime)
      osc.stop(hitTime + 0.025)
    }
  }

  public playUrnClink() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime
    // Glass crystal ting / bell resonance
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(2400, now)
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.35)

    gain.gain.setValueAtTime(0.2, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.42)
  }

  public playGearClick() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime
    // Mechanical brass ratchet click
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'square'
    osc.frequency.setValueAtTime(950, now)
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.03)

    gain.gain.setValueAtTime(0.22, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.04)
  }

  public playLeverClunk() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // Heavy iron lever arm clunk with spring release
    const osc1 = this.ctx.createOscillator()
    const osc2 = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc1.type = 'triangle'
    osc1.frequency.setValueAtTime(160, now)
    osc1.frequency.exponentialRampToValueAtTime(45, now + 0.12)

    osc2.type = 'square'
    osc2.frequency.setValueAtTime(320, now)
    osc2.frequency.exponentialRampToValueAtTime(80, now + 0.06)

    gain.gain.setValueAtTime(0.32, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16)

    osc1.connect(gain)
    osc2.connect(gain)
    gain.connect(this.masterGain)

    osc1.start(now)
    osc2.start(now)
    osc1.stop(now + 0.18)
    osc2.stop(now + 0.18)
  }

  public playWheelSpinClick() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // Delicate brass pawl tick
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(1600, now)
    osc.frequency.exponentialRampToValueAtTime(400, now + 0.015)

    gain.gain.setValueAtTime(0.12, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.018)

    osc.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + 0.02)
  }

  public playGoldenKeyShimmer() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // Ethereal antique golden chime harmonics (celestial pentatonic shimmer: E5, G#5, B5, E6, G#6)
    const freqs = [659.25, 830.61, 987.77, 1318.51, 1661.22]
    freqs.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator()
      const gain = this.ctx!.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.07)

      gain.gain.setValueAtTime(0.001, now + idx * 0.07)
      gain.gain.linearRampToValueAtTime(0.12, now + idx * 0.07 + 0.04)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 1.2)

      osc.connect(gain)
      gain.connect(this.masterGain!)

      osc.start(now + idx * 0.07)
      osc.stop(now + idx * 0.07 + 1.3)
    })
  }

  public playGoldenKeyUnlock() {
    if (!this.ctx || !this.masterGain || this.isMuted || this.isTutorialMode) return
    const now = this.ctx.currentTime

    // Precision antique tumbler insertion click & heavy mechanical latch spring
    const osc1 = this.ctx.createOscillator()
    const osc2 = this.ctx.createOscillator()
    const gain1 = this.ctx.createGain()
    const gain2 = this.ctx.createGain()

    // High metallic tooth engagement
    osc1.type = 'triangle'
    osc1.frequency.setValueAtTime(1450, now)
    osc1.frequency.exponentialRampToValueAtTime(320, now + 0.04)

    gain1.gain.setValueAtTime(0.22, now)
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.05)

    // Heavy brass deadbolt release click (100ms later)
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(520, now + 0.1)
    osc2.frequency.exponentialRampToValueAtTime(130, now + 0.22)

    gain2.gain.setValueAtTime(0.28, now + 0.1)
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.25)

    osc1.connect(gain1)
    gain1.connect(this.masterGain)
    osc2.connect(gain2)
    gain2.connect(this.masterGain)

    osc1.start(now)
    osc1.stop(now + 0.06)
    osc2.start(now + 0.1)
    osc2.stop(now + 0.26)
  }

  // =========================================================================
  // HORROR AUDIO SUBSYSTEM (Final Escape & Female Apparition Jump Scare)
  // =========================================================================

  /**
   * Preload horror sound files into decoded Web Audio buffers for instant 0-latency playback.
   */
  public async preloadHorrorAudio(): Promise<void> {
    if (this.horrorPreloaded || this.isPreloadingHorror || !this.ctx) return
    this.isPreloadingHorror = true
    try {
      const entries = Object.entries(HORROR_AUDIO_URLS)
      await Promise.all(
        entries.map(async ([key, url]) => {
          try {
            let resp = await fetch(url)
            if (!resp.ok && url.endsWith('.wav')) {
              resp = await fetch(url.replace('.wav', '.mp3'))
            }
            if (!resp.ok) return
            const arrayBuf = await resp.arrayBuffer()
            if (this.ctx) {
              const audioBuf = await this.ctx.decodeAudioData(arrayBuf)
              this.horrorBuffers.set(key, audioBuf)
            }
          } catch (e) {
            console.warn(`Could not preload horror asset ${key}:`, e)
          }
        })
      )
      this.horrorPreloaded = true
    } finally {
      this.isPreloadingHorror = false
    }
  }

  /**
   * Helper to play an AudioBuffer with optional volume, loop, and stereo pan.
   */
  private playHorrorSound(
    key: string,
    options: { volume?: number; loop?: boolean; pan?: number; targetGainNode?: GainNode } = {}
  ): AudioBufferSourceNode | null {
    if (!this.ctx || !this.horrorGain || this.isMuted) return null
    const buffer = this.horrorBuffers.get(key)
    if (!buffer) return null

    try {
      const source = this.ctx.createBufferSource()
      source.buffer = buffer
      source.loop = !!options.loop

      const gainNode = this.ctx.createGain()
      gainNode.gain.setValueAtTime(options.volume ?? 1.0, this.ctx.currentTime)

      if (options.pan !== undefined && 'createStereoPanner' in this.ctx) {
        const panner = this.ctx.createStereoPanner()
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, options.pan)), this.ctx.currentTime)
        source.connect(panner)
        panner.connect(gainNode)
      } else {
        source.connect(gainNode)
      }

      const dest = options.targetGainNode || this.horrorGain
      gainNode.connect(dest)

      source.onended = () => {
        this.activeHorrorSources.delete(source)
      }
      this.activeHorrorSources.add(source)
      source.start()
      return source
    } catch (e) {
      console.warn(`Error playing horror sound ${key}:`, e)
      return null
    }
  }

  /**
   * Activates dedicated female ghost audio sequence as soon as Final Escape begins (01:00).
   * - Prominently plays an eerie supernatural wail.
   * - Starts a haunting background female crying / weeping layer.
   */
  public startFinalEscapeHorrorAudio(): void {
    this.init()
    if (this.isFinalEscapeAudioActive) return
    this.isFinalEscapeAudioActive = true
    this.hasPlayedJumpScareScream = false
    this.lastEscalationMilestone = 61

    if (!this.ctx || !this.ambientEscapeGain) return

    // Immediately play prominent female ghost wail
    this.playHorrorSound('wail', { volume: 0.95, pan: -0.25 })

    // Ramp up ambient crying/sobbing layer
    const now = this.ctx.currentTime
    this.ambientEscapeGain.gain.cancelScheduledValues(now)
    this.ambientEscapeGain.gain.setValueAtTime(0.01, now)
    this.ambientEscapeGain.gain.linearRampToValueAtTime(0.50, now + 1.2)

    // Start background looping female crying
    if (!this.ambientCryingSource) {
      this.ambientCryingSource = this.playHorrorSound('crying', {
        volume: 0.65,
        loop: true,
        targetGainNode: this.ambientEscapeGain,
      })
    }
  }

  /**
   * Continuously updates horror audio as countdown proceeds from 60s down to 0s.
   * Gradually escalates volume, proximity, and triggers intermittent screams/shrieks/cries.
   */
  public updateFinalEscapeAudio(timeRemaining: number): void {
    if (!this.isFinalEscapeAudioActive || !this.ctx || !this.ambientEscapeGain) return

    const clampedTime = Math.max(0, Math.min(60, timeRemaining))
    // Perceived intensity scales up as time drops: 60s -> gain 0.50, 0s -> gain 0.95
    const intensity = 1 - clampedTime / 60
    const targetGain = 0.50 + intensity * 0.45
    this.ambientEscapeGain.gain.linearRampToValueAtTime(targetGain, this.ctx.currentTime + 0.1)

    // Distinct milestones during the final minute
    if (clampedTime <= 48 && this.lastEscalationMilestone > 48) {
      this.lastEscalationMilestone = 48
      this.playHorrorSound('sobbing', { volume: 0.70, pan: 0.35 })
    } else if (clampedTime <= 36 && this.lastEscalationMilestone > 36) {
      this.lastEscalationMilestone = 36
      this.playHorrorSound('calling', { volume: 0.80, pan: -0.40 })
    } else if (clampedTime <= 24 && this.lastEscalationMilestone > 24) {
      this.lastEscalationMilestone = 24
      this.playHorrorSound('distant_shriek', { volume: 0.85, pan: 0.45 })
    } else if (clampedTime <= 14 && this.lastEscalationMilestone > 14) {
      this.lastEscalationMilestone = 14
      this.playHorrorSound('shriek', { volume: 0.90, pan: -0.25 })
      this.playHorrorSound('sobbing', { volume: 0.85, pan: 0.25 })
    } else if (clampedTime <= 5 && this.lastEscalationMilestone > 5) {
      this.lastEscalationMilestone = 5
      this.playHorrorSound('calling', { volume: 0.95, pan: 0.0 })
    }
  }

  /**
   * Triggers the instantaneous, high-intensity female horror scream at 00:00 (Death Sequence).
   * - Stops ambient crying/escape loops.
   * - Dominates the soundscape with a loud piercing female scream.
   * - Synthesizes a jarring sub-bass chest slam and dissonant horror cluster.
   * - Guaranteed to play only once per failed run.
   */
  public triggerJumpScareScream(): void {
    this.init()
    if (this.hasPlayedJumpScareScream) return
    this.hasPlayedJumpScareScream = true

    // Stop ambient crying / escape loops immediately
    if (this.ambientCryingSource) {
      try {
        this.ambientCryingSource.stop()
      } catch {}
      this.ambientCryingSource = null
    }

    if (this.ctx && this.ambientEscapeGain) {
      this.ambientEscapeGain.gain.setValueAtTime(0, this.ctx.currentTime)
    }

    // Trigger loud foreground female jump-scare scream
    this.playHorrorSound('jump_scare', { volume: 1.0, pan: 0.0 })

    // Concurrently trigger sharp procedural horror impact stinger and sub-bass drop
    this.playHorrorJumpScareImpact()
  }

  private playHorrorJumpScareImpact(): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return
    const now = this.ctx.currentTime

    // 1. Sub-bass visceral chest slam impact (160 Hz -> 26 Hz)
    const subOsc = this.ctx.createOscillator()
    const subGain = this.ctx.createGain()
    subOsc.type = 'sine'
    subOsc.frequency.setValueAtTime(160, now)
    subOsc.frequency.exponentialRampToValueAtTime(26, now + 0.6)
    subGain.gain.setValueAtTime(0.55, now)
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2)
    subOsc.connect(subGain)
    subGain.connect(this.masterGain)
    subOsc.start(now)
    subOsc.stop(now + 1.3)

    // 2. Piercing dissonant brass stinger cluster (sawtooth 440 Hz, 466 Hz, 622 Hz)
    const clusterFreqs = [440, 466.16, 622.25]
    clusterFreqs.forEach((freq) => {
      const osc = this.ctx!.createOscillator()
      const gain = this.ctx!.createGain()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(freq, now)
      gain.gain.setValueAtTime(0.22, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5)
      osc.connect(gain)
      gain.connect(this.masterGain!)
      osc.start(now)
      osc.stop(now + 0.55)
    })
  }

  /**
   * Room 3 (Dining Hall) Female Crying Event:
   * Triggers strictly once upon first entering Room 3 after Room 1 & Room 2 are solved.
   * Spatialized inside the Dining Hall ([-4.5, 1.5, -4.0]).
   * Clean, wordless nonverbal plaintive crying (~6.7s).
   */
  public playRoom3FemaleCrying(): AudioBufferSourceNode | null {
    this.init()
    if (!this.ctx || !this.horrorGain || this.isMuted || this.hasPlayedRoom3Crying) return null
    const buffer = this.horrorBuffers.get('room3_crying')
    if (!buffer) return null

    this.hasPlayedRoom3Crying = true
    try {
      const source = this.ctx.createBufferSource()
      source.buffer = buffer

      // If a ghost milestone scream is currently playing, start slightly ducked so both remain clear
      const initialVol = this.activeGhostMilestoneSources.size > 0 ? 0.45 : 0.92
      const gainNode = this.ctx.createGain()
      gainNode.gain.setValueAtTime(initialVol, this.ctx.currentTime)
      if (initialVol < 0.92) {
        gainNode.gain.linearRampToValueAtTime(0.92, this.ctx.currentTime + 3.0)
      }
      this.room3CryingGain = gainNode

      if ('createPanner' in this.ctx) {
        const panner = this.ctx.createPanner()
        panner.panningModel = 'HRTF'
        panner.distanceModel = 'inverse'
        panner.refDistance = 3.0
        panner.maxDistance = 35.0
        panner.rolloffFactor = 0.65
        panner.positionX.setValueAtTime(-4.5, this.ctx.currentTime)
        panner.positionY.setValueAtTime(1.5, this.ctx.currentTime)
        panner.positionZ.setValueAtTime(-4.0, this.ctx.currentTime)

        source.connect(gainNode)
        gainNode.connect(panner)
        panner.connect(this.horrorGain)
      } else {
        source.connect(gainNode)
        gainNode.connect(this.horrorGain)
      }

      source.onended = () => {
        this.activeHorrorSources.delete(source)
        if (this.room3CryingGain === gainNode) {
          this.room3CryingGain = null
        }
      }
      this.activeHorrorSources.add(source)
      source.start()
      return source
    } catch (e) {
      console.warn('Error playing room 3 female crying:', e)
      return null
    }
  }

  /**
   * 5 Escalating Female Ghost Scream Milestones:
   * Replaces the old timed footsteps every 60 seconds with 5 distinct, nonverbal female ghost vocalizations.
   * Milestones (authoritative Room Challenge timer elapsed):
   * Event 1: 02:00 elapsed (08:00 remaining) - Distant, faint ghost wail (far north corridor end)
   * Event 2: 04:00 elapsed (06:00 remaining) - Eerie ghost manifestation (west wing near parlor)
   * Event 3: 06:00 elapsed (04:00 remaining) - Stronger female wail & howl (east wing near dining)
   * Event 4: 08:00 elapsed (02:00 remaining) - Agonized female ghost scream (closer, threatening corridor)
   * Event 5: 10:00 elapsed (00:00 remaining) - Sudden, most intense horror scream marking Final Escape start
   */
  public playGhostMilestone(eventIndex: 1 | 2 | 3 | 4 | 5): AudioBufferSourceNode | null {
    this.init()
    if (!this.ctx || !this.horrorGain || this.isMuted) return null
    if (this.ghostMilestonesTriggered[eventIndex]) return null

    const cfg = GHOST_MILESTONES[eventIndex]
    if (!cfg) return null

    const buffer = this.horrorBuffers.get(cfg.key)
    if (!buffer) {
      console.warn(`Ghost milestone buffer ${cfg.key} not yet decoded`)
      return null
    }

    this.ghostMilestonesTriggered[eventIndex] = true

    // Audio Prioritization: briefly duck Room 3 crying if currently playing so both sounds remain clear
    if (this.room3CryingGain && this.ctx) {
      const now = this.ctx.currentTime
      this.room3CryingGain.gain.cancelScheduledValues(now)
      this.room3CryingGain.gain.setValueAtTime(this.room3CryingGain.gain.value, now)
      this.room3CryingGain.gain.linearRampToValueAtTime(0.35, now + 0.2)
      this.room3CryingGain.gain.linearRampToValueAtTime(0.92, now + 3.0)
    }

    try {
      const source = this.ctx.createBufferSource()
      source.buffer = buffer
      source.loop = false

      const gainNode = this.ctx.createGain()
      gainNode.gain.setValueAtTime(cfg.volume, this.ctx.currentTime)

      if ('createPanner' in this.ctx) {
        const panner = this.ctx.createPanner()
        panner.panningModel = 'HRTF'
        panner.distanceModel = 'inverse'
        panner.refDistance = cfg.refDistance
        panner.maxDistance = cfg.maxDistance
        panner.rolloffFactor = cfg.rolloffFactor
        panner.positionX.setValueAtTime(cfg.position[0], this.ctx.currentTime)
        panner.positionY.setValueAtTime(cfg.position[1], this.ctx.currentTime)
        panner.positionZ.setValueAtTime(cfg.position[2], this.ctx.currentTime)

        source.connect(gainNode)
        gainNode.connect(panner)
        panner.connect(this.horrorGain)
      } else {
        source.connect(gainNode)
        gainNode.connect(this.horrorGain)
      }

      source.onended = () => {
        this.activeGhostMilestoneSources.delete(source)
        this.activeHorrorSources.delete(source)
      }
      this.activeGhostMilestoneSources.add(source)
      this.activeHorrorSources.add(source)
      source.start()
      return source
    } catch (e) {
      console.warn(`Error playing ghost milestone ${eventIndex}:`, e)
      return null
    }
  }

  public stopGhostMilestones(): void {
    for (const source of this.activeGhostMilestoneSources) {
      try {
        source.stop()
        source.disconnect()
      } catch {}
    }
    this.activeGhostMilestoneSources.clear()
  }

  public resetGhostMilestones(): void {
    this.stopGhostMilestones()
    this.ghostMilestonesTriggered = [false, false, false, false, false, false]
  }

  /**
   * Stops all active horror sounds and resets state (e.g. during Restart, Main Menu, Victory).
   */
  public stopHorrorAudio(): void {
    this.isFinalEscapeAudioActive = false
    this.lastEscalationMilestone = 61
    this.stopGhostMilestones()
    this.ghostMilestonesTriggered = [false, false, false, false, false, false]
    this.hasPlayedRoom3Crying = false
    this.room3CryingGain = null

    if (this.ambientCryingSource) {
      try {
        this.ambientCryingSource.stop()
      } catch {}
      this.ambientCryingSource = null
    }

    if (this.ambientEscapeGain && this.ctx) {
      this.ambientEscapeGain.gain.setValueAtTime(0, this.ctx.currentTime)
    }

    for (const source of this.activeHorrorSources) {
      try {
        source.stop()
        source.disconnect()
      } catch {}
    }
    this.activeHorrorSources.clear()
    this.hasPlayedJumpScareScream = false
  }

  // Diagnostic Getters
  public isEscapeAudioRunning(): boolean {
    return this.isFinalEscapeAudioActive
  }

  public hasJumpScareScreamPlayed(): boolean {
    return this.hasPlayedJumpScareScream
  }

  public hasRoom3CryingPlayed(): boolean {
    return this.hasPlayedRoom3Crying
  }

  public hasGhostMilestoneTriggered(eventIndex: 1 | 2 | 3 | 4 | 5): boolean {
    return !!this.ghostMilestonesTriggered[eventIndex]
  }

  public getTriggeredGhostMilestones(): boolean[] {
    return this.ghostMilestonesTriggered.slice(1)
  }

  public resetRoom3Crying(): void {
    this.hasPlayedRoom3Crying = false
  }

  public getLoadedHorrorBufferKeys(): string[] {
    return Array.from(this.horrorBuffers.keys())
  }

  // Ambience Diagnostics
  public isMansionAmbienceRunning(): boolean {
    return this.isAmbienceRunning
  }

  public getAmbienceDiagnostics() {
    return {
      currentRoom: this.currentRoom,
      isTutorialMode: this.isTutorialMode,
      isAmbienceRunning: this.isAmbienceRunning,
      hasDroneOsc1: this.droneOsc1 !== null,
      hasDroneOsc2: this.droneOsc2 !== null,
      droneOsc1Freq: this.droneOsc1 ? this.droneOsc1.frequency.value : null,
      droneOsc1Type: this.droneOsc1 ? this.droneOsc1.type : null,
      droneOsc2Freq: this.droneOsc2 ? this.droneOsc2.frequency.value : null,
      droneOsc2Type: this.droneOsc2 ? this.droneOsc2.type : null,
      hasWindSource: this.windSource !== null,
      hasAmbienceGain: this.ambienceGain !== null,
      ctxState: this.ctx ? this.ctx.state : null,
    }
  }
}

export const soundManager = new SoundManager()

if (typeof window !== 'undefined') {
  ;(window as unknown as { __SOUND_MANAGER__: unknown }).__SOUND_MANAGER__ = soundManager
}

