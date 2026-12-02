import { useRef, Suspense } from 'react'
import { Group } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { useGameStore } from '../../../stores/gameStore'
import { TUTORIAL_LESSONS } from './TutorialData'
import { DiceExperimentDie } from './DiceExperimentDie'
import {
  TRIAL_MILESTONES,
  formatDiffPercent,
  formatPercent,
  formatSimplifiedSixth,
  type DiceExperimentControllerState,
} from './diceExperimentState'

const STAGE_LABELS = [
  '1. SPACE',
  '2. PREDICT',
  '3. TRIALS',
  '4. RESULTS',
  '5. COMPARE',
  '6. VERIFY',
]

/* ============================================================================
 * 1. TABLETOP PHYSICAL EXPERIMENT INSTRUMENT (Mounted on Station I at Y=0.75m)
 * ============================================================================ */
export interface DiceExperimentTabletopProps {
  exp: DiceExperimentControllerState
  onEnsureExperimentView: () => void
}

export function DiceExperimentTabletop({
  exp,
  onEnsureExperimentView,
}: DiceExperimentTabletopProps) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)
  const drawerRef = useRef<Group>(null)

  // Smoothly slide open the Victorian brass completion drawer upon Stage 6 mastery
  useFrame((_, delta) => {
    if (!drawerRef.current) return
    const targetZ = exp.isCompleted ? 0.24 : 0
    drawerRef.current.position.z +=
      (targetZ - drawerRef.current.position.z) * Math.min(1, Math.min(delta, 0.05) * 6)
  })

  const isRollActive = exp.stage === 3 && !exp.isRolling && exp.totalTrials < exp.targetMilestone
  const tabletopExpPct = formatPercent(exp.experimentalProb)

  return (
    <group position={[0, 0, 0.04]} name="dice-experiment-tabletop">
      {/* Left: Wooden Dice Tray + Animated 3D Pipped Ivory Die */}
      <group position={[-0.4, 0, 0.05]}>
        <DiceExperimentDie
          targetFace={exp.displayFace}
          rollTriggerId={exp.rollTriggerId}
          isRolling={exp.isRolling}
          onRollSettled={exp.completeTrialRoll}
        />
      </group>

      {/* Right: Victorian Mechanical Tally Console, 6 Face Keys, and Roll Actuator */}
      <group position={[0.28, 0, 0.04]}>
        {/* Low-profile Angled Brass Tally Bezel (leaves rear-right lesson buttons 100% clear) */}
        <group position={[0, 0.04, -0.055]} rotation={[-0.78, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.68, 0.092, 0.018]} />
            <meshStandardMaterial color="#8c6c2d" metalness={0.82} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0, 0.01]}>
            <planeGeometry args={[0.64, 0.074]} />
            <meshStandardMaterial color="#090d14" roughness={0.65} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.017, 0.013]}
              fontSize={0.0185}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {exp.stage === 1
                ? `INSPECTED FACES: ${exp.inspectedCount} / 6  |  DIE: [ ${exp.displayFace} ]`
                : exp.stage === 2
                ? `PREDICTION: ${formatSimplifiedSixth(exp.predictionNumerator)}`
                : `TRIALS: ${exp.totalTrials}/${exp.targetMilestone}  |  EVENS: ${exp.evenCount}  |  ODDS: ${exp.oddCount}`}
            </Text>
            <Text
              position={[0, -0.015, 0.013]}
              fontSize={0.015}
              color={exp.isCompleted ? '#34d399' : '#93c5fd'}
              anchorX="center"
              anchorY="middle"
            >
              {exp.isCompleted
                ? '★ EXPERIMENT COMPLETE — MASTER SEAL UNLOCKED ★'
                : exp.stage === 3 && exp.isRolling
                ? 'ROLLING DIE... WAIT FOR SETTLE'
                : exp.stage >= 3 && exp.totalTrials > 0
                ? `Observed: ${exp.evenCount}/${exp.totalTrials} (${tabletopExpPct}) vs Theory: 1/2 (50%)`
                : `STAGE ${exp.stage}/6: ${STAGE_LABELS[exp.stage - 1]}`}
            </Text>
          </Suspense>
        </group>

        {/* 6 Tactile Brass Face Keys (Active in Stage 1 for inspection & Stage 2 for even marking) */}
        <group position={[0, 0.018, 0.055]}>
          {[1, 2, 3, 4, 5, 6].map((face, idx) => {
            const kx = -0.275 + idx * 0.11
            const isInspected = exp.inspectedFaces[idx]
            const isMarkedEven = exp.markedEvenFaces[idx]
            const isCurrentDieFace = exp.displayFace === face
            const isInteractive =
              exp.stage === 1 || (exp.stage === 2 && !exp.predictionLocked)

            let keyColor = '#1e293b'
            let lampColor = '#334155'
            let lampEmissive = '#000000'
            let lampIntensity = 0

            if (exp.stage === 1) {
              keyColor = isInspected ? '#065f46' : '#334155'
              lampColor = isInspected ? '#10b981' : '#475569'
              lampEmissive = isInspected ? '#10b981' : '#000000'
              lampIntensity = isInspected ? 0.7 : 0
            } else if (exp.stage === 2) {
              keyColor = isMarkedEven ? '#0369a1' : '#334155'
              lampColor = isMarkedEven ? '#38bdf8' : '#475569'
              lampEmissive = isMarkedEven ? '#38bdf8' : '#000000'
              lampIntensity = isMarkedEven ? 0.7 : 0
            } else if (isCurrentDieFace) {
              keyColor = '#854d0e'
              lampColor = '#fbbf24'
              lampEmissive = '#fbbf24'
              lampIntensity = 0.6
            }

            return (
              <group
                key={face}
                position={[kx, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation()
                  onEnsureExperimentView()
                  if (exp.stage === 1) exp.inspectFace(face)
                  else if (exp.stage === 2) exp.toggleEvenFace(face)
                }}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  if (exp.stage === 1) {
                    setInteractionPrompt(`Stage 1: Inspect Die Face [${face}]`)
                  } else if (exp.stage === 2 && !exp.predictionLocked) {
                    setInteractionPrompt(`Stage 2: Mark/Unmark Face [${face}] as EVEN`)
                  } else {
                    setInteractionPrompt(`Die Face [${face}] (${face % 2 === 0 ? 'Even' : 'Odd'})`)
                  }
                }}
                onPointerOut={() => setInteractionPrompt(null)}
              >
                {/* Brass Key Cap */}
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[0.09, 0.024, 0.085]} />
                  <meshStandardMaterial
                    color={keyColor}
                    metalness={isInteractive ? 0.45 : 0.25}
                    roughness={0.4}
                  />
                </mesh>
                {/* Tiny Illuminated Progress Lamp */}
                <mesh position={[0, 0.015, -0.028]}>
                  <cylinderGeometry args={[0.009, 0.009, 0.008, 10]} />
                  <meshStandardMaterial
                    color={lampColor}
                    emissive={lampEmissive}
                    emissiveIntensity={lampIntensity}
                  />
                </mesh>
                <Suspense fallback={null}>
                  <Text
                    position={[0, 0.014, 0.008]}
                    rotation={[-Math.PI / 2, 0, 0]}
                    fontSize={0.028}
                    color="#fef08a"
                    anchorX="center"
                    anchorY="middle"
                    fontWeight="bold"
                  >
                    {face.toString()}
                  </Text>
                </Suspense>
              </group>
            )
          })}
        </group>

        {/* Tactile Brass "ROLL DIE" Actuator (Enabled strictly during Stage 3 when idle) */}
        <group
          position={[0, 0.022, 0.165]}
          onClick={(e) => {
            e.stopPropagation()
            onEnsureExperimentView()
            if (isRollActive) {
              exp.triggerTrialRoll()
            }
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            if (isRollActive) {
              setInteractionPrompt(
                `Stage 3: Roll Die (Trial ${exp.totalTrials + 1} of ${exp.targetMilestone})`
              )
            } else if (exp.isRolling) {
              setInteractionPrompt('Rolling die — wait for result to settle...')
            } else if (exp.stage < 3) {
              setInteractionPrompt(`Complete Stage ${exp.stage} before rolling the die`)
            } else {
              setInteractionPrompt(
                `${exp.totalTrials}/${exp.targetMilestone} trials recorded — extend or continue on board above`
              )
            }
          }}
          onPointerOut={() => setInteractionPrompt(null)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.48, 0.032, 0.095]} />
            <meshStandardMaterial
              color={isRollActive ? '#a16207' : '#1e293b'}
              metalness={isRollActive ? 0.72 : 0.25}
              roughness={0.36}
              emissive={isRollActive ? '#854d0e' : '#000000'}
              emissiveIntensity={isRollActive ? 0.3 : 0}
            />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.018, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.025}
              color={isRollActive ? '#fef08a' : '#64748b'}
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {exp.isRolling
                ? 'ROLLING...'
                : isRollActive
                ? `ROLL DIE (TRIAL ${exp.totalTrials + 1}/${exp.targetMilestone})`
                : exp.stage < 3
                ? 'ROLL LOCKED (COMPLETE STAGE FIRST)'
                : `${exp.totalTrials}/${exp.targetMilestone} MILESTONE REACHED`}
            </Text>
          </Suspense>
        </group>
      </group>

      {/* ================================================================== */}
      {/* COMPLETION MECHANISM: Sliding Victorian Brass Master Seal Drawer   */}
      {/* Slides smoothly forward from under tabletop when Stage 6 completes */}
      {/* ================================================================== */}
      <group ref={drawerRef} position={[0, -0.095, 0.16]} name="dice-completion-drawer">
        {/* Drawer Box Body */}
        <mesh castShadow>
          <boxGeometry args={[0.56, 0.055, 0.28]} />
          <meshStandardMaterial color="#2b160c" roughness={0.65} />
        </mesh>
        {/* Front Brass Pull Handle */}
        <mesh position={[0, 0, 0.148]}>
          <boxGeometry args={[0.14, 0.014, 0.018]} />
          <meshStandardMaterial color="#c49a45" metalness={0.85} roughness={0.28} />
        </mesh>
        {/* Velvet Lining inside Drawer */}
        <mesh position={[0, 0.029, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.5, 0.22]} />
          <meshStandardMaterial color="#064e3b" roughness={0.9} />
        </mesh>
        {/* Glowing Brass Master Seal Medallion revealed when drawer slides open */}
        {exp.isCompleted && (
          <group position={[0, 0.036, 0.02]}>
            <mesh>
              <cylinderGeometry args={[0.075, 0.08, 0.014, 24]} />
              <meshStandardMaterial
                color="#eab308"
                metalness={0.9}
                roughness={0.2}
                emissive="#ca8a04"
                emissiveIntensity={0.55}
              />
            </mesh>
            <Suspense fallback={null}>
              <Text
                position={[0, 0.01, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.017}
                color="#1c1917"
                anchorX="center"
                anchorY="middle"
                fontWeight="bold"
              >
                {'★ EVEN\nSEAL'}
              </Text>
            </Suspense>
          </group>
        )}
      </group>
    </group>
  )
}

