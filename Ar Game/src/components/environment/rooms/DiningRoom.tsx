import { useMemo, memo } from 'react'
import { RigidBody } from '@react-three/rapier'
import { Room } from '../Room'
import { ROOM_BOUNDS } from '../../../stores/gameStore'
import {
  createWoodPlankTexture,
  createWallpaperTexture,
  createRugTexture,
} from '../../../utils/proceduralTextures'
import { UrnExperimentController } from '../../gameplay/urn/UrnExperimentController'

export const DiningRoom = memo(function DiningRoom() {
  const bounds = ROOM_BOUNDS.dining

  const floorTex = useMemo(() => createWoodPlankTexture(false), [])
  const wallTex = useMemo(() => createWallpaperTexture('vintage'), [])
  const rugTex = useMemo(() => createRugTexture(), [])

  return (
    <Room
      id="dining"
      minX={bounds.minX}
      maxX={bounds.maxX}
      minZ={bounds.minZ}
      maxZ={bounds.maxZ}
      height={bounds.height}
      floorTexture={floorTex}
      wallTexture={wallTex}
      doorways={[
        // Opening to Corridor on East wall
        { side: 'east', center: -4.0, width: 1.2, height: 2.4 },
      ]}
    >
      {/* Long Dining Rug */}
      <mesh position={[-7.5, 0.015, -4.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4.5, 5.5]} />
        <meshStandardMaterial map={rugTex} roughness={0.7} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>

      {/* Grand Banquet Table */}
      {/* Standard Ergonomic Height: Tabletop top surface at Y = 0.75m */}
      <group position={[-7.5, 0, -4.5]}>
        <RigidBody type="fixed" colliders="cuboid">
          {/* Tabletop */}
          <mesh position={[0, 0.71, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.8, 0.08, 4.4]} />
            <meshStandardMaterial color="#2b1a11" roughness={0.6} />
          </mesh>
          {/* Table Legs */}
          <mesh position={[-0.7, 0.335, -1.8]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.67, 8]} />
            <meshStandardMaterial color="#1f120c" roughness={0.7} />
          </mesh>
          {/* Table Legs */}
          <mesh position={[0.7, 0.335, -1.8]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.67, 8]} />
            <meshStandardMaterial color="#1f120c" roughness={0.7} />
          </mesh>
          <mesh position={[-0.7, 0.335, 1.8]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.67, 8]} />
            <meshStandardMaterial color="#1f120c" roughness={0.7} />
          </mesh>
          <mesh position={[0.7, 0.335, 1.8]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.67, 8]} />
            <meshStandardMaterial color="#1f120c" roughness={0.7} />
          </mesh>
        </RigidBody>

        {/* Silver Candelabra on Table ends (framing the experiment station) */}
        <group position={[0, 0.75, -1.6]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.04, 0.08, 0.45, 8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.25} />
          </mesh>
          {/* Candle Flame Light */}
          <pointLight color="#fde047" intensity={1.2} distance={8} />
        </group>

        <group position={[0, 0.75, 1.6]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.04, 0.08, 0.45, 8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.25} />
          </mesh>
          <pointLight color="#fde047" intensity={1.2} distance={8} />
        </group>

        {/* Grand Dining Pendant Chandelier Light */}
        <pointLight position={[0, 2.2, 0]} color="#fde68a" intensity={1.5} distance={12} />

        {/* Tarnished Cloches & Plates on table outer ends */}
        {[-1.9, 1.9].map((z, idx) => (
          <group key={idx} position={[0, 0.77, z]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.18, 0.18, 0.02, 16]} />
              <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.08, 0]} castShadow>
              <sphereGeometry args={[0.12, 12, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.3} />
            </mesh>
          </group>
        ))}

        {/* High-backed Dining Chairs */}
        {[-1.4, -0.7, 0.7, 1.4].map((z, i) => (
          <group key={i}>
            {/* Left side chair */}
            <group position={[-1.2, 0, z]} rotation={[0, Math.PI / 2, 0]}>
              <mesh position={[0, 0.45, 0]} castShadow>
                <boxGeometry args={[0.45, 0.06, 0.45]} />
                <meshStandardMaterial color="#451a03" roughness={0.7} />
              </mesh>
              <mesh position={[0, 0.9, -0.2]} castShadow>
                <boxGeometry args={[0.45, 0.9, 0.05]} />
                <meshStandardMaterial color="#381402" roughness={0.7} />
              </mesh>
            </group>
            {/* Right side chair */}
            <group position={[1.2, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
              <mesh position={[0, 0.45, 0]} castShadow>
                <boxGeometry args={[0.45, 0.06, 0.45]} />
                <meshStandardMaterial color="#451a03" roughness={0.7} />
              </mesh>
              <mesh position={[0, 0.9, -0.2]} castShadow>
                <boxGeometry args={[0.45, 0.9, 0.05]} />
                <meshStandardMaterial color="#381402" roughness={0.7} />
              </mesh>
            </group>
          </group>
        ))}
      </group>

      {/* PRODUCTION ROOM 3 URN EXPERIMENT GAMEPLAY SETUP */}
      {/* Wall-Mounted Question Board on West Wall + Urn Experiment Station on Banquet Table */}
      <UrnExperimentController />
    </Room>
  )
})

