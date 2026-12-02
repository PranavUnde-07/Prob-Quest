import { useMemo, useRef, useEffect } from 'react'
import { CanvasTexture, Group, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { useFrame } from '@react-three/fiber'
import { useGameStore } from '../../stores/gameStore'
import type { ChallengePhase } from '../../types/game'

const CANVAS_WIDTH = 1024
const CANVAS_HEIGHT = 520

function drawClockFace(
  ctx: CanvasRenderingContext2D,
  totalSeconds: number,
  phase: ChallengePhase,
  timerStarted: boolean
) {
  // 1. Dark charcoal display background
  ctx.fillStyle = '#0d1015'
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  // 2. Subtle interior bezel
  ctx.strokeStyle = '#222832'
  ctx.lineWidth = 4
  ctx.strokeRect(6, 6, CANVAS_WIDTH - 12, CANVAS_HEIGHT - 12)

  // 3. Header: "PROBABILITY HOUSE"
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.font = 'bold 32px "Trebuchet MS", "Segoe UI", sans-serif'
  ctx.fillStyle = '#c5a059' // Antique brass/gold
  ctx.fillText('PROBABILITY HOUSE', CANVAS_WIDTH / 2, 54)

  // Subtle separator line
  ctx.strokeStyle = '#382f1b'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(120, 84)
  ctx.lineTo(CANVAS_WIDTH - 120, 84)
  ctx.stroke()

  // 4. Phase Badge / Label
  const isDeathSequence = phase === 'DEATH_SEQUENCE'
  const isFinalEscape = phase === 'FINAL_ESCAPE'
  ctx.font = 'bold 24px "Trebuchet MS", "Segoe UI", sans-serif'
  if (isDeathSequence) {
    ctx.fillStyle = '#ef4444'
    ctx.fillText('• TIMELINE SEVERED •', CANVAS_WIDTH / 2, 118)
  } else if (isFinalEscape) {
    ctx.fillStyle = '#ff3b3b'
    ctx.fillText('• FINAL ESCAPE •', CANVAS_WIDTH / 2, 118)
  } else if (timerStarted) {
    ctx.fillStyle = '#93c5fd'
    ctx.fillText('• ROOM CHALLENGE •', CANVAS_WIDTH / 2, 118)
  } else {
    ctx.fillStyle = '#9ca3af'
    ctx.fillText('• STANDBY •', CANVAS_WIDTH / 2, 118)
  }

  // 5. Monospaced Digital Numerals (MM:SS)
  const displaySeconds = isDeathSequence ? 0 : timerStarted ? totalSeconds : 600
  const minutes = Math.floor(displaySeconds / 60)
  const seconds = displaySeconds % 60
  const timeStr = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  // High contrast white during challenge; vivid crimson during final escape / death
  ctx.font = 'bold 156px "Courier New", Consolas, Menlo, monospace'
  if (isFinalEscape || isDeathSequence) {
    ctx.fillStyle = '#ff2b2b'
  } else {
    ctx.fillStyle = '#ffffff'
  }
  ctx.fillText(timeStr, CANVAS_WIDTH / 2, 275)

  // 6. Lower Status Subtext
  ctx.font = '20px "Trebuchet MS", "Segoe UI", sans-serif'
  if (isDeathSequence) {
    ctx.fillStyle = '#f87171'
  } else if (isFinalEscape) {
    ctx.fillStyle = '#fca5a5'
    ctx.fillText('CRITICAL: 01:00 FINAL ESCAPE • EVACUATE IMMEDIATELY', CANVAS_WIDTH / 2, 440)
  } else if (timerStarted) {
    ctx.fillStyle = '#94a3b8'
    ctx.fillText('CHALLENGE ACTIVE • 5 CHAMBERS • ONE ESCAPE ROUTE', CANVAS_WIDTH / 2, 440)
  } else {
    ctx.fillStyle = '#64748b'
    ctx.fillText('10:00 COUNTDOWN INITIATES UPON GRAND CORRIDOR ENTRY', CANVAS_WIDTH / 2, 440)
  }

  // Corner decorative brass rivets on the screen edge
  ctx.fillStyle = '#85642a'
  const rivetInset = 22
  const rivetRadius = 4
  const corners: [number, number][] = [
    [rivetInset, rivetInset],
    [CANVAS_WIDTH - rivetInset, rivetInset],
    [rivetInset, CANVAS_HEIGHT - rivetInset],
    [CANVAS_WIDTH - rivetInset, CANVAS_HEIGHT - rivetInset],
  ]
  for (const [cx, cy] of corners) {
    ctx.beginPath()
    ctx.arc(cx, cy, rivetRadius, 0, Math.PI * 2)
    ctx.fill()
  }
}

/**
 * Fixed digital countdown clock mounted prominently on the Grand Corridor wall.
 * - Victorian brass casing with dark charcoal high-contrast digital display.
 * - Displays MM:SS countdown, PROBABILITY HOUSE header, and ROOM CHALLENGE / FINAL ESCAPE phase.
 * - Digits turn crimson during the 2-minute Final Escape phase.
 * - Redraws offscreen canvas only on whole second changes: 0 React re-renders, 0 frame allocations.
 */
export function CorridorCountdownClock() {
  const groupRef = useRef<Group>(null)

  const { ctx, texture } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = CANVAS_WIDTH
    canvas.height = CANVAS_HEIGHT
    const ctx = canvas.getContext('2d', { alpha: false })!

    // Initial render at 10:00 standby
    drawClockFace(ctx, 600, 'NOT_STARTED', false)

    const texture = new CanvasTexture(canvas)
    texture.minFilter = LinearMipmapLinearFilter
    texture.magFilter = LinearFilter
    texture.generateMipmaps = true
    texture.needsUpdate = true

    return { ctx, texture }
  }, [])

  const lastSecondsRef = useRef<number>(-1)
  const lastPhaseRef = useRef<ChallengePhase>('NOT_STARTED')
  const lastStartedRef = useRef<boolean>(false)

  useFrame(() => {
    const { challengeTimerStarted, challengePhase, challengeTimeRemaining } =
      useGameStore.getState()
    const totalSec = Math.max(0, Math.ceil(challengeTimeRemaining))

    if (
      totalSec !== lastSecondsRef.current ||
      challengePhase !== lastPhaseRef.current ||
      challengeTimerStarted !== lastStartedRef.current
    ) {
      lastSecondsRef.current = totalSec
      lastPhaseRef.current = challengePhase
      lastStartedRef.current = challengeTimerStarted

      drawClockFace(ctx, totalSec, challengePhase, challengeTimerStarted)
      texture.needsUpdate = true
    }
  })

  // Expose inspection hooks for automated verification
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __CORRIDOR_CLOCK__: unknown }).__CORRIDOR_CLOCK__ = {
        getTimeRemaining: () => useGameStore.getState().challengeTimeRemaining,
        getFormattedTime: () => {
          const s = Math.max(0, Math.ceil(useGameStore.getState().challengeTimeRemaining))
          const m = Math.floor(s / 60)
          const sec = s % 60
          return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
        },
        getPhase: () => useGameStore.getState().challengePhase,
        isTimerStarted: () => useGameStore.getState().challengeTimerStarted,
        getPosition: () => {
          if (!groupRef.current) return null
          return [
            groupRef.current.position.x,
            groupRef.current.position.y,
            groupRef.current.position.z,
          ]
        },
      }
    }
  }, [])

  return (
    <group
      ref={groupRef}
      name="corridor-countdown-clock"
      position={[1.72, 1.85, 1.6]}
      rotation={[0, -Math.PI / 2, 0]}
    >
      {/* Outer Victorian Antique Brass Frame */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.28, 0.68, 0.04]} />
        <meshStandardMaterial
          color="#c5a059"
          metalness={0.82}
          roughness={0.35}
        />
      </mesh>

      {/* Decorative Top & Bottom Brass Mounting Brackets */}
      <mesh position={[0, 0.355, -0.01]}>
        <boxGeometry args={[0.36, 0.03, 0.03]} />
        <meshStandardMaterial color="#8a6e35" metalness={0.88} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.355, -0.01]}>
        <boxGeometry args={[0.36, 0.03, 0.03]} />
        <meshStandardMaterial color="#8a6e35" metalness={0.88} roughness={0.3} />
      </mesh>

      {/* High-Resolution Matte Digital Screen */}
      <mesh position={[0, 0, 0.021]} receiveShadow>
        <planeGeometry args={[1.22, 0.62]} />
        <meshStandardMaterial
          map={texture}
          roughness={0.75}
          metalness={0.05}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
    </group>
  )
}
