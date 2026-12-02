import { Suspense } from 'react'
import { Text } from '@react-three/drei'
import { BAYESIAN_CHALLENGE } from './BayesianData'

interface VaultQuestionBoardProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  isSolved: boolean
  activeHint: string | null
}

export function VaultQuestionBoard({
  position = [7.70, 1.78, -10.25],
  rotation = [0, -Math.PI / 2, 0],
  isSolved,
  activeHint,
}: VaultQuestionBoardProps) {
  const boardWidth = 1.76
  const boardHeight = 1.66

  const { title, subtitle, problemText, tableHeaders, tableRows, tableTotal, workedExplanation } =
    BAYESIAN_CHALLENGE

  return (
    <group position={position} rotation={rotation}>
      {/* 1. Heavy Aged-Iron Outer Board Frame (Raycast disabled) */}
      <mesh receiveShadow castShadow raycast={() => null}>
        <boxGeometry args={[boardWidth, boardHeight, 0.04]} />
        <meshStandardMaterial color="#090d14" roughness={0.8} metalness={0.25} />
      </mesh>

      {/* 2. Ornate Brass Inlay Beveled Border */}
      <mesh position={[0, 0, 0.015]} raycast={() => null}>
        <boxGeometry args={[boardWidth - 0.05, boardHeight - 0.05, 0.01]} />
        <meshStandardMaterial color="#b48c36" metalness={0.88} roughness={0.28} />
      </mesh>

      {/* 3. Dark Slate Display Surface */}
      <mesh position={[0, 0, 0.024]} raycast={() => null}>
        <boxGeometry args={[boardWidth - 0.10, boardHeight - 0.10, 0.008]} />
        <meshStandardMaterial
          color="#060910"
          roughness={0.65}
          metalness={0.1}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* 4. Victorian Corner Studs */}
      {[-boardWidth / 2 + 0.06, boardWidth / 2 - 0.06].map((x, xi) =>
        [-boardHeight / 2 + 0.06, boardHeight / 2 - 0.06].map((y, yi) => (
          <mesh key={`stud-${xi}-${yi}`} position={[x, y, 0.03]} raycast={() => null}>
            <sphereGeometry args={[0.020, 12, 12]} />
            <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.25} />
          </mesh>
        ))
      )}

      {/* 5. Dedicated Board Illuminator Lamp (Bright Warm Beam) */}
      <pointLight position={[0, 0.35, 0.95]} color="#fffbeb" intensity={3.5} distance={6.0} />

      {/* 6. Board Typography and Case Data Matrix */}
      <Suspense fallback={null}>
        {/* Main Title */}
        <Text
          position={[0, 0.69, 0.035]}
          fontSize={0.050}
          maxWidth={boardWidth - 0.18}
          color="#fbbf24"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.04}
          fontWeight="bold"
          depthOffset={-1}
          raycast={() => null}
        >
          {title}
        </Text>

        {/* Subtitle / Challenge Status */}
        <Text
          position={[0, 0.60, 0.035]}
          fontSize={0.030}
          color={isSolved ? '#34d399' : '#38bdf8'}
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.04}
          depthOffset={-1}
          raycast={() => null}
        >
          {isSolved
            ? 'PARADOX RESOLVED — VAULT UNSEALED'
            : subtitle}
        </Text>

        {/* Horizontal Brass Divider */}
        <mesh position={[0, 0.54, 0.03]} raycast={() => null}>
          <planeGeometry args={[boardWidth - 0.16, 0.003]} />
          <meshStandardMaterial color="#c59b27" metalness={0.8} />
        </mesh>

        {/* Exact Bayesian Problem Statement */}
        <Text
          position={[0, 0.39, 0.035]}
          fontSize={0.038}
          maxWidth={boardWidth - 0.20}
          lineHeight={1.30}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          textAlign="center"
          fontWeight="500"
          depthOffset={-1}
          raycast={() => null}
        >
          {`"${problemText}"`}
        </Text>

        {/* 7. CASE DATA MATRIX TABLE */}
        <group position={[0, 0.05, 0.035]}>
          {/* Table Background Slate Card */}
          <mesh position={[0, -0.09, -0.005]} raycast={() => null}>
            <planeGeometry args={[boardWidth - 0.16, 0.38]} />
            <meshStandardMaterial color="#070c18" roughness={0.7} />
          </mesh>

          {/* Table Header Row */}
          <group position={[0, 0.05, 0]}>
            <Text position={[-0.70, 0, 0]} fontSize={0.034} color="#93c5fd" anchorX="left" fontWeight="bold">
              {tableHeaders[0]}
            </Text>
            <Text position={[-0.14, 0, 0]} fontSize={0.034} color="#93c5fd" anchorX="right" fontWeight="bold">
              {tableHeaders[1]}
            </Text>
            <Text position={[0.30, 0, 0]} fontSize={0.034} color="#93c5fd" anchorX="right" fontWeight="bold">
              {tableHeaders[2]}
            </Text>
            <Text position={[0.70, 0, 0]} fontSize={0.034} color="#93c5fd" anchorX="right" fontWeight="bold">
              {tableHeaders[3]}
            </Text>
          </group>

          {/* Table Header Divider Line */}
          <mesh position={[0, 0.01, 0]} raycast={() => null}>
            <planeGeometry args={[boardWidth - 0.22, 0.002]} />
            <meshStandardMaterial color="#334155" />
          </mesh>

          {/* Row 1: Real Danger */}
          <group position={[0, -0.05, 0]}>
            <Text position={[-0.70, 0, 0]} fontSize={0.032} color={tableRows[0].typeColor} anchorX="left" fontWeight="500">
              {tableRows[0].caseType}
            </Text>
            <Text position={[-0.14, 0, 0]} fontSize={0.032} color="#e2e8f0" anchorX="right">
              {tableRows[0].totalCases.toLocaleString()}
            </Text>
            <Text position={[0.30, 0, 0]} fontSize={0.034} color="#f87171" anchorX="right" fontWeight="bold">
              {tableRows[0].alarmAlerts}
            </Text>
            <Text position={[0.70, 0, 0]} fontSize={0.032} color="#94a3b8" anchorX="right">
              {tableRows[0].noAlert}
            </Text>
          </group>

          {/* Row 2: Harmless */}
          <group position={[0, -0.12, 0]}>
            <Text position={[-0.70, 0, 0]} fontSize={0.032} color={tableRows[1].typeColor} anchorX="left" fontWeight="500">
              {tableRows[1].caseType}
            </Text>
            <Text position={[-0.14, 0, 0]} fontSize={0.032} color="#e2e8f0" anchorX="right">
              {tableRows[1].totalCases.toLocaleString()}
            </Text>
            <Text position={[0.30, 0, 0]} fontSize={0.034} color="#fbbf24" anchorX="right" fontWeight="bold">
              {tableRows[1].alarmAlerts}
            </Text>
            <Text position={[0.70, 0, 0]} fontSize={0.032} color="#94a3b8" anchorX="right">
              {tableRows[1].noAlert}
            </Text>
          </group>

          {/* Table Total Divider Line */}
          <mesh position={[0, -0.165, 0]} raycast={() => null}>
            <planeGeometry args={[boardWidth - 0.22, 0.002]} />
            <meshStandardMaterial color="#475569" />
          </mesh>

          {/* Row 3: Total Population */}
          <group position={[0, -0.21, 0]}>
            <Text position={[-0.70, 0, 0]} fontSize={0.034} color={tableTotal.typeColor} anchorX="left" fontWeight="bold">
              {tableTotal.caseType}
            </Text>
            <Text position={[-0.14, 0, 0]} fontSize={0.034} color="#34d399" anchorX="right" fontWeight="bold">
              {tableTotal.totalCases.toLocaleString()}
            </Text>
            <Text position={[0.30, 0, 0]} fontSize={0.036} color="#38bdf8" anchorX="right" fontWeight="bold">
              {tableTotal.alarmAlerts}
            </Text>
            <Text position={[0.70, 0, 0]} fontSize={0.034} color="#e2e8f0" anchorX="right" fontWeight="bold">
              {tableTotal.noAlert}
            </Text>
          </group>
        </group>

        {/* 8. Bottom Section: Instruction / Hint / Worked Explanation */}
        {!isSolved ? (
          <group position={[0, -0.40, 0.035]}>
            {/* Core Instruction */}
            <Text
              position={[0, 0.04, 0]}
              fontSize={0.035}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
              fontWeight="bold"
              maxWidth={boardWidth - 0.20}
              depthOffset={-1}
              raycast={() => null}
            >
              Determine P(Real Danger | Alarm Alerts). Enter the fraction (e.g. 1/12) on the console keypad.
            </Text>

            {/* Optional Hint Line if active */}
            {activeHint && (
              <Text
                position={[0, -0.07, 0]}
                fontSize={0.031}
                maxWidth={boardWidth - 0.20}
                color="#fcd34d"
                anchorX="center"
                anchorY="middle"
                textAlign="center"
                depthOffset={-1}
                raycast={() => null}
              >
                {`HINT: ${activeHint}`}
              </Text>
            )}
          </group>
        ) : (
          <group position={[0, -0.38, 0.035]}>
            <mesh position={[0, 0, -0.005]} raycast={() => null}>
              <planeGeometry args={[boardWidth - 0.16, 0.22]} />
              <meshStandardMaterial color="#064e3b" roughness={0.6} />
            </mesh>
            <Text
              position={[0, 0.06, 0]}
              fontSize={0.034}
              color="#34d399"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {`${workedExplanation.formula} = 9 / (9 + 99) = 9 / 108 = 1 / 12 (≈ 8.33%)`}
            </Text>
            <Text
              position={[0, -0.03, 0]}
              fontSize={0.030}
              maxWidth={boardWidth - 0.20}
              lineHeight={1.30}
              color="#ecfdf5"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
            >
              {workedExplanation.paradoxInsight}
            </Text>
          </group>
        )}
      </Suspense>
    </group>
  )
}

