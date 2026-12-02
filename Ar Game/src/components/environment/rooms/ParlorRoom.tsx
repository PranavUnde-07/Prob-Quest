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
  createPortraitTexture,
} from '../../../utils/proceduralTextures'
import { CardTrialController } from '../../gameplay/parlor/CardTrialController'

export const ParlorRoom = memo(function ParlorRoom() {
  const bounds = ROOM_BOUNDS.parlor

  const floorTex = useMemo(() => createWoodPlankTexture(false), [])
  const wallTex = useMemo(() => createWallpaperTexture('crimson'), [])
  const rugTex = useMemo(() => createRugTexture(), [])
  const portraitTex = useMemo(() => createPortraitTexture('ancestor'), [])

  const fireLightRef = useRef<PointLight>(null)

  // Fireplace flickering light
  useFrame(({ clock }) => {
    if (useGameStore.getState().activeRoom !== 'parlor') return

    const t = clock.getElapsedTime()
    if (fireLightRef.current) {
      fireLightRef.current.intensity = 2.6 + Math.sin(t * 14) * 0.35 + Math.cos(t * 23) * 0.2
    }
  })

  return (
    <Room
      id="parlor"
      minX={bounds.minX}
      maxX={bounds.maxX}
      minZ={bounds.minZ}
      maxZ={bounds.maxZ}
      height={bounds.height}
      floorTexture={floorTex}
      wallTexture={wallTex}
      doorways={[
        // Opening to Corridor on West wall
        { side: 'west', center: 3.5, width: 1.2, height: 2.4 },
      ]}
    >
      {/* Decayed Oval Rug */}
      <mesh position={[7.5, 0.015, 3.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4.2, 3.8]} />
        <meshStandardMaterial map={rugTex} roughness={0.7} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>


      {/* Stone Fireplace against East Wall */}
      <group position={[12.35, 0, 3.0]} rotation={[0, -Math.PI / 2, 0]}>
        <RigidBody type="fixed" colliders="cuboid">
          {/* Fireplace Mantle */}
          <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.4, 2.4, 0.7]} />
            <meshStandardMaterial color="#2d2926" roughness={0.9} />
          </mesh>
          {/* Firebox Hearth Opening (inner void) */}
          <mesh position={[0, 0.6, 0.15]}>
            <boxGeometry args={[1.2, 1.0, 0.5]} />
            <meshBasicMaterial color="#080808" />
          </mesh>
          {/* Embers / Burnt Wood Logs */}
          <mesh position={[0, 0.2, 0.1]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 0.7, 8]} />
            <meshStandardMaterial color="#1f120c" roughness={0.9} />
          </mesh>
        </RigidBody>

        {/* Flickering Fireplace Glow */}
        <pointLight
          ref={fireLightRef}
          position={[0, 0.6, 0.5]}
          color="#ea580c"
          intensity={1.6}
          distance={9}
        />

        {/* Ambient Room Chandelier / Fill Light */}
        <pointLight position={[-4.5, 2.8, 0]} color="#cbd5e1" intensity={1.1} distance={11} />

        {/* Mantle Clock stopped at 3:33 */}
        <mesh position={[0, 2.5, -0.05]} castShadow>
          <boxGeometry args={[0.4, 0.3, 0.2]} />
          <meshStandardMaterial color="#92400e" roughness={0.5} />
        </mesh>
      </group>

      {/* Victorian Velvet Armchairs near Fireplace */}
      <group position={[10.2, 0, 1.6]} rotation={[0, -0.8, 0]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[0.8, 0.2, 0.75]} />
            <meshStandardMaterial color="#581c20" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.9, -0.3]} castShadow>
            <boxGeometry args={[0.8, 0.75, 0.18]} />
            <meshStandardMaterial color="#581c20" roughness={0.8} />
          </mesh>
        </RigidBody>
      </group>

      {/* Antique Portrait on South Wall */}
      <mesh position={[7.5, 2.0, 0.15]} rotation={[0, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.4, 1.6, 0.06]} />
        <meshStandardMaterial map={portraitTex} roughness={0.5} />
      </mesh>

      {/* PRODUCTION ROOM 2 CARD PROBABILITY GAMEPLAY SETUP */}
      {/* Wall-Mounted Question Board on North Wall + Victorian Mahogany Card Table */}
      <CardTrialController />
    </Room>
  )
})
