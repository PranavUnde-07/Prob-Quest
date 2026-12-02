import { useState, useRef, Suspense } from 'react'
import { Group } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { soundManager } from '../../audio/soundManager'
import { useGameStore } from '../../stores/gameStore'

interface ProbabilityMachineProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
}

export function ProbabilityMachine({
  position = [12.0, 0.90, -4.1],
  rotation = [0, -Math.PI / 2, 0],
}: ProbabilityMachineProps) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const [coinResult, setCoinResult] = useState<'HEADS' | 'TAILS'>('HEADS')
  const [dieResult, setDieResult] = useState<number>(4)
  const [isSpinning, setIsSpinning] = useState(false)
  const [totalTrials, setTotalTrials] = useState(1)
  const [favorableCount, setFavorableCount] = useState(1)
  const [hoveredSpin, setHoveredSpin] = useState(false)

  const wheel1Ref = useRef<Group>(null)
  const wheel2Ref = useRef<Group>(null)
  const gearRef = useRef<Group>(null)
  const spinTime = useRef(0)

  const handleActivateMachine = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    if (isSpinning) return

    soundManager.playGearClick()
    setIsSpinning(true)
    spinTime.current = 0

    // Fair independent outcomes
    const nextCoin: 'HEADS' | 'TAILS' = Math.random() < 0.5 ? 'HEADS' : 'TAILS'
    const nextDie = Math.floor(Math.random() * 6) + 1

    setTimeout(() => {
      setCoinResult(nextCoin)
      setDieResult(nextDie)
      setTotalTrials((prev) => prev + 1)
      if (nextCoin === 'HEADS' && nextDie % 2 === 0) {
        setFavorableCount((prev) => prev + 1)
      }
      setIsSpinning(false)
    }, 1200)
  }

  // Animation frame for dual spinning wheels and interlocking mechanical brass gears
  useFrame((_, delta) => {
    if (isSpinning) {
      spinTime.current += delta
      const p = Math.min(1, spinTime.current / 1.2)
      const speed = (1 - p * 0.75) * 22

      if (wheel1Ref.current) {
        wheel1Ref.current.rotation.z += delta * speed
      }
      if (wheel2Ref.current) {
        wheel2Ref.current.rotation.z -= delta * speed * 1.2
      }
      if (gearRef.current) {
        gearRef.current.rotation.z += delta * speed * 0.8
      }
    }
  })

  const isFavorable = coinResult === 'HEADS' && dieResult % 2 === 0
  const empiricalRate = ((favorableCount / totalTrials) * 100).toFixed(1)

  return (
    <group position={position} rotation={rotation}>
      {/* Heavy Cast Iron Machine Base */}
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.94, 0.04, 0.65]} />
        <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.5} />
      </mesh>
      {/* Polished Brass Machine Casing Base Trim */}
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.96, 0.01, 0.67]} />
        <meshStandardMaterial color="#c49a45" metalness={0.85} roughness={0.25} />
      </mesh>

      {/* Upright Apparatus Housing Backplate */}
      <mesh position={[0, 0.28, -0.20]} castShadow receiveShadow>
        <boxGeometry args={[0.88, 0.48, 0.08]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.4} />
      </mesh>

      {/* WHEEL 1: COIN TOSS WHEEL (Left: Binary Outcome HEADS / TAILS) */}
      <group position={[-0.24, 0.32, -0.14]}>
        {/* Brass Wheel Ring */}
        <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.03, 32]} />
          <meshStandardMaterial color="#854d0e" metalness={0.9} roughness={0.2} />
        </mesh>

        <group ref={wheel1Ref}>
          {/* Half Gold (Heads), Half Silver (Tails) Wheel Face */}
          <mesh position={[0, 0, 0.016]}>
            <circleGeometry args={[0.12, 32, 0, Math.PI]} />
            <meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.016]}>
            <circleGeometry args={[0.12, 32, Math.PI, Math.PI]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>

        {/* Center Indicator Arrow Pin */}
        <mesh position={[0, 0.13, 0.02]} rotation={[0, 0, Math.PI]} castShadow>
          <coneGeometry args={[0.018, 0.04, 8]} />
          <meshStandardMaterial color="#ef4444" metalness={0.5} />
        </mesh>

        <Suspense fallback={null}>
          <Text position={[0, -0.16, 0.02]} fontSize={0.022} color="#fef08a" anchorX="center">
            {`WHEEL 1: ${coinResult}`}
          </Text>
          <Text position={[0, -0.19, 0.02]} fontSize={0.016} color="#94a3b8" anchorX="center">
            Coin: P(Heads) = 1/2
          </Text>
        </Suspense>
      </group>

      {/* INTERLOCKING CENTRAL BRASS GEAR */}
      <group ref={gearRef} position={[0, 0.32, -0.15]}>
        <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.025, 12]} />
          <meshStandardMaterial color="#b45309" metalness={0.9} roughness={0.2} />
        </mesh>
      </group>

      {/* WHEEL 2: DIE ROLL WHEEL (Right: 6 Sectors) */}
      <group position={[0.24, 0.32, -0.14]}>
        {/* Brass Wheel Ring */}
        <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.03, 32]} />
          <meshStandardMaterial color="#854d0e" metalness={0.9} roughness={0.2} />
        </mesh>

        <group ref={wheel2Ref}>
          {/* Alternating Dial Segments */}
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const angle = (idx * Math.PI) / 3
            const isEven = (idx + 1) % 2 === 0
            return (
              <mesh key={idx} position={[0, 0, 0.016]}>
                <circleGeometry args={[0.12, 16, angle, Math.PI / 3]} />
                <meshStandardMaterial
                  color={isEven ? '#0284c7' : '#334155'}
                  metalness={0.5}
                  roughness={0.4}
                />
              </mesh>
            )
          })}
        </group>

        {/* Center Indicator Arrow Pin */}
        <mesh position={[0, 0.13, 0.02]} rotation={[0, 0, Math.PI]} castShadow>
          <coneGeometry args={[0.018, 0.04, 8]} />
          <meshStandardMaterial color="#ef4444" metalness={0.5} />
        </mesh>

        <Suspense fallback={null}>
          <Text position={[0, -0.16, 0.02]} fontSize={0.022} color="#38bdf8" anchorX="center">
            {`WHEEL 2: DIE [${dieResult}] (${dieResult % 2 === 0 ? 'EVEN' : 'ODD'})`}
          </Text>
          <Text position={[0, -0.19, 0.02]} fontSize={0.016} color="#94a3b8" anchorX="center">
            Die: P(Even) = 3/6 = 1/2
          </Text>
        </Suspense>
      </group>

      {/* INTERACTIVE MECHANICAL LEVER / CRANK */}
      <group
        position={[0, 0.06, 0.15]}
        onClick={handleActivateMachine}
        onPointerDown={handleActivateMachine}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHoveredSpin(true)
          setInteractionPrompt('Pull Lever to Spin Probability Wheels')
        }}
        onPointerOut={() => {
          setHoveredSpin(false)
          setInteractionPrompt(null)
        }}
      >
        {/* Lever Base Housing */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.34, 0.04, 0.14]} />
          <meshStandardMaterial
            color={isSpinning ? '#0f172a' : hoveredSpin ? '#854d0e' : '#451a03'}
            emissive={hoveredSpin ? '#d97706' : '#000000'}
            emissiveIntensity={hoveredSpin ? 0.35 : 0}
          />
        </mesh>

        {/* Brass Lever Arm */}
        <mesh position={[0, 0.06, 0]} rotation={[isSpinning ? 0.35 : -0.2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.018, 0.12, 12]} />
          <meshStandardMaterial color="#c49a45" metalness={0.9} roughness={0.2} />
        </mesh>

        {/* Polished Red Spherical Grip Knob */}
        <mesh position={[0, 0.12, isSpinning ? 0.04 : -0.02]} castShadow>
          <sphereGeometry args={[0.03, 16, 16]} />
          <meshStandardMaterial color="#dc2626" roughness={0.2} metalness={0.1} />
        </mesh>

        <Suspense fallback={null}>
          <Text
            position={[0, 0.022, 0.08]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.018}
            color="#fef08a"
            anchorX="center"
          >
            {isSpinning ? 'MECHANISM ENGAGED...' : '⚙ PULL LEVER TO SPIN'}
          </Text>
        </Suspense>
      </group>

      {/* RESULT READOUT BRASS STATUS PLAQUE */}
      <group position={[0, 0.06, -0.05]} rotation={[-0.35, 0, 0]}>
        <mesh receiveShadow>
          <planeGeometry args={[0.82, 0.12]} />
          <meshStandardMaterial color="#111827" roughness={0.6} />
        </mesh>

        <Suspense fallback={null}>
          <Text
            position={[0, 0.032, 0.005]}
            fontSize={0.020}
            color={isFavorable ? '#34d399' : '#f87171'}
            anchorX="center"
            anchorY="middle"
          >
            {`OUTCOME: [${coinResult}] & [DIE ${dieResult}] → ${
              isFavorable ? 'MATCHES CRITERIA (Heads & Even) ✓' : 'DID NOT MATCH (Independent Failure) ✗'
            }`}
          </Text>
          <Text
            position={[0, -0.008, 0.005]}
            fontSize={0.016}
            color="#38bdf8"
            anchorX="center"
            anchorY="middle"
          >
            {`Trials: ${totalTrials} | Favorable: ${favorableCount} | Empirical: ${empiricalRate}% (Theory: 25.0%)`}
          </Text>
          <Text
            position={[0, -0.038, 0.005]}
            fontSize={0.015}
            color="#fbbf24"
            anchorX="center"
            anchorY="middle"
          >
            Independent Multiplicative Rule: P(A ∩ B) = P(A) × P(B) = (1/2) × (3/6) = 1/4
          </Text>
        </Suspense>
      </group>
    </group>
  )
}
