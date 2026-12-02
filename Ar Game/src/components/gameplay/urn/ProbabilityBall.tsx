import { useRef } from 'react'
import { Mesh } from 'three'
import type { BallColor } from './UrnData'

interface ProbabilityBallProps {
  id: string
  color: BallColor
  position: [number, number, number]
  scale?: number
  isHighlighted?: boolean
}

export function ProbabilityBall({
  id: _id,
  color,
  position,
  scale = 1.0,
  isHighlighted = false,
}: ProbabilityBallProps) {
  const meshRef = useRef<Mesh>(null)

  const isBlack = color === 'black'

  return (
    <group position={position} scale={[scale, scale, scale]}>
      {/* Physical Smooth Probability Ball */}
      <mesh ref={meshRef} castShadow receiveShadow>
        <sphereGeometry args={[0.038, 32, 32]} />
        <meshStandardMaterial
          color={isBlack ? '#090d16' : '#f1f5f9'}
          roughness={isBlack ? 0.22 : 0.3}
          metalness={isBlack ? 0.2 : 0.05}
          emissive={
            isHighlighted
              ? isBlack
                ? '#1e293b'
                : '#fef08a'
              : '#000000'
          }
          emissiveIntensity={isHighlighted ? 0.4 : 0}
        />
      </mesh>

      {/* Subtle Alchemical Gold Inlay Band around equator */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.0382, 0.0012, 12, 32]} />
        <meshStandardMaterial
          color={isBlack ? '#c59b27' : '#94a3b8'}
          metalness={0.8}
          roughness={0.25}
        />
      </mesh>
    </group>
  )
}
