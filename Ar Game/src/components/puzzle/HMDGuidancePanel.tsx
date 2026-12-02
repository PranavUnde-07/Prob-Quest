import { useMemo, useState, useEffect, Suspense } from 'react'
import { Text } from '@react-three/drei'
import { RigidBody } from '@react-three/rapier'
import { useGameStore, PUZZLES } from '../../stores/gameStore'
import { soundManager } from '../../audio/soundManager'
import type { PuzzleChoice } from '../../types/game'

interface HMDGuidancePanelProps {
  roomIndex: number
}

export function HMDGuidancePanel({ roomIndex }: HMDGuidancePanelProps) {
  const puzzle = PUZZLES[roomIndex]
  const currentPuzzleIndex = useGameStore((state) => state.currentPuzzleIndex)
  const puzzlesSolved = useGameStore((state) => state.puzzlesSolved)
  const challengeStarted = useGameStore((state) => state.challengeStarted)
  const submitAnswer = useGameStore((state) => state.submitAnswer)
  const activeRoom = useGameStore((state) => state.activeRoom)
  const playerPosition = useGameStore((state) => state.playerPosition)
  const activateRoomChallenge = useGameStore((state) => state.activateRoomChallenge)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null)
  const [isCorrectFeedback, setIsCorrectFeedback] = useState<boolean | null>(null)
  const [isEvaluating, setIsEvaluating] = useState(false)
  const [showExplanation, setShowExplanation] = useState(false)
  const [showHintLocal, setShowHintLocal] = useState(false)

  const isCurrent = currentPuzzleIndex === roomIndex
  const isSolved = puzzlesSolved[roomIndex]
  const isLocked = roomIndex > currentPuzzleIndex

  // Proximity to console
  const dx = playerPosition[0] - puzzle.consolePosition[0]
  const dz = playerPosition[2] - puzzle.consolePosition[2]
  const distanceToPlayer = Math.hypot(dx, dz)
  const isInZone = activeRoom === puzzle.roomId || distanceToPlayer < 4.8
  const isActivated = isCurrent && isInZone

  // Activate room challenge on entry
  useEffect(() => {
    if (isCurrent && isInZone && !challengeStarted[roomIndex]) {
      activateRoomChallenge(roomIndex)
    }
  }, [isCurrent, isInZone, challengeStarted, roomIndex, activateRoomChallenge])

  // Automatically show explanation when chamber is solved
  useEffect(() => {
    if (isSolved) {
      setShowExplanation(true)
    }
  }, [isSolved])

  // Deterministic shuffle of answer choices based on roomIndex
  const choices = useMemo<PuzzleChoice[]>(() => {
    const list: PuzzleChoice[] = [
      { text: puzzle.correctAnswer, isCorrect: true },
      ...puzzle.distractors.map((d) => ({ text: d, isCorrect: false })),
    ]
    return list.sort((a, b) => (a.text > b.text ? 1 : -1))
  }, [puzzle])

  if (!puzzle) return null

  const handleChoiceClick = (e: { stopPropagation: () => void }, choiceText: string) => {
    e.stopPropagation()
    if (!isCurrent || isSolved || isEvaluating) return

    setIsEvaluating(true)
    setSelectedChoice(choiceText)
    soundManager.playButtonClick()

    const success = submitAnswer(choiceText)
    setIsCorrectFeedback(success)

    if (!success) {
      setTimeout(() => {
        setSelectedChoice(null)
        setIsCorrectFeedback(null)
        setIsEvaluating(false)
      }, 1200)
    } else {
      setTimeout(() => {
        setIsEvaluating(false)
        setShowExplanation(true)
      }, 1500)
    }
  }

  const consoleLightColor = isSolved
    ? '#10b981'
    : isActivated
    ? '#06b6d4'
    : '#475569'

  return (
    <group position={puzzle.consolePosition} rotation={puzzle.consoleRotation}>
      {/* Heavy Gothic Brass Lectern Pedestal */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, -0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.9, 0.7, 0.6]} />
          <meshStandardMaterial color="#1e1814" roughness={0.75} />
        </mesh>
        <mesh position={[0, -0.05, 0]} castShadow>
          <boxGeometry args={[0.82, 0.08, 0.52]} />
          <meshStandardMaterial color="#c49a45" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.08, 0]} rotation={[-0.45, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.62, 0.08, 1.25]} />
          <meshStandardMaterial color="#291e17" roughness={0.6} />
        </mesh>
      </RigidBody>

      {/* 3D Console UI Surface tilted towards player */}
      <group position={[0, 0.14, 0]} rotation={[-0.45, 0, 0]}>
        {/* Outer Brass Display Frame */}
        <mesh position={[0, 0, -0.015]}>
          <planeGeometry args={[1.58, 1.22]} />
          <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
        </mesh>

        {/* Dark Obsidian CRT Screen Plate */}
        <mesh position={[0, 0, -0.005]}>
          <planeGeometry args={[1.54, 1.18]} />
          <meshStandardMaterial
            color="#040810"
            emissive={consoleLightColor}
            emissiveIntensity={isActivated ? 0.18 : 0.06}
            roughness={0.25}
          />
        </mesh>

        {/* Header Bar: Chamber Title */}
        <Suspense fallback={null}>
          <Text
            position={[0, 0.50, 0.02]}
            fontSize={0.062}
            color="#f8fafc"
            anchorX="center"
            anchorY="middle"
          >
            {`CHAMBER ${roomIndex + 1}/5: ${puzzle.roomName.toUpperCase()}`}
          </Text>

          {/* Dynamic Status / Timer Bar */}
          {isSolved ? (
            <Text
              position={[0, 0.41, 0.02]}
              fontSize={0.075}
              color="#34d399"
              anchorX="center"
              anchorY="middle"
            >
              PARADOX RESOLVED [CHAMBER CLEARED]
            </Text>
          ) : isLocked ? (
            <Text
              position={[0, 0.41, 0.02]}
              fontSize={0.062}
              color="#94a3b8"
              anchorX="center"
              anchorY="middle"
            >
              TEMPORAL WARD ACTIVE [LOCKED]
            </Text>
          ) : !isActivated ? (
            <Text
              position={[0, 0.41, 0.02]}
              fontSize={0.062}
              color="#38bdf8"
              anchorX="center"
              anchorY="middle"
            >
              APPROACH LECTERN TO AWAKEN
            </Text>
          ) : (
            <Text
              position={[0, 0.41, 0.02]}
              fontSize={0.065}
              color="#38bdf8"
              anchorX="center"
              anchorY="middle"
            >
              {`PUZZLE ${puzzle.roomIndex + 1}: ${puzzle.roomName.toUpperCase()}`}
            </Text>
          )}

          {/* Short Clear Interaction Instructions */}
          {isActivated && !isLocked && (
            <Text
              position={[0, 0.31, 0.02]}
              fontSize={0.038}
              maxWidth={1.45}
              color="#93c5fd"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
            >
              {puzzle.instructions}
            </Text>
          )}

          {/* Question Text */}
          <Text
            position={[0, 0.17, 0.02]}
            fontSize={0.048}
            maxWidth={1.42}
            lineHeight={1.3}
            color={isLocked ? '#94a3b8' : '#f8fafc'}
            anchorX="center"
            anchorY="middle"
            textAlign="center"
          >
            {isLocked
              ? 'Complete previous chambers to break the temporal ward.'
              : !isActivated
              ? 'Step into this chamber to initialize the probability challenge.'
              : puzzle.question}
          </Text>
        </Suspense>

        {/* 4 Interactive Answer Buttons (2x2 Grid) */}
        {isActivated && !isSolved && !showExplanation && (
          <group position={[0, -0.12, 0.02]}>
            {choices.map((choice, i) => {
              const row = Math.floor(i / 2)
              const col = i % 2
              const btnX = col === 0 ? -0.36 : 0.36
              const btnY = row === 0 ? 0.06 : -0.14
              const isHovered = hoveredIndex === i
              const isSelected = selectedChoice === choice.text

              let btnBg = '#0f172a'
              let btnEmissive = '#000000'
              let btnEmissiveInt = 0
              let btnBorderColor = '#334155'
              let btnTextColor = '#f8fafc'
              let displayText = choice.text

              if (isSelected) {
                if (isCorrectFeedback === true) {
                  btnBg = '#065f46'
                  btnEmissive = '#10b981'
                  btnEmissiveInt = 0.8
                  btnBorderColor = '#34d399'
                  btnTextColor = '#ecfdf5'
                  displayText = `✓ ${choice.text}`
                } else if (isCorrectFeedback === false) {
                  btnBg = '#991b1b'
                  btnEmissive = '#ef4444'
                  btnEmissiveInt = 0.8
                  btnBorderColor = '#f87171'
                  btnTextColor = '#fef2f2'
                  displayText = `✗ ${choice.text} [-10s]`
                }
              } else if (isHovered) {
                btnBg = '#1e293b'
                btnEmissive = '#0284c7'
                btnEmissiveInt = 0.55
                btnBorderColor = '#38bdf8'
                btnTextColor = '#38bdf8'
              }

              return (
                <group
                  key={i}
                  position={[btnX, btnY, 0]}
                  onClick={(e) => handleChoiceClick(e, choice.text)}
                  onPointerDown={(e) => handleChoiceClick(e, choice.text)}
                  onPointerOver={(e) => {
                    e.stopPropagation()
                    setHoveredIndex(i)
                    setInteractionPrompt(`Select Answer: [${choice.text}]`)
                  }}
                  onPointerOut={() => {
                    setHoveredIndex(null)
                    setInteractionPrompt(null)
                  }}
                >
                  <mesh castShadow receiveShadow>
                    <boxGeometry args={[0.64, 0.16, 0.035]} />
                    <meshStandardMaterial
                      color={btnBg}
                      emissive={btnEmissive}
                      emissiveIntensity={btnEmissiveInt}
                      roughness={0.35}
                    />
                  </mesh>
                  <mesh position={[0, 0, 0.019]}>
                    <planeGeometry args={[0.64, 0.16]} />
                    <meshBasicMaterial color={btnBorderColor} wireframe />
                  </mesh>
                  <Suspense fallback={null}>
                    <Text
                      position={[0, 0, 0.024]}
                      fontSize={isSelected ? 0.046 : 0.052}
                      color={btnTextColor}
                      anchorX="center"
                      anchorY="middle"
                    >
                      {displayText}
                    </Text>
                  </Suspense>
                </group>
              )
            })}
          </group>
        )}

        {/* Worked Explanation View */}
        {showExplanation && (
          <group position={[0, -0.14, 0.02]}>
            <mesh>
              <planeGeometry args={[1.42, 0.44]} />
              <meshStandardMaterial color="#0f172a" roughness={0.4} />
            </mesh>
            <Suspense fallback={null}>
              <Text
                position={[0, 0.16, 0.015]}
                fontSize={0.040}
                color="#34d399"
                anchorX="center"
                anchorY="middle"
              >
                MATHEMATICAL PROOF & CALCULATION:
              </Text>
              <Text
                position={[0, -0.01, 0.015]}
                fontSize={0.036}
                maxWidth={1.36}
                lineHeight={1.3}
                color="#f8fafc"
                anchorX="center"
                anchorY="middle"
                textAlign="center"
              >
                {puzzle.workedExplanation}
              </Text>
            </Suspense>
          </group>
        )}

        {/* Hint View Overlay */}
        {showHintLocal && !showExplanation && isActivated && !isSolved && (
          <group position={[0, -0.32, 0.025]}>
            <mesh>
              <planeGeometry args={[1.38, 0.14]} />
              <meshStandardMaterial color="#3b2b09" roughness={0.5} />
            </mesh>
            <Suspense fallback={null}>
              <Text
                position={[0, 0, 0.01]}
                fontSize={0.035}
                maxWidth={1.34}
                color="#fef08a"
                anchorX="center"
                anchorY="middle"
                textAlign="center"
              >
                {`HINT: ${puzzle.hint}`}
              </Text>
            </Suspense>
          </group>
        )}

        {/* Bottom Control Bar: Hint Toggle & Explanation Toggle */}
        {isActivated && !isLocked && (
          <group position={[0, -0.46, 0.02]}>
            {/* Hint Button */}
            {!isSolved && (
              <group
                position={[-0.34, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation()
                  soundManager.playButtonClick()
                  setShowHintLocal((prev) => !prev)
                }}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  setInteractionPrompt('Toggle Probability Hint')
                }}
                onPointerOut={() => setInteractionPrompt(null)}
              >
                <mesh>
                  <boxGeometry args={[0.38, 0.08, 0.02]} />
                  <meshStandardMaterial color={showHintLocal ? '#854d0e' : '#1e293b'} />
                </mesh>
                <Suspense fallback={null}>
                  <Text position={[0, 0, 0.015]} fontSize={0.032} color="#fef08a" anchorX="center" anchorY="middle">
                    {showHintLocal ? 'HIDE HINT' : 'REQUEST HINT'}
                  </Text>
                </Suspense>
              </group>
            )}

            {/* Explanation Toggle Button */}
            <group
              position={[isSolved ? 0 : 0.34, 0, 0]}
              onClick={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                setShowExplanation((prev) => !prev)
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setInteractionPrompt('Toggle Mathematical Explanation')
              }}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh>
                <boxGeometry args={[isSolved ? 0.60 : 0.40, 0.08, 0.02]} />
                <meshStandardMaterial color={showExplanation ? '#047857' : '#1e293b'} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0, 0.015]} fontSize={0.032} color="#6ee7b7" anchorX="center" anchorY="middle">
                  {showExplanation ? 'HIDE CALCULATION' : 'VIEW CALCULATION'}
                </Text>
              </Suspense>
            </group>
          </group>
        )}
      </group>

      {/* Dedicated Local Light: Guarantees 100% Readability Under All Horror Lighting */}
      <pointLight
        position={[0, 0.65, 0.4]}
        color={consoleLightColor}
        intensity={isActivated ? 1.5 : 0.6}
        distance={3.2}
      />
    </group>
  )
}
