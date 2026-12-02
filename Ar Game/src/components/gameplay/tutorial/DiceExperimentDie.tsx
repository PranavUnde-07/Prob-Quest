import { useRef, useEffect } from 'react'
import { Group, Vector3, Quaternion, Euler } from 'three'
import { useFrame } from '@react-three/fiber'

export interface DiceExperimentDieProps {
  /** Target face (1..6) shown upward when idle or after roll settles */
  targetFace: number
  /** Monotonically incrementing roll counter that triggers a fresh 3D roll animation */
  rollTriggerId: number
  /** Whether the die is currently animating a guided trial roll */
  isRolling: boolean
  /** Callback fired exactly once when the physical roll animation finishes settling */
  onRollSettled: (settledFace: number) => void
}

const AXIS_X = new Vector3(1, 0, 0)
const AXIS_Z = new Vector3(0, 0, 1)

/**
 * Quaternion placing the requested die face (1..6) cleanly upward (+Y).
 * Standard opposite-faces-sum-to-7 arrangement:
 * 1 (+Y) <-> 6 (-Y), 2 (+Z) <-> 5 (-Z), 3 (+X) <-> 4 (-X).
 */
export function getTutorialDieFaceQuaternion(face: number): Quaternion {
  const q = new Quaternion()
  switch (face) {
    case 1:
      return q.identity()
    case 6:
      return q.setFromAxisAngle(AXIS_X, Math.PI)
    case 2:
      return q.setFromAxisAngle(AXIS_X, -Math.PI / 2)
    case 5:
      return q.setFromAxisAngle(AXIS_X, Math.PI / 2)
    case 3:
      return q.setFromAxisAngle(AXIS_Z, Math.PI / 2)
    case 4:
      return q.setFromAxisAngle(AXIS_Z, -Math.PI / 2)
    default:
      return q.identity()
  }
}

const ROLL_DURATION = 0.68 // seconds: crisp, tactile tumble + bounce + settle

/**
 * Physical 3D ivory six-sided die with recessed pips on all 6 faces inside
 * a Victorian dark-wood & green-baize tray.
 * - Imperative useFrame animation (zero React re-renders during motion).
 * - Smoothly rotates to inspect faces 1..6 in Stage 1.
 * - Executes a believable parabolic arc, tumble, double bounce, and quaternion
 *   settle in Stage 3, firing onRollSettled exactly once upon completion.
 */
