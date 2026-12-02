import { Suspense } from 'react'
import { Text } from '@react-three/drei'
import { ProbabilityBall } from './ProbabilityBall'
import type { ProbabilityBallInfo } from './UrnData'

interface BallCollectionTrayProps {
  position?: [number, number, number]
  drawnBalls: (ProbabilityBallInfo | null)[]
}

export function BallCollectionTray({
  position = [0, 0, 0],
  drawnBalls,
}: BallCollectionTrayProps) {
  // Two slots: Slot 1 on local -X (left from player view), Slot 2 on local +X (right from player view)
  const slotX = [-0.10, 0.10]

  return (
    <group position={position}>
      {/* 1. Mahogany Base Block */}
      <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.024, 0.22]} />
        <meshStandardMaterial color="#2d150c" roughness={0.7} />
      </mesh>

      {/* 2. Antique Brass Outer Bevel Border */}
      <mesh position={[0, 0.018, 0]}>
        <boxGeometry args={[0.36, 0.016, 0.20]} />
        <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
      </mesh>

      {/* 3. Inset Dark Charcoal Velvet Bed */}
      <mesh position={[0, 0.0245, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.33, 0.17]} />
        <meshStandardMaterial
          color="#090d16"
          roughness={0.9}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* 4. Two Recessed Brass Dish Rings for Drawn Balls */}
      {slotX.map((x, idx) => (
        <group key={`slot-ring-${idx}`} position={[x, 0.026, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.042, 0.004, 12, 24]} />
            <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.25} />
          </mesh>

          {/* Tray Slot Label */}
          <Suspense fallback={null}>
            <Text
              position={[0, 0.002, 0.065]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.015}
              color="#fbbf24"
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.05}
              depthOffset={-1}
            >
              {idx === 0 ? '1st DRAW' : '2nd DRAW'}
            </Text>
          </Suspense>

          {/* Resting Drawn Ball in this slot */}
          {drawnBalls[idx] && (
            <ProbabilityBall
              id={drawnBalls[idx]!.id}
              color={drawnBalls[idx]!.color}
              position={[0, 0.038, 0]}
            />
          )}
        </group>
      ))}

      {/* Tray Title Header */}
      <Suspense fallback={null}>
        <Text
          position={[0, 0.028, -0.075]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.016}
          color="#fef08a"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.06}
        >
          COLLECTION TRAY [OBSERVED DRAWS]
        </Text>
      </Suspense>
    </group>
  )
}
