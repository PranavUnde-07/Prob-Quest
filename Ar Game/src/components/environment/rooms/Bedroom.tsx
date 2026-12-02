import { useMemo, memo } from 'react'
import { RigidBody } from '@react-three/rapier'
import { Room } from '../Room'
import { FinalVaultChallenge } from '../../gameplay/FinalVaultChallenge'
import { ROOM_BOUNDS } from '../../../stores/gameStore'
import {
  createWoodPlankTexture,
  createWallpaperTexture,
  createRugTexture,
} from '../../../utils/proceduralTextures'

export const Bedroom = memo(function Bedroom() {
  const bounds = ROOM_BOUNDS.bedroom

  const floorTex = useMemo(() => createWoodPlankTexture(true), [])
  const wallTex = useMemo(() => createWallpaperTexture('vintage'), [])
  const rugTex = useMemo(() => createRugTexture(), [])

  return (
    <Room
      id="bedroom"
      minX={bounds.minX}
      maxX={bounds.maxX}
      minZ={bounds.minZ}
      maxZ={bounds.maxZ}
      height={bounds.height}
      floorTexture={floorTex}
      wallTexture={wallTex}
      doorways={[
        // Opening to Corridor on South wall
        { side: 'south', center: 0, width: 1.2, height: 2.4 },
      ]}
    >
      {/* Persian Rug in Center */}
      <mesh position={[0, 0.015, -12.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
        <planeGeometry args={[5.0, 5.0]} />
        <meshStandardMaterial
          map={rugTex}
          roughness={0.7}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Occult Iron Cellar Hatch on the floor (Non-interactive decorative architectural feature) */}
      <group position={[0, 0.02, -13.0]}>
        {/* Iron Frame */}
        <mesh castShadow receiveShadow raycast={() => null}>
          <boxGeometry args={[1.8, 0.04, 1.8]} />
          <meshStandardMaterial color="#1e2022" metalness={0.9} roughness={0.4} />
        </mesh>
        {/* Iron Grate Bars */}
        <mesh position={[0, 0.03, 0]} raycast={() => null}>
          <boxGeometry args={[1.6, 0.02, 1.6]} />
          <meshStandardMaterial color="#0f1112" metalness={0.95} roughness={0.3} />
        </mesh>
      </group>

      {/* Canopy Four-Poster Bed on West Side */}
      <group position={[-5.0, 0, -13.0]}>
        <RigidBody type="fixed" colliders="cuboid">
          {/* Mattress & Base */}
          <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.4, 0.6, 2.8]} />
            <meshStandardMaterial color="#2c1a1d" roughness={0.8} />
          </mesh>
          {/* Headboard */}
          <mesh position={[0, 1.4, -1.35]} castShadow>
            <boxGeometry args={[2.4, 1.4, 0.1]} />
            <meshStandardMaterial color="#1a0f11" roughness={0.7} />
          </mesh>
          {/* Four Posts */}
          {[-1.15, 1.15].map((x, xi) =>
            [-1.35, 1.35].map((z, zi) => (
              <mesh key={`${xi}-${zi}`} position={[x, 1.5, z]} castShadow>
                <cylinderGeometry args={[0.04, 0.05, 3.0, 8]} />
                <meshStandardMaterial color="#1a0f11" roughness={0.7} />
              </mesh>
            ))
          )}
          {/* Canopy Roof Frame */}
          <mesh position={[0, 3.0, 0]} castShadow>
            <boxGeometry args={[2.4, 0.08, 2.8]} />
            <meshStandardMaterial color="#1a0f11" roughness={0.7} />
          </mesh>
        </RigidBody>
      </group>

      {/* High Barred Moonlit Window on North Wall */}
      <group position={[0, 2.4, -16.9]}>
        {/* Cold Pale Moonlight streaming through window */}
        <spotLight
          position={[0, 1.0, -1.0]}
          target-position={[0, 0, 3]}
          color="#93c5fd"
          intensity={2.2}
          angle={0.7}
          penumbra={0.6}
          distance={18}
        />
        {/* Ambient Master Bedchamber Chandelier Light */}
        <pointLight position={[0, 0.4, 4.4]} color="#fde68a" intensity={1.3} distance={12} />
        {/* Window Frame */}
        <mesh castShadow>
          <boxGeometry args={[2.0, 1.6, 0.15]} />
          <meshStandardMaterial color="#1a1410" roughness={0.8} />
        </mesh>
        {/* Iron Bars */}
        {[-0.6, -0.2, 0.2, 0.6].map((x, i) => (
          <mesh key={i} position={[x, 0, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 1.5, 8]} />
            <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.4} />
          </mesh>
        ))}
      </group>

      {/* FINAL PRODUCTION ROOM 5 BAYESIAN VAULT CHALLENGE */}
      {/* 1. Large Circular Vault Feature mounted on East Wall */}
      {/* 2. Physical-Looking Standing Keypad Console in front of Vault */}
      {/* 3. Clearly Readable Physical World-Space Question Board with Complete Case Table */}
      <FinalVaultChallenge />
    </Room>
  )
})
