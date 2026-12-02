import { useMemo, useRef, memo } from 'react'
import { PointLight } from 'three'
import { useFrame } from '@react-three/fiber'
import { RigidBody } from '@react-three/rapier'
import { Room } from '../Room'
import { ROOM_BOUNDS, useGameStore } from '../../../stores/gameStore'
import {
  createWoodPlankTexture,
  createWallpaperTexture,
  createRugTexture,
} from '../../../utils/proceduralTextures'
import { DiceTrialController } from '../../gameplay/study/DiceTrialController'
import { StudyAmbience } from './StudyAmbience'

export const StudyRoom = memo(function StudyRoom() {
  const bounds = ROOM_BOUNDS.study
  const ceilingLightRef = useRef<PointLight>(null)

  const floorTex = useMemo(() => createWoodPlankTexture(false), [])
  const wallTex = useMemo(() => createWallpaperTexture('vintage'), [])
  const rugTex = useMemo(() => createRugTexture(), [])

  // Irregular subtle ceiling lamp flicker (Horror ambiance)
  const nextDipTime = useRef(3.5)
  const isDipping = useRef(false)
  const dipStartTime = useRef(0)
  const dipDuration = useRef(0.12)
  const dipDepth = useRef(0.3)

  useFrame(({ clock }) => {
    if (useGameStore.getState().activeRoom !== 'study') return

    const elapsed = clock.getElapsedTime()
    if (!isDipping.current && elapsed > nextDipTime.current) {
      isDipping.current = true
      dipStartTime.current = elapsed
      dipDuration.current = 0.08 + Math.random() * 0.12
      dipDepth.current = 0.25 + Math.random() * 0.3
      nextDipTime.current = elapsed + 3.5 + Math.random() * 4.0
    }

    let factor = 1.0
    if (isDipping.current) {
      const p = (elapsed - dipStartTime.current) / dipDuration.current
      if (p >= 1.0) {
        isDipping.current = false
        factor = 1.0
      } else {
        factor = dipDepth.current + (1.0 - dipDepth.current) * Math.sin(p * Math.PI)
      }
    } else {
      factor = 1.0 + Math.sin(elapsed * 2.8) * 0.02
    }

    if (ceilingLightRef.current) {
      ceilingLightRef.current.intensity = 1.4 * factor
    }
  })

  return (
    <Room
      id="study"
      minX={bounds.minX}
      maxX={bounds.maxX}
      minZ={bounds.minZ}
      maxZ={bounds.maxZ}
      height={bounds.height}
      floorTexture={floorTex}
      wallTexture={wallTex}
      doorways={[
        // Opening to Corridor on East wall
        { side: 'east', center: 3.5, width: 1.2, height: 2.4 },
      ]}
    >
      {/* Persian Rug beneath the Dice Trial Setup */}
      <mesh position={[-8.8, 0.015, 3.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.6, 4.2]} />
        <meshStandardMaterial
          map={rugTex}
          roughness={0.7}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Ambient Warm Ceiling Pendant Light with Irregular Horror Flicker */}
      <pointLight
        ref={ceilingLightRef}
        position={[-8.5, 2.5, 3.5]}
        color="#fef3c7"
        intensity={1.4}
        distance={12}
      />

      {/* Question Board Focused Accent Illumination */}
      <pointLight
        position={[-11.6, 2.1, 3.5]}
        color="#fffbeb"
        intensity={2.0}
        distance={5}
      />

      {/* Massive Bookshelves on West Wall (Flanking Ornate Sections Framing the Question Board) */}
      {/* North Bookshelf Section */}
      <group position={[-12.5, 0, 1.0]} rotation={[0, Math.PI / 2, 0]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.8, 3.0, 0.45]} />
            <meshStandardMaterial color="#1c120c" roughness={0.7} />
          </mesh>
        </RigidBody>
        {[0.6, 1.2, 1.8, 2.4].map((y, rowIdx) => (
          <mesh key={`nb-${rowIdx}`} position={[0, y, 0.15]} castShadow>
            <boxGeometry args={[1.6, 0.35, 0.2]} />
            <meshStandardMaterial color={rowIdx % 2 === 0 ? '#451a03' : '#1e293b'} roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* South Bookshelf Section */}
      <group position={[-12.5, 0, 5.3]} rotation={[0, Math.PI / 2, 0]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.2, 3.0, 0.45]} />
            <meshStandardMaterial color="#1c120c" roughness={0.7} />
          </mesh>
        </RigidBody>
        {[0.6, 1.2, 1.8, 2.4].map((y, rowIdx) => (
          <mesh key={`sb-${rowIdx}`} position={[0, y, 0.15]} castShadow>
            <boxGeometry args={[1.0, 0.35, 0.2]} />
            <meshStandardMaterial color={rowIdx % 2 === 0 ? '#451a03' : '#1e293b'} roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* Room 1 Environmental Horror Effects (Level 1: Unease) */}
      <StudyAmbience />

      {/* PRODUCTION ROOM 1 DICE TRIAL GAMEPLAY SETUP */}
      {/* Wall-Mounted Question Board + 4 Answer Plaques + Aligned Blackened Mahogany Dice Table */}
      <DiceTrialController />
    </Room>
  )
})
