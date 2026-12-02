import { useState, useRef, useMemo, Suspense } from 'react'
import { Group } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { soundManager } from '../../audio/soundManager'
import { useGameStore } from '../../stores/gameStore'

interface BallUrnChallengeProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
}

type BallColor = 'black' | 'white'

interface BallItem {
  id: number
  color: BallColor
  basePos: [number, number, number]
}

const INITIAL_BALLS: BallItem[] = [
  // 4 Black Balls
  { id: 1, color: 'black', basePos: [-0.05, 0.08, -0.05] },
  { id: 2, color: 'black', basePos: [0.05, 0.08, -0.04] },
  { id: 3, color: 'black', basePos: [-0.04, 0.08, 0.05] },
  { id: 4, color: 'black', basePos: [0.04, 0.08, 0.05] },
  // 3 White Balls
  { id: 5, color: 'white', basePos: [0.0, 0.14, 0.0] },
  { id: 6, color: 'white', basePos: [-0.04, 0.14, -0.03] },
  { id: 7, color: 'white', basePos: [0.04, 0.14, 0.03] },
]

export function BallUrnChallenge({
  position = [-7.5, 0.82, -4.5],
  rotation = [0, Math.PI / 2, 0],
}: BallUrnChallengeProps) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const [availableBalls, setAvailableBalls] = useState<BallItem[]>(INITIAL_BALLS)
  const [withReplacement, setWithReplacement] = useState(false)
  const [drawnHistory, setDrawnHistory] = useState<BallColor[]>([])
  const [currentDrawnBall, setCurrentDrawnBall] = useState<BallItem | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hoveredDraw, setHoveredDraw] = useState(false)
  const [hoveredMode, setHoveredMode] = useState(false)
  const [hoveredReset, setHoveredReset] = useState(false)

  const floatingBallRef = useRef<Group>(null)
  const animTime = useRef(0)

  // Counts of available balls in urn
  const blackCount = useMemo(() => availableBalls.filter((b) => b.color === 'black').length, [availableBalls])
  const whiteCount = useMemo(() => availableBalls.filter((b) => b.color === 'white').length, [availableBalls])
  const totalCount = availableBalls.length

  const handleDraw = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    if (isDrawing || availableBalls.length === 0) return

    soundManager.playUrnClink()
    setIsDrawing(true)
    animTime.current = 0

    // Random uniform selection from remaining balls
    const randomIndex = Math.floor(Math.random() * availableBalls.length)
    const selected = availableBalls[randomIndex]

    setCurrentDrawnBall(selected)
    setDrawnHistory((prev) => [...prev, selected.color])

    if (!withReplacement) {
      setAvailableBalls((prev) => prev.filter((b) => b.id !== selected.id))
    }

    setTimeout(() => {
      setIsDrawing(false)
    }, 900)
  }

  const handleReset = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    soundManager.playUrnClink()
    setAvailableBalls(INITIAL_BALLS)
    setDrawnHistory([])
    setCurrentDrawnBall(null)
  }

  const handleToggleMode = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    soundManager.playButtonClick()
    setWithReplacement((prev) => !prev)
    // Clean reset on mode toggle
    setAvailableBalls(INITIAL_BALLS)
    setDrawnHistory([])
    setCurrentDrawnBall(null)
  }

  // Animation for ball rising from urn and hovering to specimen dish
  useFrame((_, delta) => {
    if (isDrawing && floatingBallRef.current) {
      animTime.current += delta
      const p = Math.min(1, animTime.current / 0.9)
      // Levitate up to y = 0.40 then translate to dish at [0.28, 0.05, 0]
      if (p < 0.5) {
        const upP = p / 0.5
        floatingBallRef.current.position.y = 0.12 + upP * 0.28
        floatingBallRef.current.position.x = 0
      } else {
        const slideP = (p - 0.5) / 0.5
        floatingBallRef.current.position.y = 0.40 - slideP * 0.34
        floatingBallRef.current.position.x = slideP * 0.28
      }
    }
  })

  // Probabilities calculation
  const prob1stBlack = '4/7'
  const prob2ndBlack = withReplacement ? '4/7' : '3/6'
  const jointProb = withReplacement ? '16/49 (≈ 32.7%)' : '2/7 (≈ 28.6%)'

  return (
    <group position={position} rotation={rotation}>
      {/* Heavy Ebony Lab Tabletop Stand */}
      <mesh position={[0, 0, 0]} receiveShadow>
        <boxGeometry args={[0.92, 0.03, 0.65]} />
        <meshStandardMaterial color="#1c1917" roughness={0.7} />
      </mesh>
      {/* Inlaid Silver Boundary Trim */}
      <mesh position={[0, 0.016, 0]}>
        <boxGeometry args={[0.94, 0.008, 0.67]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
      </mesh>

      {/* THE TRANSPARENT CRYSTAL URN */}
      <group position={[-0.14, 0.02, 0]}>
        {/* Brass Urn Base Pedestal */}
        <mesh position={[0, 0.015, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.15, 0.18, 0.03, 16]} />
          <meshStandardMaterial color="#c49a45" metalness={0.85} roughness={0.25} />
        </mesh>

        {/* Transparent Urn Glass Body */}
        <mesh position={[0, 0.16, 0]}>
          <cylinderGeometry args={[0.14, 0.12, 0.26, 24, 1, true]} />
          <meshPhysicalMaterial
            color="#e0f2fe"
            transparent
            opacity={0.35}
            roughness={0.08}
            metalness={0.1}
            transmission={0.85}
            thickness={0.02}
          />
        </mesh>

        {/* Urn Base Glass Floor */}
        <mesh position={[0, 0.032, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.005, 24]} />
          <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.4} roughness={0.1} />
        </mesh>

        {/* Brass Mouth Collar */}
        <mesh position={[0, 0.295, 0]} castShadow>
          <torusGeometry args={[0.14, 0.012, 12, 24]} />
          <meshStandardMaterial color="#c49a45" metalness={0.9} roughness={0.2} />
        </mesh>

        {/* Balls resting inside the Urn */}
        {availableBalls.map((ball) => (
          <mesh key={ball.id} position={ball.basePos} castShadow>
            <sphereGeometry args={[0.032, 16, 16]} />
            <meshStandardMaterial
              color={ball.color === 'black' ? '#09090b' : '#f8fafc'}
              roughness={ball.color === 'black' ? 0.3 : 0.1}
              metalness={ball.color === 'black' ? 0.6 : 0.1}
            />
          </mesh>
        ))}

        {/* Urn Internal Soft Glow */}
        <pointLight position={[0, 0.16, 0]} color="#38bdf8" intensity={0.4} distance={1.2} />
      </group>

      {/* SPECIMEN DISH (Right: Holds Extracted Ball) */}
      <group position={[0.24, 0.02, 0]}>
        {/* Silver Dish Rim */}
        <mesh position={[0, 0.015, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.11, 0.09, 0.03, 16]} />
          <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.005, 16]} />
          <meshStandardMaterial color="#334155" roughness={0.5} />
        </mesh>

        <Suspense fallback={null}>
          <Text
            position={[0, 0.04, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.018}
            color="#94a3b8"
            anchorX="center"
            anchorY="middle"
          >
            {currentDrawnBall ? `DRAW: ${currentDrawnBall.color.toUpperCase()}` : 'SPECIMEN DISH'}
          </Text>
        </Suspense>

        {/* Currently Drawn Ball resting in dish when not animating */}
        {currentDrawnBall && !isDrawing && (
          <mesh position={[0, 0.065, 0]} castShadow>
            <sphereGeometry args={[0.035, 16, 16]} />
            <meshStandardMaterial
              color={currentDrawnBall.color === 'black' ? '#09090b' : '#f8fafc'}
              roughness={0.2}
              metalness={currentDrawnBall.color === 'black' ? 0.7 : 0.1}
            />
          </mesh>
        )}
      </group>

      {/* Animated Floating Ball during Draw */}
      {isDrawing && currentDrawnBall && (
        <group ref={floatingBallRef} position={[-0.14, 0.12, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.035, 16, 16]} />
            <meshStandardMaterial
              color={currentDrawnBall.color === 'black' ? '#09090b' : '#f8fafc'}
              roughness={0.2}
              emissive={currentDrawnBall.color === 'black' ? '#3b0764' : '#0284c7'}
              emissiveIntensity={0.5}
            />
          </mesh>
        </group>
      )}

      {/* INTERACTIVE CONTROLS BAR */}
      <group position={[0, 0.035, 0.24]}>
        {/* Draw Button */}
        <group
          position={[-0.26, 0, 0]}
          onClick={handleDraw}
          onPointerDown={handleDraw}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHoveredDraw(true)
            setInteractionPrompt(`Draw Ball from Urn (${totalCount} remain)`)
          }}
          onPointerOut={() => {
            setHoveredDraw(false)
            setInteractionPrompt(null)
          }}
        >
          <mesh castShadow>
            <boxGeometry args={[0.22, 0.035, 0.08]} />
            <meshStandardMaterial
              color={totalCount === 0 ? '#334155' : hoveredDraw ? '#15803d' : '#166534'}
              emissive={hoveredDraw ? '#22c55e' : '#000000'}
              emissiveIntensity={hoveredDraw ? 0.4 : 0}
            />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.02, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.019}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
            >
              {isDrawing ? 'EXTRACTING...' : '🔮 DRAW BALL'}
            </Text>
          </Suspense>
        </group>

        {/* Toggle Mode Button: With / Without Replacement */}
        <group
          position={[0.02, 0, 0]}
          onClick={handleToggleMode}
          onPointerDown={handleToggleMode}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHoveredMode(true)
            setInteractionPrompt(
              withReplacement
                ? 'Mode: WITH REPLACEMENT (ball returns)'
                : 'Mode: WITHOUT REPLACEMENT (ball removed)'
            )
          }}
          onPointerOut={() => {
            setHoveredMode(false)
            setInteractionPrompt(null)
          }}
        >
          <mesh castShadow>
            <boxGeometry args={[0.30, 0.035, 0.08]} />
            <meshStandardMaterial
              color={withReplacement ? '#1e3a8a' : '#78350f'}
              emissive={hoveredMode ? '#38bdf8' : '#000000'}
              emissiveIntensity={hoveredMode ? 0.4 : 0}
            />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.02, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.016}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
            >
              {withReplacement ? 'MODE: WITH REPLACE' : 'MODE: NO REPLACE'}
            </Text>
          </Suspense>
        </group>

        {/* Reset Urn Button */}
        <group
          position={[0.27, 0, 0]}
          onClick={handleReset}
          onPointerDown={handleReset}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHoveredReset(true)
            setInteractionPrompt('Reset Urn: 4 Black + 3 White Balls')
          }}
          onPointerOut={() => {
            setHoveredReset(false)
            setInteractionPrompt(null)
          }}
        >
          <mesh castShadow>
            <boxGeometry args={[0.16, 0.035, 0.08]} />
            <meshStandardMaterial
              color={hoveredReset ? '#1e293b' : '#0f172a'}
              emissive={hoveredReset ? '#94a3b8' : '#000000'}
              emissiveIntensity={hoveredReset ? 0.3 : 0}
            />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.02, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.016}
              color="#93c5fd"
              anchorX="center"
              anchorY="middle"
            >
              🔄 RESET
            </Text>
          </Suspense>
        </group>
      </group>

      {/* READOUT BRASS DISPLAY PLAQUE */}
      <group position={[0, 0.04, -0.24]} rotation={[-0.35, 0, 0]}>
        <mesh receiveShadow>
          <planeGeometry args={[0.88, 0.13]} />
          <meshStandardMaterial color="#17120e" roughness={0.6} />
        </mesh>
        <Suspense fallback={null}>
          <Text
            position={[0, 0.032, 0.005]}
            fontSize={0.022}
            color="#f8fafc"
            anchorX="center"
            anchorY="middle"
          >
            {`URN INVENTORY: Black: ${blackCount}/4 | White: ${whiteCount}/3 | Total: ${totalCount}/7`}
          </Text>
          <Text
            position={[0, -0.008, 0.005]}
            fontSize={0.018}
            color="#38bdf8"
            anchorX="center"
            anchorY="middle"
          >
            {`Draw History: [${drawnHistory.join(', ') || 'None'}] | Mode: ${
              withReplacement ? 'Independent (Replaced)' : 'Dependent (Sample Space Shrinks)'
            }`}
          </Text>
          <Text
            position={[0, -0.042, 0.005]}
            fontSize={0.016}
            color="#fbbf24"
            anchorX="center"
            anchorY="middle"
          >
            {`P(1st Black) = ${prob1stBlack} • P(2nd Black) = ${prob2ndBlack} • P(Both Black) = ${jointProb}`}
          </Text>
        </Suspense>
      </group>
    </group>
  )
}