export function DiceExperimentDie({
  targetFace,
  rollTriggerId,
  isRolling,
  onRollSettled,
}: DiceExperimentDieProps) {
  const dieGroupRef = useRef<Group>(null)
  const onRollSettledRef = useRef(onRollSettled)

  const animActiveRef = useRef(false)
  const animElapsedRef = useRef(0)
  const activeRollFaceRef = useRef(targetFace)
  const lastHandledTriggerRef = useRef(rollTriggerId)

  const targetQuatRef = useRef(getTutorialDieFaceQuaternion(targetFace))
  const tumbleEulerRef = useRef(new Euler())
  const tumbleQuatRef = useRef(new Quaternion())
  const spinSpeedRef = useRef({ x: 14, y: 11, z: 13 })
  const landingOffsetRef = useRef({ x: 0, z: 0 })

  useEffect(() => {
    onRollSettledRef.current = onRollSettled
  }, [onRollSettled])

  // Update target inspection orientation whenever targetFace changes while idle
  useEffect(() => {
    targetQuatRef.current.copy(getTutorialDieFaceQuaternion(targetFace))
  }, [targetFace])

  // Start roll animation whenever rollTriggerId increments
  useEffect(() => {
    if (rollTriggerId > lastHandledTriggerRef.current && isRolling) {
      lastHandledTriggerRef.current = rollTriggerId
      animActiveRef.current = true
      animElapsedRef.current = 0
      activeRollFaceRef.current = targetFace
      targetQuatRef.current.copy(getTutorialDieFaceQuaternion(targetFace))

      // Deterministic-bounded organic tumble velocity & slight tray landing offset
      const dirX = Math.random() > 0.5 ? 1 : -1
      const dirZ = Math.random() > 0.5 ? 1 : -1
      spinSpeedRef.current = {
        x: dirX * (13 + Math.random() * 5),
        y: (Math.random() - 0.5) * 10,
        z: dirZ * (12 + Math.random() * 5),
      }
      landingOffsetRef.current = {
        x: (Math.random() - 0.5) * 0.08,
        z: (Math.random() - 0.5) * 0.06,
      }
    }
  }, [rollTriggerId, isRolling, targetFace])

  const size = 0.076
  const half = size / 2
  const pipR = 0.0068
  const restY = 0.041 + half

  useFrame((_, delta) => {
    const group = dieGroupRef.current
    if (!group) return
    const dt = Math.min(delta, 0.05)

    if (animActiveRef.current) {
      animElapsedRef.current += dt
      const p = Math.min(1, animElapsedRef.current / ROLL_DURATION)

      // Vertical arc with two damped bounces inside the green baize tray
      let arcY = 0
      if (p < 0.55) {
        const u = p / 0.55
        arcY = Math.sin(u * Math.PI) * 0.145
      } else if (p < 0.82) {
        const u = (p - 0.55) / 0.27
        arcY = Math.sin(u * Math.PI) * 0.042
      } else {
        const u = (p - 0.82) / 0.18
        arcY = Math.sin(u * Math.PI) * 0.011
      }

      // Smooth horizontal slide from throw apex to tray rest spot
      const slideEase = 1 - Math.pow(1 - p, 3)
      group.position.set(
        landingOffsetRef.current.x * slideEase,
        restY + arcY,
        landingOffsetRef.current.z * slideEase
      )

      // Tumble rapidly during first 60%, then smoothly slerp into exact target face
      if (p < 0.62) {
        const t = animElapsedRef.current
        tumbleEulerRef.current.set(
          t * spinSpeedRef.current.x,
          t * spinSpeedRef.current.y,
          t * spinSpeedRef.current.z
        )
        tumbleQuatRef.current.setFromEuler(tumbleEulerRef.current)
        group.quaternion.copy(tumbleQuatRef.current)
      } else {
        const settleU = (p - 0.62) / 0.38
        const slerpFactor = Math.min(1, dt * (10 + settleU * 18))
        group.quaternion.slerp(targetQuatRef.current, slerpFactor)
      }

      if (p >= 1) {
        animActiveRef.current = false
        group.position.set(landingOffsetRef.current.x, restY, landingOffsetRef.current.z)
        group.quaternion.copy(targetQuatRef.current)
        onRollSettledRef.current(activeRollFaceRef.current)
      }
      return
    }

    // Idle / Stage 1 inspection: smoothly rotate toward inspected targetFace
    group.position.y += (restY - group.position.y) * Math.min(1, dt * 10)
    group.quaternion.slerp(targetQuatRef.current, Math.min(1, dt * 9))
  })

  return (
    <group>
      {/* Victorian Wooden Dice Tray with Raised Rim & Green Baize Felt */}
      <mesh position={[0, 0.02, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.46, 0.04, 0.42]} />
        <meshStandardMaterial color="#2b170e" roughness={0.68} />
      </mesh>
      {/* Raised Wooden Rim Borders */}
      <mesh position={[0, 0.045, -0.195]} castShadow>
        <boxGeometry args={[0.46, 0.025, 0.03]} />
        <meshStandardMaterial color="#3b2013" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.045, 0.195]} castShadow>
        <boxGeometry args={[0.46, 0.025, 0.03]} />
        <meshStandardMaterial color="#3b2013" roughness={0.62} />
      </mesh>
      <mesh position={[-0.215, 0.045, 0]} castShadow>
        <boxGeometry args={[0.03, 0.025, 0.36]} />
        <meshStandardMaterial color="#3b2013" roughness={0.62} />
      </mesh>
      <mesh position={[0.215, 0.045, 0]} castShadow>
        <boxGeometry args={[0.03, 0.025, 0.36]} />
        <meshStandardMaterial color="#3b2013" roughness={0.62} />
      </mesh>
      {/* Brass Tray Corner Brackets */}
      {[
        [-0.218, 0.048, -0.198],
        [0.218, 0.048, -0.198],
        [-0.218, 0.048, 0.198],
        [0.218, 0.048, 0.198],
      ].map(([cx, cy, cz], i) => (
        <mesh key={i} position={[cx, cy, cz]}>
          <boxGeometry args={[0.034, 0.03, 0.034]} />
          <meshStandardMaterial color="#b38d3e" metalness={0.84} roughness={0.3} />
        </mesh>
      ))}
      {/* Green Baize Felt Surface */}
      <mesh position={[0, 0.041, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.4, 0.36]} />
        <meshStandardMaterial color="#064e3b" roughness={0.92} />
      </mesh>

      {/* Physical 3D Pipped Ivory Die */}
      <group ref={dieGroupRef} position={[0, restY, 0]} name="tutorial-experiment-die">
        <mesh castShadow receiveShadow>
          <boxGeometry args={[size, size, size]} />
          <meshStandardMaterial color="#f6f0e6" roughness={0.26} metalness={0.04} />
        </mesh>

        {/* Face 1 (+Y): Single Crimson Center Pip */}
        <mesh position={[0, half + 0.001, 0]}>
          <cylinderGeometry args={[pipR * 1.35, pipR * 1.35, 0.002, 14]} />
          <meshBasicMaterial color="#b91c1c" />
        </mesh>

        {/* Face 6 (-Y): 6 Pips (2 columns of 3) */}
        {[-0.019, 0.019].map((x, xi) =>
          [-0.021, 0, 0.021].map((z, zi) => (
            <mesh key={`f6-${xi}-${zi}`} position={[x, -(half + 0.001), z]}>
              <cylinderGeometry args={[pipR, pipR, 0.002, 10]} />
              <meshBasicMaterial color="#111827" />
            </mesh>
          ))
        )}

        {/* Face 2 (+Z): 2 Diagonal Pips */}
        <mesh position={[-0.019, 0.019, half + 0.001]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[pipR, pipR, 0.002, 10]} />
          <meshBasicMaterial color="#111827" />
        </mesh>
        <mesh position={[0.019, -0.019, half + 0.001]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[pipR, pipR, 0.002, 10]} />
          <meshBasicMaterial color="#111827" />
        </mesh>

        {/* Face 5 (-Z): 5 Pips (Quincunx) */}
        <mesh position={[0, 0, -(half + 0.001)]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[pipR, pipR, 0.002, 10]} />
          <meshBasicMaterial color="#111827" />
        </mesh>
        {[-0.019, 0.019].map((x, xi) =>
          [-0.019, 0.019].map((y, yi) => (
            <mesh key={`f5-${xi}-${yi}`} position={[x, y, -(half + 0.001)]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[pipR, pipR, 0.002, 10]} />
              <meshBasicMaterial color="#111827" />
            </mesh>
          ))
        )}

        {/* Face 3 (+X): 3 Diagonal Pips */}
        {[-0.021, 0, 0.021].map((y, yi) => (
          <mesh key={`f3-${yi}`} position={[half + 0.001, y, y]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[pipR, pipR, 0.002, 10]} />
            <meshBasicMaterial color="#111827" />
          </mesh>
        ))}

        {/* Face 4 (-X): 4 Square Pips */}
        {[-0.019, 0.019].map((y, yi) =>
          [-0.019, 0.019].map((z, zi) => (
            <mesh key={`f4-${yi}-${zi}`} position={[-(half + 0.001), y, z]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[pipR, pipR, 0.002, 10]} />
              <meshBasicMaterial color="#111827" />
            </mesh>
          ))
        )}
      </group>
    </group>
  )
}
