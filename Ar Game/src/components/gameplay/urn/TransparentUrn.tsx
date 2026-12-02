import { ProbabilityBall } from './ProbabilityBall'
import type { ProbabilityBallInfo } from './UrnData'

interface TransparentUrnProps {
  position?: [number, number, number]
  ballsInUrn: ProbabilityBallInfo[]
  animatingBallId?: string | null
}

// Fixed 7 resting slots inside the glass bowl
const URN_BALL_SLOTS: Record<string, [number, number, number]> = {
  // 4 Black Balls in bottom quadrant
  b1: [-0.055, 0.09, -0.055],
  b2: [0.055, 0.09, -0.055],
  b3: [-0.055, 0.09, 0.055],
  b4: [0.055, 0.09, 0.055],
  // 3 White Balls resting centrally and forward
  w1: [0.0, 0.15, -0.045],
  w2: [-0.045, 0.15, 0.04],
  w3: [0.045, 0.15, 0.04],
}

export function TransparentUrn({
  position = [0, 0, 0],
  ballsInUrn,
  animatingBallId = null,
}: TransparentUrnProps) {
  return (
    <group position={position}>
      {/* 1. Heavy Antique Brass Pedestal Base */}
      <mesh position={[0, 0.015, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.20, 0.22, 0.03, 24]} />
        <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
      </mesh>

      {/* Moulded Brass Collar Base */}
      <mesh position={[0, 0.038, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.18, 0.02, 24]} />
        <meshStandardMaterial color="#6b4e1d" metalness={0.9} roughness={0.35} />
      </mesh>

      {/* 2. Transparent Blown-Glass Lower Spherical Vessel */}
      <mesh position={[0, 0.16, 0]} receiveShadow renderOrder={1}>
        <sphereGeometry args={[0.17, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.85]} />
        <meshPhysicalMaterial
          color="#f8fafc"
          transmission={0.86}
          roughness={0.10}
          ior={1.48}
          thickness={0.03}
          transparent={true}
          opacity={0.38}
          depthWrite={false}
          metalness={0.05}
        />
      </mesh>

      {/* 3. Transparent Blown-Glass Cylindrical Neck */}
      <mesh position={[0, 0.29, 0]} receiveShadow renderOrder={1}>
        <cylinderGeometry args={[0.11, 0.135, 0.16, 32, 1, true]} />
        <meshPhysicalMaterial
          color="#f8fafc"
          transmission={0.86}
          roughness={0.10}
          ior={1.48}
          thickness={0.02}
          transparent={true}
          opacity={0.38}
          depthWrite={false}
          metalness={0.05}
        />
      </mesh>

      {/* 4. Polished Brass Mouth Rim */}
      <mesh position={[0, 0.37, 0]} castShadow>
        <torusGeometry args={[0.11, 0.008, 12, 32]} />
        <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.25} />
      </mesh>

      {/* 5. Four Decorative Curved Brass Cradling Ribs */}
      {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((angle, idx) => (
        <group key={`rib-${idx}`} rotation={[0, angle, 0]}>
          <mesh position={[0.155, 0.14, 0]} rotation={[0, 0, -0.15]} castShadow>
            <cylinderGeometry args={[0.006, 0.008, 0.22, 8]} />
            <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
          </mesh>
          {/* Decorative finial rivet at base */}
          <mesh position={[0.17, 0.04, 0]} castShadow>
            <sphereGeometry args={[0.012, 12, 12]} />
            <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.25} />
          </mesh>
        </group>
      ))}

      {/* 6. The Probability Balls visible resting inside the urn */}
      {ballsInUrn.map((ball) => {
        // If this ball is currently being animated, it is handled by the flight rig
        if (ball.id === animatingBallId) return null

        const slot = URN_BALL_SLOTS[ball.id] || [0, 0.1, 0]
        return (
          <ProbabilityBall
            key={`urn-ball-${ball.id}`}
            id={ball.id}
            color={ball.color}
            position={slot}
          />
        )
      })}
    </group>
  )
}
