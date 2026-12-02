import { useRef } from 'react'
import { Group } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { RigidBody } from '@react-three/rapier'
import { Foyer } from './rooms/Foyer'
import { Corridor } from './rooms/Corridor'
import { StudyRoom } from './rooms/StudyRoom'
import { ParlorRoom } from './rooms/ParlorRoom'
import { DiningRoom } from './rooms/DiningRoom'
import { LabRoom } from './rooms/LabRoom'
import { Bedroom } from './rooms/Bedroom'
import { useGameStore } from '../../stores/gameStore'

export function House() {
  const foyerRef = useRef<Group>(null)
  const corridorRef = useRef<Group>(null)
  const studyRef = useRef<Group>(null)
  const parlorRef = useRef<Group>(null)
  const diningRef = useRef<Group>(null)
  const labRef = useRef<Group>(null)
  const bedroomRef = useRef<Group>(null)

  const { camera } = useThree()

  // =========================================================================
  // HIGH-PERFORMANCE SPATIAL ROOM OCCLUSION & VISIBILITY MATRIX
  // Prevents mobile VR GPU/CPU exhaustion by culling occluded rooms.
  // Updated imperatively in useFrame directly on Three.js Group nodes:
  // - Zero React component re-renders when walking (no Zustand playerPosition subscription).
  // - Setting group.visible = false immediately skips Three.js traversal, matrix updates,
  //   materials, and draw calls for occluded rooms while preserving Rapier physics colliders.
  // =========================================================================
  useFrame(() => {
    const state = useGameStore.getState()
    const activeRoom = state.activeRoom
    const doors = state.doors
    const isCorridorDoubleDoorOpen = state.isCorridorDoubleDoorOpen
    const pz = camera.position.z

    const isFoyerVisible =
      activeRoom === 'foyer' ||
      (activeRoom === 'corridor' && (isCorridorDoubleDoorOpen || pz >= 4.5))

    const isCorridorVisible =
      activeRoom === 'corridor' ||
      (activeRoom === 'foyer' && (isCorridorDoubleDoorOpen || pz <= 7.0)) ||
      activeRoom === 'study' ||
      activeRoom === 'parlor' ||
      activeRoom === 'dining' ||
      activeRoom === 'lab' ||
      activeRoom === 'bedroom'

    const isStudyVisible =
      activeRoom === 'study' ||
      (activeRoom === 'corridor' && (doors.door_study?.isOpen || (pz >= 1.5 && pz <= 5.5)))

    const isParlorVisible =
      activeRoom === 'parlor' ||
      (activeRoom === 'corridor' && (doors.door_parlor?.isOpen || (pz >= 1.5 && pz <= 5.5)))

    const isDiningVisible =
      activeRoom === 'dining' ||
      (activeRoom === 'corridor' && (doors.door_dining?.isOpen || (pz <= -1.5 && pz >= -6.5)))

    const isLabVisible =
      activeRoom === 'lab' ||
      (activeRoom === 'corridor' && (doors.door_lab?.isOpen || (pz <= -1.5 && pz >= -6.5)))

    const isBedroomVisible =
      activeRoom === 'bedroom' ||
      (activeRoom === 'corridor' && (doors.door_bedroom?.isOpen || pz <= -6.0))

    if (foyerRef.current && foyerRef.current.visible !== isFoyerVisible) {
      foyerRef.current.visible = isFoyerVisible
    }
    if (corridorRef.current && corridorRef.current.visible !== isCorridorVisible) {
      corridorRef.current.visible = isCorridorVisible
    }
    if (studyRef.current && studyRef.current.visible !== isStudyVisible) {
      studyRef.current.visible = isStudyVisible
    }
    if (parlorRef.current && parlorRef.current.visible !== isParlorVisible) {
      parlorRef.current.visible = isParlorVisible
    }
    if (diningRef.current && diningRef.current.visible !== isDiningVisible) {
      diningRef.current.visible = isDiningVisible
    }
    if (labRef.current && labRef.current.visible !== isLabVisible) {
      labRef.current.visible = isLabVisible
    }
    if (bedroomRef.current && bedroomRef.current.visible !== isBedroomVisible) {
      bedroomRef.current.visible = isBedroomVisible
    }
  })

  return (
    <group name="mansion-world">
      {/* 1. Interior Rooms with Dynamic Spatial Occlusion */}
      <group ref={foyerRef} name="foyer-room-group">
        <Foyer />
      </group>

      <group ref={corridorRef} name="corridor-room-group">
        <Corridor />
      </group>

      <group ref={studyRef} name="study-room-group">
        <StudyRoom />
      </group>

      <group ref={parlorRef} name="parlor-room-group">
        <ParlorRoom />
      </group>

      <group ref={diningRef} name="dining-room-group">
        <DiningRoom />
      </group>

      <group ref={labRef} name="lab-room-group">
        <LabRoom />
      </group>

      <group ref={bedroomRef} name="bedroom-room-group">
        <Bedroom />
      </group>

      {/* 2. Complete Outer Boundary Enclosure */}
      {/* Solid Perimeter Outer Shell ensuring zero visual leaks and impassable physics */}
      <group>
        {/* Exterior Foundation Base Floor below rooms */}
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, -0.6, -1.0]} receiveShadow>
            <boxGeometry args={[32.0, 0.8, 36.0]} />
            <meshStandardMaterial color="#08080a" roughness={0.95} />
          </mesh>
        </RigidBody>

        {/* Master Exterior Roof / Top Cap above all rooms */}
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 4.2, -1.0]}>
            <boxGeometry args={[32.0, 0.4, 36.0]} />
            <meshStandardMaterial color="#050508" roughness={0.95} />
          </mesh>
        </RigidBody>

        {/* Outer Perimeter Far-North Wall */}
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 2.0, -17.8]}>
            <boxGeometry args={[32.0, 4.8, 0.8]} />
            <meshStandardMaterial color="#0a0a0e" roughness={0.9} />
          </mesh>
        </RigidBody>

        {/* Outer Perimeter Far-South Wall */}
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 2.0, 15.8]}>
            <boxGeometry args={[32.0, 4.8, 0.8]} />
            <meshStandardMaterial color="#0a0a0e" roughness={0.9} />
          </mesh>
        </RigidBody>

        {/* Outer Perimeter Far-West Wall */}
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[-13.8, 2.0, -1.0]}>
            <boxGeometry args={[0.8, 4.8, 36.0]} />
            <meshStandardMaterial color="#0a0a0e" roughness={0.9} />
          </mesh>
        </RigidBody>

        {/* Outer Perimeter Far-East Wall */}
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[13.8, 2.0, -1.0]}>
            <boxGeometry args={[0.8, 4.8, 36.0]} />
            <meshStandardMaterial color="#0a0a0e" roughness={0.9} />
          </mesh>
        </RigidBody>
      </group>
    </group>
  )
}
