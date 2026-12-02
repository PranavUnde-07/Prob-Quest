import { useRef } from 'react'
import { PointLight, DirectionalLight } from 'three'
import { useFrame } from '@react-three/fiber'
import { useGameStore } from '../../stores/gameStore'

/**
 * Psychological Horror Lighting Rig:
 * - 50%+ reduction in overall perceived brightness from daylight/bleached levels.
 * - Dim, cold, desaturated ambient fills (#1e293b and #334155).
 * - Irregular horror flicker engine:
 *   - Brief voltage dips (0.08s - 0.2s)
 *   - Occasional short blackout dips with slow filament restrike
 *   - No regular or strobe blinking to preserve VR comfort and Quest performance.
 * - Strategically placed lights: flickering main grid + weak stable emergency amber anchor.
 * - Darkens and shifts to menacing crimson during DEATH_SEQUENCE.
 */
export function Lighting() {
  const flickerLightRef = useRef<PointLight>(null)
  const moonFillRef = useRef<DirectionalLight>(null)
  const deathLightRef = useRef<PointLight>(null)

  // Irregular flicker state machine variables
  const nextDipTime = useRef(4.0)
  const isDipping = useRef(false)
  const dipDuration = useRef(0.12)
  const dipStartTime = useRef(0)
  const dipDepth = useRef(0.3)
  const dipCount = useRef(0)

  useFrame(({ clock }) => {
    const elapsed = clock.getElapsedTime()
    const gamePhase = useGameStore.getState().gamePhase
    const isDeathSequence = gamePhase === 'DEATH_SEQUENCE'

    // Irregular flicker trigger logic
    if (!isDipping.current && elapsed > nextDipTime.current) {
      isDipping.current = true
      dipStartTime.current = elapsed
      dipCount.current += 1

      // Every 4th dip is a deeper blackout dip; others are subtle voltage drops
      const isDeep = dipCount.current % 4 === 0
      dipDuration.current = isDeep ? 0.22 : 0.08 + Math.random() * 0.08
      dipDepth.current = isDeep ? 0.08 : 0.35 + Math.random() * 0.25

      // Schedule next irregular dip between 3.8s and 7.5s in the future
      nextDipTime.current = elapsed + 3.8 + Math.random() * 3.7
    }

    let flickerFactor = 1.0

    if (isDipping.current) {
      const progress = (elapsed - dipStartTime.current) / dipDuration.current
      if (progress >= 1.0) {
        isDipping.current = false
        flickerFactor = 1.0
      } else {
        // Asymmetric dip curve: fast drop, slower recovery
        if (progress < 0.3) {
          flickerFactor = 1.0 - (1.0 - dipDepth.current) * (progress / 0.3)
        } else {
          const recoverT = (progress - 0.3) / 0.7
          flickerFactor = dipDepth.current + (1.0 - dipDepth.current) * Math.sin(recoverT * Math.PI * 0.5)
        }
      }
    } else {
      // Very subtle background organic drift (±3% variation)
      flickerFactor = 1.0 + Math.sin(elapsed * 2.3) * 0.03
    }

    const horrorDim = isDeathSequence ? 0.22 : 1.0

    if (flickerLightRef.current) {
      flickerLightRef.current.intensity = 1.4 * flickerFactor * horrorDim
    }

    if (moonFillRef.current) {
      moonFillRef.current.intensity = 0.35 * (0.85 + flickerFactor * 0.15) * horrorDim
    }

    if (deathLightRef.current) {
      deathLightRef.current.intensity = isDeathSequence ? 0.8 : 0
    }
  })

  return (
    <>
      {/* Dim, cold desaturated ambient fill (#1e293b slate) */}
      <ambientLight color="#1e293b" intensity={0.35} />

      {/* Subtle hemisphere bounce: cold ceiling bounce, dark shadowy floor */}
      <hemisphereLight
        color="#334155"
        groundColor="#0f172a"
        intensity={0.25}
      />

      {/* Oblique distant pale moonlight */}
      <directionalLight
        ref={moonFillRef}
        position={[-6, 14, -8]}
        color="#64748b"
        intensity={0.35}
      />

      {/* Strategic Irregular Flickering Central Chandelier/Grid Light */}
      <pointLight
        ref={flickerLightRef}
        position={[0, 3.0, 0]}
        color="#fed7aa"
        intensity={1.4}
        distance={15}
      />

      {/* Weak Stable Emergency Amber Lamp (ensures navigation is NEVER pitch black) */}
      <pointLight
        position={[0, 1.8, 6.0]}
        color="#d97706"
        intensity={0.65}
        distance={8}
      />

      {/* Menacing subtle blood-crimson ambient glow during death sequence */}
      <pointLight
        ref={deathLightRef}
        position={[0, 2.2, 0]}
        color="#dc2626"
        intensity={0}
        distance={16}
      />
    </>
  )
}
