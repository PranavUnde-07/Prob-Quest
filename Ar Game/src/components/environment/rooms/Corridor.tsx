import { useMemo, useRef, memo } from 'react'
import { PointLight } from 'three'
import { useFrame } from '@react-three/fiber'
import { RigidBody } from '@react-three/rapier'
import { Room } from '../Room'
import { Door } from '../Door'
import { CorridorCountdownClock } from '../CorridorCountdownClock'
import { ROOM_BOUNDS, useGameStore } from '../../../stores/gameStore'
import {
  createWoodPlankTexture,
  createWallpaperTexture,
  createVictorianRugTexture,
  createPortraitTexture,
} from '../../../utils/proceduralTextures'

export const Corridor = memo(function Corridor() {
  const bounds = ROOM_BOUNDS.corridor

  const floorTex = useMemo(() => createWoodPlankTexture(true), [])
  const wallTex = useMemo(() => createWallpaperTexture('crimson'), [])
  const rugTex = useMemo(() => createVictorianRugTexture('corridor', 1.8, 13.5), [])
  const portraitSigil = useMemo(() => createPortraitTexture('sigil'), [])
  const portraitAncestor = useMemo(() => createPortraitTexture('ancestor'), [])

  // Light flicker references
  const lightRef1 = useRef<PointLight>(null)
  const lightRef2 = useRef<PointLight>(null)
  const lightRef3 = useRef<PointLight>(null)

  useFrame(({ clock }) => {
    const state = useGameStore.getState()
    if (state.activeRoom !== 'corridor') return

    const t = clock.getElapsedTime()
    // Realistic subtle light flicker
    if (lightRef1.current) {
      lightRef1.current.intensity = 1.3 + Math.sin(t * 12) * 0.15 + Math.sin(t * 31) * 0.08
    }
    if (lightRef2.current) {
      lightRef2.current.intensity = 1.4 + Math.cos(t * 15) * 0.16 + Math.sin(t * 27) * 0.08
    }
    if (lightRef3.current) {
      lightRef3.current.intensity = 1.2 + Math.sin(t * 9) * 0.14 + Math.cos(t * 41) * 0.06
    }
  })

  return (
    <Room
      id="corridor"
      minX={bounds.minX}
      maxX={bounds.maxX}
      minZ={bounds.minZ}
      maxZ={bounds.maxZ}
      height={bounds.height}
      floorTexture={floorTex}
      wallTexture={wallTex}
      doorways={[
        // Opening to Master Bedroom on North wall
        { side: 'north', center: 0, width: 1.2, height: 2.4 },
        // Grand Opening to Foyer on South wall
        { side: 'south', center: 0, width: 3.6, height: 3.0 },
        // West side doorways (Study & Dining)
        { side: 'west', center: 3.5, width: 1.2, height: 2.4 },
        { side: 'west', center: -4.0, width: 1.2, height: 2.4 },
        // East side doorways (Parlor & Lab)
        { side: 'east', center: 3.5, width: 1.2, height: 2.4 },
        { side: 'east', center: -4.0, width: 1.2, height: 2.4 },
      ]}
    >
      {/* Doors connected to Corridor */}
      <Door id="door_study" />
      <Door id="door_parlor" />
      <Door id="door_dining" />
      <Door id="door_lab" />
      <Door id="door_bedroom" />

      {/* Wall-mounted Digital Countdown Display */}
      <CorridorCountdownClock />

      {/* Long Crimson Runner Carpet */}
      <mesh position={[0, 0.015, -1.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.8, 13.5]} />
        <meshStandardMaterial
          map={rugTex}
          roughness={0.7}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Hallway Sconces & Flickering Lights */}
      {/* Sconce 1 (South end) */}
      <group position={[-1.85, 2.1, 1.0]}>
        <mesh castShadow>
          <boxGeometry args={[0.08, 0.25, 0.15]} />
          <meshStandardMaterial color="#3b2b1e" metalness={0.7} />
        </mesh>
        <pointLight
          ref={lightRef1}
          color="#f59e0b"
          intensity={1.4}
          distance={10}
        />
      </group>

      {/* Sconce 2 (Midway, East side) */}
      <group position={[1.85, 2.1, -1.0]}>
        <mesh castShadow>
          <boxGeometry args={[0.08, 0.25, 0.15]} />
          <meshStandardMaterial color="#3b2b1e" metalness={0.7} />
        </mesh>
        <pointLight
          ref={lightRef2}
          color="#f59e0b"
          intensity={1.5}
          distance={10}
        />
      </group>

      {/* Sconce 3 (North end near Bedroom) */}
      <group position={[-1.85, 2.1, -6.0]}>
        <mesh castShadow>
          <boxGeometry args={[0.08, 0.25, 0.15]} />
          <meshStandardMaterial color="#3b2b1e" metalness={0.7} />
        </mesh>
        <pointLight
          ref={lightRef3}
          color="#f59e0b"
          intensity={1.3}
          distance={10}
        />
      </group>

      {/* Hallway Console Table with Candelabra */}
      <group position={[-1.6, 0, -1.0]} rotation={[0, Math.PI / 2, 0]}>
        <RigidBody type="fixed" colliders="cuboid">
          {/* Tabletop */}
          <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.2, 0.06, 0.5]} />
            <meshStandardMaterial color="#251a14" roughness={0.6} />
          </mesh>
          {/* Legs */}
          <mesh position={[-0.5, 0.35, -0.2]} castShadow>
            <cylinderGeometry args={[0.025, 0.02, 0.75, 8]} />
            <meshStandardMaterial color="#1a120d" roughness={0.7} />
          </mesh>
          <mesh position={[0.5, 0.35, -0.2]} castShadow>
            <cylinderGeometry args={[0.025, 0.02, 0.75, 8]} />
            <meshStandardMaterial color="#1a120d" roughness={0.7} />
          </mesh>
          <mesh position={[-0.5, 0.35, 0.2]} castShadow>
            <cylinderGeometry args={[0.025, 0.02, 0.75, 8]} />
            <meshStandardMaterial color="#1a120d" roughness={0.7} />
          </mesh>
          <mesh position={[0.5, 0.35, 0.2]} castShadow>
            <cylinderGeometry args={[0.025, 0.02, 0.75, 8]} />
            <meshStandardMaterial color="#1a120d" roughness={0.7} />
          </mesh>
          {/* Candelabra */}
          <mesh position={[0, 0.95, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.08, 0.35, 8]} />
            <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
          </mesh>
        </RigidBody>
      </group>

      {/* Paintings along hallway */}
      <mesh position={[1.85, 1.9, 0.5]} rotation={[0, -Math.PI / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 1.2, 0.05]} />
        <meshStandardMaterial map={portraitAncestor} roughness={0.5} />
      </mesh>

      <mesh position={[-1.85, 1.9, -2.5]} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 1.2, 0.05]} />
        <meshStandardMaterial map={portraitSigil} roughness={0.5} />
      </mesh>
    </Room>
  )
})
