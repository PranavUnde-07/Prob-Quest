import { Suspense } from 'react'
import { Text } from '@react-three/drei'
import { RigidBody, CuboidCollider } from '@react-three/rapier'

interface DiceTrayProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  radius?: number
  lastRollValue?: number | null
}

export function DiceTray({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  radius = 0.28,
  lastRollValue = null,
}: DiceTrayProps) {
  const rimHeight = 0.065
  const rimThickness = 0.03
  const floorDepth = 0.02

  return (
    <group position={position} rotation={rotation}>
      {/* Physics Colliders for Tray: Explicit floor and 8 perimeter wall boxes (Hollow interior!) */}
      <RigidBody type="fixed" colliders={false}>
        {/* Tray Floor Collider */}
        <CuboidCollider
          args={[radius * 0.96, floorDepth / 2, radius * 0.96]}
          position={[0, floorDepth / 2, 0]}
          friction={0.65}
          restitution={0.3}
        />

        {/* 8 Octagonal Perimeter Wall Colliders (Extended invisible height of 0.22m for robust containment) */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const angle = (i * Math.PI) / 4 + Math.PI / 8
          const wallLength = 2 * radius * Math.tan(Math.PI / 8) + 0.03
          const posX = Math.cos(angle) * (radius - 0.01)
          const posZ = Math.sin(angle) * (radius - 0.01)
          const wallColliderHeight = 0.22

          return (
            <CuboidCollider
              key={`wall-collider-${i}`}
              args={[rimThickness / 2, wallColliderHeight / 2, wallLength / 2]}
              position={[posX, wallColliderHeight / 2 + floorDepth, posZ]}
              rotation={[0, -angle, 0]}
              friction={0.4}
              restitution={0.3}
            />
          )
        })}

        {/* Visual Tray Floor Base (raycast disabled so it never intercepts button clicks) */}
        <mesh position={[0, floorDepth / 2, 0]} receiveShadow raycast={() => null}>
          <cylinderGeometry args={[radius, radius + 0.02, floorDepth, 8]} />
          <meshStandardMaterial color="#1c120c" roughness={0.7} />
        </mesh>

        {/* 8 Octagonal Perimeter Wall Meshes */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const angle = (i * Math.PI) / 4 + Math.PI / 8
          const wallLength = 2 * radius * Math.tan(Math.PI / 8) + 0.02
          const posX = Math.cos(angle) * (radius - 0.01)
          const posZ = Math.sin(angle) * (radius - 0.01)

          return (
            <mesh
              key={i}
              position={[posX, rimHeight / 2 + floorDepth, posZ]}
              rotation={[0, -angle, 0]}
              castShadow
              receiveShadow
              raycast={() => null}
            >
              <boxGeometry args={[rimThickness, rimHeight, wallLength]} />
              <meshStandardMaterial color="#211710" roughness={0.65} />
            </mesh>
          )
        })}
      </RigidBody>

      {/* Visual Interior Dark Green-Black Felt Bed */}
      <mesh position={[0, floorDepth + 0.0015, 0]} receiveShadow raycast={() => null}>
        <cylinderGeometry args={[radius - rimThickness, radius - rimThickness, 0.002, 8]} />
        <meshStandardMaterial
          color="#063828"
          roughness={0.92}
          metalness={0.05}
        />
      </mesh>

      {/* Engraved Tarnished Brass Inner Rim Ring */}
      <mesh position={[0, rimHeight + floorDepth + 0.001, 0]} raycast={() => null}>
        <cylinderGeometry args={[radius + 0.004, radius + 0.006, 0.006, 8]} />
        <meshStandardMaterial color="#b39750" metalness={0.8} roughness={0.35} />
      </mesh>

      {/* 8 Tarnished Brass Corner Studs */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const angle = (i * Math.PI) / 4
        const posX = Math.cos(angle) * (radius + 0.006)
        const posZ = Math.sin(angle) * (radius + 0.006)

        return (
          <mesh key={`stud-${i}`} position={[posX, rimHeight + floorDepth + 0.006, posZ]} castShadow raycast={() => null}>
            <cylinderGeometry args={[0.008, 0.008, 0.006, 8]} />
            <meshStandardMaterial color="#c49a45" metalness={0.85} roughness={0.3} />
          </mesh>
        )
      })}

      {/* Occult / Mathematical Sigil Pattern on Felt (Upright from player view) */}
      <Suspense fallback={null}>
        <Text
          position={[0, floorDepth + 0.004, 0]}
          rotation={[-Math.PI / 2, 0, Math.PI / 2]}
          fontSize={0.065}
          color="#0d4a37"
          anchorX="center"
          anchorY="middle"
        >
          Ω
        </Text>
        <Text
          position={[0.10, floorDepth + 0.004, 0]}
          rotation={[-Math.PI / 2, 0, Math.PI / 2]}
          fontSize={0.022}
          color="#134e3f"
          anchorX="center"
          anchorY="middle"
        >
          {lastRollValue !== null
            ? `OUTCOME: [ ${lastRollValue} ] (${lastRollValue % 2 === 0 ? 'EVEN' : 'ODD'})`
            : 'P(E) = |E| / |Ω|'}
        </Text>
      </Suspense>
    </group>
  )
}
