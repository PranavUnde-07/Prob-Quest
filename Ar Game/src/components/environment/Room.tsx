import { useMemo } from 'react'
import { Vector3, Texture, MeshStandardMaterial } from 'three'
import { useThree } from '@react-three/fiber'
import { RigidBody } from '@react-three/rapier'
import { TeleportTarget } from '@react-three/xr'
import type { RoomId } from '../../types/game'
import { useGameStore } from '../../stores/gameStore'
import { validateTeleportDestination, isRoomAccessible } from '../../utils/collisionUtils'
import { soundManager } from '../../audio/soundManager'

export interface DoorwayOpening {
  side: 'north' | 'south' | 'east' | 'west'
  center: number // World coordinate on the wall (X for north/south, Z for east/west)
  width: number
  height: number
}

interface RoomProps {
  id: RoomId
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  height?: number
  wallThickness?: number
  floorTexture?: Texture
  wallTexture?: Texture
  doorways?: DoorwayOpening[]
  children?: React.ReactNode
}

export function Room({
  id: _id,
  minX,
  maxX,
  minZ,
  maxZ,
  height = 3.2,
  wallThickness = 0.25,
  floorTexture,
  wallTexture,
  doorways = [],
  children,
}: RoomProps) {
  const { gl } = useThree()
  const setPlayerPosition = useGameStore((state) => state.setPlayerPosition)
  const setActiveRoom = useGameStore((state) => state.setActiveRoom)
  const isAccessible = useGameStore((state) => isRoomAccessible(_id, state))

  const width = maxX - minX
  const length = maxZ - minZ
  const centerX = (minX + maxX) / 2
  const centerZ = (minZ + maxZ) / 2

  const handleTeleport = (point: Vector3, event?: { point?: Vector3 }) => {
    const state = useGameStore.getState()
    if (state.gamePhase === 'DEATH_SEQUENCE' || state.gamePhase === 'DEATH' || state.gamePhase === 'VICTORY') return
    if (!isRoomAccessible(_id, state)) return
    const landingPoint = event?.point ?? point
    validateTeleportDestination(landingPoint, (validPos, newRoom) => {
      let destX = validPos.x
      let destZ = validPos.z

      // In active WebXR, offset <XROrigin> by the player's world-space horizontal head offset
      // relative to <XROrigin> (works accurately even after 45°/90°/180° Quest snap turns)
      if (gl?.xr?.isPresenting) {
        const xrCam = gl.xr.getCamera()
        const origin = xrCam?.parent
        if (xrCam && origin) {
          const camWorld = new Vector3()
          const originWorld = new Vector3()
          xrCam.getWorldPosition(camWorld)
          origin.getWorldPosition(originWorld)
          destX = validPos.x - (camWorld.x - originWorld.x)
          destZ = validPos.z - (camWorld.z - originWorld.z)
        }
      }

      soundManager.playTeleport()
      setPlayerPosition([destX, 1.85, destZ])
      setActiveRoom(newRoom)
    })
  }

  // Texture repeats
  useMemo(() => {
    if (floorTexture) {
      floorTexture.repeat.set(width / 2.5, length / 2.5)
    }
    if (wallTexture) {
      wallTexture.repeat.set(width / 3, height / 2.5)
    }
  }, [floorTexture, wallTexture, width, length, height])

  // Shared memoized materials for optimal WebXR batching and minimal state changes
  const wallMaterial = useMemo(
    () => new MeshStandardMaterial({ color: '#ffffff', map: wallTexture, roughness: 0.7 }),
    [wallTexture]
  )
  const baseboardMaterial = useMemo(
    () => new MeshStandardMaterial({ color: '#3a281e', roughness: 0.65 }),
    []
  )
  const floorMaterial = useMemo(
    () => new MeshStandardMaterial({ color: '#ffffff', map: floorTexture, roughness: 0.6, metalness: 0.05 }),
    [floorTexture]
  )
  const ceilingMaterial = useMemo(
    () => new MeshStandardMaterial({ color: '#4a4238', roughness: 0.8 }),
    []
  )

  // Helper for North and South walls (spanning X axis at a fixed Z)
  const renderXWall = (side: 'north' | 'south', boundaryZ: number) => {
    // Inward offset so wall boxes sit flush against boundary without overlapping adjacent rooms
    const actualZ = side === 'north' ? boundaryZ + wallThickness / 2 : boundaryZ - wallThickness / 2
    // Interior room face baseboard trim (clean 0.02m molding strip on inside face only)
    const trimZ = side === 'north' ? boundaryZ + wallThickness + 0.01 : boundaryZ - wallThickness - 0.01

    const openings = doorways
      .filter((d) => d.side === side)
      .sort((a, b) => a.center - b.center)

    const segments: React.ReactNode[] = []
    let currentX = minX

    openings.forEach((op, idx) => {
      const doorMin = Math.max(minX, op.center - op.width / 2)
      const doorMax = Math.min(maxX, op.center + op.width / 2)

      // Solid wall segment before opening
      if (doorMin > currentX + 0.05) {
        const segWidth = doorMin - currentX
        const segCenterX = currentX + segWidth / 2
        segments.push(
          <RigidBody key={`${side}-seg-${idx}`} type="fixed" colliders="cuboid">
            <mesh position={[segCenterX, height / 2, actualZ]} material={wallMaterial} castShadow receiveShadow>
              <boxGeometry args={[segWidth, height, wallThickness]} />
            </mesh>
            {/* Baseboard trim */}
            <mesh position={[segCenterX, 0.09, trimZ]} material={baseboardMaterial}>
              <boxGeometry args={[segWidth, 0.18, 0.02]} />
            </mesh>
          </RigidBody>
        )
      }

      // Lintel above opening
      const lintelH = Math.max(0.1, height - op.height)
      const lintelCenterY = op.height + lintelH / 2
      segments.push(
        <RigidBody key={`${side}-lintel-${idx}`} type="fixed" colliders="cuboid">
          <mesh position={[op.center, lintelCenterY, actualZ]} material={wallMaterial} castShadow receiveShadow>
            <boxGeometry args={[op.width, lintelH, wallThickness]} />
          </mesh>
        </RigidBody>
      )

      currentX = doorMax
    })

    // Remaining segment after last opening
    if (currentX < maxX - 0.05) {
      const segWidth = maxX - currentX
      const segCenterX = currentX + segWidth / 2
      segments.push(
        <RigidBody key={`${side}-seg-end`} type="fixed" colliders="cuboid">
          <mesh position={[segCenterX, height / 2, actualZ]} material={wallMaterial} castShadow receiveShadow>
            <boxGeometry args={[segWidth, height, wallThickness]} />
          </mesh>
          <mesh position={[segCenterX, 0.09, trimZ]} material={baseboardMaterial}>
            <boxGeometry args={[segWidth, 0.18, 0.02]} />
          </mesh>
        </RigidBody>
      )
    }

    return <group key={side}>{segments}</group>
  }

  // Helper for West and East walls (spanning Z axis at a fixed X)
  const renderZWall = (side: 'west' | 'east', boundaryX: number) => {
    // Inward offset so wall boxes sit flush against boundary without overlapping adjacent rooms
    const actualX = side === 'west' ? boundaryX + wallThickness / 2 : boundaryX - wallThickness / 2
    // Interior room face baseboard trim (clean 0.02m molding strip on inside face only)
    const trimX = side === 'west' ? boundaryX + wallThickness + 0.01 : boundaryX - wallThickness - 0.01

    const openings = doorways
      .filter((d) => d.side === side)
      .sort((a, b) => a.center - b.center)

    const segments: React.ReactNode[] = []
    let currentZ = minZ

    openings.forEach((op, idx) => {
      const doorMin = Math.max(minZ, op.center - op.width / 2)
      const doorMax = Math.min(maxZ, op.center + op.width / 2)

      // Solid wall segment before opening
      if (doorMin > currentZ + 0.05) {
        const segLength = doorMin - currentZ
        const segCenterZ = currentZ + segLength / 2
        segments.push(
          <RigidBody key={`${side}-seg-${idx}`} type="fixed" colliders="cuboid">
            <mesh position={[actualX, height / 2, segCenterZ]} material={wallMaterial} castShadow receiveShadow>
              <boxGeometry args={[wallThickness, height, segLength]} />
            </mesh>
            <mesh position={[trimX, 0.09, segCenterZ]} material={baseboardMaterial}>
              <boxGeometry args={[0.02, 0.18, segLength]} />
            </mesh>
          </RigidBody>
        )
      }

      // Lintel above opening
      const lintelH = Math.max(0.1, height - op.height)
      const lintelCenterY = op.height + lintelH / 2
      segments.push(
        <RigidBody key={`${side}-lintel-${idx}`} type="fixed" colliders="cuboid">
          <mesh position={[actualX, lintelCenterY, op.center]} material={wallMaterial} castShadow receiveShadow>
            <boxGeometry args={[wallThickness, lintelH, op.width]} />
          </mesh>
        </RigidBody>
      )

      currentZ = doorMax
    })

    // Remaining segment after last opening
    if (currentZ < maxZ - 0.05) {
      const segLength = maxZ - currentZ
      const segCenterZ = currentZ + segLength / 2
      segments.push(
        <RigidBody key={`${side}-seg-end`} type="fixed" colliders="cuboid">
          <mesh position={[actualX, height / 2, segCenterZ]} material={wallMaterial} castShadow receiveShadow>
            <boxGeometry args={[wallThickness, height, segLength]} />
          </mesh>
          <mesh position={[trimX, 0.09, segCenterZ]} material={baseboardMaterial}>
            <boxGeometry args={[0.02, 0.18, segLength]} />
          </mesh>
        </RigidBody>
      )
    }

    return <group key={side}>{segments}</group>
  }

  return (
    <group>
      {/* 1. Walkable Floor with Physics and Conditional TeleportTarget for Accessible Rooms */}
      <RigidBody type="fixed" colliders="cuboid">
        {isAccessible ? (
          <TeleportTarget onTeleport={handleTeleport}>
            {/* Use thin box (not plane) so Rapier auto-detects a valid cuboid collider */}
            <mesh
              name={`floor-${_id}`}
              position={[centerX, -0.1, centerZ]}
              material={floorMaterial}
              receiveShadow
            >
              <boxGeometry args={[width, 0.2, length]} />
            </mesh>
          </TeleportTarget>
        ) : (
          <mesh
            name={`floor-${_id}`}
            position={[centerX, -0.1, centerZ]}
            material={floorMaterial}
            receiveShadow
            userData={{ teleportTarget: false }}
          >
            <boxGeometry args={[width, 0.2, length]} />
          </mesh>
        )}
      </RigidBody>

      {/* 2. Fully Enclosed Ceiling */}
      <RigidBody type="fixed" colliders="cuboid">
        {/* Thin box ceiling so Rapier generates a valid collision shape */}
        <mesh position={[centerX, height + 0.1, centerZ]} material={ceilingMaterial} receiveShadow>
          <boxGeometry args={[width, 0.2, length]} />
        </mesh>
      </RigidBody>

      {/* 3. Four Exact Axis-Aligned Walls */}
      {renderXWall('north', minZ)}
      {renderXWall('south', maxZ)}
      {renderZWall('west', minX)}
      {renderZWall('east', maxX)}

      {/* Interior furnishings & props */}
      {children}
    </group>
  )
}
