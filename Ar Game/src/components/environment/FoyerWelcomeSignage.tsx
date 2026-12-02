import { Suspense, useMemo } from 'react'
import { MeshStandardMaterial } from 'three'
import { Text } from '@react-three/drei'

const disableRaycast = () => null

interface DirectionalPlaqueProps {
  position: [number, number, number]
  label: string
  arrowDirection?: 'left' | 'down'
  materials: {
    wood: MeshStandardMaterial
    inlay: MeshStandardMaterial
    brass: MeshStandardMaterial
    brassHighlight: MeshStandardMaterial
    goldInlay: MeshStandardMaterial
  }
}

function DirectionalPlaque({ position, label, arrowDirection, materials }: DirectionalPlaqueProps) {
  const width = 1.24
  const height = 0.19
  const depth = 0.024
  const trim = 0.016

  return (
    <group position={position}>
      {/* Mahogany Backing Plaque */}
      <mesh material={materials.wood} castShadow receiveShadow raycast={disableRaycast}>
        <boxGeometry args={[width, height, depth]} />
      </mesh>

      {/* Recessed Dark Walnut Faceplate */}
      <mesh position={[0, 0, depth / 2 + 0.002]} material={materials.inlay} raycast={disableRaycast}>
        <boxGeometry args={[width - 0.06, height - 0.044, 0.004]} />
      </mesh>

      {/* Aged Brass Perimeter Molding */}
      <mesh position={[0, height / 2 - trim / 2, 0.003]} material={materials.brass} raycast={disableRaycast}>
        <boxGeometry args={[width + 0.014, trim, depth + 0.006]} />
      </mesh>
      <mesh position={[0, -height / 2 + trim / 2, 0.003]} material={materials.brass} raycast={disableRaycast}>
        <boxGeometry args={[width + 0.014, trim, depth + 0.006]} />
      </mesh>
      <mesh position={[-width / 2 + trim / 2, 0, 0.003]} material={materials.brass} raycast={disableRaycast}>
        <boxGeometry args={[trim, height, depth + 0.006]} />
      </mesh>
      <mesh position={[width / 2 - trim / 2, 0, 0.003]} material={materials.brass} raycast={disableRaycast}>
        <boxGeometry args={[trim, height, depth + 0.006]} />
      </mesh>

      {/* 4 Brass Corner Studs */}
      {[
        [-width / 2 + 0.024, height / 2 - 0.024],
        [width / 2 - 0.024, height / 2 - 0.024],
        [-width / 2 + 0.024, -height / 2 + 0.024],
        [width / 2 - 0.024, -height / 2 + 0.024],
      ].map(([cx, cy], idx) => (
        <mesh
          key={idx}
          position={[cx, cy, depth / 2 + 0.006]}
          rotation={[Math.PI / 2, 0, 0]}
          material={materials.brassHighlight}
          raycast={disableRaycast}
        >
          <cylinderGeometry args={[0.009, 0.01, 0.006, 8]} />
        </mesh>
      ))}

      {/* Raised 3D Gold-Leaf Directional Arrow (immune to missing font glyphs, crisp in VR) */}
      {arrowDirection === 'left' && (
        <group position={[-0.48, 0, depth / 2 + 0.008]}>
          <mesh position={[0.022, 0, 0]} material={materials.goldInlay} raycast={disableRaycast}>
            <boxGeometry args={[0.056, 0.013, 0.005]} />
          </mesh>
          <mesh
            position={[-0.008, 0.011, 0]}
            rotation={[0, 0, Math.PI / 4]}
            material={materials.goldInlay}
            raycast={disableRaycast}
          >
            <boxGeometry args={[0.036, 0.012, 0.005]} />
          </mesh>
          <mesh
            position={[-0.008, -0.011, 0]}
            rotation={[0, 0, -Math.PI / 4]}
            material={materials.goldInlay}
            raycast={disableRaycast}
          >
            <boxGeometry args={[0.036, 0.012, 0.005]} />
          </mesh>
        </group>
      )}
      {arrowDirection === 'down' && (
        <group position={[0.45, 0, depth / 2 + 0.008]}>
          <mesh position={[0, 0.014, 0]} material={materials.goldInlay} raycast={disableRaycast}>
            <boxGeometry args={[0.013, 0.048, 0.005]} />
          </mesh>
          <mesh
            position={[-0.011, -0.01, 0]}
            rotation={[0, 0, -Math.PI / 4]}
            material={materials.goldInlay}
            raycast={disableRaycast}
          >
            <boxGeometry args={[0.036, 0.012, 0.005]} />
          </mesh>
          <mesh
            position={[0.011, -0.01, 0]}
            rotation={[0, 0, Math.PI / 4]}
            material={materials.goldInlay}
            raycast={disableRaycast}
          >
            <boxGeometry args={[0.036, 0.012, 0.005]} />
          </mesh>
        </group>
      )}

      {/* Crisp Gold Lettering */}
      <Suspense fallback={null}>
        <Text
          position={[arrowDirection === 'left' ? 0.055 : arrowDirection === 'down' ? -0.045 : 0, 0, depth / 2 + 0.008]}
          fontSize={0.062}
          color="#f2d479"
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
          letterSpacing={0.045}
          outlineColor="#0b0503"
          outlineWidth={0.0025}
        >
          {label}
        </Text>
      </Suspense>
    </group>
  )
}

