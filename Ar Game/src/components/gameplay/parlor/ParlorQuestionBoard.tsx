import { useState, useRef, useEffect, useMemo, Suspense } from 'react'
import { Vector2, Vector3, Raycaster, type Mesh } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { ParlorAnswerPlaque, type PlaqueState } from './ParlorAnswerPlaque'
import type { ParlorQuestionData } from './CardData'
import { useGameStore } from '../../../stores/gameStore'

interface ParlorQuestionBoardProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  currentRound: number // 0, 1, 2, 3 for active questions; 4 for solved
  questionData: ParlorQuestionData
  selectedLetter: string | null
  feedbackState: 'idle' | 'correct' | 'incorrect'
  showExplanation: boolean
  onSelectAnswer: (letter: string, value: string) => void
  isChamberCleared: boolean
}

export function ParlorQuestionBoard({
  position = [7.5, 1.85, 5.70],
  rotation = [0, Math.PI, 0],
  currentRound,
  questionData,
  selectedLetter,
  feedbackState,
  showExplanation,
  onSelectAnswer,
  isChamberCleared,
}: ParlorQuestionBoardProps) {
  const isInVR = useGameStore((state) => state.isInVR)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  // Balanced 2×2 Grid Plaque Offsets:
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
    // In VR or while feedback is active or solved, bypass camera center raycast
    const state = useGameStore.getState()
    if (state.activeRoom !== 'parlor' || isInVR || isChamberCleared || feedbackState !== 'idle') {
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

    // Cast authoritative ray from screen center (reticle)
    centerRaycaster.setFromCamera(centerVec, camera)
    const validHitboxes = plaqueHitboxRefs.current.filter(Boolean) as Mesh[]
    const hits = centerRaycaster.intersectObjects(validHitboxes, false)

    if (hits.length > 0) {
      const topHit = hits[0]
      const hitIndex = plaqueHitboxRefs.current.indexOf(topHit.object as Mesh)
      const letter = ((topHit.object.userData?.letter as string) ||
        (hitIndex >= 0 ? questionData.choices[hitIndex]?.letter : null)) as string | undefined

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

  // Expose parlor board state for automated tests and inspection
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __PARLOR_BOARD__: unknown }).__PARLOR_BOARD__ = {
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
    if (isInVR || isChamberCleared) return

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
  }, [isInVR, isChamberCleared, feedbackState, questionData, onSelectAnswer])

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
          emissiveIntensity={isChamberCleared ? 0.25 : 0}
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
            ? 'THE MUSIC PARLOR — PROTOCOL COMPLETE'
            : 'THE MUSIC PARLOR — THE CURSED DECK'}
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
            ? '✓ TEMPORAL ANOMALY RESOLVED [DINING HALL UNSEALED]'
            : questionData.roundTitle}
        </Text>

        {/* Question Text */}
        {!showExplanation && !isChamberCleared && (
          <Text
            position={[0, 0.28, 0.032]}
            fontSize={0.070}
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

        {/* Step-by-Step Mathematical Explanation Banner */}
        {showExplanation && (
          <group position={[0, 0.25, 0.032]}>
            <mesh position={[0, 0, 0.002]} raycast={() => null}>
              <planeGeometry args={[2.42, 0.38]} />
              <meshStandardMaterial color="#064e3b" roughness={0.4} />
            </mesh>
            <Text
              position={[0, 0.10, 0.008]}
              fontSize={0.054}
              color="#34d399"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
              depthOffset={-1}
              raycast={() => null}
            >
              ✓ MATHEMATICAL VERIFICATION CONFIRMED
            </Text>
            <Text
              position={[0, -0.03, 0.008]}
              fontSize={0.046}
              maxWidth={2.32}
              lineHeight={1.3}
              color="#ecfdf5"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
              raycast={() => null}
            >
              {questionData.explanation}
            </Text>
          </group>
        )}

        {/* Chamber Cleared Final Message */}
        {isChamberCleared && (
          <group position={[0, 0.0, 0.028]}>
            <Text
              position={[0, 0.18, 0]}
              fontSize={0.076}
              color="#34d399"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
              raycast={() => null}
            >
              ALL 4 PROBABILITY CHALLENGES CLEARED!
            </Text>
            <Text
              position={[0, 0.02, 0]}
              fontSize={0.048}
              maxWidth={2.2}
              lineHeight={1.4}
              color="#e2e8f0"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
              raycast={() => null}
            >
              {`The curse of the 52 cards is dispelled.\nCompound & theoretical probabilities reconciled.\nThe door to Room 3 (The Dining Hall) is now permanently unsealed.`}
            </Text>
          </group>
        )}
      </Suspense>

      {/* 2×2 Physical Answer Plaques */}
      {!isChamberCleared &&
        questionData.choices.map((choice, idx) => {
          const letter = choice.letter
          const isSelected = selectedLetter === letter
          let plaqueState: PlaqueState = 'idle'

          if (isSelected) {
            if (feedbackState === 'correct') {
              plaqueState = 'correct'
            } else if (feedbackState === 'incorrect') {
              plaqueState = 'incorrect'
            } else {
              plaqueState = 'selected'
            }
          } else if (hoveredLetter === letter && feedbackState === 'idle') {
            plaqueState = 'hovered'
          }

          return (
            <ParlorAnswerPlaque
              key={`plaque-${currentRound}-${letter}`}
              letter={letter}
              value={choice.value}
              position={gridPositions[idx]}
              isCorrect={letter === questionData.correctLetter}
              disabled={feedbackState !== 'idle' || isChamberCleared}
              onSelect={onSelectAnswer}
              plaqueState={plaqueState}
              hitboxRef={(mesh) => {
                plaqueHitboxRefs.current[idx] = mesh
              }}
            />
          )
        })}
    </group>
  )
}
