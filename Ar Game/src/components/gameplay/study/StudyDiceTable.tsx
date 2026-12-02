import { useState, Suspense, forwardRef } from 'react'
import { Text } from '@react-three/drei'
import { RigidBody } from '@react-three/rapier'
import { DiceTray } from './DiceTray'
import { PhysicalDie, type PhysicalDieHandle } from './PhysicalDie'
import { soundManager } from '../../../audio/soundManager'
import { useGameStore } from '../../../stores/gameStore'

interface StudyDiceTableProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  onRollComplete?: (value: number) => void
  onRollStart?: () => void
  lastRollValue?: number | null
}

export const StudyDiceTable = forwardRef<PhysicalDieHandle, StudyDiceTableProps>(function StudyDiceTable(
  {
    position = [-8.8, 0, 3.5],
    rotation = [0, 0, 0],
    onRollComplete,
    onRollStart,
    lastRollValue = null,
  },
  dieRef
) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)
  const [hoveredRoll, setHoveredRoll] = useState(false)
  const [isPressing, setIsPressing] = useState(false)

  const handleRollClick = (e?: { stopPropagation?: () => void }) => {
    if (e?.stopPropagation) e.stopPropagation()
    console.log('[StudyDiceTable] ROLL button triggered via click/pointer!')

    setIsPressing(true)
    soundManager.playButtonClick()
    setTimeout(() => setIsPressing(false), 220)

    if (dieRef && 'current' in dieRef && dieRef.current) {
      if (dieRef.current.isRolling) {
        console.log('[StudyDiceTable] Die is currently rolling. Ignoring press.')
        return
      }
      dieRef.current.roll()
    } else {
      console.warn('[StudyDiceTable] dieRef.current is not bound!')
    }
  }

  return (
    <group position={position} rotation={rotation}>
      {/* Heavy Blackened Mahogany Table Structure */}
      {/* Ergonomic Height: Tabletop top surface at Y = 0.75m */}
      {/* Tabletop runs along Z (1.44m wide) and along X (0.86m deep) */}
      <RigidBody type="fixed" colliders="cuboid">
        {/* Tabletop Main Slab */}
        <mesh position={[0, 0.71, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.86, 0.08, 1.44]} />
          <meshStandardMaterial color="#1a110c" roughness={0.7} />
        </mesh>

        {/* Beveled Top Edge Trim */}
        <mesh position={[0, 0.755, 0]} receiveShadow>
          <boxGeometry args={[0.88, 0.010, 1.46]} />
          <meshStandardMaterial color="#291a12" roughness={0.6} />
        </mesh>

        {/* Four Heavy Square Sturdy Legs with Brass Foot Cuffs */}
        {[-0.32, 0.32].map((x, xi) =>
          [-0.60, 0.60].map((z, zi) => (
            <group key={`leg-${xi}-${zi}`} position={[x, 0.335, z]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.09, 0.67, 0.09]} />
                <meshStandardMaterial color="#140d09" roughness={0.75} />
              </mesh>
              <mesh position={[0, -0.295, 0]} castShadow>
                <boxGeometry args={[0.098, 0.08, 0.098]} />
                <meshStandardMaterial color="#b39750" metalness={0.8} roughness={0.35} />
              </mesh>
            </group>
          ))
        )}

        {/* Under-table Support Apron */}
        <mesh position={[-0.32, 0.64, 0]} castShadow>
          <boxGeometry args={[0.03, 0.08, 1.18]} />
          <meshStandardMaterial color="#140d09" roughness={0.8} />
        </mesh>
        <mesh position={[0.32, 0.64, 0]} castShadow>
          <boxGeometry args={[0.03, 0.08, 1.18]} />
          <meshStandardMaterial color="#140d09" roughness={0.8} />
        </mesh>
      </RigidBody>

      {/* Centered Octagonal Dice Tray with generous clearance to all sides */}
      <group position={[0, 0.76, 0]}>
        <DiceTray
          radius={0.28}
          lastRollValue={lastRollValue}
        />

        {/* Real Dynamic Rapier Die Visibly Resting & Rolling inside Tray */}
        <PhysicalDie
          ref={dieRef}
          position={[0, 0.065, 0]}
          onRollComplete={onRollComplete}
          onRollStart={onRollStart}
        />
      </group>

      {/* Heavy Brass Tactile ROLL Button Assembly
          Positioned at Front-Right edge of tabletop (facing player approaching from East):
          - Front (+X): X = +0.28m (table slab extends to +0.43m)
          - Right (-Z): Z = -0.46m (table slab extends to -0.72m)
          - Tray rim is at radius 0.30m, giving ~26cm of pristine clearance from tray rim
          - Orientation [-PI/2, 0, PI/2] ensures text is upright and reads left-to-right from player view
      */}
      <group
        position={[0.28, 0.815, -0.46]}
        onClick={handleRollClick}
        onPointerDown={handleRollClick}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHoveredRoll(true)
          setInteractionPrompt('Cast the Bone Die [Brass Roll Lever]')
        }}
        onPointerOut={() => {
          setHoveredRoll(false)
          setInteractionPrompt(null)
        }}
      >
        {/* Heavy Brass Plaque Housing Base */}
        <mesh position={[0, 0.0125, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.10, 0.025, 0.26]} />
          <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.28} />
        </mesh>

        {/* Raised Tactile Push Button */}
        <mesh
          position={[0, isPressing ? 0.016 : 0.028, 0]}
          castShadow
        >
          <boxGeometry args={[0.08, 0.02, 0.23]} />
          <meshStandardMaterial
            color={isPressing ? '#78350f' : hoveredRoll ? '#d97706' : '#92400e'}
            emissive={hoveredRoll ? '#f59e0b' : '#000000'}
            emissiveIntensity={hoveredRoll ? 0.5 : 0}
            metalness={0.65}
            roughness={0.25}
          />
        </mesh>

        {/* High-Contrast Embossed Button Label (Upright from player view) */}
        <Suspense fallback={null}>
          <Text
            position={[0, isPressing ? 0.028 : 0.040, 0]}
            rotation={[-Math.PI / 2, 0, Math.PI / 2]}
            fontSize={0.022}
            color="#fef08a"
            anchorX="center"
            anchorY="middle"
            letterSpacing={0.04}
            depthOffset={-1}
          >
            🎲 ROLL DIE
          </Text>
        </Suspense>
      </group>

      {/* Physical Result Indicator Plaque on Table Surface (Player's Front-Left Edge)
          Positioned at Front-Left edge of tabletop:
          - Front (+X): X = +0.28m
          - Left (+Z): Z = +0.46m
          - Clear of tray rim with ~26cm of clearance
          - Orientation [-PI/2, 0, PI/2] ensures plate and text face the player upright
      */}
      <group position={[0.28, 0.815, 0.46]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        {/* Antique Brass Beveled Outer Frame */}
        <mesh position={[0, 0, 0.002]} receiveShadow>
          <boxGeometry args={[0.36, 0.10, 0.006]} />
          <meshStandardMaterial color="#85642a" metalness={0.8} roughness={0.3} />
        </mesh>
        {/* Dark Slate Inset Display Surface */}
        <mesh position={[0, 0, 0.006]} receiveShadow>
          <boxGeometry args={[0.33, 0.075, 0.005]} />
          <meshStandardMaterial
            color="#0b0f19"
            roughness={0.5}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
        <Suspense fallback={null}>
          <Text
            position={[0, 0, 0.012]}
            fontSize={0.021}
            color="#38bdf8"
            anchorX="center"
            anchorY="middle"
            letterSpacing={0.02}
            depthOffset={-1}
          >
            {lastRollValue !== null
              ? `RESULT: [ ${lastRollValue} ] (${lastRollValue % 2 === 0 ? 'EVEN' : 'ODD'})`
              : 'RESULT: [ 3 ] (ODD)'}
          </Text>
        </Suspense>
      </group>

      {/* Subtle Narrative Detail: Carved Tally Marks (Player's Back-Left edge) */}
      <Suspense fallback={null}>
        <Text
          position={[-0.24, 0.816, 0.46]}
          rotation={[-Math.PI / 2, 0, Math.PI / 2]}
          fontSize={0.018}
          color="#451a03"
          anchorX="center"
          anchorY="middle"
          depthOffset={-1}
        >
          ||||  ||||  |||  ✗
        </Text>
      </Suspense>
    </group>
  )
})
