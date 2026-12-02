import { useRef, Suspense } from 'react'
import { Group } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { soundManager } from '../../../audio/soundManager'
import { useGameStore } from '../../../stores/gameStore'

interface DieWheelProps {
  position?: [number, number, number]
  targetOutcome: number | null
  isSpinning: boolean
  onSpinSettled?: () => void
}

const DIE_SECTORS = [
  { num: 1, isEven: false, label: '1 (ODD)', color: '#334155', textColor: '#f8fafc' },
  { num: 2, isEven: true, label: '2 (EVEN)', color: '#0369a1', textColor: '#fef08a' },
  { num: 3, isEven: false, label: '3 (ODD)', color: '#1e293b', textColor: '#f8fafc' },
  { num: 4, isEven: true, label: '4 (EVEN)', color: '#0284c7', textColor: '#fef08a' },
  { num: 5, isEven: false, label: '5 (ODD)', color: '#334155', textColor: '#f8fafc' },
  { num: 6, isEven: true, label: '6 (EVEN)', color: '#0369a1', textColor: '#fef08a' },
]

export function DieWheel({
  position = [0.32, 0.38, 0],
  targetOutcome,
  isSpinning,
  onSpinSettled,
}: DieWheelProps) {
  const wheelGroupRef = useRef<Group>(null)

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

    if (isSpinning && !isAnimating.current && targetOutcome !== null) {
      isAnimating.current = true
      animElapsed.current = 0
      animDuration.current = 1.9 + Math.random() * 0.2
      startAngle.current = currentAngle.current

      // Calculate final target angle:
      // For die outcome N (1..6), sector index is N - 1
      const sectorIdx = targetOutcome - 1
      const outcomeOffset = (sectorIdx * Math.PI) / 3
      const extraRevolutions = (5 + Math.floor(Math.random() * 2)) * 2 * Math.PI
      const targetBase = Math.ceil(startAngle.current / (2 * Math.PI)) * 2 * Math.PI
      targetAngle.current = targetBase + extraRevolutions + outcomeOffset
      lastTickAngle.current = startAngle.current
    }

    if (isAnimating.current) {
      animElapsed.current += delta
      const t = Math.min(1, animElapsed.current / animDuration.current)
      // Smooth cubic ease-out
      const easeOut = 1 - Math.pow(1 - t, 3)

      const newAngle = startAngle.current + (targetAngle.current - startAngle.current) * easeOut
      currentAngle.current = newAngle

      if (wheelGroupRef.current) {
        // Rotate clockwise around Z so sector moves under the top pointer
        wheelGroupRef.current.rotation.z = newAngle
      }

      // Audio click on passing sector teeth (every PI/3 radians = 60 degrees)
      if (Math.abs(newAngle - lastTickAngle.current) > Math.PI / 4) {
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
  const sectorAngle = (2 * Math.PI) / 6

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

      {/* 3. The Rotating 6-Sector Die Wheel */}
      <group ref={wheelGroupRef} position={[0, 0, 0]}>
        {/* Base Hub Disc */}
        <mesh receiveShadow position={[0, 0, -0.005]}>
          <cylinderGeometry args={[radius, radius, 0.015, 48]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
        </mesh>

        {/* 6 Equal Sectors */}
        {DIE_SECTORS.map((sec, i) => {
          // Sector 0 (num 1) centered at PI/2 -> start angle is PI/2 - sectorAngle/2
          const start = Math.PI / 2 - sectorAngle / 2 - i * sectorAngle
          const midAngle = start + sectorAngle / 2

          // Label placement in middle of sector
          const labelDist = radius * 0.62
          const lx = Math.cos(midAngle) * labelDist
          const ly = Math.sin(midAngle) * labelDist

          return (
            <group key={`sec-${sec.num}`}>
              {/* Sector Pie Slice */}
              <mesh receiveShadow position={[0, 0, 0.005]}>
                <circleGeometry args={[radius - 0.008, 24, start, sectorAngle]} />
                <meshStandardMaterial
                  color={sec.color}
                  metalness={sec.isEven ? 0.65 : 0.4}
                  roughness={0.35}
                  polygonOffset
                  polygonOffsetFactor={-1}
                  polygonOffsetUnits={-1}
                />
              </mesh>

              {/* Dividing Brass Radial Spoke */}
              <mesh
                position={[
                  (Math.cos(start) * (radius - 0.008)) / 2,
                  (Math.sin(start) * (radius - 0.008)) / 2,
                  0.008,
                ]}
                rotation={[0, 0, start]}
              >
                <boxGeometry args={[radius - 0.01, 0.004, 0.004]} />
                <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.25} />
              </mesh>

              {/* Sector Number and Label */}
              <Suspense fallback={null}>
                <group position={[lx, ly, 0.012]} rotation={[0, 0, midAngle - Math.PI / 2]}>
                  {/* Big Number */}
                  <Text
                    position={[0, 0.012, 0]}
                    fontSize={0.038}
                    color={sec.textColor}
                    anchorX="center"
                    anchorY="middle"
                    fontWeight="bold"
                    depthOffset={-1}
                  >
                    {`${sec.num}`}
                  </Text>
                  {/* Subtle Parity Tag */}
                  <Text
                    position={[0, -0.014, 0]}
                    fontSize={0.014}
                    color={sec.isEven ? '#38bdf8' : '#94a3b8'}
                    anchorX="center"
                    anchorY="middle"
                    letterSpacing={0.04}
                    depthOffset={-1}
                  >
                    {sec.isEven ? 'EVEN' : 'ODD'}
                  </Text>
                </group>
              </Suspense>
            </group>
          )
        })}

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
            color="#38bdf8"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
            depthOffset={-1}
          >
            WHEEL II: THE DIE
          </Text>
          <Text
            position={[0, -0.014, 0.008]}
            fontSize={0.015}
            color="#94a3b8"
            anchorX="center"
            anchorY="middle"
            depthOffset={-1}
          >
            P(Each) = 1/6 | P(Even) = 3/6 = 1/2
          </Text>
        </Suspense>
      </group>
    </group>
  )
}
