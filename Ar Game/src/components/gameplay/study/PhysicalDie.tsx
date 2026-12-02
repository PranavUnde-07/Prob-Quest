import { useRef, useState, forwardRef, useImperativeHandle } from 'react'
import { Vector3, Quaternion, Euler } from 'three'
import { useFrame } from '@react-three/fiber'
import { RigidBody, CuboidCollider, RapierRigidBody } from '@react-three/rapier'
import { soundManager } from '../../../audio/soundManager'
import { useGameStore } from '../../../stores/gameStore'

export interface PhysicalDieHandle {
  roll: () => void
  resetToTray: () => void
  isRolling: boolean
  settledValue: number
}

interface PhysicalDieProps {
  position?: [number, number, number]
  onRollComplete?: (value: number) => void
  onRollStart?: () => void
}

// Arrangement: Opposite faces sum to 7
// Face 1 (+Y) <-> Face 6 (-Y)
// Face 2 (+Z) <-> Face 5 (-Z)
// Face 3 (+X) <-> Face 4 (-X)
const DIE_FACES: { face: number; normal: Vector3 }[] = [
  { face: 1, normal: new Vector3(0, 1, 0) },
  { face: 6, normal: new Vector3(0, -1, 0) },
  { face: 2, normal: new Vector3(0, 0, 1) },
  { face: 5, normal: new Vector3(0, 0, -1) },
  { face: 3, normal: new Vector3(1, 0, 0) },
  { face: 4, normal: new Vector3(-1, 0, 0) },
]

// Quaternions to set a specific face facing directly UP (+Y)
function getFaceQuaternion(face: number): Quaternion {
  const q = new Quaternion()
  switch (face) {
    case 1:
      return q.identity()
    case 6:
      return q.setFromAxisAngle(new Vector3(1, 0, 0), Math.PI)
    case 2:
      return q.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
    case 5:
      return q.setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)
    case 3:
      // +X rotates to +Y by +90 deg around Z
      return q.setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2)
    case 4:
      // -X rotates to +Y by -90 deg around Z
      return q.setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2)
    default:
      return q.identity()
  }
}

// Detect which face normal has the largest positive dot product with world UP (0, 1, 0)
export function getUpwardFace(quaternion: Quaternion): number {
  let bestFace = 1
  let maxDot = -Infinity
  const worldNormal = new Vector3()

  for (const { face, normal } of DIE_FACES) {
    worldNormal.copy(normal).applyQuaternion(quaternion)
    if (worldNormal.y > maxDot) {
      maxDot = worldNormal.y
      bestFace = face
    }
  }
  return bestFace
}

const _TRAY_ORIGIN = new Vector3(-8.8, 0.875, 3.5)

