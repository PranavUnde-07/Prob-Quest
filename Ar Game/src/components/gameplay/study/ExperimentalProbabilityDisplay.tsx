import { Suspense } from 'react'
import { Text } from '@react-three/drei'

interface ExperimentalProbabilityDisplayProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  rolls: number[] // Array of completed roll values (e.g. [2, 5, 4, 6...])
  targetRolls?: number
  isCompleted?: boolean
}

export function ExperimentalProbabilityDisplay({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  rolls = [],
  targetRolls = 10,
  isCompleted = false,
}: ExperimentalProbabilityDisplayProps) {
  const rollCount = rolls.length
  const evenRollsCount = rolls.filter((r) => r % 2 === 0).length
  const experimentalProb = rollCount > 0 ? (evenRollsCount / rollCount).toFixed(2) : '0.00'
  const experimentalPct = rollCount > 0 ? ((evenRollsCount / rollCount) * 100).toFixed(0) : '0'

  return (
    <group position={position} rotation={rotation}>
      {/* Heavy Aged Iron Backplate */}
      <mesh receiveShadow>
        <planeGeometry args={[2.5, 0.65]} />
        <meshStandardMaterial color="#090d14" roughness={0.65} />
      </mesh>
      {/* Tarnished Brass Border */}
      <mesh position={[0, 0, -0.005]}>
        <planeGeometry args={[2.54, 0.69]} />
        <meshStandardMaterial color="#85642a" metalness={0.8} roughness={0.3} />
      </mesh>

      <Suspense fallback={null}>
        {/* Title */}
        <Text
          position={[0, 0.24, 0.01]}
          fontSize={0.038}
          color="#38bdf8"
          anchorX="center"
          anchorY="middle"
        >
          {isCompleted
            ? '✓ EMPIRICAL PROTOCOL COMPLETE — TRIAL CONCLUDED'
            : `THE EMPIRICAL TRIAL: CAST THE DIE (${rollCount}/${targetRolls} ROLLS)`}
        </Text>

        {/* Live Roll Sequence Ledger */}
        <Text
          position={[0, 0.16, 0.01]}
          fontSize={0.026}
          color="#94a3b8"
          anchorX="center"
          anchorY="middle"
        >
          {`Observed Rolls: [ ${
            rolls.length > 0
              ? rolls.map((r) => `${r}${r % 2 === 0 ? '(E)' : '(O)'}`).join(', ')
              : 'Awaiting First Roll...'
          } ]`}
        </Text>

        {/* Statistics Columns */}
        <Text
          position={[-0.65, 0.04, 0.01]}
          fontSize={0.030}
          color="#f8fafc"
          anchorX="center"
          anchorY="middle"
        >
          {`Observed Evens: ${evenRollsCount} / ${rollCount}`}
        </Text>

        <Text
          position={[0, 0.04, 0.01]}
          fontSize={0.032}
          color={isCompleted ? '#34d399' : '#fbbf24'}
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
        >
          {`P_exp(Even) = ${evenRollsCount}/${rollCount || 10} = ${experimentalProb} (${experimentalPct}%)`}
        </Text>

        <Text
          position={[0.68, 0.04, 0.01]}
          fontSize={0.030}
          color="#60a5fa"
          anchorX="center"
          anchorY="middle"
        >
          P_theory = 3/6 = 0.50 (50%)
        </Text>

        {/* Mathematical Explanation on Sample vs Long-run */}
        <Text
          position={[0, -0.09, 0.01]}
          fontSize={0.022}
          maxWidth={2.35}
          lineHeight={1.25}
          color="#cbd5e1"
          anchorX="center"
          anchorY="middle"
          textAlign="center"
        >
          Theoretical probability (3/6 = 1/2) models the expected long-run proportion over infinite trials,
          while experimental probability quantifies the empirical frequency in this specific finite sample.
        </Text>

        {/* Status Prompt */}
        <Text
          position={[0, -0.23, 0.01]}
          fontSize={0.026}
          color={isCompleted ? '#34d399' : '#f59e0b'}
          anchorX="center"
          anchorY="middle"
        >
          {isCompleted
            ? 'THE PARLOR CHAMBER UNSEALS. PROCEED INTO THE HOUSE.'
            : 'Cast the die using the brass ROLL control until 10 trials conclude.'}
        </Text>
      </Suspense>
    </group>
  )
}
