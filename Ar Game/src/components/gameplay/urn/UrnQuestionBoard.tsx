import { useState, useRef, useEffect, useMemo, Suspense } from 'react'
import { Mesh, Vector2, Vector3, Raycaster } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { UrnAnswerPlaque } from './UrnAnswerPlaque'
import type { UrnRoundData } from './UrnData'
import { useGameStore } from '../../../stores/gameStore'

interface UrnQuestionBoardProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  currentRound: number
  questionData: UrnRoundData
  selectedLetter: string | null
  feedbackState: 'idle' | 'evaluating' | 'correct' | 'incorrect'
  showExplanation: boolean
  onSelectAnswer: (letter: string, value: string) => void
  isChamberCleared: boolean
}

export function UrnQuestionBoard({
  position = [-12.70, 2.05, -4.50],
  rotation = [0, Math.PI / 2, 0],
  currentRound,
  questionData,
  selectedLetter,
  feedbackState,
  showExplanation,
  onSelectAnswer,
  isChamberCleared,
}: UrnQuestionBoardProps) {
  const isInVR = useGameStore((state) => state.isInVR)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  // 2×2 Grid Plaque Offsets in Board Local Space:
  // With rotation=[0, Math.PI / 2, 0] facing East towards player:
  // Local -X projects to Screen Left (World Z = -3.28)
  // Local +X projects to Screen Right (World Z = -4.72)
  // Row 1: A (Top-Left: [-0.72, -0.05]), B (Top-Right: [0.72, -0.05])
  // Row 2: C (Bottom-Left: [-0.72, -0.45]), D (Bottom-Right: [0.72, -0.45])
  const gridPositions: [number, number, number][] = [
    [-0.72, -0.05, 0.035], // A: Top-Left
    [0.72, -0.05, 0.035],  // B: Top-Right
    [-0.72, -0.45, 0.035], // C: Bottom-Left
    [0.72, -0.45, 0.035],  // D: Bottom-Right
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
    // In VR or while feedback is active or chamber solved, bypass camera center raycast
    const state = useGameStore.getState()
    if (state.activeRoom !== 'dining' || isInVR || isChamberCleared || feedbackState !== 'idle') {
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

    // Cast authoritative ray from center of screen (reticle)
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

  // Expose urn board state for automated tests and inspection
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __URN_BOARD__: unknown }).__URN_BOARD__ = {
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
      {/* 1. Heavy Victorian Cast-Brass Board Trim */}
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.04, 1.89, 0.03]} />
        <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
      </mesh>

      {/* 2. Aged Mahogany & Slate Inner Backing */}
      <mesh position={[0, 0, 0.020]} receiveShadow>
        <planeGeometry args={[2.96, 1.81]} />
        <meshStandardMaterial
          color="#0b0f19"
          roughness={0.7}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      <Suspense fallback={null}>
        {/* Chamber Title */}
        <Text
          position={[0, 0.76, 0.032]}
          fontSize={0.062}
          color="#d97706"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.06}
          fontWeight="bold"
          depthOffset={-1}
        >
          THE DINING HALL — THE URN EXPERIMENT
        </Text>

        {/* Round Title Subtitle */}
        <Text
          position={[0, 0.64, 0.032]}
          fontSize={0.075}
          color="#fbbf24"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.04}
          fontWeight="bold"
          depthOffset={-1}
        >
          {questionData.title}
        </Text>

        {/* Question Frame Plaque */}
        <group position={[0, 0.36, 0.032]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[2.76, 0.32, 0.016]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>

          {/* Question Text */}
          <Text
            position={[0, 0, 0.012]}
            fontSize={0.058}
            maxWidth={2.65}
            lineHeight={1.25}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
            textAlign="center"
            depthOffset={-1}
          >
            {questionData.question}
          </Text>
        </group>

        {/* 3. Balanced 2×2 Physical Answer Plaques */}
        {questionData.choices.map((choice, idx) => {
          const plaquePos = gridPositions[idx] || [0, 0, 0.035]
          const isSelected = selectedLetter === choice.letter

          return (
            <UrnAnswerPlaque
              key={`urn-plaque-${currentRound}-${choice.letter}`}
              letter={choice.letter}
              value={choice.value}
              isCorrect={choice.isCorrect}
              position={plaquePos}
              scale={1.12}
              isSelected={isSelected}
              feedbackState={feedbackState}
              onClick={onSelectAnswer}
              hitboxRef={(el) => {
                plaqueHitboxRefs.current[idx] = el
              }}
            />
          )
        })}

        {/* 4. Worked Calculation Banner after correct answer */}
        {(feedbackState === 'correct' || showExplanation) && (
          <group position={[0, 0.36, 0.045]}>
            <mesh castShadow>
              <boxGeometry args={[2.80, 0.34, 0.02]} />
              <meshStandardMaterial
                color="#064e3b"
                roughness={0.3}
                emissive="#059669"
                emissiveIntensity={0.65}
              />
            </mesh>
            <Text
              position={[0, 0.08, 0.015]}
              fontSize={0.058}
              color="#34d399"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
              letterSpacing={0.03}
              depthOffset={-1}
            >
              ✓ MATHEMATICAL VERIFICATION CONFIRMED
            </Text>
            <Text
              position={[0, -0.06, 0.015]}
              fontSize={0.046}
              maxWidth={2.70}
              color="#ecfdf5"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
              lineHeight={1.25}
              depthOffset={-1}
            >
              {questionData.workedExplanation}
            </Text>
          </group>
        )}

        {/* Chamber Cleared Unseal Notice */}
        {isChamberCleared && (
          <group position={[0, -0.74, 0.035]}>
            <Text
              fontSize={0.052}
              color="#34d399"
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.04}
              fontWeight="bold"
              depthOffset={-1}
            >
              CHAMBER UNSEALED: DOOR TO ALCHEMIST LABORATORY OPEN
            </Text>
          </group>
        )}
      </Suspense>
    </group>
  )
}
