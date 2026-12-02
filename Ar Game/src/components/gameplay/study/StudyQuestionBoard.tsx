import { useState, useRef, useEffect, useMemo, Suspense } from 'react'
import { Vector2, Vector3, Raycaster, type Mesh } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { AnswerPlaque, type PlaqueState } from './AnswerPlaque'
import { ExperimentalProbabilityDisplay } from './ExperimentalProbabilityDisplay'
import { useGameStore } from '../../../stores/gameStore'

export interface QuestionData {
  roundTitle: string
  questionText: string
  correctLetter: string // 'A' | 'B' | 'C' | 'D'
  choices: { letter: string; value: string }[]
  explanation: string
}

interface StudyQuestionBoardProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  currentRound: number // 0, 1, 2 for questions, 3 for experimental trial, 4 for completed
  questionData: QuestionData
  selectedLetter: string | null
  feedbackState: 'idle' | 'correct' | 'incorrect'
  showExplanation: boolean
  onSelectAnswer: (letter: string, value: string) => void
  experimentalRolls: number[]
  isChamberCleared: boolean
}

export function StudyQuestionBoard({
  position = [-12.70, 1.65, 3.5],
  rotation = [0, Math.PI / 2, 0],
  currentRound,
  questionData,
  selectedLetter,
  feedbackState,
  showExplanation,
  onSelectAnswer,
  experimentalRolls,
  isChamberCleared,
}: StudyQuestionBoardProps) {
  const isInVR = useGameStore((state) => state.isInVR)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const isExperimental = currentRound >= 3

  // 2x2 Grid Offsets:
  // Row 1: A (top-left: [-0.58, 0.02]), B (top-right: [0.58, 0.02])
  // Row 2: C (bottom-left: [-0.58, -0.32]), D (bottom-right: [0.58, -0.32])
  const gridPositions: [number, number, number][] = [
    [-0.58, 0.02, 0.035], // A
    [0.58, 0.02, 0.035],  // B
    [-0.58, -0.32, 0.035], // C
    [0.58, -0.32, 0.035],  // D
  ]

  // Track the 4 plaque hitbox meshes for authoritative desktop center-screen raycasting
  const plaqueHitboxRefs = useRef<(Mesh | null)[]>([null, null, null, null])
  const [hoveredLetter, setHoveredLetter] = useState<string | null>(null)
  const hoveredLetterRef = useRef<string | null>(null)
  hoveredLetterRef.current = hoveredLetter

  const centerVec = useMemo(() => new Vector2(0, 0), [])
  const centerRaycaster = useMemo(() => new Raycaster(), [])

  // Authoritative desktop center-screen raycast loop
  useFrame(({ camera }) => {
    // In VR, controller ray pointer takes precedence; bypass camera center raycast
    const state = useGameStore.getState()
    if (state.activeRoom !== 'study' || isInVR || isExperimental || isChamberCleared || feedbackState !== 'idle') {
      if (hoveredLetterRef.current !== null) {
        hoveredLetterRef.current = null
        setHoveredLetter(null)
        const curPrompt = state.interactionPrompt
        if (curPrompt?.startsWith('Select Answer:')) {
          setInteractionPrompt(null)
        }
      }
      return
    }

    // Cast authoritative interaction ray from screen center (0, 0)
    centerRaycaster.setFromCamera(centerVec, camera)
    const validHitboxes = plaqueHitboxRefs.current.filter(Boolean) as Mesh[]
    const hits = centerRaycaster.intersectObjects(validHitboxes, false)

    if (hits.length > 0) {
      const topHit = hits[0]
      const hitIndex = plaqueHitboxRefs.current.indexOf(topHit.object as Mesh)
      const letter = ((topHit.object.userData?.letter as string) || (hitIndex >= 0 ? questionData.choices[hitIndex]?.letter : null)) as string | undefined

      if (letter && letter !== hoveredLetterRef.current) {
        hoveredLetterRef.current = letter
        setHoveredLetter(letter)
        const choice = questionData.choices.find((c) => c.letter === letter)
        if (choice) {
          setInteractionPrompt(`Select Answer: [${letter} — ${choice.value}]`)
        }
      }
    } else {
      if (hoveredLetterRef.current !== null) {
        hoveredLetterRef.current = null
        setHoveredLetter(null)
        const curPrompt = useGameStore.getState().interactionPrompt
        if (curPrompt?.startsWith('Select Answer:')) {
          setInteractionPrompt(null)
        }
      }
    }
  })

  // Expose study board state for precise interaction verification
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __STUDY_BOARD__: unknown }).__STUDY_BOARD__ = {
        getHoveredLetter: () => hoveredLetterRef.current,
        getPlaqueData: () => {
          return plaqueHitboxRefs.current.map((mesh, i) => {
            if (!mesh) return null
            const worldPos = new Vector3()
            mesh.getWorldPosition(worldPos)
            return {
              index: i,
              letter: questionData.choices[i]?.letter,
              value: questionData.choices[i]?.value,
              worldPos: [worldPos.x, worldPos.y, worldPos.z],
            }
          })
        },
      }
    }
  }, [questionData])

  // Global click & 'E' key listener bound authoritatively to the center-screen reticle
  useEffect(() => {
    if (isInVR || isExperimental || isChamberCleared) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' || e.key?.toLowerCase() === 'e') {
        const current = hoveredLetterRef.current
        if (current && feedbackState === 'idle') {
          const choice = questionData.choices.find((c) => c.letter === current)
          if (choice) {
            e.preventDefault()
            e.stopPropagation()
            onSelectAnswer(choice.letter, choice.value)
          }
        }
      }
    }

    const handleClick = (e: MouseEvent) => {
      const current = hoveredLetterRef.current
      if (current && feedbackState === 'idle') {
        const choice = questionData.choices.find((c) => c.letter === current)
        if (choice) {
          e.stopPropagation()
          onSelectAnswer(choice.letter, choice.value)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('click', handleClick)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('click', handleClick)
    }
  }, [isInVR, isExperimental, isChamberCleared, feedbackState, questionData, onSelectAnswer])

  return (
    <group position={position} rotation={rotation}>
      {/* Heavy Aged-Black Wall Board Frame (Raycast disabled) */}
      <mesh receiveShadow castShadow raycast={() => null}>
        <boxGeometry args={[2.65, 1.45, 0.03]} />
        <meshStandardMaterial color="#080b11" roughness={0.7} />
      </mesh>

      {/* Distressed Brass Inlay Bevel Border (Raycast disabled) */}
      <mesh position={[0, 0, 0.012]} raycast={() => null}>
        <boxGeometry args={[2.61, 1.41, 0.008]} />
        <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
      </mesh>

      {/* Dark Slate Chalk / Inset Faceplate (Raycast disabled so hits only register on plaques) */}
      <mesh position={[0, 0, 0.020]} raycast={() => null}>
        <planeGeometry args={[2.55, 1.35]} />
        <meshStandardMaterial
          color="#05080e"
          emissive={isChamberCleared ? '#064e3b' : '#000000'}
          emissiveIntensity={isChamberCleared ? 0.2 : 0}
          roughness={0.5}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Board Header Bar */}
      <Suspense fallback={null}>
        <Text
          position={[0, 0.58, 0.032]}
          fontSize={0.054}
          color="#c49a45"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.06}
          depthOffset={-1}
          raycast={() => null}
        >
          {isChamberCleared
            ? 'THE STUDY & LIBRARY — PROTOCOL COMPLETE'
            : isExperimental
            ? 'THE STUDY & LIBRARY — EMPIRICAL VERIFICATION'
            : 'THE STUDY & LIBRARY — THE TRIAL OF THE DIE'}
        </Text>

        {/* Round Subtitle */}
        <Text
          position={[0, 0.47, 0.032]}
          fontSize={0.062}
          color={isChamberCleared ? '#34d399' : '#38bdf8'}
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
          letterSpacing={0.04}
          depthOffset={-1}
          raycast={() => null}
        >
          {isChamberCleared
            ? '✓ TEMPORAL ANOMALY RESOLVED [PARLOR UNSEALED]'
            : isExperimental
            ? 'STAGE 4: THE EMPIRICAL TRIAL'
            : questionData.roundTitle}
        </Text>

        {/* Question Text */}
        {!isExperimental && !showExplanation && (
          <Text
            position={[0, 0.28, 0.032]}
            fontSize={0.074}
            maxWidth={2.42}
            lineHeight={1.35}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
            textAlign="center"
            depthOffset={-1}
            raycast={() => null}
          >
            {questionData.questionText}
          </Text>
        )}

        {/* Step-by-Step Mathematical Explanation on Correct Answer */}
        {!isExperimental && showExplanation && (
          <group position={[0, 0.28, 0.032]}>
            <Text
              position={[0, 0.09, 0]}
              fontSize={0.038}
              color="#34d399"
              anchorX="center"
              anchorY="middle"
              depthOffset={-1}
              raycast={() => null}
            >
              MATHEMATICAL PROOF VERIFIED:
            </Text>
            <Text
              position={[0, -0.05, 0]}
              fontSize={0.038}
              maxWidth={2.35}
              lineHeight={1.3}
              color="#f8fafc"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
              depthOffset={-1}
              raycast={() => null}
            >
              {questionData.explanation}
            </Text>
          </group>
        )}
      </Suspense>

      {/* Four Physical Answer Plaques in a BALANCED 2x2 GRID */}
      {!isExperimental && (
        <group position={[0, 0, 0]}>
          {questionData.choices.map((choice, i) => {
            const isSelected = selectedLetter === choice.letter
            let plaqueState: PlaqueState = 'idle'
            if (isSelected) {
              if (feedbackState === 'correct') plaqueState = 'correct'
              else if (feedbackState === 'incorrect') plaqueState = 'incorrect'
              else plaqueState = 'selected'
            } else if (hoveredLetter === choice.letter) {
              plaqueState = 'hovered'
            }

            return (
              <AnswerPlaque
                key={`plaque-${choice.letter}`}
                letter={choice.letter}
                value={choice.value}
                position={gridPositions[i]}
                isCorrect={choice.letter === questionData.correctLetter}
                disabled={feedbackState !== 'idle' || isChamberCleared}
                onSelect={(letter, val) => onSelectAnswer(letter, val)}
                plaqueState={plaqueState}
                hitboxRef={(mesh) => {
                  plaqueHitboxRefs.current[i] = mesh
                }}
              />
            )
          })}
        </group>
      )}

      {/* Experimental Probability Finale (10 Genuine Rolls) */}
      {isExperimental && (
        <ExperimentalProbabilityDisplay
          position={[0, -0.06, 0.03]}
          rolls={experimentalRolls}
          targetRolls={10}
          isCompleted={isChamberCleared}
        />
      )}
    </group>
  )
}
