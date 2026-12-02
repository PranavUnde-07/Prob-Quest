import { useRef, useEffect, useMemo } from 'react'
import {
  Group,
  Vector3,
  MathUtils,
  PointLight,
  MeshStandardMaterial,
  MeshBasicMaterial,
} from 'three'
import { useFrame } from '@react-three/fiber'
import { soundManager } from '../../../audio/soundManager'
import { useGameStore } from '../../../stores/gameStore'

export type RewardRoomId = 'study' | 'parlor' | 'dining' | 'lab' | 'bedroom'

export interface GoldenKeyRewardProps {
  roomId: RewardRoomId
  active: boolean
  spawnPosition: [number, number, number]
  targetPosition: [number, number, number]
  waypoint?: [number, number, number]
  onUnlock?: () => void
  onComplete?: () => void
  isSilent?: boolean
  durationScale?: number
}

type AnimationPhase = 'idle' | 'manifesting' | 'reward' | 'journey' | 'unlocking' | 'completed'

interface KeyMaterialBundle {
  brass: MeshStandardMaterial
  darkBrass: MeshStandardMaterial
  halo: MeshBasicMaterial
}

function createKeyMaterials(): KeyMaterialBundle {
  return {
    brass: new MeshStandardMaterial({
      color: '#c99738',
      metalness: 0.88,
      roughness: 0.3,
      emissive: '#78350f',
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 1,
    }),
    darkBrass: new MeshStandardMaterial({
      color: '#926a1b',
      metalness: 0.85,
      roughness: 0.38,
      emissive: '#451a03',
      emissiveIntensity: 0.15,
      transparent: true,
      opacity: 1,
    }),
    halo: new MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.25,
    }),
  }
}

export interface GoldenKeyMeshProps {
  scale?: number
  opacity?: number
  flashIntensity?: number
  brassMaterial?: MeshStandardMaterial
  darkBrassMaterial?: MeshStandardMaterial
  haloMaterial?: MeshBasicMaterial
}

/**
 * Physically modelled antique golden key 3D mesh.
 * Features:
 * - Antique brass / aged-gold shaft with decorative turned collars
 * - Ornate Victorian openwork bow with inner filigree tracery and finial tip
 * - Mechanical notched bit with authentic ward cuts
 * - Restrained warm metallic golden response and subtle emissive accents
 */