/**
 * Victorian Entrance Foyer Identity & Wayfinding Signage.
 *
 * Mounted on the North Foyer architectural transom crowning the Grand Corridor Double Door:
 * - Main Welcome Signboard: centered at [0, 3.39, 6.29] (3.16m × 0.68m, facing +Z).
 *   Clears the 6.25m North wall face, the 3.00m double-door crown lintel, the 3.80m ceiling,
 *   the Grand Chandelier [0, 3.60, 10.5], and flanking Stations I (-3.3) & III (+3.3).
 * - Secondary Directional Plaques: mounted symmetrically on the Grand Corridor Double Door
 *   mahogany crown lintel at Y = 2.815, Z = 6.292:
 *   - Left  [-0.98, 2.815, 6.292]: "← EXPERIMENT STATIONS" (points toward Station I & workshop)
 *   - Right [+0.98, 2.815, 6.292]: "ENTER THE HOUSE ↑" (marks the Grand Double Doors into Rooms 1–5)
 */
export function FoyerWelcomeSignage() {
  const materials = useMemo(
    () => ({
      wood: new MeshStandardMaterial({
        color: '#2c150c',
        roughness: 0.56,
        metalness: 0.06,
      }),
      inlay: new MeshStandardMaterial({
        color: '#190c07',
        roughness: 0.62,
        metalness: 0.05,
      }),
      brass: new MeshStandardMaterial({
        color: '#b58d3d',
        metalness: 0.84,
        roughness: 0.3,
        emissive: '#3d2a08',
        emissiveIntensity: 0.14,
      }),
      brassHighlight: new MeshStandardMaterial({
        color: '#d4af4c',
        metalness: 0.88,
        roughness: 0.24,
        emissive: '#4a340a',
        emissiveIntensity: 0.16,
      }),
      goldInlay: new MeshStandardMaterial({
        color: '#f2d479',
        metalness: 0.35,
        roughness: 0.32,
        emissive: '#b89232',
        emissiveIntensity: 0.45,
      }),
    }),
    []
  )

  const signW = 3.16
  const signH = 0.68
  const signD = 0.044
  const outerTrim = 0.036
  const innerLine = 0.011

  return (
    <group name="foyer-welcome-signage">
      {/* ================================================================== */}
      {/* 1. MAIN VICTORIAN WELCOME SIGNBOARD — THE PROBABILITY WORKSHOP     */}
      {/* Mounted cleanly on North Wall Transom at [0, 3.39, 6.29]           */}
      {/* ================================================================== */}
      <group position={[0, 3.39, 6.29]} rotation={[0, 0, 0]} name="foyer-main-welcome-sign">
        {/* Antique Mahogany Signboard Body (Back face at Z = 6.268, 1.8cm proud of 6.25 wall) */}
        <mesh material={materials.wood} castShadow receiveShadow raycast={disableRaycast}>
          <boxGeometry args={[signW, signH, signD]} />
        </mesh>

        {/* Recessed Dark Walnut Field Panel */}
        <mesh position={[0, 0, signD / 2 + 0.004]} material={materials.inlay} raycast={disableRaycast}>
          <boxGeometry args={[signW - 0.18, signH - 0.12, 0.008]} />
        </mesh>

        {/* Outer Stepped Aged-Brass Frame Bars */}
        <mesh position={[0, signH / 2 - outerTrim / 2, 0.005]} material={materials.brass} raycast={disableRaycast}>
          <boxGeometry args={[signW + 0.03, outerTrim, signD + 0.012]} />
        </mesh>
        <mesh position={[0, -signH / 2 + outerTrim / 2, 0.005]} material={materials.brass} raycast={disableRaycast}>
          <boxGeometry args={[signW + 0.03, outerTrim, signD + 0.012]} />
        </mesh>
        <mesh position={[-signW / 2 + outerTrim / 2, 0, 0.005]} material={materials.brass} raycast={disableRaycast}>
          <boxGeometry args={[outerTrim, signH, signD + 0.012]} />
        </mesh>
        <mesh position={[signW / 2 - outerTrim / 2, 0, 0.005]} material={materials.brass} raycast={disableRaycast}>
          <boxGeometry args={[outerTrim, signH, signD + 0.012]} />
        </mesh>

        {/* Subtle Victorian Crown Crest Molding centered at Top (tops out at Y = 3.765 < 3.80 ceiling) */}
        <mesh position={[0, signH / 2 + 0.016, 0.003]} material={materials.wood} raycast={disableRaycast}>
          <boxGeometry args={[0.84, 0.034, signD]} />
        </mesh>
        <mesh position={[0, signH / 2 + 0.034, 0.006]} material={materials.brassHighlight} raycast={disableRaycast}>
          <boxGeometry args={[0.72, 0.012, signD + 0.006]} />
        </mesh>

        {/* Inner Fine Brass Pin-Line Border */}
        <mesh position={[0, signH / 2 - 0.064, signD / 2 + 0.01]} material={materials.brassHighlight} raycast={disableRaycast}>
          <boxGeometry args={[signW - 0.22, innerLine, 0.005]} />
        </mesh>
        <mesh position={[0, -signH / 2 + 0.064, signD / 2 + 0.01]} material={materials.brassHighlight} raycast={disableRaycast}>
          <boxGeometry args={[signW - 0.22, innerLine, 0.005]} />
        </mesh>
        <mesh position={[-signW / 2 + 0.11, 0, signD / 2 + 0.01]} material={materials.brassHighlight} raycast={disableRaycast}>
          <boxGeometry args={[innerLine, signH - 0.128, 0.005]} />
        </mesh>
        <mesh position={[signW / 2 - 0.11, 0, signD / 2 + 0.01]} material={materials.brassHighlight} raycast={disableRaycast}>
          <boxGeometry args={[innerLine, signH - 0.128, 0.005]} />
        </mesh>

        {/* 4 Victorian Aged-Brass Corner Rosettes */}
        {[
          [-signW / 2 + 0.068, signH / 2 - 0.068],
          [signW / 2 - 0.068, signH / 2 - 0.068],
          [-signW / 2 + 0.068, -signH / 2 + 0.068],
          [signW / 2 - 0.068, -signH / 2 + 0.068],
        ].map(([cx, cy], idx) => (
          <group key={idx} position={[cx, cy, signD / 2 + 0.011]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brass} raycast={disableRaycast}>
              <cylinderGeometry args={[0.026, 0.028, 0.008, 8]} />
            </mesh>
            <mesh position={[0, 0, 0.006]} rotation={[Math.PI / 2, 0, 0]} material={materials.brassHighlight} raycast={disableRaycast}>
              <cylinderGeometry args={[0.011, 0.012, 0.006, 8]} />
            </mesh>
          </group>
        ))}

        {/* Ornamental Center Brass Rule & Diamond Flourish between Title & Subtitle */}
        <group position={[0, -0.005, signD / 2 + 0.011]}>
          <mesh position={[-0.44, 0, 0]} material={materials.brassHighlight} raycast={disableRaycast}>
            <boxGeometry args={[0.78, 0.007, 0.004]} />
          </mesh>
          <mesh position={[0.44, 0, 0]} material={materials.brassHighlight} raycast={disableRaycast}>
            <boxGeometry args={[0.78, 0.007, 0.004]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 4]} material={materials.brassHighlight} raycast={disableRaycast}>
            <boxGeometry args={[0.028, 0.028, 0.006]} />
          </mesh>
        </group>

        {/* Subtle Brass Flanking Dashes beside Subtitle */}
        <mesh position={[-0.64, -0.092, signD / 2 + 0.011]} material={materials.brass} raycast={disableRaycast}>
          <boxGeometry args={[0.14, 0.006, 0.004]} />
        </mesh>
        <mesh position={[0.64, -0.092, signD / 2 + 0.011]} material={materials.brass} raycast={disableRaycast}>
          <boxGeometry args={[0.14, 0.006, 0.004]} />
        </mesh>

        {/* Engraved / Raised Gold Typography */}
        <Suspense fallback={null}>
          {/* Main Title */}
          <Text
            position={[0, 0.132, signD / 2 + 0.014]}
            fontSize={0.142}
            color="#f6d87a"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
            letterSpacing={0.05}
            outlineColor="#090402"
            outlineWidth={0.004}
          >
            THE PROBABILITY WORKSHOP
          </Text>

          {/* Secondary Title & Tagline */}
          <Text
            position={[0, -0.138, signD / 2 + 0.014]}
            fontSize={0.064}
            lineHeight={1.4}
            color="#e7c468"
            anchorX="center"
            anchorY="middle"
            letterSpacing={0.08}
            textAlign="center"
            outlineColor="#090402"
            outlineWidth={0.003}
          >
            {'THE LEARNING LOBBY\nEXPLORE. EXPERIMENT. DISCOVER PROBABILITY.'}
          </Text>
        </Suspense>
      </group>

      {/* ================================================================== */}
      {/* 2. TWO SECONDARY VICTORIAN DIRECTIONAL PLAQUES                     */}
      {/* Mounted cleanly on Grand Corridor Double Door Crown Lintel         */}
      {/* ================================================================== */}
      <group name="foyer-directional-plaques">
        {/* Left Plaque: Points directly left to Station I (Dice) & Workshop Stations */}
        <DirectionalPlaque
          position={[-0.98, 2.815, 6.292]}
          label="EXPERIMENT STATIONS"
          arrowDirection="left"
          materials={materials}
        />

        {/* Right Plaque: Points directly down through the Grand Corridor Double Door into Rooms 1–5 */}
        <DirectionalPlaque
          position={[0.98, 2.815, 6.292]}
          label="ENTER THE HOUSE"
          arrowDirection="down"
          materials={materials}
        />
      </group>
    </group>
  )
}
