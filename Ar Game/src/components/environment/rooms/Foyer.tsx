import { useMemo, useRef, memo } from 'react'
import { Group } from 'three'
import { useFrame } from '@react-three/fiber'
import { RigidBody } from '@react-three/rapier'
import { Room } from '../Room'
import { Door } from '../Door'
import { CorridorDoubleDoor } from '../CorridorDoubleDoor'
import { FoyerWelcomeSignage } from '../FoyerWelcomeSignage'
import { TutorialStation } from '../../gameplay/tutorial/TutorialStation'
import { ROOM_BOUNDS, useGameStore } from '../../../stores/gameStore'
import {
  createWoodPlankTexture,
  createWallpaperTexture,
  createVictorianRugTexture,
  createPortraitTexture,
} from '../../../utils/proceduralTextures'

export const Foyer = memo(function Foyer() {
  const bounds = ROOM_BOUNDS.foyer
  const pendulumRef = useRef<Group>(null)
  const chandelierRef = useRef<Group>(null)

  const floorTex = useMemo(() => createWoodPlankTexture(false), [])
  const wallTex = useMemo(() => createWallpaperTexture('vintage'), [])
  const rugTex = useMemo(() => createVictorianRugTexture('foyer', 2.8, 6.0), [])
  const portraitTex = useMemo(() => createPortraitTexture('watcher'), [])

  // Chandelier slight flicker & pendulum swing (skip when occluded)
  useFrame(({ clock }) => {
    const state = useGameStore.getState()
    if (state.activeRoom !== 'foyer' && !state.isCorridorDoubleDoorOpen) return

    const t = clock.getElapsedTime()
    if (pendulumRef.current) {
      pendulumRef.current.rotation.z = Math.sin(t * 2.5) * 0.15
    }
    if (chandelierRef.current) {
      chandelierRef.current.rotation.z = Math.sin(t * 0.8) * 0.015
    }
  })

  return (
    <Room
      id="foyer"
      minX={bounds.minX}
      maxX={bounds.maxX}
      minZ={bounds.minZ}
      maxZ={bounds.maxZ}
      height={bounds.height}
      floorTexture={floorTex}
      wallTexture={wallTex}
      doorways={[
        // Opening to Corridor on North wall
        { side: 'north', center: 0, width: 3.6, height: 3.0 },
      ]}
    >
      {/* Heavy Sealed Front Double Door at South Wall */}
      <Door id="door_front" />

      {/* Interactive Victorian Double Door at North Corridor Entrance */}
      <CorridorDoubleDoor />

      {/* Victorian Entrance Foyer Identity Signboard & Directional Plaques */}
      <FoyerWelcomeSignage />

      {/* Persian Runner Rug in Center */}
      <mesh position={[0, 0.015, 10.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.8, 6.0]} />
        <meshStandardMaterial map={rugTex} roughness={0.7} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>

      {/* Grand Chandelier in Center */}
      <group position={[0, bounds.height - 0.2, 10.5]} ref={chandelierRef}>
        {/* Chain */}
        <mesh position={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.8, 8]} />
          <meshStandardMaterial color="#2d2218" metalness={0.8} roughness={0.3} />
        </mesh>
        {/* Chandelier Ring */}
        <mesh position={[0, 0, 0]}>
          <torusGeometry args={[0.7, 0.04, 8, 16]} />
          <meshStandardMaterial color="#c49a45" metalness={0.85} roughness={0.35} />
        </mesh>
        {/* Candle lights around ring */}
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const angle = (i * Math.PI) / 3
          const cx = Math.cos(angle) * 0.7
          const cz = Math.sin(angle) * 0.7
          return (
            <group key={i} position={[cx, 0.1, cz]}>
              <mesh>
                <cylinderGeometry args={[0.02, 0.02, 0.2, 8]} />
                <meshStandardMaterial color="#fef3c7" roughness={0.5} />
              </mesh>
              {/* Flame */}
              <mesh position={[0, 0.12, 0]}>
                <sphereGeometry args={[0.03, 8, 8]} />
                <meshBasicMaterial color="#fffbeb" />
              </mesh>
            </group>
          )
        })}
        {/* Main Foyer Warm Light (Restricted to Foyer bounds Z: 6.0 to 15.0) */}
        <pointLight
          position={[0, -0.2, 0]}
          color="#ffdf7e"
          intensity={2.2}
          distance={10.5}
        />
      </group>

      {/* Grandfather Clock against East Wall */}
      <group position={[4.5, 0, 12]} rotation={[0, -Math.PI / 2, 0]}>
        <RigidBody type="fixed" colliders="cuboid">
          {/* Main Case */}
          <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.7, 2.4, 0.45]} />
            <meshStandardMaterial color="#241710" roughness={0.6} />
          </mesh>
          {/* Glass Door Inset */}
          <mesh position={[0, 1.0, 0.23]}>
            <boxGeometry args={[0.45, 1.2, 0.02]} />
            <meshStandardMaterial
              color="#38bdf8"
              transparent
              opacity={0.25}
              roughness={0.1}
            />
          </mesh>
          {/* Clock Face */}
          <mesh position={[0, 1.85, 0.23]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.02, 32]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.5} />
          </mesh>
          {/* Hands */}
          <mesh position={[0, 1.85, 0.25]}>
            <boxGeometry args={[0.02, 0.16, 0.01]} />
            <meshBasicMaterial color="#000000" />
          </mesh>
        </RigidBody>
        {/* Swinging Pendulum */}
        <group position={[0, 1.4, 0.12]} ref={pendulumRef}>
          <mesh position={[0, -0.4, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.8, 8]} />
            <meshStandardMaterial color="#b39750" metalness={0.8} />
          </mesh>
          <mesh position={[0, -0.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.02, 16]} />
            <meshStandardMaterial color="#b39750" metalness={0.9} />
          </mesh>
        </group>
      </group>

      {/* Creepy Portrait on West Wall with watching eyes */}
      <group position={[-4.85, 2.0, 10.5]} rotation={[0, Math.PI / 2, 0]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[1.2, 1.6, 0.08]} />
          <meshStandardMaterial map={portraitTex} roughness={0.5} />
        </mesh>
        {/* Subtle red focal light on painting */}
        <pointLight position={[0, 0, 0.4]} color="#e11d48" intensity={0.2} distance={2.5} />
      </group>

      {/* Vintage Coat Rack in Corner */}
      <group position={[-4.2, 0, 14.0]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 1.0, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.06, 2.0, 8]} />
            <meshStandardMaterial color="#1f1612" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.3, 0.3, 0.08, 12]} />
            <meshStandardMaterial color="#1f1612" roughness={0.7} />
          </mesh>
        </RigidBody>
      </group>

      {/* Interactive Probability Tutorial Station & Wall Board along West Perimeter */}
      <TutorialStation />
    </Room>
  )
})