/* ============================================================================
 * 2. WALL INSTRUMENT BOARD — MISSION: THE EVEN NUMBER EXPERIMENT
 * Mounted cleanly at Station I's North-West wall dock [-3.30, 1.65, 6.29]
 * ============================================================================ */
export interface DiceExperimentBoardProps {
  position: [number, number, number]
  rotation: [number, number, number]
  exp: DiceExperimentControllerState
  isMasteryCompleted: boolean
  onSelectLessonTab: (tab: number) => void
  onUnlockNextStation: () => void
}

export function DiceExperimentBoard({
  position,
  rotation,
  exp,
  isMasteryCompleted,
  onSelectLessonTab,
  onUnlockNextStation,
}: DiceExperimentBoardProps) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const expPctLabel = formatPercent(exp.experimentalProb)
  const diffPctLabel = formatDiffPercent(exp.experimentalProb)
  const isBalanced = Math.abs(exp.experimentalProb - 0.5) < 1e-6
  // Active 10-trial window index (0 => Trials 1-10, 1 => 11-20, ..., 4 => 41-50)
  const activeBatchStart = Math.min(
    Math.floor(Math.max(0, exp.totalTrials - (exp.totalTrials >= exp.targetMilestone ? 1 : 0)) / 10) * 10,
    Math.max(0, exp.targetMilestone - 10)
  )
  // Mechanical balance beam tilt proportional to (experimental - theoretical)
  const balanceTiltRad = Math.max(-0.28, Math.min(0.28, (0.5 - exp.experimentalProb) * 0.55))

  return (
    <group position={position} rotation={rotation} name="dice-experiment-board">
      {/* Heavy Aged Wall Board Frame */}
      <mesh receiveShadow castShadow raycast={() => null}>
        <boxGeometry args={[2.55, 1.55, 0.04]} />
        <meshStandardMaterial color="#0b0f17" roughness={0.7} />
      </mesh>
      {/* Ornate Brass Inset Border */}
      <mesh position={[0, 0, 0.015]} raycast={() => null}>
        <boxGeometry args={[2.5, 1.5, 0.01]} />
        <meshStandardMaterial
          color={exp.isCompleted ? '#10b981' : '#85642a'}
          metalness={0.8}
          roughness={0.3}
        />
      </mesh>
      {/* Dark Slate Backing Plate */}
      <mesh position={[0, 0, 0.022]} raycast={() => null}>
        <planeGeometry args={[2.45, 1.45]} />
        <meshStandardMaterial
          color="#06090e"
          emissive={exp.isCompleted ? '#064e3b' : '#000000'}
          emissiveIntensity={exp.isCompleted ? 0.25 : 0}
          roughness={0.62}
        />
      </mesh>

      {/* ================================================================== */}
      {/* TOP NAVIGATION BAR (Experiment + All 6 Lessons + Mastery)          */}
      {/* ================================================================== */}
      <group position={[0, 0.65, 0.035]}>
        {/* Active Experiment Tab */}
        <group position={[-1.02, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.34, 0.068, 0.015]} />
            <meshStandardMaterial
              color={exp.isCompleted ? '#10b981' : '#c49a45'}
              metalness={0.65}
              roughness={0.3}
            />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0, 0.012]}
              fontSize={0.022}
              color="#000000"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {exp.isCompleted ? '★ EXP DONE' : '★ EXPERIMENT'}
            </Text>
          </Suspense>
        </group>

        {/* Lessons 1-6 Quick Tabs */}
        {TUTORIAL_LESSONS.map((lesson, idx) => {
          const tx = -0.68 + idx * 0.255
          return (
            <group
              key={lesson.id}
              position={[tx, 0, 0]}
              onClick={(e) => {
                e.stopPropagation()
                onSelectLessonTab(idx)
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setInteractionPrompt(`Open ${lesson.tabTitle}`)
              }}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh>
                <boxGeometry args={[0.238, 0.068, 0.015]} />
                <meshStandardMaterial color="#1e293b" roughness={0.35} />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0, 0.012]}
                  fontSize={0.021}
                  color="#cbd5e1"
                  anchorX="center"
                  anchorY="middle"
                  fontWeight="bold"
                >
                  {lesson.tabTitle}
                </Text>
              </Suspense>
            </group>
          )
        })}

        {/* Mastery Check Tab */}
        <group
          position={[0.97, 0, 0]}
          onClick={(e) => {
            e.stopPropagation()
            onSelectLessonTab(6)
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setInteractionPrompt('Open ★ MASTERY CHECK')
          }}
          onPointerOut={() => setInteractionPrompt(null)}
        >
          <mesh>
            <boxGeometry args={[0.32, 0.068, 0.015]} />
            <meshStandardMaterial
              color={isMasteryCompleted ? '#047857' : '#0369a1'}
              roughness={0.35}
            />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0, 0.012]}
              fontSize={0.022}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {isMasteryCompleted ? '★ MASTERED' : '★ MASTERY'}
            </Text>
          </Suspense>
        </group>
      </group>

      {/* ================================================================== */}
      {/* MISSION TITLE & 6-STAGE ILLUMINATED PROGRESS BAR                   */}
      {/* ================================================================== */}
      <Suspense fallback={null}>
        <Text
          position={[0, 0.545, 0.035]}
          fontSize={0.044}
          color="#fef08a"
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
          letterSpacing={0.04}
        >
          MISSION: THE EVEN NUMBER EXPERIMENT
        </Text>
      </Suspense>

      <group position={[0, 0.455, 0.035]}>
        {STAGE_LABELS.map((label, idx) => {
          const sNum = idx + 1
          const isDone = exp.stage > sNum || (sNum === 6 && exp.isCompleted)
          const isCurrent = exp.stage === sNum && !exp.isCompleted
          const px = -0.96 + idx * 0.384

          return (
            <group key={label} position={[px, 0, 0]}>
              <mesh>
                <boxGeometry args={[0.35, 0.056, 0.012]} />
                <meshStandardMaterial
                  color={isDone ? '#065f46' : isCurrent ? '#854d0e' : '#1e293b'}
                  emissive={isDone ? '#10b981' : isCurrent ? '#d97706' : '#000000'}
                  emissiveIntensity={isDone || isCurrent ? 0.25 : 0}
                />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0, 0.01]}
                  fontSize={0.02}
                  color={isDone ? '#a7f3d0' : isCurrent ? '#fef08a' : '#94a3b8'}
                  anchorX="center"
                  anchorY="middle"
                  fontWeight="bold"
                >
                  {isDone ? `✓ ${label}` : label}
                </Text>
              </Suspense>
            </group>
          )
        })}
      </group>

      {/* ================================================================== */}
      {/* STAGE 1 — UNDERSTAND THE SAMPLE SPACE                              */}
      {/* ================================================================== */}
      {exp.stage === 1 && (
        <group position={[0, 0, 0.035]}>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.32, 0]}
              fontSize={0.034}
              color="#38bdf8"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              STAGE 1 — UNDERSTAND THE SAMPLE SPACE
            </Text>
            <Text
              position={[0, 0.22, 0]}
              fontSize={0.032}
              maxWidth={2.25}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
            >
              Inspect the die. Identify every possible outcome before starting the experiment.
            </Text>
            <Text
              position={[0, 0.12, 0]}
              fontSize={0.025}
              maxWidth={2.2}
              color="#cbd5e1"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
            >
              Click each of the 6 faces below (or on the table) to rotate the physical die and verify all outcomes in the Sample Space S = {'{1, 2, 3, 4, 5, 6}'}.
            </Text>
          </Suspense>

          {/* 6 Interactive Outcome Inspection Tiles */}
          <group position={[0, -0.07, 0]}>
            {[1, 2, 3, 4, 5, 6].map((face, idx) => {
              const tx = -0.825 + idx * 0.33
              const done = exp.inspectedFaces[idx]
              return (
                <group
                  key={`s1-${face}`}
                  position={[tx, 0, 0]}
                  onClick={(e) => {
                    e.stopPropagation()
                    exp.inspectFace(face)
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation()
                    setInteractionPrompt(`Inspect Die Face ${face}`)
                  }}
                  onPointerOut={() => setInteractionPrompt(null)}
                >
                  <mesh castShadow>
                    <boxGeometry args={[0.27, 0.22, 0.022]} />
                    <meshStandardMaterial
                      color={done ? '#065f46' : '#1e293b'}
                      emissive={done ? '#10b981' : '#000000'}
                      emissiveIntensity={done ? 0.25 : 0}
                      roughness={0.4}
                    />
                  </mesh>
                  <Suspense fallback={null}>
                    <Text
                      position={[0, 0.035, 0.015]}
                      fontSize={0.062}
                      color={done ? '#fef08a' : '#ffffff'}
                      anchorX="center"
                      anchorY="middle"
                      fontWeight="bold"
                    >
                      {face.toString()}
                    </Text>
                    <Text
                      position={[0, -0.055, 0.015]}
                      fontSize={0.021}
                      color={done ? '#a7f3d0' : '#94a3b8'}
                      anchorX="center"
                      anchorY="middle"
                    >
                      {done ? '✓ VERIFIED' : 'INSPECT'}
                    </Text>
                  </Suspense>
                </group>
              )
            })}
          </group>

          {/* Sample Space Status & Gated Next Button */}
          <Suspense fallback={null}>
            <Text
              position={[0, -0.31, 0]}
              fontSize={0.028}
              color={exp.inspectedCount === 6 ? '#34d399' : '#fbbf24'}
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {exp.inspectedCount === 6
                ? '✓ SAMPLE SPACE COMPLETE: S = {1, 2, 3, 4, 5, 6}  →  Total Possible Outcomes |S| = 6'
                : `Progress: ${exp.inspectedCount} of 6 outcomes inspected — inspect every face to continue.`}
            </Text>
          </Suspense>

          <group
            position={[0, -0.48, 0]}
            onClick={(e) => {
              e.stopPropagation()
              exp.advanceFromStage1()
            }}
            onPointerOver={(e) => {
              e.stopPropagation()
              setInteractionPrompt(
                exp.inspectedCount === 6
                  ? 'Continue to Stage 2: Predict the Probability'
                  : 'Inspect all 6 die faces first'
              )
            }}
            onPointerOut={() => setInteractionPrompt(null)}
          >
            <mesh>
              <boxGeometry args={[0.96, 0.12, 0.024]} />
              <meshStandardMaterial
                color={exp.inspectedCount === 6 ? '#059669' : '#334155'}
                roughness={0.4}
              />
            </mesh>
            <Suspense fallback={null}>
              <Text
                position={[0, 0, 0.016]}
                fontSize={0.03}
                color={exp.inspectedCount === 6 ? '#ffffff' : '#64748b'}
                anchorX="center"
                anchorY="middle"
                fontWeight="bold"
              >
                {exp.inspectedCount === 6
                  ? 'PROCEED TO STAGE 2: PREDICT →'
                  : `INSPECT ALL 6 FACES (${exp.inspectedCount}/6)`}
              </Text>
            </Suspense>
          </group>
        </group>
      )}

      {/* ================================================================== */}
      {/* STAGE 2 — PREDICT THE PROBABILITY (Interactive Switches + Dial)    */}
      {/* ================================================================== */}
      {exp.stage === 2 && (
        <group position={[0, 0, 0.035]}>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.33, 0]}
              fontSize={0.034}
              color="#38bdf8"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              STAGE 2 — PREDICT THE PROBABILITY
            </Text>
            <Text
              position={[0, 0.24, 0]}
              fontSize={0.03}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
            >
              Before rolling the die, predict the probability of getting an even number.
            </Text>
            <Text
              position={[-0.56, 0.14, 0]}
              fontSize={0.024}
              color="#fde047"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              STEP A: Mark the Favourable EVEN Faces
            </Text>
            <Text
              position={[0.62, 0.14, 0]}
              fontSize={0.024}
              color="#fde047"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              STEP B: Dial Theoretical P(Even)
            </Text>
          </Suspense>

          {/* Left: 6 Interactive Even-Face Toggle Switches */}
          <group position={[-0.56, -0.02, 0]}>
            {[1, 2, 3, 4, 5, 6].map((face, idx) => {
              const col = idx % 3
              const row = Math.floor(idx / 3)
              const sx = (col - 1) * 0.3
              const sy = row === 0 ? 0.05 : -0.11
              const marked = exp.markedEvenFaces[idx]
              return (
                <group
                  key={`s2-${face}`}
                  position={[sx, sy, 0]}
                  onClick={(e) => {
                    e.stopPropagation()
                    exp.toggleEvenFace(face)
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation()
                    setInteractionPrompt(`Toggle Face ${face} as Favourable Even`)
                  }}
                  onPointerOut={() => setInteractionPrompt(null)}
                >
                  <mesh>
                    <boxGeometry args={[0.25, 0.125, 0.022]} />
                    <meshStandardMaterial
                      color={marked ? '#0369a1' : '#1e293b'}
                      emissive={marked ? '#38bdf8' : '#000000'}
                      emissiveIntensity={marked ? 0.25 : 0}
                    />
                  </mesh>
                  <Suspense fallback={null}>
                    <Text
                      position={[0, 0.015, 0.014]}
                      fontSize={0.04}
                      color="#ffffff"
                      anchorX="center"
                      anchorY="middle"
                      fontWeight="bold"
                    >
                      {face.toString()}
                    </Text>
                    <Text
                      position={[0, -0.036, 0.014]}
                      fontSize={0.018}
                      color={marked ? '#fef08a' : '#94a3b8'}
                      anchorX="center"
                      anchorY="middle"
                    >
                      {marked ? '★ EVEN' : 'TAP'}
                    </Text>
                  </Suspense>
                </group>
              )
            })}
          </group>

          {/* Right: Mechanical Brass Prediction Dial (0/6 .. 6/6) */}
          <group position={[0.62, -0.03, 0]}>
            {/* Dial Housing */}
            <mesh>
              <boxGeometry args={[0.92, 0.26, 0.02]} />
              <meshStandardMaterial color="#111827" roughness={0.6} />
            </mesh>
            {/* Minus Button */}
            <group
              position={[-0.34, 0.02, 0.016]}
              onClick={(e) => {
                e.stopPropagation()
                exp.adjustPrediction(-1)
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setInteractionPrompt('Decrease Predicted Numerator (-1/6)')
              }}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh>
                <boxGeometry args={[0.14, 0.12, 0.022]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0, 0.015]} fontSize={0.055} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                  −
                </Text>
              </Suspense>
            </group>

            {/* Live Dial Fraction Readout */}
            <Suspense fallback={null}>
              <Text
                position={[0, 0.045, 0.018]}
                fontSize={0.046}
                color="#fef08a"
                anchorX="center"
                anchorY="middle"
                fontWeight="bold"
              >
                {`${exp.predictionNumerator} / 6`}
              </Text>
              <Text
                position={[0, -0.045, 0.018]}
                fontSize={0.024}
                color="#93c5fd"
                anchorX="center"
                anchorY="middle"
              >
                {formatSimplifiedSixth(exp.predictionNumerator)}
              </Text>
            </Suspense>

            {/* Plus Button */}
            <group
              position={[0.34, 0.02, 0.016]}
              onClick={(e) => {
                e.stopPropagation()
                exp.adjustPrediction(1)
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setInteractionPrompt('Increase Predicted Numerator (+1/6)')
              }}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh>
                <boxGeometry args={[0.14, 0.12, 0.022]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0, 0.015]} fontSize={0.055} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                  +
                </Text>
              </Suspense>
            </group>
          </group>

          {/* Feedback Message */}
          {exp.predictionMessage && (
            <group position={[0, -0.31, 0]}>
              <mesh>
                <boxGeometry args={[2.24, 0.13, 0.016]} />
                <meshStandardMaterial
                  color={exp.predictionStatus === 'correct' ? '#064e3b' : '#7f1d1d'}
                />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0, 0.012]}
                  fontSize={0.024}
                  maxWidth={2.12}
                  color={exp.predictionStatus === 'correct' ? '#a7f3d0' : '#fecaca'}
                  anchorX="center"
                  anchorY="middle"
                  textAlign="center"
                >
                  {exp.predictionMessage}
                </Text>
              </Suspense>
            </group>
          )}

          {/* Lock Prediction OR Advance Button */}
          {!exp.predictionLocked ? (
            <group
              position={[0, -0.5, 0]}
              onClick={(e) => {
                e.stopPropagation()
                exp.submitPrediction()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setInteractionPrompt('Verify & Lock Your Even-Number Prediction')
              }}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh>
                <boxGeometry args={[0.88, 0.115, 0.024]} />
                <meshStandardMaterial color="#b45309" metalness={0.55} roughness={0.35} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0, 0.016]} fontSize={0.03} color="#fef08a" anchorX="center" anchorY="middle" fontWeight="bold">
                  LOCK PREDICTION
                </Text>
              </Suspense>
            </group>
          ) : (
            <group
              position={[0, -0.5, 0]}
              onClick={(e) => {
                e.stopPropagation()
                exp.advanceFromStage2()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setInteractionPrompt('Proceed to Stage 3: Perform 10 Guided Trials')
              }}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh>
                <boxGeometry args={[1.05, 0.115, 0.024]} />
                <meshStandardMaterial color="#059669" roughness={0.35} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0, 0.016]} fontSize={0.03} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                  BEGIN 10 GUIDED TRIALS →
                </Text>
              </Suspense>
            </group>
          )}
        </group>
      )}

      {/* ================================================================== */}
      {/* STAGE 3 — MANUAL GUIDED TRIALS + MILESTONE EXTENSIONS (10/20/30/50)*/}
      {/* ================================================================== */}
      {exp.stage === 3 && (
        <group position={[0, 0, 0.035]}>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.34, 0]}
              fontSize={0.032}
              color="#38bdf8"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {exp.targetMilestone === 10
                ? 'STAGE 3 — PERFORM TEN GUIDED TRIALS'
                : `STAGE 3 — EXTENDED TRIALS (TARGET: ${exp.targetMilestone} TOTAL ROLLS)`}
            </Text>
          </Suspense>

          {/* EXPERIMENT PROGRESS — Cumulative 10 / 20 / 30 / 50 Milestone Strip */}
          <group position={[0, 0.235, 0]}>
            <Suspense fallback={null}>
              <Text
                position={[-1.08, 0, 0.012]}
                fontSize={0.019}
                color="#94a3b8"
                anchorX="left"
                anchorY="middle"
                fontWeight="bold"
              >
                PROGRESS:
              </Text>
            </Suspense>
            {TRIAL_MILESTONES.map((milestone, mIdx) => {
              const mx = -0.46 + mIdx * 0.44
              const isDone = exp.totalTrials >= milestone
              const isCurrentTarget = exp.targetMilestone === milestone && !isDone
              const isAvailableNext = exp.nextAvailableMilestone === milestone

              const bgColor = isDone
                ? '#065f46'
                : isCurrentTarget
                ? '#b45309'
                : isAvailableNext
                ? '#0369a1'
                : '#1e293b'
              const textColor = isDone
                ? '#a7f3d0'
                : isCurrentTarget
                ? '#fef08a'
                : isAvailableNext
                ? '#ffffff'
                : '#64748b'
              const pillLabel = isDone
                ? `✓ ${milestone} TRIALS`
                : isCurrentTarget
                ? `▶ ${milestone} (${exp.remainingTrialsForTarget} LEFT)`
                : isAvailableNext
                ? `+ EXTEND TO ${milestone}`
                : `${milestone} (LOCKED)`

              return (
                <group
                  key={milestone}
                  position={[mx, 0, 0]}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (isAvailableNext) {
                      exp.extendToNextMilestone()
                    }
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation()
                    if (isAvailableNext) {
                      setInteractionPrompt(
                        `Optional: Extend Experiment to ${milestone} Total Trials (+${milestone - exp.totalTrials} manual rolls)`
                      )
                    } else if (isDone) {
                      setInteractionPrompt(`Milestone ${milestone} Trials Completed`)
                    } else if (isCurrentTarget) {
                      setInteractionPrompt(
                        `Active Milestone: ${exp.remainingTrialsForTarget} manual roll(s) remaining`
                      )
                    } else {
                      setInteractionPrompt(`Complete earlier milestone before unlocking ${milestone} trials`)
                    }
                  }}
                  onPointerOut={() => setInteractionPrompt(null)}
                >
                  <mesh>
                    <boxGeometry args={[0.41, 0.072, 0.016]} />
                    <meshStandardMaterial color={bgColor} />
                  </mesh>
                  <Suspense fallback={null}>
                    <Text
                      position={[0, 0, 0.012]}
                      fontSize={0.019}
                      color={textColor}
                      anchorX="center"
                      anchorY="middle"
                      fontWeight="bold"
                    >
                      {pillLabel}
                    </Text>
                  </Suspense>
                </group>
              )
            })}
          </group>

          {/* Active 10-Trial Mechanical Recording Strip (2 Rows × 5 Slots) */}
          <group position={[0, 0.01, 0]}>
            {Array.from({ length: 10 }).map((_, slotIdx) => {
              const globalIdx = activeBatchStart + slotIdx
              const col = slotIdx % 5
              const row = Math.floor(slotIdx / 5)
              const rx = (col - 2) * 0.44
              const ry = row === 0 ? 0.08 : -0.095
              const val = exp.trialResults[globalIdx]
              const recorded = val !== undefined
              const isEven = recorded && val % 2 === 0

              return (
                <group key={`t-${globalIdx}`} position={[rx, ry, 0]}>
                  <mesh>
                    <boxGeometry args={[0.38, 0.138, 0.018]} />
                    <meshStandardMaterial
                      color={!recorded ? '#1e293b' : isEven ? '#065f46' : '#78350f'}
                    />
                  </mesh>
                  <Suspense fallback={null}>
                    <Text
                      position={[0, 0.036, 0.012]}
                      fontSize={0.0185}
                      color="#cbd5e1"
                      anchorX="center"
                      anchorY="middle"
                    >
                      {`TRIAL ${globalIdx + 1}`}
                    </Text>
                    <Text
                      position={[0, -0.018, 0.012]}
                      fontSize={0.033}
                      color={recorded ? '#ffffff' : '#64748b'}
                      anchorX="center"
                      anchorY="middle"
                      fontWeight="bold"
                    >
                      {recorded ? `${val} (${isEven ? 'EVEN' : 'ODD'})` : '—'}
                    </Text>
                  </Suspense>
                </group>
              )
            })}
          </group>

          {/* Live Dynamic Tally & Experimental vs Theoretical Probability Readout */}
          <group position={[0, -0.255, 0]}>
            <mesh>
              <boxGeometry args={[2.24, 0.13, 0.014]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            <Suspense fallback={null}>
              <Text
                position={[0, 0.028, 0.012]}
                fontSize={0.025}
                color="#fef08a"
                anchorX="center"
                anchorY="middle"
                fontWeight="bold"
              >
                {`Completed: ${exp.totalTrials} / ${exp.targetMilestone}   |   Evens: ${exp.evenCount}   |   Odds: ${exp.oddCount}   |   Remaining: ${exp.remainingTrialsForTarget}`}
              </Text>
              <Text
                position={[0, -0.028, 0.012]}
                fontSize={0.023}
                color="#38bdf8"
                anchorX="center"
                anchorY="middle"
                fontWeight="bold"
              >
                {exp.totalTrials > 0
                  ? `Experimental P = ${exp.evenCount}/${exp.totalTrials} (${expPctLabel})   |   Theoretical P = 3/6 = 1/2 (50%)   |   Diff: ${diffPctLabel}`
                  : 'Theoretical P(Even) = 3/6 = 1/2 (50%) — Roll the die manually to begin recording.'}
              </Text>
            </Suspense>
          </group>

          {/* Manual Roll Trigger OR Optional Milestone Extension + Advance to Stage 4 */}
          {exp.totalTrials < exp.targetMilestone ? (
            <group
              position={[0, -0.465, 0]}
              onClick={(e) => {
                e.stopPropagation()
                exp.triggerTrialRoll()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setInteractionPrompt(
                  exp.isRolling
                    ? 'Wait for current roll to finish settling...'
                    : `Roll Fair Die — Trial ${exp.totalTrials + 1} of ${exp.targetMilestone}`
                )
              }}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh>
                <boxGeometry args={[1.18, 0.125, 0.024]} />
                <meshStandardMaterial
                  color={exp.isRolling ? '#334155' : '#a16207'}
                  metalness={exp.isRolling ? 0.2 : 0.65}
                  roughness={0.35}
                />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0, 0.016]}
                  fontSize={0.031}
                  color={exp.isRolling ? '#94a3b8' : '#fef08a'}
                  anchorX="center"
                  anchorY="middle"
                  fontWeight="bold"
                >
                  {exp.isRolling
                    ? 'ROLLING DIE — OBSERVE TRAY...'
                    : `ROLL DIE — TRIAL ${exp.totalTrials + 1} OF ${exp.targetMilestone}`}
                </Text>
              </Suspense>
            </group>
          ) : exp.nextAvailableMilestone !== null ? (
            <group position={[0, -0.465, 0]}>
              {/* Optional Extension Button (Never Forced) */}
              <group
                position={[-0.56, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation()
                  exp.extendToNextMilestone()
                }}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  setInteractionPrompt(
                    `Optional: Continue to ${exp.nextAvailableMilestone} Total Trials (+${
                      (exp.nextAvailableMilestone ?? exp.totalTrials) - exp.totalTrials
                    } manual rolls)`
                  )
                }}
                onPointerOut={() => setInteractionPrompt(null)}
              >
                <mesh>
                  <boxGeometry args={[1.05, 0.125, 0.024]} />
                  <meshStandardMaterial color="#0369a1" roughness={0.35} />
                </mesh>
                <Suspense fallback={null}>
                  <Text
                    position={[0, 0, 0.016]}
                    fontSize={0.025}
                    color="#ffffff"
                    anchorX="center"
                    anchorY="middle"
                    fontWeight="bold"
                  >
                    {`EXTEND TO ${exp.nextAvailableMilestone} TRIALS (+${
                      exp.nextAvailableMilestone - exp.totalTrials
                    })`}
                  </Text>
                </Suspense>
              </group>

              {/* Stop at Current Milestone & Inspect Results */}
              <group
                position={[0.56, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation()
                  exp.advanceFromStage3()
                }}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  setInteractionPrompt(
                    `Continue to Stage 4 with ${exp.totalTrials} Completed Trials`
                  )
                }}
                onPointerOut={() => setInteractionPrompt(null)}
              >
                <mesh>
                  <boxGeometry args={[1.05, 0.125, 0.024]} />
                  <meshStandardMaterial color="#059669" roughness={0.35} />
                </mesh>
                <Suspense fallback={null}>
                  <Text
                    position={[0, 0, 0.016]}
                    fontSize={0.026}
                    color="#ffffff"
                    anchorX="center"
                    anchorY="middle"
                    fontWeight="bold"
                  >
                    {`INSPECT ${exp.totalTrials}-TRIAL RESULTS →`}
                  </Text>
                </Suspense>
              </group>
            </group>
          ) : (
            <group
              position={[0, -0.465, 0]}
              onClick={(e) => {
                e.stopPropagation()
                exp.advanceFromStage3()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setInteractionPrompt('All 50 Trials Recorded — Inspect Experimental Results')
              }}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh>
                <boxGeometry args={[1.28, 0.125, 0.024]} />
                <meshStandardMaterial color="#059669" roughness={0.35} />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0, 0.016]}
                  fontSize={0.03}
                  color="#ffffff"
                  anchorX="center"
                  anchorY="middle"
                  fontWeight="bold"
                >
                  50 TRIALS COMPLETE — INSPECT RESULTS →
                </Text>
              </Suspense>
            </group>
          )}
        </group>
      )}

      {/* ================================================================== */}
      {/* STAGE 4 — INSPECT EXPERIMENTAL RESULTS (10 / 20 / 30 / 50 TRIALS)  */}
      {/* ================================================================== */}
      {exp.stage === 4 && (
        <group position={[0, 0, 0.035]}>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.34, 0]}
              fontSize={0.034}
              color="#38bdf8"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {`STAGE 4 — INSPECT EXPERIMENTAL RESULTS (${exp.totalTrials} TRIALS)`}
            </Text>
            <Text
              position={[0, 0.245, 0]}
              fontSize={0.024}
              color="#e2e8f0"
              anchorX="center"
              anchorY="middle"
            >
              {exp.totalTrials <= 10
                ? `Recorded Sequence (T1–T${exp.totalTrials}):  [ ${exp.trialResults.join('  •  ')} ]`
                : `Latest 10 of ${exp.totalTrials} Rolls (T${exp.totalTrials - 9}–T${exp.totalTrials}):  [ ${exp.trialResults
                    .slice(-10)
                    .join('  •  ')} ]`}
            </Text>
          </Suspense>

          {/* 3 Metric Cards: Total Rolls / Even Outcomes / Odd Outcomes */}
          <group position={[0, 0.095, 0]}>
            {[
              { title: 'TOTAL ROLLS', val: `${exp.totalTrials}`, color: '#1e293b', text: '#ffffff' },
              { title: 'EVEN OUTCOMES', val: `${exp.evenCount}`, color: '#065f46', text: '#a7f3d0' },
              { title: 'ODD OUTCOMES', val: `${exp.oddCount}`, color: '#78350f', text: '#fde68a' },
            ].map((card, i) => (
              <group key={card.title} position={[(i - 1) * 0.74, 0, 0]}>
                <mesh>
                  <boxGeometry args={[0.66, 0.165, 0.018]} />
                  <meshStandardMaterial color={card.color} />
                </mesh>
                <Suspense fallback={null}>
                  <Text position={[0, 0.042, 0.012]} fontSize={0.021} color="#cbd5e1" anchorX="center" anchorY="middle">
                    {card.title}
                  </Text>
                  <Text position={[0, -0.025, 0.012]} fontSize={0.048} color={card.text} anchorX="center" anchorY="middle" fontWeight="bold">
                    {card.val}
                  </Text>
                </Suspense>
              </group>
            ))}
          </group>

          {/* Theoretical vs Dynamic Experimental Probability Panel */}
          <group position={[0, -0.135, 0]}>
            <mesh>
              <boxGeometry args={[2.24, 0.215, 0.016]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            <Suspense fallback={null}>
              <Text position={[0, 0.062, 0.012]} fontSize={0.024} color="#fef08a" anchorX="center" anchorY="middle" fontWeight="bold">
                THEORETICAL PROBABILITY:  Even = 3  |  Total = 6  →  3/6 = 1/2 = 50%
              </Text>
              <Text position={[0, 0.0, 0.012]} fontSize={0.028} color="#38bdf8" anchorX="center" anchorY="middle" fontWeight="bold">
                {`EXPERIMENTAL PROBABILITY:  ${exp.evenCount} / ${exp.totalTrials} = ${expPctLabel}`}
              </Text>
              <Text position={[0, -0.06, 0.012]} fontSize={0.023} color="#a7f3d0" anchorX="center" anchorY="middle">
                {`Difference from Theoretical 50%:  ${diffPctLabel}   |   Completed Milestones: ${exp.completedMilestones.join(', ')}`}
              </Text>
            </Suspense>
          </group>

          <Suspense fallback={null}>
            <Text
              position={[0, -0.32, 0]}
              fontSize={0.022}
              maxWidth={2.2}
              color="#cbd5e1"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
            >
              {exp.nextAvailableMilestone !== null
                ? `You can continue directly with ${exp.totalTrials} trials, or optionally extend to ${exp.nextAvailableMilestone} trials to observe the Law of Large Numbers.`
                : 'All 50 cumulative manual trials recorded! Compare your progression across 10, 20, 30, and 50 trials in Stage 5.'}
            </Text>
          </Suspense>

          {/* Action Row: Optional Extension + Advance to Stage 5 */}
          {exp.nextAvailableMilestone !== null ? (
            <group position={[0, -0.49, 0]}>
              <group
                position={[-0.57, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation()
                  exp.extendToNextMilestone()
                }}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  setInteractionPrompt(
                    `Optional: Roll More Dice to Reach ${exp.nextAvailableMilestone} Total Trials`
                  )
                }}
                onPointerOut={() => setInteractionPrompt(null)}
              >
                <mesh>
                  <boxGeometry args={[1.02, 0.12, 0.024]} />
                  <meshStandardMaterial color="#0369a1" roughness={0.35} />
                </mesh>
                <Suspense fallback={null}>
                  <Text position={[0, 0, 0.016]} fontSize={0.024} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                    {`EXTEND TO ${exp.nextAvailableMilestone} TRIALS (+${
                      exp.nextAvailableMilestone - exp.totalTrials
                    })`}
                  </Text>
                </Suspense>
              </group>

              <group
                position={[0.57, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation()
                  exp.advanceFromStage4()
                }}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  setInteractionPrompt('Continue to Stage 5: Compare Theory vs. Experiment')
                }}
                onPointerOut={() => setInteractionPrompt(null)}
              >
                <mesh>
                  <boxGeometry args={[1.06, 0.12, 0.024]} />
                  <meshStandardMaterial color="#059669" roughness={0.35} />
                </mesh>
                <Suspense fallback={null}>
                  <Text position={[0, 0, 0.016]} fontSize={0.025} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                    STAGE 5: COMPARE METERS →
                  </Text>
                </Suspense>
              </group>
            </group>
          ) : (
            <group
              position={[0, -0.49, 0]}
              onClick={(e) => {
                e.stopPropagation()
                exp.advanceFromStage4()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setInteractionPrompt('Continue to Stage 5: Compare Theory vs. Experiment')
              }}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh>
                <boxGeometry args={[1.18, 0.12, 0.024]} />
                <meshStandardMaterial color="#059669" roughness={0.35} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0, 0.016]} fontSize={0.029} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                  STAGE 5: COMPARE PROBABILITY METERS →
                </Text>
              </Suspense>
            </group>
          )}
        </group>
      )}

      {/* ================================================================== */}
      {/* STAGE 5 — DISCOVER THE DIFFERENCE & LAW OF LARGE NUMBERS           */}
      {/* Preserves 50% reference line & brass balance + shows 10/20/30/50   */}
      {/* ================================================================== */}
      {exp.stage === 5 && (
        <group position={[0, 0, 0.035]}>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.34, 0]}
              fontSize={0.032}
              color="#38bdf8"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              STAGE 5 — DISCOVER THE DIFFERENCE (LAW OF LARGE NUMBERS)
            </Text>
          </Suspense>

          {/* Top-Left: Twin Horizontal Brass Probability Meters + 50% Reference Line */}
          <group position={[-0.36, 0.145, 0]}>
            {/* Meter 1: Theoretical (Fixed 50%) */}
            <Suspense fallback={null}>
              <Text position={[-0.72, 0.095, 0.01]} fontSize={0.022} color="#fef08a" anchorX="left" anchorY="middle" fontWeight="bold">
                THEORETICAL P(EVEN) = 3/6 = 1/2 (50%)
              </Text>
            </Suspense>
            <mesh position={[0, 0.038, 0]}>
              <boxGeometry args={[1.44, 0.056, 0.014]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            <mesh position={[-0.72 + 0.72 / 2, 0.038, 0.01]}>
              <boxGeometry args={[0.72, 0.044, 0.014]} />
              <meshStandardMaterial color="#eab308" emissive="#ca8a04" emissiveIntensity={0.25} />
            </mesh>

            {/* Meter 2: Experimental (Actual Observed evenCount / totalTrials) */}
            <Suspense fallback={null}>
              <Text position={[-0.72, -0.038, 0.01]} fontSize={0.022} color="#38bdf8" anchorX="left" anchorY="middle" fontWeight="bold">
                {`OBSERVED EXPERIMENTAL = ${exp.evenCount}/${exp.totalTrials} (${expPctLabel})`}
              </Text>
            </Suspense>
            <mesh position={[0, -0.095, 0]}>
              <boxGeometry args={[1.44, 0.056, 0.014]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {exp.evenCount > 0 && (
              <mesh
                position={[
                  -0.72 + (1.44 * exp.experimentalProb) / 2,
                  -0.095,
                  0.01,
                ]}
              >
                <boxGeometry args={[Math.max(0.02, 1.44 * exp.experimentalProb), 0.044, 0.014]} />
                <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.28} />
              </mesh>
            )}

            {/* Vertical 50% Brass Reference Marker */}
            <mesh position={[0, -0.028, 0.02]}>
              <boxGeometry args={[0.012, 0.24, 0.01]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
          </group>

          {/* Top-Right: Preserved Mechanical Brass Comparison Balance */}
          <group position={[0.78, 0.175, 0]}>
            {/* Balance Fulcrum Pillar */}
            <mesh position={[0, -0.055, 0]}>
              <boxGeometry args={[0.036, 0.125, 0.02]} />
              <meshStandardMaterial color="#8c6c2d" metalness={0.8} roughness={0.3} />
            </mesh>
            {/* Tilted Brass Beam */}
            <group position={[0, 0.015, 0.012]} rotation={[0, 0, balanceTiltRad]}>
              <mesh>
                <boxGeometry args={[0.56, 0.022, 0.018]} />
                <meshStandardMaterial color="#eab308" metalness={0.85} roughness={0.25} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[-0.22, 0.042, 0.01]} fontSize={0.021} color="#fef08a" anchorX="center" anchorY="middle" fontWeight="bold">
                  50%
                </Text>
                <Text position={[0.22, 0.042, 0.01]} fontSize={0.021} color="#34d399" anchorX="center" anchorY="middle" fontWeight="bold">
                  {expPctLabel}
                </Text>
              </Suspense>
            </group>
            <Suspense fallback={null}>
              <Text position={[0, -0.145, 0.01]} fontSize={0.021} color="#cbd5e1" anchorX="center" anchorY="middle" fontWeight="bold">
                {isBalanced ? 'BALANCED (Δ = 0%)' : `GAP Δ = ${diffPctLabel}`}
              </Text>
            </Suspense>
          </group>

          {/* Milestone Progression Comparison Strip (10 / 20 / 30 / 50 Trials) */}
          <group position={[0, -0.105, 0]}>
            {exp.milestoneSnapshots.map((snap, idx) => {
              const cx = -0.84 + idx * 0.56
              const snapPct = formatPercent(snap.experimentalProb)
              const snapDiff = formatDiffPercent(snap.experimentalProb)
              const isCurrentFinal = snap.milestone === exp.totalTrials

              return (
                <group key={snap.milestone} position={[cx, 0, 0]}>
                  <mesh>
                    <boxGeometry args={[0.51, 0.135, 0.016]} />
                    <meshStandardMaterial
                      color={
                        !snap.completed
                          ? '#111827'
                          : isCurrentFinal
                          ? '#065f46'
                          : '#1e293b'
                      }
                    />
                  </mesh>
                  <Suspense fallback={null}>
                    <Text
                      position={[0, 0.042, 0.012]}
                      fontSize={0.019}
                      color={snap.completed ? '#fef08a' : '#64748b'}
                      anchorX="center"
                      anchorY="middle"
                      fontWeight="bold"
                    >
                      {`AT ${snap.milestone} TRIALS`}
                    </Text>
                    <Text
                      position={[0, -0.002, 0.012]}
                      fontSize={0.024}
                      color={snap.completed ? '#ffffff' : '#475569'}
                      anchorX="center"
                      anchorY="middle"
                      fontWeight="bold"
                    >
                      {snap.completed ? `${snap.evenCount}/${snap.milestone} = ${snapPct}` : 'NOT RUN'}
                    </Text>
                    <Text
                      position={[0, -0.044, 0.012]}
                      fontSize={0.017}
                      color={snap.completed ? '#a7f3d0' : '#475569'}
                      anchorX="center"
                      anchorY="middle"
                    >
                      {snap.completed ? `Δ from 50%: ${snapDiff}` : 'Optional Extension'}
                    </Text>
                  </Suspense>
                </group>
              )
            })}
          </group>

          {/* Interactive Insight Box (Law of Large Numbers) */}
          {!exp.hasInspectedComparison ? (
            <group
              position={[0, -0.35, 0]}
              onClick={(e) => {
                e.stopPropagation()
                exp.inspectComparison()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setInteractionPrompt('Inspect the Law of Large Numbers Explanation')
              }}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh>
                <boxGeometry args={[1.42, 0.13, 0.024]} />
                <meshStandardMaterial color="#0369a1" roughness={0.35} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0, 0.016]} fontSize={0.029} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                  INSPECT: WHY DO THESE VALUES DIFFER?
                </Text>
              </Suspense>
            </group>
          ) : (
            <group>
              <group position={[0, -0.285, 0]}>
                <mesh>
                  <boxGeometry args={[2.24, 0.16, 0.016]} />
                  <meshStandardMaterial color="#0f172a" />
                </mesh>
                <Suspense fallback={null}>
                  <Text
                    position={[0, 0, 0.012]}
                    fontSize={0.022}
                    maxWidth={2.12}
                    lineHeight={1.24}
                    color="#a7f3d0"
                    anchorX="center"
                    anchorY="middle"
                    textAlign="center"
                  >
                    LAW OF LARGE NUMBERS: As the number of independent trials increases, experimental probability tends to approach theoretical probability over the long run. It is not guaranteed to become exactly 50%.
                  </Text>
                </Suspense>
              </group>

              {exp.nextAvailableMilestone !== null ? (
                <group position={[0, -0.495, 0]}>
                  <group
                    position={[-0.57, 0, 0]}
                    onClick={(e) => {
                      e.stopPropagation()
                      exp.extendToNextMilestone()
                    }}
                    onPointerOver={(e) => {
                      e.stopPropagation()
                      setInteractionPrompt(
                        `Optional: Extend to ${exp.nextAvailableMilestone} Total Trials to Test Further`
                      )
                    }}
                    onPointerOut={() => setInteractionPrompt(null)}
                  >
                    <mesh>
                      <boxGeometry args={[1.02, 0.115, 0.024]} />
                      <meshStandardMaterial color="#0369a1" roughness={0.35} />
                    </mesh>
                    <Suspense fallback={null}>
                      <Text position={[0, 0, 0.016]} fontSize={0.023} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                        {`TEST MORE: EXTEND TO ${exp.nextAvailableMilestone}`}
                      </Text>
                    </Suspense>
                  </group>

                  <group
                    position={[0.57, 0, 0]}
                    onClick={(e) => {
                      e.stopPropagation()
                      exp.advanceFromStage5()
                    }}
                    onPointerOver={(e) => {
                      e.stopPropagation()
                      setInteractionPrompt('Continue to Stage 6: Final Experiment Calibration')
                    }}
                    onPointerOut={() => setInteractionPrompt(null)}
                  >
                    <mesh>
                      <boxGeometry args={[1.06, 0.115, 0.024]} />
                      <meshStandardMaterial color="#059669" roughness={0.35} />
                    </mesh>
                    <Suspense fallback={null}>
                      <Text position={[0, 0, 0.016]} fontSize={0.024} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                        STAGE 6: FINAL CALIBRATION →
                      </Text>
                    </Suspense>
                  </group>
                </group>
              ) : (
                <group
                  position={[0, -0.495, 0]}
                  onClick={(e) => {
                    e.stopPropagation()
                    exp.advanceFromStage5()
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation()
                    setInteractionPrompt('Continue to Stage 6: Final Experiment Verification')
                  }}
                  onPointerOut={() => setInteractionPrompt(null)}
                >
                  <mesh>
                    <boxGeometry args={[1.18, 0.115, 0.024]} />
                    <meshStandardMaterial color="#059669" roughness={0.35} />
                  </mesh>
                  <Suspense fallback={null}>
                    <Text position={[0, 0, 0.016]} fontSize={0.028} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                      PROCEED TO STAGE 6: FINAL CALIBRATION →
                    </Text>
                  </Suspense>
                </group>
              )}
            </group>
          )}
        </group>
      )}

      {/* ================================================================== */}
      {/* STAGE 6 — COMPLETE THE EXPERIMENT (4-Gauge Calibration Console)    */}
      {/* ================================================================== */}
      {exp.stage === 6 && (
        <group position={[0, 0, 0.035]}>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.33, 0]}
              fontSize={0.034}
              color={exp.isCompleted ? '#34d399' : '#38bdf8'}
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {exp.isCompleted
                ? '★ MISSION COMPLETE — EVEN NUMBER EXPERIMENT MASTERED! ★'
                : 'STAGE 6 — CALIBRATE YOUR FOUR EXPERIMENT FINDINGS'}
            </Text>
            <Text
              position={[0, 0.24, 0]}
              fontSize={0.026}
              color="#e2e8f0"
              anchorX="center"
              anchorY="middle"
            >
              {exp.isCompleted
                ? 'Look down at the open Brass Master Seal drawer on the table! Next workshop station is ready.'
                : `Click each brass gauge below to dial the verified values from YOUR ${exp.totalTrials}-trial experiment:`}
            </Text>
          </Suspense>

          {/* 4 Interactive Calibration Gauges */}
          <group position={[0, 0.02, 0]}>
            {exp.calibrationSlots.map((slot, idx) => {
              const slotIdx = idx as 0 | 1 | 2 | 3
              const gx = -0.84 + idx * 0.56
              const selectedVal = slot.options[exp.calibrationIndices[slotIdx]]
              const isSlotRight = exp.isCompleted

              return (
                <group
                  key={slot.id}
                  position={[gx, 0, 0]}
                  onClick={(e) => {
                    e.stopPropagation()
                    exp.cycleCalibrationSlot(slotIdx)
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation()
                    if (!exp.isCompleted) {
                      setInteractionPrompt(`Cycle ${slot.label} (Current: ${selectedVal})`)
                    }
                  }}
                  onPointerOut={() => setInteractionPrompt(null)}
                >
                  <mesh castShadow>
                    <boxGeometry args={[0.5, 0.28, 0.022]} />
                    <meshStandardMaterial
                      color={isSlotRight ? '#065f46' : '#1e293b'}
                      emissive={isSlotRight ? '#10b981' : '#000000'}
                      emissiveIntensity={isSlotRight ? 0.22 : 0}
                    />
                  </mesh>
                  <Suspense fallback={null}>
                    <Text
                      position={[0, 0.088, 0.015]}
                      fontSize={0.02}
                      color="#93c5fd"
                      anchorX="center"
                      anchorY="middle"
                      fontWeight="bold"
                    >
                      {slot.label}
                    </Text>
                    <Text
                      position={[0, 0.005, 0.015]}
                      fontSize={0.056}
                      color="#fef08a"
                      anchorX="center"
                      anchorY="middle"
                      fontWeight="bold"
                    >
                      {selectedVal}
                    </Text>
                    <Text
                      position={[0, -0.09, 0.015]}
                      fontSize={0.019}
                      color={isSlotRight ? '#a7f3d0' : '#94a3b8'}
                      anchorX="center"
                      anchorY="middle"
                    >
                      {isSlotRight ? '✓ LOCKED' : 'CLICK TO CYCLE ↻'}
                    </Text>
                  </Suspense>
                </group>
              )
            })}
          </group>

          {/* Status Feedback Banner */}
          {exp.finalMessage && (
            <group position={[0, -0.24, 0]}>
              <mesh>
                <boxGeometry args={[2.24, 0.13, 0.016]} />
                <meshStandardMaterial
                  color={exp.finalStatus === 'correct' ? '#064e3b' : '#7f1d1d'}
                />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0, 0.012]}
                  fontSize={0.023}
                  maxWidth={2.12}
                  color={exp.finalStatus === 'correct' ? '#a7f3d0' : '#fecaca'}
                  anchorX="center"
                  anchorY="middle"
                  textAlign="center"
                >
                  {exp.finalMessage}
                </Text>
              </Suspense>
            </group>
          )}

          {/* Action Buttons: Verify OR Next Station + Repeat */}
          {!exp.isCompleted ? (
            <group
              position={[0, -0.47, 0]}
              onClick={(e) => {
                e.stopPropagation()
                exp.submitFinalCalibration()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setInteractionPrompt('Verify All 4 Calibrated Findings & Complete Experiment')
              }}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh>
                <boxGeometry args={[1.18, 0.13, 0.024]} />
                <meshStandardMaterial color="#b45309" metalness={0.55} roughness={0.35} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0, 0.016]} fontSize={0.031} color="#fef08a" anchorX="center" anchorY="middle" fontWeight="bold">
                  VERIFY & COMPLETE EXPERIMENT
                </Text>
              </Suspense>
            </group>
          ) : (
            <group position={[0, -0.47, 0]}>
              {/* Advance to Next Tutorial Activity (Station II — Card Probability) */}
              <group
                position={[-0.36, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation()
                  onUnlockNextStation()
                }}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  setInteractionPrompt('Proceed to Station II: Card Probability')
                }}
                onPointerOut={() => setInteractionPrompt(null)}
              >
                <mesh>
                  <boxGeometry args={[1.18, 0.125, 0.024]} />
                  <meshStandardMaterial color="#059669" roughness={0.35} />
                </mesh>
                <Suspense fallback={null}>
                  <Text position={[0, 0, 0.016]} fontSize={0.028} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                    NEXT: STATION II — CARDS →
                  </Text>
                </Suspense>
              </group>

              {/* Optional Repeat Experiment */}
              <group
                position={[0.68, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation()
                  exp.resetExperiment()
                }}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  setInteractionPrompt('Reset & Run 10 Fresh Trials')
                }}
                onPointerOut={() => setInteractionPrompt(null)}
              >
                <mesh>
                  <boxGeometry args={[0.68, 0.125, 0.024]} />
                  <meshStandardMaterial color="#334155" roughness={0.4} />
                </mesh>
                <Suspense fallback={null}>
                  <Text position={[0, 0, 0.016]} fontSize={0.026} color="#e2e8f0" anchorX="center" anchorY="middle" fontWeight="bold">
                    RUN AGAIN ↻
                  </Text>
                </Suspense>
              </group>
            </group>
          )}
        </group>
      )}
    </group>
  )
}
