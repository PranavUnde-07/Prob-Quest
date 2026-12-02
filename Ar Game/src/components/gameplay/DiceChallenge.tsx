import { useState, useRef, Suspense } from 'react'
import { Group } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { soundManager } from '../../audio/soundManager'
import { useGameStore } from '../../stores/gameStore'

interface DiceChallengeProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
}

// Rotation angles to display each die face (1 to 6) facing up (+Y)
const DIE_FACE_ROTATIONS: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  2: [Math.PI / 2, 0, 0],
  5: [-Math.PI / 2, 0, 0],
  3: [0, 0, -Math.PI / 2],
  4: [0, 0, Math.PI / 2],
}

// Visual 6-sided die mesh with pips
function DieMesh({
  dieRef,
  position,
}: {
  dieRef: React.RefObject<Group | null>
  value?: number
  position: [number, number, number]
}) {
  return (
    <group ref={dieRef} position={position}>
      {/* Ivory Die Cube */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.075, 0.075, 0.075]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.2} metalness={0.05} />
      </mesh>

      {/* Face 1: Single Center Pip (+Y) */}
      <mesh position={[0, 0.038, 0]}>
        <sphereGeometry args={[0.007, 8, 8]} />
        <meshBasicMaterial color="#b91c1c" />
      </mesh>

      {/* Face 6: 6 Pips (-Y) */}
      {[-0.02, 0, 0.02].map((x, xi) =>
        [-0.02, 0.02].map((z, zi) => (
          <mesh key={`f6-${xi}-${zi}`} position={[x, -0.038, z]}>
            <sphereGeometry args={[0.0055, 8, 8]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
        ))
      )}

      {/* Face 2: 2 Pips (+Z) */}
      <mesh position={[-0.02, 0.02, 0.038]}>
        <sphereGeometry args={[0.006, 8, 8]} />
        <meshBasicMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.02, -0.02, 0.038]}>
        <sphereGeometry args={[0.006, 8, 8]} />
        <meshBasicMaterial color="#0f172a" />
      </mesh>

      {/* Face 5: 5 Pips (-Z) */}
      <mesh position={[0, 0, -0.038]}>
        <sphereGeometry args={[0.006, 8, 8]} />
        <meshBasicMaterial color="#0f172a" />
      </mesh>
      {[-0.02, 0.02].map((x, xi) =>
        [-0.02, 0.02].map((y, yi) => (
          <mesh key={`f5-${xi}-${yi}`} position={[x, y, -0.038]}>
            <sphereGeometry args={[0.0055, 8, 8]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
        ))
      )}

      {/* Face 3: 3 Pips (+X) */}
      {[-0.02, 0, 0.02].map((y, yi) => (
        <mesh key={`f3-${yi}`} position={[0.038, y, y]}>
          <sphereGeometry args={[0.0055, 8, 8]} />
          <meshBasicMaterial color="#0f172a" />
        </mesh>
      ))}

      {/* Face 4: 4 Pips (-X) */}
      {[-0.02, 0.02].map((y, yi) =>
        [-0.02, 0.02].map((z, zi) => (
          <mesh key={`f4-${yi}-${zi}`} position={[-0.038, y, z]}>
            <sphereGeometry args={[0.0055, 8, 8]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
        ))
      )}
    </group>
  )
}

