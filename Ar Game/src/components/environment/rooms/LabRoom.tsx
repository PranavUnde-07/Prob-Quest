import { useMemo, memo } from 'react'
import { RigidBody } from '@react-three/rapier'
import { Room } from '../Room'
import { LabMachineController } from '../../gameplay/lab/LabMachineController'
import { ROOM_BOUNDS } from '../../../stores/gameStore'
import {
  createWoodPlankTexture,
  createWallpaperTexture,
  createPortraitTexture,
} from '../../../utils/proceduralTextures'

export const LabRoom = memo(function LabRoom() {
  const bounds = ROOM_BOUNDS.lab

  const floorTex = useMemo(() => createWoodPlankTexture(true), [])
  const wallTex = useMemo(() => createWallpaperTexture('decayed'), [])
  const sigilTex = useMemo(() => createPortraitTexture('sigil'), [])

  return (
    <Room
      id="lab"
      minX={bounds.minX}
      maxX={bounds.maxX}
      minZ={bounds.minZ}
      maxZ={bounds.maxZ}
      height={bounds.height}
      floorTexture={floorTex}
      wallTexture={wallTex}
      doorways={[
        // Opening to Corridor on West wall
        { side: 'west', center: -4.0, width: 1.2, height: 2.4 },
      ]}
    >
      {/* Occult Probability Chalk Circle on Floor */}
      <mesh position={[7.5, 0.015, -4.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4.5, 4.5]} />
        <meshStandardMaterial
          map={sigilTex}
          roughness={0.7}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Laboratory Workbench against East Wall (shifted to side to clear Question Board) */}
      {/* Standard Ergonomic Height: Tabletop top surface at Y = 0.75m */}
      <group position={[12.2, 0, -2.1]} rotation={[0, -Math.PI / 2, 0]}>
        <RigidBody type="fixed" colliders="cuboid">
          {/* Heavy Slate Workbench Tabletop */}
          <mesh position={[0, 0.71, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.8, 0.08, 1.2]} />
            <meshStandardMaterial color="#1e293b" roughness={0.7} />
          </mesh>
          {/* Iron Frame Legs */}
          <mesh position={[-0.75, 0.335, 0]} castShadow>
            <boxGeometry args={[0.08, 0.67, 1.0]} />
            <meshStandardMaterial color="#0f172a" roughness={0.8} />
          </mesh>
          <mesh position={[0.75, 0.335, 0]} castShadow>
            <boxGeometry args={[0.08, 0.67, 1.0]} />
            <meshStandardMaterial color="#0f172a" roughness={0.8} />
          </mesh>
        </RigidBody>

        {/* Glowing Chemical Apparatus / Potion Bottles */}
        {/* Glowing Cyan Flask */}
        <group position={[-0.6, 0.82, 0.2]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.08, 0.14, 0.28, 16]} />
            <meshStandardMaterial color="#06b6d4" transparent opacity={0.75} roughness={0.1} />
          </mesh>
          <pointLight color="#22d3ee" intensity={1.0} distance={5} />
        </group>

        {/* Glowing Emerald Beaker */}
        <group position={[0.6, 0.82, 0.2]}>
          <mesh castShadow>
            <coneGeometry args={[0.15, 0.32, 16]} />
            <meshStandardMaterial color="#10b981" transparent opacity={0.75} roughness={0.1} />
          </mesh>
          <pointLight color="#34d399" intensity={1.0} distance={5} />
        </group>

        {/* Occult Bunsen burner with tiny blue flame */}
        <group position={[0.6, 0.79, -0.2]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.05, 0.05, 0.14, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.9} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <coneGeometry args={[0.03, 0.08, 8]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          <pointLight color="#38bdf8" intensity={0.8} distance={4} />
        </group>

        {/* Overhead Alchemical Laboratory Cage Pendant */}
        <pointLight position={[0, 2.0, 0]} color="#67e8f9" intensity={1.4} distance={12} />
      </group>

      {/* Chalkboard with Probability Wave Equations on North Wall */}
      <group position={[7.5, 1.9, -7.85]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[3.2, 1.6, 0.06]} />
          <meshStandardMaterial color="#0f172a" roughness={0.9} />
        </mesh>
        {/* Wooden Frame */}
        <mesh>
          <boxGeometry args={[3.3, 1.7, 0.04]} />
          <meshStandardMaterial color="#33241b" roughness={0.7} />
        </mesh>
      </group>

      {/* Glass Specimen Cabinet on South Wall */}
      <group position={[7.5, 0, -1.25]} rotation={[0, Math.PI, 0]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.0, 2.4, 0.5]} />
            <meshStandardMaterial color="#1c1917" roughness={0.6} />
          </mesh>
          {/* Glass Shelves */}
          <mesh position={[0, 1.2, 0.24]}>
            <boxGeometry args={[1.8, 2.1, 0.02]} />
            <meshStandardMaterial color="#38bdf8" transparent opacity={0.3} roughness={0.1} />
          </mesh>
        </RigidBody>
        <pointLight position={[0, 1.5, 0.5]} color="#10b981" intensity={1.5} distance={6} />
      </group>

      {/* PRODUCTION ROOM 4 ALCHEMIST PROBABILITY MACHINE & WALL QUESTION BOARD */}
      <LabMachineController />
    </Room>
  )
})
