import { useRef, Suspense } from 'react'
import { Group } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { soundManager } from '../../../audio/soundManager'
import { useGameStore } from '../../../stores/gameStore'

interface CoinWheelProps {
  position?: [number, number, number]
  targetOutcome: 'HEADS' | 'TAILS' | null
  isSpinning: boolean
  onSpinSettled?: () => void
}

export function CoinWheel({
  position = [-0.32, 0.38, 0],
  targetOutcome,
  isSpinning,
  onSpinSettled,
}: CoinWheelProps) {
  const wheelGroupRef = useRef<Group>(null)

  // Current and target rotational angles in radians around Z
  const currentAngle = useRef(0)
  const targetAngle = useRef(0)
  const isAnimating = useRef(false)
  const animElapsed = useRef(0)
  const animDuration = useRef(1.8)
  const startAngle = useRef(0)
  const lastTickAngle = useRef(0)

  // Listen to spin triggers
  useFrame((_, delta) => {
    if (useGameStore.getState().activeRoom !== 'lab' || (!isSpinning && !isAnimating.current)) return

    if (isSpinning && !isAnimating.current && targetOutcome) {
      isAnimating.current = true
      animElapsed.current = 0
      animDuration.current = 1.8 + Math.random() * 0.2
      startAngle.current = currentAngle.current

      // Calculate final angle:
      // HEADS rests at 0 (mod 2pi) -> center of Heads is at top (12 o'clock)
      // TAILS rests at PI (mod 2pi) -> center of Tails is at top (12 o'clock)
      const outcomeOffset = targetOutcome === 'HEADS' ? 0 : Math.PI
      const extraRevolutions = (4 + Math.floor(Math.random() * 2)) * 2 * Math.PI
      const targetBase = Math.ceil(startAngle.current / (2 * Math.PI)) * 2 * Math.PI
      targetAngle.current = targetBase + extraRevolutions + outcomeOffset
      lastTickAngle.current = startAngle.current
    }

    if (isAnimating.current) {
      animElapsed.current += delta
      const t = Math.min(1, animElapsed.current / animDuration.current)
      // Smooth cubic ease-out for convincing mechanical deceleration
      const easeOut = 1 - Math.pow(1 - t, 3)

      const newAngle = startAngle.current + (targetAngle.current - startAngle.current) * easeOut
      currentAngle.current = newAngle

      if (wheelGroupRef.current) {
        wheelGroupRef.current.rotation.z = -newAngle
      }

      // Audio click on sector crossings (every PI radians)
      if (Math.abs(newAngle - lastTickAngle.current) > Math.PI / 2) {
        soundManager.playWheelSpinClick()
        lastTickAngle.current = newAngle
      }

      if (t >= 1) {
        isAnimating.current = false
        if (onSpinSettled) onSpinSettled()
      }
    }
  })

  const radius = 0.16

  return (
    <group position={position}>
      {/* 1. Heavy Victorian Cast-Iron Wheel Pedestal & Stanchion */}
      <mesh position={[0, -0.22, -0.04]} castShadow receiveShadow>
        <cylinderGeometry args={[0.024, 0.04, 0.32, 12]} />
        <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.38, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.18, 0.04, 0.18]} />
        <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
      </mesh>

      {/* 2. Outer Polished Brass Support Ring */}
      <mesh castShadow position={[0, 0, -0.02]}>
        <torusGeometry args={[radius + 0.015, 0.012, 16, 48]} />
        <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.22} />
      </mesh>

      {/* 3. The Rotating Dual-Sector Coin Wheel */}
      <group ref={wheelGroupRef} position={[0, 0, 0]}>
        {/* Wheel Base Hub Disc */}
        <mesh receiveShadow position={[0, 0, -0.005]}>
          <cylinderGeometry args={[radius, radius, 0.015, 48]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
        </mesh>

        {/* SECTOR 1: HEADS (Gold Alchemical Medallion) - Spans 0 to PI (Top half when rot=0) */}
        <group position={[0, 0, 0.005]}>
          <mesh receiveShadow>
            <circleGeometry args={[radius - 0.008, 36, 0, Math.PI]} />
            <meshStandardMaterial
              color="#d97706"
              metalness={0.75}
              roughness={0.28}
              polygonOffset
              polygonOffsetFactor={-1}
              polygonOffsetUnits={-1}
            />
          </mesh>

          {/* Heads Label & Emblem */}
          <Suspense fallback={null}>
            <Text
              position={[0, radius * 0.52, 0.008]}
              fontSize={0.038}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
              letterSpacing={0.06}
              depthOffset={-1}
            >
              HEADS
            </Text>
            <Text
              position={[0, radius * 0.22, 0.008]}
              fontSize={0.024}
              color="#fbbf24"
              anchorX="center"
              anchorY="middle"
              depthOffset={-1}
            >
              ♔ 1/2
            </Text>
          </Suspense>
        </group>

        {/* SECTOR 2: TAILS (Silver Alchemical Medallion) - Spans PI to 2*PI (Bottom half when rot=0) */}
        <group position={[0, 0, 0.005]}>
          <mesh receiveShadow>
            <circleGeometry args={[radius - 0.008, 36, Math.PI, Math.PI]} />
            <meshStandardMaterial
              color="#475569"
              metalness={0.8}
              roughness={0.3}
              polygonOffset
              polygonOffsetFactor={-1}
              polygonOffsetUnits={-1}
            />
          </mesh>

          {/* Tails Label & Emblem */}
          <Suspense fallback={null}>
            <Text
              position={[0, -radius * 0.52, 0.008]}
              rotation={[0, 0, Math.PI]}
              fontSize={0.038}
              color="#f1f5f9"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
              letterSpacing={0.06}
              depthOffset={-1}
            >
              TAILS
            </Text>
            <Text
              position={[0, -radius * 0.22, 0.008]}
              rotation={[0, 0, Math.PI]}
              fontSize={0.024}
              color="#cbd5e1"
              anchorX="center"
              anchorY="middle"
              depthOffset={-1}
            >
              ⚜ 1/2
            </Text>
          </Suspense>
        </group>

        {/* Dividing Brass Inlay Strip Between Sectors */}
        <mesh position={[0, 0, 0.008]}>
          <boxGeometry args={[radius * 2 - 0.016, 0.006, 0.004]} />
          <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.2} />
        </mesh>

        {/* Central Brass Axle Hub Cap & Nut */}
        <mesh position={[0, 0, 0.015]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.02, 24]} />
          <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0, 0.026]} castShadow>
          <sphereGeometry args={[0.016, 16, 16]} />
          <meshStandardMaterial color="#854d0e" metalness={0.95} roughness={0.2} />
        </mesh>
      </group>

      {/* 4. Fixed Top Mechanical Brass Pointer Needle (At 12 o'clock pointing down) */}
      <group position={[0, radius + 0.032, 0.016]} rotation={[0, 0, Math.PI]}>
        <mesh castShadow>
          <coneGeometry args={[0.018, 0.045, 8]} />
          <meshStandardMaterial color="#dc2626" metalness={0.7} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.024, 0]} castShadow>
          <sphereGeometry args={[0.012, 12, 12]} />
          <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.2} />
        </mesh>
      </group>

      {/* 5. Plaque Below Wheel: Identification */}
      <group position={[0, -radius - 0.08, 0.02]}>
        <mesh receiveShadow>
          <boxGeometry args={[0.26, 0.05, 0.008]} />
          <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.4} />
        </mesh>
        <Suspense fallback={null}>
          <Text
            position={[0, 0.005, 0.008]}
            fontSize={0.022}
            color="#fbbf24"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
            depthOffset={-1}
          >
            WHEEL I: THE COIN
          </Text>
          <Text
            position={[0, -0.014, 0.008]}
            fontSize={0.015}
            color="#94a3b8"
            anchorX="center"
            anchorY="middle"
            depthOffset={-1}
          >
            P(Heads) = P(Tails) = 1/2
          </Text>
        </Suspense>
      </group>
    </group>
  )
}