export function GoldenKeyMesh({
  scale = 1,
  opacity = 1,
  flashIntensity = 0,
  brassMaterial: externalBrassMaterial,
  darkBrassMaterial: externalDarkBrassMaterial,
  haloMaterial: externalHaloMaterial,
}: GoldenKeyMeshProps) {
  const ownMaterials = useMemo(() => {
    if (externalBrassMaterial && externalDarkBrassMaterial && externalHaloMaterial) {
      return null
    }
    return createKeyMaterials()
  }, [externalBrassMaterial, externalDarkBrassMaterial, externalHaloMaterial])

  const ownMaterialsRef = useRef<KeyMaterialBundle | null>(null)

  useEffect(() => {
    ownMaterialsRef.current = ownMaterials
    return () => {
      if (ownMaterials) {
        ownMaterials.brass.dispose()
        ownMaterials.darkBrass.dispose()
        ownMaterials.halo.dispose()
      }
      ownMaterialsRef.current = null
    }
  }, [ownMaterials])

  // Sync standalone prop updates imperatively without recreating materials
  useEffect(() => {
    const bundle = ownMaterialsRef.current
    if (!bundle) return
    const clampedOpacity = Math.max(0, Math.min(1, opacity))
    bundle.brass.opacity = clampedOpacity
    bundle.brass.emissiveIntensity = 0.22 + flashIntensity * 0.5
    bundle.darkBrass.opacity = clampedOpacity
    bundle.halo.opacity = Math.min(0.25, clampedOpacity * 0.25 + flashIntensity * 0.3)
  }, [opacity, flashIntensity])

  const brassMat = externalBrassMaterial ?? ownMaterials!.brass
  const darkBrassMat = externalDarkBrassMaterial ?? ownMaterials!.darkBrass
  const haloMat = externalHaloMaterial ?? ownMaterials!.halo

  return (
    <group scale={scale}>
      {/* 1. Main Central Shaft */}
      <mesh position={[0, 0, 0]} castShadow material={brassMat}>
        <cylinderGeometry args={[0.012, 0.012, 0.32, 16]} />
      </mesh>

      {/* Decorative turned collars along shaft */}
      <mesh position={[0, 0.12, 0]} castShadow material={darkBrassMat}>
        <torusGeometry args={[0.018, 0.005, 12, 24]} />
      </mesh>
      <mesh position={[0, 0.04, 0]} castShadow material={darkBrassMat}>
        <torusGeometry args={[0.016, 0.004, 12, 24]} />
      </mesh>
      <mesh position={[0, -0.09, 0]} castShadow material={darkBrassMat}>
        <torusGeometry args={[0.018, 0.005, 12, 24]} />
      </mesh>

      {/* 2. Ornate Antique Bow (Top Handle) */}
      <group position={[0, 0.19, 0]}>
        {/* Outer Primary Torus Ring */}
        <mesh castShadow material={brassMat}>
          <torusGeometry args={[0.065, 0.012, 16, 32]} />
        </mesh>

        {/* Inner Victorian Filigree Quaterfoil Ring */}
        <mesh position={[0, 0, 0]} material={darkBrassMat}>
          <torusGeometry args={[0.03, 0.007, 12, 24]} />
        </mesh>

        {/* Filigree Crossbars */}
        <mesh position={[0, 0, 0]} material={darkBrassMat}>
          <boxGeometry args={[0.008, 0.055, 0.008]} />
        </mesh>
        <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={darkBrassMat}>
          <boxGeometry args={[0.008, 0.055, 0.008]} />
        </mesh>

        {/* Top Finial / Crown Tip */}
        <mesh position={[0, 0.076, 0]} castShadow material={brassMat}>
          <coneGeometry args={[0.015, 0.032, 8]} />
        </mesh>
        {/* Tiny Crown Ring */}
        <mesh position={[0, 0.066, 0]} material={darkBrassMat}>
          <torusGeometry args={[0.014, 0.004, 8, 16]} />
        </mesh>
      </group>

      {/* 3. Mechanical Bit & Teeth (Bottom of Key) */}
      <group position={[0.032, -0.11, 0]}>
        {/* Main Bit Flag */}
        <mesh position={[0, 0, 0]} castShadow material={brassMat}>
          <boxGeometry args={[0.058, 0.075, 0.014]} />
        </mesh>

        {/* Notched Teeth and Mechanical Cuts */}
        {/* Center cutout */}
        <mesh position={[0.012, -0.005, 0]} material={darkBrassMat}>
          <boxGeometry args={[0.038, 0.016, 0.016]} />
        </mesh>
        {/* Lower stepped tooth */}
        <mesh position={[-0.005, -0.045, 0]} material={brassMat}>
          <boxGeometry args={[0.045, 0.018, 0.014]} />
        </mesh>
        {/* Extended ward notch */}
        <mesh position={[0.02, 0.025, 0]} material={darkBrassMat}>
          <boxGeometry args={[0.022, 0.014, 0.015]} />
        </mesh>
      </group>

      {/* 4. Subtle Ambient Shimmer Halo */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} material={haloMat}>
        <ringGeometry args={[0.08, 0.15, 24]} />
      </mesh>
    </group>
  )
}