export const PhysicalDie = forwardRef<PhysicalDieHandle, PhysicalDieProps>(function PhysicalDie(
  {
    position = [0, 0.065, 0],
    onRollComplete,
    onRollStart,
  },
  ref
) {
  const rigidBodyRef = useRef<RapierRigidBody>(null)
  const initialWorldPosRef = useRef<Vector3 | null>(null)

  const [settledValue, setSettledValue] = useState<number>(3)
  const [isRolling, setIsRolling] = useState(false)

  const rollStartTimeRef = useRef(0)
  const settleFramesRef = useRef(0)
  const isRollingRef = useRef(false)
  const settledValueRef = useRef(3)

  isRollingRef.current = isRolling
  settledValueRef.current = settledValue

  const size = 0.072
  const half = size / 2
  const pipR = 0.0065

  const roll = () => {
    if (isRollingRef.current || !rigidBodyRef.current) {
      console.log('[PhysicalDie] Roll rejected: already rolling or rigidBody unready')
      return
    }

    console.log('[PhysicalDie] Starting dynamic physics roll...')
    setIsRolling(true)
    isRollingRef.current = true
    settleFramesRef.current = 0
    rollStartTimeRef.current = performance.now()

    const rb = rigidBodyRef.current
    rb.wakeUp()

    // Reset velocities and place slightly above tray using world coordinates
    const origin = new Vector3(-8.8, 0.875, 3.5)
    rb.setTranslation(
      {
        x: origin.x + (Math.random() - 0.5) * 0.04,
        y: origin.y + 0.06,
        z: origin.z + (Math.random() - 0.5) * 0.04,
      },
      true
    )
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
    rb.setAngvel({ x: 0, y: 0, z: 0 }, true)

    // Give random initial 3D orientation so rolls start in varied attitudes
    const randomQuat = new Quaternion().setFromEuler(
      new Euler(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2
      )
    )
    rb.setRotation({ x: randomQuat.x, y: randomQuat.y, z: randomQuat.z, w: randomQuat.w }, true)

    // Apply upward bounce impulse and lateral scatter
    const upImpulse = 0.022 + Math.random() * 0.012
    const xImpulse = (Math.random() - 0.5) * 0.016
    const zImpulse = (Math.random() - 0.5) * 0.016
    rb.applyImpulse({ x: xImpulse, y: upImpulse, z: zImpulse }, true)

    // Apply high-energy 3D angular torque impulse for realistic tumbling
    const torqueScale = 0.0032
    const torqueX = (Math.random() - 0.5) * torqueScale * (Math.random() > 0.5 ? 1 : -1)
    const torqueY = (Math.random() - 0.5) * torqueScale * 1.2
    const torqueZ = (Math.random() - 0.5) * torqueScale * (Math.random() > 0.5 ? 1 : -1)
    rb.applyTorqueImpulse({ x: torqueX, y: torqueY, z: torqueZ }, true)

    soundManager.playDiceRoll()
    onRollStart?.()
  }

  const resetToTray = () => {
    setIsRolling(false)
    isRollingRef.current = false
    setSettledValue(1)
    settledValueRef.current = 1

    if (rigidBodyRef.current) {
      rigidBodyRef.current.wakeUp()
      const origin = initialWorldPosRef.current || new Vector3(-8.8, 0.875, 3.5)
      rigidBodyRef.current.setTranslation({ x: origin.x, y: origin.y, z: origin.z }, true)
      rigidBodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true)
      rigidBodyRef.current.setAngvel({ x: 0, y: 0, z: 0 }, true)
      const q = getFaceQuaternion(1)
      rigidBodyRef.current.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true)
    }
  }

  useImperativeHandle(ref, () => ({
    roll,
    resetToTray,
    isRolling: isRollingRef.current,
    settledValue: settledValueRef.current,
  }))

  // Monitor physics state each frame to detect natural settling
  useFrame(() => {
    if (useGameStore.getState().activeRoom !== 'study' || !rigidBodyRef.current || !isRollingRef.current) return

    const elapsed = (performance.now() - rollStartTimeRef.current) / 1000
    const rb = rigidBodyRef.current
    const trans = rb.translation()
    const origin = _TRAY_ORIGIN

    // Safety containment check: if die somehow breached tray boundaries, respawn in tray
    const distFromOrigin = Math.hypot(trans.x - origin.x, trans.z - origin.z)
    if (trans.y < origin.y - 0.15 || distFromOrigin > 0.40) {
      console.warn('[PhysicalDie] Die escaped containment. Respawning inside tray.')
      rb.setTranslation({ x: origin.x, y: origin.y + 0.06, z: origin.z }, true)
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
    }

    // Don't settle in the first 0.6 seconds while airborne or in initial violent bounce
    if (elapsed < 0.6) return

    const linvel = rb.linvel()
    const angvel = rb.angvel()
    const linSpeed = Math.hypot(linvel.x, linvel.y, linvel.z)
    const angSpeed = Math.hypot(angvel.x, angvel.y, angvel.z)

    // Check for resting velocity (linear < 0.05 m/s, angular < 0.12 rad/s)
    if (linSpeed < 0.05 && angSpeed < 0.12) {
      settleFramesRef.current += 1
    } else {
      settleFramesRef.current = 0
    }

    // Settled if stationary for 8 consecutive frames (~130ms) OR reached 2.8s maximum timeout
    if (settleFramesRef.current >= 8 || elapsed >= 2.8) {
      setIsRolling(false)
      isRollingRef.current = false

      const rot = rb.rotation()
      const quat = new Quaternion(rot.x, rot.y, rot.z, rot.w)
      const detectedFace = getUpwardFace(quat)

      setSettledValue(detectedFace)
      settledValueRef.current = detectedFace

      console.log(
        `[PhysicalDie] ✓ Settled on face: [${detectedFace}] (speed: ${linSpeed.toFixed(3)}, elapsed: ${elapsed.toFixed(2)}s)`
      )

      onRollComplete?.(detectedFace)
    }
  })

  // Initial face orientation setup on mount
  const initialQuat = getFaceQuaternion(3)

  return (
    <RigidBody
      ref={rigidBodyRef}
      position={position}
      rotation={[0, 0, 0]}
      type="dynamic"
      colliders={false}
      ccd={true}
      mass={0.045}
      restitution={0.32}
      friction={0.65}
      linearDamping={0.4}
      angularDamping={0.4}
    >
      {/* Precision Cuboid Collider for the Die Cube */}
      <CuboidCollider
        args={[half, half, half]}
        restitution={0.32}
        friction={0.65}
      />

      {/* Visual Die Group (initially aligned to show Face 3 upward) */}
      <group quaternion={[initialQuat.x, initialQuat.y, initialQuat.z, initialQuat.w]}>
        {/* Ivory Bone Die Cube Body */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[size, size, size]} />
          <meshStandardMaterial
            color="#f6f0e6"
            roughness={0.25}
            metalness={0.04}
          />
        </mesh>

        {/* --- RECESSED PIP INLAYS (Standard sum-to-7 arrangement) --- */}

        {/* Face 1 (+Y): Single Crimson Center Pip */}
        <mesh position={[0, half + 0.001, 0]}>
          <cylinderGeometry args={[pipR * 1.3, pipR * 1.3, 0.002, 16]} />
          <meshBasicMaterial color="#b91c1c" polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
        </mesh>

        {/* Face 6 (-Y): 6 Pips (2 columns of 3) */}
        {[-0.018, 0.018].map((x, xi) =>
          [-0.02, 0, 0.02].map((z, zi) => (
            <mesh key={`f6-${xi}-${zi}`} position={[x, -(half + 0.001), z]}>
              <cylinderGeometry args={[pipR, pipR, 0.002, 12]} />
              <meshBasicMaterial color="#111827" polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
            </mesh>
          ))
        )}

        {/* Face 2 (+Z): 2 Diagonal Pips */}
        <mesh position={[-0.018, 0.018, half + 0.001]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[pipR, pipR, 0.002, 12]} />
          <meshBasicMaterial color="#111827" polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
        </mesh>
        <mesh position={[0.018, -0.018, half + 0.001]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[pipR, pipR, 0.002, 12]} />
          <meshBasicMaterial color="#111827" polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
        </mesh>

        {/* Face 5 (-Z): 5 Pips (Quincunx) */}
        <mesh position={[0, 0, -(half + 0.001)]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[pipR, pipR, 0.002, 12]} />
          <meshBasicMaterial color="#111827" polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
        </mesh>
        {[-0.018, 0.018].map((x, xi) =>
          [-0.018, 0.018].map((y, yi) => (
            <mesh key={`f5-${xi}-${yi}`} position={[x, y, -(half + 0.001)]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[pipR, pipR, 0.002, 12]} />
              <meshBasicMaterial color="#111827" polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
            </mesh>
          ))
        )}

        {/* Face 3 (+X): 3 Diagonal Pips (Opposite to Face 4, 3+4=7) */}
        {[-0.02, 0, 0.02].map((y, yi) => (
          <mesh key={`f3-${yi}`} position={[half + 0.001, y, y]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[pipR, pipR, 0.002, 12]} />
            <meshBasicMaterial color="#111827" polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
          </mesh>
        ))}

        {/* Face 4 (-X): 4 Square Pips (Opposite to Face 3, 4+3=7) */}
        {[-0.018, 0.018].map((y, yi) =>
          [-0.018, 0.018].map((z, zi) => (
            <mesh key={`f4-${yi}-${zi}`} position={[-(half + 0.001), y, z]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[pipR, pipR, 0.002, 12]} />
              <meshBasicMaterial color="#111827" polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
            </mesh>
          ))
        )}
      </group>
    </RigidBody>
  )
})