export function DiceChallenge({
  position = [-7.1, 0.82, 3.0],
  rotation = [0, 0, 0],
}: DiceChallengeProps) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const [die1, setDie1] = useState(3)
  const [die2, setDie2] = useState(4)
  const [isRolling, setIsRolling] = useState(false)
  const [rollCount, setRollCount] = useState(1)
  const [evenCount, setEvenCount] = useState(1)
  const [hoveredRoll, setHoveredRoll] = useState(false)

  const die1Ref = useRef<Group>(null)
  const die2Ref = useRef<Group>(null)
  const rollTimeRef = useRef(0)

  const handleRollDice = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    if (isRolling) return

    soundManager.playDiceRoll()
    setIsRolling(true)
    rollTimeRef.current = 0

    // Fair uniform random generation
    const outcome1 = Math.floor(Math.random() * 6) + 1
    const outcome2 = Math.floor(Math.random() * 6) + 1

    setTimeout(() => {
      setDie1(outcome1)
      setDie2(outcome2)
      setRollCount((prev) => prev + 1)
      if (outcome1 % 2 === 0) {
        setEvenCount((prev) => prev + 1)
      }
      setIsRolling(false)
    }, 1100)
  }

  // Animation frame loop for rolling tumble and settling
  useFrame((_, delta) => {
    if (isRolling) {
      rollTimeRef.current += delta
      const progress = Math.min(1, rollTimeRef.current / 1.1)

      if (die1Ref.current) {
        die1Ref.current.position.y = 0.05 + Math.sin(progress * Math.PI) * 0.12
        die1Ref.current.rotation.x += delta * 24 * (1 - progress * 0.7)
        die1Ref.current.rotation.y += delta * 18 * (1 - progress * 0.7)
        die1Ref.current.rotation.z += delta * 20 * (1 - progress * 0.7)
      }

      if (die2Ref.current) {
        die2Ref.current.position.y = 0.05 + Math.sin((progress + 0.1) * Math.PI) * 0.10
        die2Ref.current.rotation.x += delta * 22 * (1 - progress * 0.7)
        die2Ref.current.rotation.y += delta * 26 * (1 - progress * 0.7)
        die2Ref.current.rotation.z += delta * 16 * (1 - progress * 0.7)
      }
    } else {
      // Settle smoothly to exact face orientation
      if (die1Ref.current) {
        const target = DIE_FACE_ROTATIONS[die1] || [0, 0, 0]
        die1Ref.current.position.y = 0.04
        die1Ref.current.rotation.x += (target[0] - die1Ref.current.rotation.x) * 0.25
        die1Ref.current.rotation.y += (target[1] - die1Ref.current.rotation.y) * 0.25
        die1Ref.current.rotation.z += (target[2] - die1Ref.current.rotation.z) * 0.25
      }
      if (die2Ref.current) {
        const target = DIE_FACE_ROTATIONS[die2] || [0, 0, 0]
        die2Ref.current.position.y = 0.04
        die2Ref.current.rotation.x += (target[0] - die2Ref.current.rotation.x) * 0.25
        die2Ref.current.rotation.y += (target[1] - die2Ref.current.rotation.y) * 0.25
        die2Ref.current.rotation.z += (target[2] - die2Ref.current.rotation.z) * 0.25
      }
    }
  })

  const empiricalProb = ((evenCount / rollCount) * 100).toFixed(1)

  return (
    <group position={position} rotation={rotation}>
      {/* Mahogany Octagonal Dice Tray */}
      <group position={[0, 0, 0]}>
        {/* Tray Outer Rim */}
        <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.32, 0.34, 0.05, 8]} />
          <meshStandardMaterial color="#2d1c13" roughness={0.6} />
        </mesh>

        {/* Tray Inner Green Felt Bed */}
        <mesh position={[0, 0.035, 0]} receiveShadow>
          <cylinderGeometry args={[0.29, 0.29, 0.035, 8]} />
          <meshStandardMaterial color="#064e3b" roughness={0.8} />
        </mesh>

        {/* Brass Inlay Corner Screws */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const angle = (i * Math.PI) / 4
          return (
            <mesh
              key={i}
              position={[Math.cos(angle) * 0.30, 0.052, Math.sin(angle) * 0.30]}
              castShadow
            >
              <cylinderGeometry args={[0.008, 0.008, 0.005, 8]} />
              <meshStandardMaterial color="#c49a45" metalness={0.9} roughness={0.2} />
            </mesh>
          )
        })}

        {/* Two Animated Dice inside Tray */}
        <DieMesh dieRef={die1Ref} value={die1} position={[-0.08, 0.04, 0]} />
        <DieMesh dieRef={die2Ref} value={die2} position={[0.08, 0.04, 0]} />
      </group>

      {/* Interactive 3D Roll Button */}
      <group
        position={[0, 0.06, 0.38]}
        onClick={handleRollDice}
        onPointerDown={handleRollDice}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHoveredRoll(true)
          setInteractionPrompt('Press to Roll Dice Tray')
        }}
        onPointerOut={() => {
          setHoveredRoll(false)
          setInteractionPrompt(null)
        }}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.32, 0.045, 0.12]} />
          <meshStandardMaterial
            color={isRolling ? '#0f172a' : hoveredRoll ? '#854d0e' : '#573312'}
            emissive={hoveredRoll ? '#d97706' : '#000000'}
            emissiveIntensity={hoveredRoll ? 0.4 : 0}
            roughness={0.4}
          />
        </mesh>

        <mesh position={[0, 0, 0.062]}>
          <planeGeometry args={[0.32, 0.045]} />
          <meshBasicMaterial color={hoveredRoll ? '#fde047' : '#92400e'} wireframe />
        </mesh>

        <Suspense fallback={null}>
          <Text
            position={[0, 0.024, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.026}
            color="#fef08a"
            anchorX="center"
            anchorY="middle"
          >
            {isRolling ? 'ROLLING...' : '🎲 ROLL DICE'}
          </Text>
        </Suspense>
      </group>

      {/* Die Results & Empirical Tracker Brass Plaque */}
      <group position={[0, 0.05, -0.36]} rotation={[-0.35, 0, 0]}>
        <mesh receiveShadow>
          <planeGeometry args={[0.54, 0.16]} />
          <meshStandardMaterial color="#1a1410" roughness={0.5} />
        </mesh>

        <Suspense fallback={null}>
          <Text
            position={[0, 0.045, 0.005]}
            fontSize={0.024}
            color="#f8fafc"
            anchorX="center"
            anchorY="middle"
          >
            {`DIE 1: [${die1}] (${die1 % 2 === 0 ? 'EVEN' : 'ODD'}) | DIE 2: [${die2}] | SUM: [${die1 + die2}]`}
          </Text>
          <Text
            position={[0, -0.015, 0.005]}
            fontSize={0.020}
            color="#38bdf8"
            anchorX="center"
            anchorY="middle"
          >
            {`Trials: ${rollCount} | Even Draws: ${evenCount} | Empirical: ${empiricalProb}% (Theory: 50.0%)`}
          </Text>
          <Text
            position={[0, -0.052, 0.005]}
            fontSize={0.016}
            color="#94a3b8"
            anchorX="center"
            anchorY="middle"
          >
            Physical 6DoF Dice Simulation • Uniform Random
          </Text>
        </Suspense>
      </group>
    </group>
  )
}