/**
 * Reusable Golden Key Reward Animation Component for all five rooms.
 * Sequences 4 distinct phases:
 * Phase A — Manifestation (Materializes near completed apparatus with golden shimmer)
 * Phase B — Reward Moment (Floats smoothly in comfortable player view)
 * Phase C — Journey to Lock (Arcs smoothly along curved trajectory towards designated target)
 * Phase D — Unlock Confirmation (Inserts into lock, turns 90°, unlocks progression)
 *
 * Performance architecture for smooth WebXR rendering (zero main-thread stalls):
 * - Outer group, pointLight, and GoldenKeyMesh remain permanently mounted so Three.js
 *   never changes NUM_POINT_LIGHTS or triggers full-scene GLSL shader recompilation.
 * - All per-frame transforms, opacity, emissive flash, and light intensity are mutated
 *   imperatively on Three.js refs/materials inside useFrame with zero React re-renders.
 */
export function GoldenKeyReward({
  roomId,
  active,
  spawnPosition,
  targetPosition,
  waypoint,
  onUnlock,
  onComplete,
  isSilent = false,
  durationScale,
}: GoldenKeyRewardProps) {
  const audioMuted = useGameStore((state) => state.audioMuted)

  const groupRef = useRef<Group>(null)
  const meshContainerRef = useRef<Group>(null)
  const pointLightRef = useRef<PointLight>(null)

  // Latest callback/setting refs synced in useEffect so useFrame never uses stale closures
  const onUnlockRef = useRef(onUnlock)
  const onCompleteRef = useRef(onComplete)
  const audioMutedRef = useRef(audioMuted)
  const isSilentRef = useRef(isSilent)

  useEffect(() => {
    onUnlockRef.current = onUnlock
    onCompleteRef.current = onComplete
    audioMutedRef.current = audioMuted
    isSilentRef.current = isSilent
  }, [onUnlock, onComplete, audioMuted, isSilent])

  // Refs to prevent duplicate callbacks & handle unmount / reset cleanly
  const phaseRef = useRef<AnimationPhase>('idle')
  const elapsedRef = useRef(0)
  const isMountedRef = useRef(true)
  const hasPlayedShimmerAudio = useRef(false)
  const hasPlayedUnlockAudio = useRef(false)
  const hasTriggeredUnlock = useRef(false)
  const hasTriggeredComplete = useRef(false)

  // Shared memoized materials (transparent stays permanently true to avoid shader recompilation)
  const materials = useMemo(() => createKeyMaterials(), [])
  const materialsRef = useRef<KeyMaterialBundle | null>(null)

  useEffect(() => {
    materialsRef.current = materials
    return () => {
      materials.brass.dispose()
      materials.darkBrass.dispose()
      materials.halo.dispose()
      materialsRef.current = null
    }
  }, [materials])

  // Scaled duration: Room 5 uses a tighter ~1.95s schedule to synchronize with the vault door sequence
  const scaleFactor = durationScale ?? (roomId === 'bedroom' ? 0.65 : 1.0)
  const durationA = 0.6 * scaleFactor
  const durationB = 0.7 * scaleFactor
  const durationC = 1.1 * scaleFactor
  const durationD = 0.6 * scaleFactor

  const spawnX = spawnPosition[0]
  const spawnY = spawnPosition[1]
  const spawnZ = spawnPosition[2]
  const targetX = targetPosition[0]
  const targetY = targetPosition[1]
  const targetZ = targetPosition[2]
  const wayX = waypoint?.[0]
  const wayY = waypoint?.[1]
  const wayZ = waypoint?.[2]

  // Pre-calculated trajectory waypoints (keyed on primitives to avoid array-literal churn)
  const p0 = useMemo(() => new Vector3(spawnX, spawnY + 0.25, spawnZ), [spawnX, spawnY, spawnZ])
  const p1 = useMemo(() => new Vector3(targetX, targetY, targetZ), [targetX, targetY, targetZ])
  const pMid = useMemo(() => {
    // If an intermediate doorway waypoint is specified or determined by room,
    // route the quadratic Bézier curve cleanly through that doorway at u = 0.5:
    // Since B(0.5) = 0.25*p0 + 0.5*pMid + 0.25*p1, we solve for pMid:
    // pMid = 2*pWay - 0.5*(p0 + p1)
    const effectiveWaypoint: [number, number, number] | undefined =
      wayX !== undefined && wayY !== undefined && wayZ !== undefined
        ? [wayX, wayY, wayZ]
        : roomId === 'parlor'
        ? [2.0, 1.45, 3.5]
        : roomId === 'lab'
        ? [2.0, 1.45, -4.0]
        : undefined

    if (effectiveWaypoint) {
      return new Vector3(
        2 * effectiveWaypoint[0] - 0.5 * (p0.x + p1.x),
        2 * effectiveWaypoint[1] - 0.5 * (p0.y + p1.y),
        2 * effectiveWaypoint[2] - 0.5 * (p0.z + p1.z)
      )
    }

    // Default arc upwards to clear obstacles, furniture, and table geometry
    const mid = new Vector3().addVectors(p0, p1).multiplyScalar(0.5)
    mid.y += roomId === 'bedroom' ? 0.25 : 0.65
    return mid
  }, [p0, p1, wayX, wayY, wayZ, roomId])

  // Track mount status across full component lifetime
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  // Start or reset imperatively when active toggles
  useEffect(() => {
    const bundle = materialsRef.current
    if (!active) {
      phaseRef.current = 'idle'
      elapsedRef.current = 0
      hasPlayedShimmerAudio.current = false
      hasPlayedUnlockAudio.current = false
      hasTriggeredUnlock.current = false
      hasTriggeredComplete.current = false

      if (groupRef.current) {
        groupRef.current.name = 'golden-key-idle'
        groupRef.current.position.set(spawnX, spawnY, spawnZ)
        groupRef.current.rotation.set(0, 0, 0)
        groupRef.current.userData = { phase: 'idle', elapsed: 0, roomId }
      }
      if (meshContainerRef.current) {
        meshContainerRef.current.visible = false
        meshContainerRef.current.scale.setScalar(0.001)
      }
      if (pointLightRef.current) {
        pointLightRef.current.intensity = 0
      }
      if (bundle) {
        bundle.brass.opacity = 1
        bundle.brass.emissiveIntensity = 0.22
        bundle.darkBrass.opacity = 1
        bundle.halo.opacity = 0.25
      }
    } else if (phaseRef.current === 'idle') {
      phaseRef.current = 'manifesting'
      elapsedRef.current = 0

      if (groupRef.current) {
        groupRef.current.name = 'golden-key'
        groupRef.current.position.set(spawnX, spawnY, spawnZ)
        groupRef.current.rotation.set(0, 0, 0)
        groupRef.current.userData = { phase: 'manifesting', elapsed: 0, roomId }
      }
      if (meshContainerRef.current) {
        meshContainerRef.current.visible = true
        meshContainerRef.current.scale.setScalar(0.001)
      }
      if (pointLightRef.current) {
        pointLightRef.current.intensity = 0
      }
      if (bundle) {
        bundle.brass.opacity = 0
        bundle.brass.emissiveIntensity = 0.22
        bundle.darkBrass.opacity = 0
        bundle.halo.opacity = 0
      }
    }
  }, [active, spawnX, spawnY, spawnZ, roomId])

  useFrame((_, delta) => {
    if (!active || phaseRef.current === 'idle' || phaseRef.current === 'completed') return
    if (!groupRef.current || !meshContainerRef.current) return

    elapsedRef.current += Math.min(delta, 0.05)
    const t = elapsedRef.current

    const setKeyVisuals = (scale: number, opacity: number, flash: number) => {
      const clampedScale = Math.max(0.001, scale * 1.3)
      const clampedOpacity = Math.max(0, Math.min(1, opacity))
      meshContainerRef.current!.scale.setScalar(clampedScale)
      const bundle = materialsRef.current
      if (bundle) {
        bundle.brass.opacity = clampedOpacity
        bundle.brass.emissiveIntensity = 0.22 + flash * 0.5
        bundle.darkBrass.opacity = clampedOpacity
        bundle.halo.opacity = Math.min(0.25, clampedOpacity * 0.25 + flash * 0.3)
      }
    }

    // Phase A — Manifestation (0 to durationA)
    if (t < durationA) {
      phaseRef.current = 'manifesting'
      groupRef.current.userData = { phase: 'manifesting', elapsed: t, roomId }

      // Play shimmer audio once at beginning
      if (!hasPlayedShimmerAudio.current) {
        hasPlayedShimmerAudio.current = true
        if (!isSilentRef.current && !audioMutedRef.current) {
          soundManager.playGoldenKeyShimmer()
        }
      }

      const progress = Math.min(1, t / durationA)
      // Ease out cubic scale
      const eased = 1 - Math.pow(1 - progress, 3)
      setKeyVisuals(eased, eased, 0)

      // Rises smoothly from spawnPosition to p0
      groupRef.current.position.set(
        spawnX,
        MathUtils.lerp(spawnY, p0.y, eased),
        spawnZ
      )

      // Gentle manifestation spin
      groupRef.current.rotation.set(0, t * 2.2, 0)

      if (pointLightRef.current) {
        pointLightRef.current.intensity = 1.4 * eased
      }
      return
    }

    // Phase B — Reward Moment (durationA to durationA + durationB)
    const tB = t - durationA
    if (tB < durationB) {
      if (phaseRef.current !== 'reward') {
        phaseRef.current = 'reward'
        setKeyVisuals(1, 1, 0)
      }
      groupRef.current.userData = { phase: 'reward', elapsed: t, roomId }

      // Gentle levitation bobbing at eye level
      const bob = Math.sin(tB * 3.8) * 0.035
      groupRef.current.position.set(p0.x, p0.y + bob, p0.z)

      // Majestic controlled axial spin
      groupRef.current.rotation.set(0.1 * Math.sin(tB * 2), t * 1.8, 0)

      if (pointLightRef.current) {
        pointLightRef.current.intensity = 1.4 + Math.sin(tB * 5) * 0.3
      }
      return
    }

    // Phase C — Journey to the Lock (durationA + durationB to durationA + durationB + durationC)
    const tC = tB - durationB
    if (tC < durationC) {
      if (phaseRef.current !== 'journey') {
        phaseRef.current = 'journey'
        setKeyVisuals(1, 1, 0)
      }
      groupRef.current.userData = { phase: 'journey', elapsed: t, roomId }

      const p = Math.min(1, tC / durationC)
      // Smooth ease-in-out quadratic interpolation
      const u = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2

      // Quadratic Bézier curve: B(u) = (1-u)^2 * p0 + 2(1-u)u * pMid + u^2 * p1
      const invU = 1 - u
      const curX = invU * invU * p0.x + 2 * invU * u * pMid.x + u * u * p1.x
      const curY = invU * invU * p0.y + 2 * invU * u * pMid.y + u * u * p1.y
      const curZ = invU * invU * p0.z + 2 * invU * u * pMid.z + u * u * p1.z
      groupRef.current.position.set(curX, curY, curZ)

      // Calculate tangent for flight orientation: dP/du = 2(1-u)(pMid - p0) + 2u(p1 - pMid)
      const tanX = 2 * invU * (pMid.x - p0.x) + 2 * u * (p1.x - pMid.x)
      const tanZ = 2 * invU * (pMid.z - p0.z) + 2 * u * (p1.z - pMid.z)
      const headingAngle = Math.atan2(tanX, tanZ)

      // Orient forward along flight path while rotating along long axis
      groupRef.current.rotation.set(0, headingAngle, t * 4.0)

      if (pointLightRef.current) {
        pointLightRef.current.intensity = 1.3
      }
      return
    }

    // Phase D — Unlock Confirmation (durationA + durationB + durationC to totalDuration)
    const tD = tC - durationC
    if (tD < durationD) {
      phaseRef.current = 'unlocking'
      groupRef.current.userData = { phase: 'unlocking', elapsed: t, roomId }

      const progressD = Math.min(1, tD / durationD)

      // Sits right at target lock
      groupRef.current.position.copy(p1)

      // Insert and turn 90 degrees
      if (progressD < 0.45) {
        // Insertion forward slide into keyhole
        groupRef.current.rotation.set(0, 0, 0)
        groupRef.current.position.y = p1.y
      } else {
        // Quarter-turn in lock (0 to Math.PI / 2)
        const turnProgress = (progressD - 0.45) / 0.4
        const turnEased = Math.min(1, turnProgress)
        groupRef.current.rotation.set(0, 0, turnEased * (Math.PI / 2))

        // Trigger unlock sound & callback once at turn moment
        if (!hasTriggeredUnlock.current && turnProgress >= 0.2) {
          hasTriggeredUnlock.current = true
          if (!hasPlayedUnlockAudio.current) {
            hasPlayedUnlockAudio.current = true
            if (!isSilentRef.current && !audioMutedRef.current) {
              soundManager.playGoldenKeyUnlock()
            }
          }
          if (onUnlockRef.current && isMountedRef.current) {
            onUnlockRef.current()
          }
        }
      }

      // Restrained golden flash reaction around lock
      let flash = 0
      if (progressD >= 0.45 && progressD <= 0.85) {
        const flashP = (progressD - 0.45) / 0.4
        flash = Math.sin(flashP * Math.PI)
        if (pointLightRef.current) {
          pointLightRef.current.intensity = 1.2 + flash * 2.2
        }
      } else if (pointLightRef.current) {
        pointLightRef.current.intensity = progressD > 0.85 ? 1.2 * (1 - (progressD - 0.85) / 0.15) : 1.2
      }

      // Dissolve out at end of phase D
      const fade = progressD > 0.75 ? Math.max(0, 1 - (progressD - 0.75) / 0.25) : 1
      setKeyVisuals(fade, fade, flash)
      return
    }

    // Finished
    if (!hasTriggeredUnlock.current) {
      hasTriggeredUnlock.current = true
      if (!hasPlayedUnlockAudio.current) {
        hasPlayedUnlockAudio.current = true
        if (!isSilentRef.current && !audioMutedRef.current) {
          soundManager.playGoldenKeyUnlock()
        }
      }
      if (onUnlockRef.current && isMountedRef.current) {
        onUnlockRef.current()
      }
    }

    if (!hasTriggeredComplete.current) {
      hasTriggeredComplete.current = true
      phaseRef.current = 'completed'
      groupRef.current.name = 'golden-key-idle'
      groupRef.current.userData = { phase: 'completed', elapsed: t, roomId }
      meshContainerRef.current.visible = false
      meshContainerRef.current.scale.setScalar(0.001)
      if (pointLightRef.current) {
        pointLightRef.current.intensity = 0
      }
      if (onCompleteRef.current && isMountedRef.current) {
        onCompleteRef.current()
      }
    }
  })

  return (
    <group ref={groupRef} name="golden-key-idle">
      {/* Permanently mounted pointLight (intensity toggled 0 <-> active) so NUM_POINT_LIGHTS never changes */}
      <pointLight
        ref={pointLightRef}
        color="#fbbf24"
        intensity={0}
        distance={2.5}
        decay={2}
      />

      {/* Pre-mounted 3D Antique Golden Key (visibility & scale mutated imperatively in useFrame) */}
      <group ref={meshContainerRef} visible={false} scale={0.001}>
        <GoldenKeyMesh
          brassMaterial={materials.brass}
          darkBrassMaterial={materials.darkBrass}
          haloMaterial={materials.halo}
        />
      </group>
    </group>
  )
}
