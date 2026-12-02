import { useMemo, useRef } from 'react'
import { Points, BufferGeometry, Float32BufferAttribute } from 'three'
import { useFrame } from '@react-three/fiber'
import { Fireflies } from './Fireflies'

/** Returns true if a point lies inside (or within margin of) the Entrance Foyer or Central Grand Corridor */
function isInFoyerOrCorridor(x: number, z: number): boolean {
  const inFoyer = x >= -5.35 && x <= 5.35 && z >= 5.65 && z <= 15.4
  const inCorridor = x >= -2.35 && x <= 2.35 && z >= -8.35 && z <= 6.35
  return inFoyer || inCorridor
}

/** Deterministic outer-chamber dust positions strictly excluded from Foyer & Grand Corridor */
function createOuterChamberDustPositions(): Float32Array {
  const particleCount = 140
  const pos = new Float32Array(particleCount * 3)
  let seed = 0x51a7f319
  const nextRand = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  let filled = 0
  let guard = 0
  while (filled < particleCount && guard < 2000) {
    guard++
    const x = (nextRand() - 0.5) * 26
    const y = nextRand() * 3.2
    const z = (nextRand() - 0.5) * 32 - 1
    if (isInFoyerOrCorridor(x, z)) continue
    pos[filled * 3] = x
    pos[filled * 3 + 1] = y
    pos[filled * 3 + 2] = z
    filled++
  }
  return pos
}

export function Atmosphere() {
  const pointsRef = useRef<Points>(null)

  // Floating dust motes strictly restricted to outer puzzle chambers (Rooms 1–5).
  // Entrance Foyer & Central Grand Corridor use glowing 3D Fireflies (Jugnu) instead.
  const positions = useMemo(() => createOuterChamberDustPositions(), [])

  const geometry = useMemo(() => {
    const geom = new BufferGeometry()
    geom.setAttribute('position', new Float32BufferAttribute(positions, 3))
    return geom
  }, [positions])

  // Gentle vertical drift only (no global Y-rotation so outer dust can never sweep into Foyer/Corridor)
  useFrame(({ clock }) => {
    if (pointsRef.current) {
      const t = clock.getElapsedTime()
      pointsRef.current.position.y = Math.sin(t * 0.3) * 0.08
    }
  })

  return (
    <>
      {/* Volumetric Distance Fog - set back so rooms, walls and doors are 100% visible */}
      <fog attach="fog" args={['#0e1017', 28, 80]} />

      {/* Outer-Chamber Floating Dust Motes (strictly excluded from Foyer & Grand Corridor) */}
      <points ref={pointsRef} geometry={geometry} name="outer-chamber-dust">
        <pointsMaterial
          size={0.035}
          color="#fef08a"
          transparent
          opacity={0.35}
          depthWrite={false}
        />
      </points>

      {/* Glowing 3D Fireflies (Jugnu) for Entrance Foyer & Central Grand Corridor */}
      <Fireflies />
    </>
  )
}
