import { useRef, useState } from 'react'
import { Group } from 'three'
import { useFrame } from '@react-three/fiber'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useGameStore } from '../../stores/gameStore'
import { soundManager } from '../../audio/soundManager'

interface DoorProps {
  id: string
}

export function Door({ id }: DoorProps) {
  const doorState = useGameStore((state) => state.doors[id])
  const toggleDoor = useGameStore((state) => state.toggleDoor)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const hingeRef = useRef<Group>(null)
  const [hovered, setHovered] = useState(false)

  // Target angle: Swings 100 degrees out of the passage against the adjacent wall
  const targetAngle = doorState?.isOpen
    ? doorState.hingeSide === 'left'
      ? -Math.PI / 1.8
      : Math.PI / 1.8
    : 0

  // Animate door opening/closing smoothly
  useFrame((_, delta) => {
    if (hingeRef.current && doorState) {
      hingeRef.current.rotation.y += (targetAngle - hingeRef.current.rotation.y) * Math.min(1, delta * 7)
    }
  })

  if (!doorState) return null

  const { isOpen, isLocked, position, rotation, hingeSide } = doorState

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    if (isLocked) {
      soundManager.playLockedThud()
    } else {
      soundManager.playDoorCreak(!isOpen)
    }
    toggleDoor(id)
  }

  const handlePointerOver = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    setHovered(true)
    if (isLocked) {
      setInteractionPrompt(`Locked: ${doorState.name} [Requires Key/Puzzle]`)
    } else {
      setInteractionPrompt(isOpen ? `Close ${doorState.name}` : `Open ${doorState.name}`)
    }
  }

  const handlePointerOut = () => {
    setHovered(false)
    setInteractionPrompt(null)
  }

  const hingeOffset = hingeSide === 'left' ? -0.56 : 0.56

  return (
    <group position={position} rotation={rotation}>
      {/* Static Door Frame with Posts and Top Lintel */}
      <group>
        {/* Left post */}
        <mesh position={[-0.6, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.08, 2.4, 0.28]} />
          <meshStandardMaterial color="#3b2b20" roughness={0.65} />
        </mesh>

        {/* Right post */}
        <mesh position={[0.6, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.08, 2.4, 0.28]} />
          <meshStandardMaterial color="#3b2b20" roughness={0.65} />
        </mesh>

        {/* Top lintel */}
        <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.28, 0.08, 0.28]} />
          <meshStandardMaterial color="#3b2b20" roughness={0.65} />
        </mesh>
      </group>

      {/* Physics Collider: ONLY when door is closed!
          When open, this collider is NOT present, leaving the 1.2m passage 100% unobstructed */}
      {!isOpen && (
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[0.56, 1.16, 0.06]} position={[0, 0, 0]} />
        </RigidBody>
      )}

      {/* Animated Hinged Door Leaf */}
      <group position={[hingeOffset, 0, 0]}>
        <group ref={hingeRef}>
          {/* Shift back by half width from hinge anchor */}
          <group position={[-hingeOffset, 0, 0]}>
            {/* Interactive Door Mesh */}
            <mesh
              castShadow
              receiveShadow
              onClick={handleClick}
              onPointerOver={handlePointerOver}
              onPointerOut={handlePointerOut}
            >
              <boxGeometry args={[1.12, 2.32, 0.06]} />
              <meshStandardMaterial
                color={hovered ? '#5c4535' : '#423023'}
                roughness={0.6}
                emissive={hovered ? (isLocked ? '#991b1b' : '#0284c7') : '#000000'}
                emissiveIntensity={hovered ? 0.4 : 0}
              />
            </mesh>

            {/* Inset Door Panels */}
            <mesh position={[0, 0.45, 0.035]} castShadow>
              <boxGeometry args={[0.88, 0.9, 0.015]} />
              <meshStandardMaterial color="#33241a" roughness={0.7} />
            </mesh>
            <mesh position={[0, -0.5, 0.035]} castShadow>
              <boxGeometry args={[0.88, 0.8, 0.015]} />
              <meshStandardMaterial color="#33241a" roughness={0.7} />
            </mesh>

            {/* Brass Door Handle / Lock Plate */}
            <group position={[hingeSide === 'left' ? 0.46 : -0.46, -0.05, 0]}>
              <mesh position={[0, 0, 0.04]}>
                <boxGeometry args={[0.06, 0.18, 0.015]} />
                <meshStandardMaterial color="#d4af37" metalness={0.8} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0, 0.07]} rotation={[0, 0, hingeSide === 'left' ? -0.2 : 0.2]}>
                <boxGeometry args={[0.12, 0.025, 0.03]} />
                <meshStandardMaterial color="#e5c158" metalness={0.85} roughness={0.25} />
              </mesh>
            </group>

            {/* If Locked, show glowing lock talisman (keep light mounted at 0 intensity when unlocked to prevent shader recompilation) */}
            <group position={[0, 0, 0.05]}>
              {isLocked && (
                <mesh castShadow>
                  <torusGeometry args={[0.12, 0.025, 8, 24]} />
                  <meshStandardMaterial color="#b91c1c" metalness={0.7} roughness={0.3} />
                </mesh>
              )}
              <pointLight color="#ef4444" intensity={isLocked ? 0.5 : 0} distance={1.5} />
            </group>
          </group>
        </group>
      </group>
    </group>
  )
}
