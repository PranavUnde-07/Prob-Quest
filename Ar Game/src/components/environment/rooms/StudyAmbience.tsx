import { useEffect, useRef } from 'react'
import { useGameStore } from '../../../stores/gameStore'
import { soundManager } from '../../../audio/soundManager'

/**
 * StudyAmbience: Level 1 Environmental Horror (Mild Unease)
 *
 * Implements subtle, psychological audio effects for Room 1 (Study & Library):
 * 1. Occasional distant wooden creaks (natural structural settling deeper in the house).
 * 2. Very subtle ambient room tone (hollow, quiet enclosed library presence).
 * 3. Restrained environmental unease (infrequent, faint draft/thermal settle sighs).
 *
 * Strict safety rules:
 * - Completely silent when in tutorial mode, muted, or when player is outside the Study.
 * - Routes all audio through soundManager.masterGain to guarantee mute & volume compliance.
 * - Zero lighting or geometry modifications.
 * - Thorough cleanup: zero node or timeout accumulation on room transitions.
 */
export function StudyAmbience() {
  const activeRoom = useGameStore((state) => state.activeRoom)
  const audioMuted = useGameStore((state) => state.audioMuted)
  const tutorialAudioMode = useGameStore((state) => state.tutorialAudioMode)
  const gameStarted = useGameStore((state) => state.gameStarted)

  // Audio nodes and lifecycle references
  const roomToneGainRef = useRef<GainNode | null>(null)
  const roomToneOscRef = useRef<OscillatorNode | null>(null)
  const roomToneNoiseRef = useRef<AudioBufferSourceNode | null>(null)

  const creakTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const draftTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isDestroyedRef = useRef(false)

  useEffect(() => {
    isDestroyedRef.current = false
    const isInStudy = activeRoom === 'study'
    const isSilent = audioMuted || tutorialAudioMode || !gameStarted

    // Access soundManager internal Web Audio context and master gain
    const sm = soundManager as unknown as {
      ctx: AudioContext | null
      masterGain: GainNode | null
      isTutorialModeActive?: () => boolean
    }

    if (!isInStudy || isSilent || (sm.isTutorialModeActive && sm.isTutorialModeActive())) {
      cleanupAudio()
      return
    }

    // Ensure soundManager context is ready
    if (!sm.ctx) {
      try {
        soundManager.init()
      } catch (err) {
        console.warn('StudyAmbience: Could not init soundManager:', err)
        return
      }
    }

    const ctx = sm.ctx
    const masterGain = sm.masterGain
    if (!ctx || !masterGain) return

    // If context is suspended (awaiting interaction), do not throw
    if (ctx.state === 'suspended') {
      return
    }

    // -------------------------------------------------------------------------
    // 1. Subtle Ambient Room Tone (Enclosed Library Presence)
    // -------------------------------------------------------------------------
    function startRoomTone() {
      if (!ctx || !masterGain || isDestroyedRef.current) return

      try {
        const now = ctx.currentTime

        // Main Room Tone Master Gain
        const toneGain = ctx.createGain()
        toneGain.gain.setValueAtTime(0.0001, now)
        // Gentle 2.5s ramp to whisper-quiet presence (0.012)
        toneGain.gain.linearRampToValueAtTime(0.012, now + 2.5)
        toneGain.connect(masterGain)
        roomToneGainRef.current = toneGain

        // A. Low hollow cellar resonance (62.5 Hz sine)
        const osc = ctx.createOscillator()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(62.5, now)

        const oscGain = ctx.createGain()
        oscGain.gain.setValueAtTime(0.008, now)
        osc.connect(oscGain)
        oscGain.connect(toneGain)
        osc.start(now)
        roomToneOscRef.current = osc

        // B. Hollow air acoustic floor (Filtered noise bed at 190 Hz)
        const bufferSize = ctx.sampleRate * 2
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
        const output = noiseBuffer.getChannelData(0)
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1
        }

        const whiteNoise = ctx.createBufferSource()
        whiteNoise.buffer = noiseBuffer
        whiteNoise.loop = true

        const bandpass = ctx.createBiquadFilter()
        bandpass.type = 'bandpass'
        bandpass.frequency.setValueAtTime(190, now)
        bandpass.Q.setValueAtTime(2.2, now)

        const noiseGain = ctx.createGain()
        noiseGain.gain.setValueAtTime(0.005, now)

        whiteNoise.connect(bandpass)
        bandpass.connect(noiseGain)
        noiseGain.connect(toneGain)
        whiteNoise.start(now)
        roomToneNoiseRef.current = whiteNoise
      } catch (e) {
        console.warn('StudyAmbience: Error starting room tone:', e)
      }
    }

    // -------------------------------------------------------------------------
    // 2. Occasional Distant Wooden Creaks
    // -------------------------------------------------------------------------
    function scheduleNextCreak(initial = false) {
      if (isDestroyedRef.current) return
      // Initial delay upon entering: 16-24s. Subsequent: 28-50s.
      const delayMs = initial
        ? 16000 + Math.random() * 8000
        : 28000 + Math.random() * 22000

      creakTimeoutRef.current = setTimeout(() => {
        if (isDestroyedRef.current) return
        playWoodenCreak()
        scheduleNextCreak(false)
      }, delayMs)
    }

    function playWoodenCreak() {
      if (!ctx || !masterGain || isDestroyedRef.current) return

      try {
        const now = ctx.currentTime
        const duration = 0.55 + Math.random() * 0.35
        const basePitch = 88 + Math.random() * 32

        // Main wood strain friction oscillator
        const osc = ctx.createOscillator()
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(basePitch, now)
        osc.frequency.linearRampToValueAtTime(basePitch * (1.2 + Math.random() * 0.25), now + duration * 0.35)
        osc.frequency.exponentialRampToValueAtTime(basePitch * 0.72, now + duration)

        // Wood cavity bandpass filter
        const filter = ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.setValueAtTime(340 + Math.random() * 120, now)
        filter.Q.setValueAtTime(4.2, now)

        // Volume envelope (Restrained and natural: peak 0.032)
        const gain = ctx.createGain()
        gain.gain.setValueAtTime(0.0001, now)
        gain.gain.linearRampToValueAtTime(0.032, now + 0.12)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

        // Secondary subtle timber micro-slip
        const slipOsc = ctx.createOscillator()
        slipOsc.type = 'triangle'
        const slipTime = now + duration * 0.28
        slipOsc.frequency.setValueAtTime(240 + Math.random() * 60, slipTime)
        slipOsc.frequency.exponentialRampToValueAtTime(90, slipTime + 0.06)

        const slipGain = ctx.createGain()
        slipGain.gain.setValueAtTime(0.012, slipTime)
        slipGain.gain.exponentialRampToValueAtTime(0.0001, slipTime + 0.07)

        slipOsc.connect(slipGain)

        // Stereo spatialization: sound originates deeper in the house (left or right walls)
        const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null
        const panValue = Math.random() > 0.5 ? -0.7 + Math.random() * 0.3 : 0.4 + Math.random() * 0.3
        if (panner) {
          panner.pan.setValueAtTime(panValue, now)
        }

        osc.connect(filter)
        filter.connect(gain)

        if (panner) {
          gain.connect(panner)
          slipGain.connect(panner)
          panner.connect(masterGain)
        } else {
          gain.connect(masterGain)
          slipGain.connect(masterGain)
        }

        osc.start(now)
        osc.stop(now + duration + 0.05)
        slipOsc.start(slipTime)
        slipOsc.stop(slipTime + 0.08)
      } catch (e) {
        console.warn('StudyAmbience: Error playing wooden creak:', e)
      }
    }

    // -------------------------------------------------------------------------
    // 3. Restrained Environmental Unease (Infrequent Thermal Draft / Settle Sigh)
    // -------------------------------------------------------------------------
    function scheduleNextDraft() {
      if (isDestroyedRef.current) return
      // Settle draft occurrences: 35-55s
      const delayMs = 35000 + Math.random() * 20000

      draftTimeoutRef.current = setTimeout(() => {
        if (isDestroyedRef.current) return
        playSubtleDraft()
        scheduleNextDraft()
      }, delayMs)
    }

    function playSubtleDraft() {
      if (!ctx || !masterGain || isDestroyedRef.current) return

      try {
        const now = ctx.currentTime
        const duration = 2.4

        const bufferSize = Math.floor(ctx.sampleRate * duration)
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
        const output = noiseBuffer.getChannelData(0)
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1
        }

        const source = ctx.createBufferSource()
        source.buffer = noiseBuffer

        const filter = ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.setValueAtTime(140, now)
        filter.frequency.linearRampToValueAtTime(260, now + 1.1)
        filter.frequency.linearRampToValueAtTime(120, now + duration)
        filter.Q.setValueAtTime(2.8, now)

        const gain = ctx.createGain()
        gain.gain.setValueAtTime(0.0001, now)
        gain.gain.linearRampToValueAtTime(0.014, now + 1.1)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

        const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null
        if (panner) {
          panner.pan.setValueAtTime(0.25, now) // High chimney/north wall
          source.connect(filter)
          filter.connect(gain)
          gain.connect(panner)
          panner.connect(masterGain)
        } else {
          source.connect(filter)
          filter.connect(gain)
          gain.connect(masterGain)
        }

        source.start(now)
        source.stop(now + duration + 0.05)
      } catch (e) {
        console.warn('StudyAmbience: Error playing subtle draft:', e)
      }
    }

    // Launch Room 1 ambience
    startRoomTone()
    scheduleNextCreak(true)
    scheduleNextDraft()

    return () => {
      cleanupAudio()
    }
  }, [activeRoom, audioMuted, tutorialAudioMode, gameStarted])

  function cleanupAudio() {
    isDestroyedRef.current = true

    if (creakTimeoutRef.current) {
      clearTimeout(creakTimeoutRef.current)
      creakTimeoutRef.current = null
    }
    if (draftTimeoutRef.current) {
      clearTimeout(draftTimeoutRef.current)
      draftTimeoutRef.current = null
    }

    // Smoothly fade out room tone before stopping to prevent audible clicks
    if (roomToneGainRef.current) {
      try {
        const sm = soundManager as unknown as { ctx: AudioContext | null }
        if (sm.ctx && sm.ctx.state !== 'closed') {
          const now = sm.ctx.currentTime
          roomToneGainRef.current.gain.cancelScheduledValues(now)
          roomToneGainRef.current.gain.linearRampToValueAtTime(0.0001, now + 0.6)
          setTimeout(() => {
            stopToneNodes()
          }, 650)
        } else {
          stopToneNodes()
        }
      } catch {
        stopToneNodes()
      }
    } else {
      stopToneNodes()
    }
  }

  function stopToneNodes() {
    if (roomToneOscRef.current) {
      try {
        roomToneOscRef.current.stop()
        roomToneOscRef.current.disconnect()
      } catch {
        // ignore already stopped
      }
      roomToneOscRef.current = null
    }
    if (roomToneNoiseRef.current) {
      try {
        roomToneNoiseRef.current.stop()
        roomToneNoiseRef.current.disconnect()
      } catch {
        // ignore already stopped
      }
      roomToneNoiseRef.current = null
    }
    if (roomToneGainRef.current) {
      try {
        roomToneGainRef.current.disconnect()
      } catch {
        // ignore
      }
      roomToneGainRef.current = null
    }
  }

  // Purely ambient audio component: renders no 3D geometry or lights
  return null
}

