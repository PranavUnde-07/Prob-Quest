import { useState, useRef, useEffect, useMemo, Suspense } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { Mesh, Vector2, Vector3, Raycaster } from 'three'
import { useGameStore } from '../../../stores/gameStore'
import { LabAnswerPlaque } from './LabAnswerPlaque'
import type { LabStageData } from './LabData'

interface LabQuestionBoardProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  stageData: LabStageData
  selectedLetter: string | null
  feedbackState: 'idle' | 'evaluating' | 'correct' | 'incorrect'
  showExplanation: boolean
  onSelectAnswer: (letter: string, value: string) => void
  isChamberCleared: boolean
  isMachineCalibrated: boolean
}

export function LabQuestionBoard({
  position = [12.72, 2.15, -4.5],
  rotation = [0, -Math.PI / 2, 0],
  stageData,
  selectedLetter,
  feedbackState,
  showExplanation,
  onSelectAnswer,
  isChamberCleared,
  isMachineCalibrated,
}: LabQuestionBoardProps) {
  const { camera } = useThree()
  const isInVR = useGameStore((state) => state.isInVR)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const [hoveredLetter, setHoveredLetter] = useState<string | null>(null)
  const hoveredLetterRef = useRef<string | null>(null)
  hoveredLetterRef.current = hoveredLetter

  // Plaque hitbox meshes for desktop center-screen raycasting
  const plaqueHitboxRefs = useRef<(Mesh | null)[]>([null, null, null, null])
  const centerVec = useMemo(() => new Vector2(0, 0), [])
  const boardWorldPos = useMemo(() => new Vector3(...position), [position])
  const centerRaycaster = useMemo(() => new Raycaster(), [])

  // Authoritative desktop center-screen raycast loop
  useFrame(() => {
    if (useGameStore.getState().activeRoom !== 'lab' || isInVR || feedbackState !== 'idle' || isChamberCleared) {
      if (hoveredLetterRef.current !== null) {
        setHoveredLetter(null)
      }
      return
    }

    // Distance check: within 6.0m of question board
    const dist = camera.position.distanceTo(boardWorldPos)
    if (dist > 6.0) {
      if (hoveredLetterRef.current !== null) {
        setHoveredLetter(null)
        setInteractionPrompt(null)
      }
      return
    }

    centerRaycaster.setFromCamera(centerVec, camera)
    const validHitboxes = plaqueHitboxRefs.current.filter((m): m is Mesh => m !== null)
    const hits = centerRaycaster.intersectObjects(validHitboxes, false)

    if (hits.length > 0) {
      const hitMesh = hits[0].object as Mesh
      const letter = hitMesh.userData?.letter as string | undefined
      const value = hitMesh.userData?.value as string | undefined

      if (letter) {
        if (hoveredLetterRef.current !== letter) {
          setHoveredLetter(letter)
          setInteractionPrompt(`Select Answer: [${letter} — ${value || ''}]`)
        }
        return
      }
    }

    if (hoveredLetterRef.current !== null) {
      setHoveredLetter(null)
      const cur = useGameStore.getState().interactionPrompt
      if (cur?.startsWith('Select Answer:')) {
        setInteractionPrompt(null)
      }
    }
  })

  // Desktop 'E' key and click interaction
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' && hoveredLetterRef.current && feedbackState === 'idle' && !isChamberCleared) {
        const option = stageData.options.find((opt) => opt.letter === hoveredLetterRef.current)
        if (option) {
          onSelectAnswer(option.letter, option.value)
        }
      }
    }

    const handleWindowClick = () => {
      if (hoveredLetterRef.current && feedbackState === 'idle' && !isChamberCleared) {
        const option = stageData.options.find((opt) => opt.letter === hoveredLetterRef.current)
        if (option) {
          onSelectAnswer(option.letter, option.value)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('click', handleWindowClick)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('click', handleWindowClick)
    }
  }, [stageData, feedbackState, isChamberCleared, onSelectAnswer])

  // Expose board state for automated tests
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __LAB_BOARD__: unknown }).__LAB_BOARD__ = {
        getHoveredLetter: () => hoveredLetterRef.current,
        getPlaqueData: () => {
          return plaqueHitboxRefs.current.map((mesh, i) => {
            if (!mesh) return null
            const worldPos = new Vector3()
            mesh.getWorldPosition(worldPos)
            return {
              index: i,
              letter: stageData.options[i]?.letter,
              value: stageData.options[i]?.value,
              worldPos: [worldPos.x, worldPos.y, worldPos.z],
            }
          })
        },
      }
    }
  }, [stageData])

  // Board dimensions: 2.65m wide, 1.45m high
  const boardWidth = 2.65
  const boardHeight = 1.45

  // 2x2 plaque layout coordinates relative to board center
  const plaqueCoords: [number, number, number][] = [
    [-0.60, 0.00, 0.035], // A: Top-Left
    [0.60, 0.00, 0.035],  // B: Top-Right
    [-0.60, -0.34, 0.035], // C: Bottom-Left
    [0.60, -0.34, 0.035],  // D: Bottom-Right
  ]

  return (
    <group position={position} rotation={rotation}>
      {/* 1. Heavy Aged-Black Wall Board Frame (Raycast disabled) */}
      <mesh receiveShadow castShadow raycast={() => null}>
        <boxGeometry args={[boardWidth, boardHeight, 0.03]} />
        <meshStandardMaterial color="#080b11" roughness={0.8} metalness={0.2} />
      </mesh>

      {/* 2. Distressed Brass Inlay Bevel Border (Raycast disabled) */}
      <mesh position={[0, 0, 0.012]} raycast={() => null}>
        <boxGeometry args={[boardWidth - 0.04, boardHeight - 0.04, 0.008]} />
        <meshStandardMaterial color="#85642a" metalness={0.88} roughness={0.28} />
      </mesh>

      {/* 3. Dark Slate Chalk / Inset Faceplate with polygonOffset */}
      <mesh position={[0, 0, 0.020]} raycast={() => null}>
        <boxGeometry args={[boardWidth - 0.08, boardHeight - 0.08, 0.006]} />
        <meshStandardMaterial
          color="#0b0f17"
          roughness={0.65}
          metalness={0.08}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* 4. Victorian Brass Border Corner Finials */}
      {[-boardWidth / 2 + 0.05, boardWidth / 2 - 0.05].map((x, xi) =>
        [-boardHeight / 2 + 0.05, boardHeight / 2 - 0.05].map((y, yi) => (
          <mesh key={`stud-${xi}-${yi}`} position={[x, y, 0.022]} raycast={() => null}>
            <sphereGeometry args={[0.016, 12, 12]} />
            <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.25} />
          </mesh>
        ))
      )}

      {/* 5. Board Typography: Header, Stage Indicator, Question Text */}
      <Suspense fallback={null}>
        {/* Main Chamber Title */}
        <Text
          position={[0, 0.58, 0.032]}
          fontSize={0.052}
          color="#fbbf24"
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.08}
          fontWeight="bold"
          depthOffset={-1}
          raycast={() => null}
        >
          CHAMBER IV — THE ALCHEMIST'S PROBABILITY MACHINE
        </Text>

        {/* Dynamic Subtitle / Status Line */}
        <Text
          position={[0, 0.49, 0.032]}
          fontSize={0.040}
          color={
            isChamberCleared
              ? '#34d399'
              : isMachineCalibrated
              ? '#38bdf8'
              : '#94a3b8'
          }
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.05}
          depthOffset={-1}
          raycast={() => null}
        >
          {isChamberCleared
            ? 'ALCHEMICAL PARADOX RESOLVED — THE MASTER BEDROOM IS UNLOCKED'
            : isMachineCalibrated
            ? 'MACHINE CALIBRATED! PULL THE BRASS LEVER TO COMMENCE TRIAL'
            : `STAGE ${stageData.stageIndex + 1} OF 4: ${stageData.title} — ${stageData.subtitle}`}
        </Text>

        {/* Horizontal Brass Divider Line */}
        <mesh position={[0, 0.44, 0.026]} raycast={() => null}>
          <planeGeometry args={[boardWidth - 0.3, 0.003]} />
          <meshStandardMaterial color="#c59b27" metalness={0.8} />
        </mesh>

        {/* Active Stage Question Body */}
        <Text
          position={[0, 0.31, 0.032]}
          fontSize={0.045}
          maxWidth={boardWidth - 0.35}
          lineHeight={1.35}
          color="#f8fafc"
          anchorX="center"
          anchorY="middle"
          textAlign="center"
          depthOffset={-1}
          raycast={() => null}
        >
          {stageData.question}
        </Text>
      </Suspense>

      {/* 6. Four Interactive Answer Plaques in 2x2 Balanced Layout */}
      {!showExplanation && !isChamberCleared && (
        <group position={[0, 0, 0]}>
          {stageData.options.map((option, idx) => {
            const isHovered = hoveredLetter === option.letter
            const isSelected = selectedLetter === option.letter

            return (
              <LabAnswerPlaque
                key={`plaque-${option.letter}`}
                letter={option.letter}
                value={option.value}
                isCorrect={option.isCorrect}
                position={plaqueCoords[idx]}
                scale={0.94}
                isSelected={isSelected || isHovered}
                feedbackState={feedbackState}
                onClick={onSelectAnswer}
                hitboxRef={(el) => {
                  plaqueHitboxRefs.current[idx] = el
                }}
              />
            )
          })}
        </group>
      )}

      {/* 7. Step-by-Step Mathematical Explanation Overlay */}
      {showExplanation && (
        <group position={[0, -0.15, 0.035]}>
          {/* Explanation Slate Backdrop */}
          <mesh position={[0, 0, 0]} raycast={() => null}>
            <planeGeometry args={[boardWidth - 0.25, 0.54]} />
            <meshStandardMaterial
              color="#041f17"
              roughness={0.4}
              polygonOffset
              polygonOffsetFactor={-1}
              polygonOffsetUnits={-1}
            />
          </mesh>

          {/* Emerald Border */}
          <mesh position={[0, 0, 0.004]} raycast={() => null}>
            <planeGeometry args={[boardWidth - 0.23, 0.56]} />
            <meshBasicMaterial color="#10b981" wireframe />
          </mesh>

          <Suspense fallback={null}>
            <Text
              position={[0, 0.19, 0.015]}
              fontSize={0.046}
              color="#34d399"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
              depthOffset={-1}
              raycast={() => null}
            >
              ✓ MATHEMATICAL VERIFICATION & PROOF:
            </Text>

            <Text
              position={[0, 0.01, 0.015]}
              fontSize={0.042}
              maxWidth={boardWidth - 0.45}
              lineHeight={1.4}
              color="#f8fafc"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
              depthOffset={-1}
              raycast={() => null}
            >
              {stageData.explanation}
            </Text>
          </Suspense>
        </group>
      )}

      {/* 8. Chamber Cleared Victory Banner Overlay */}
      {isChamberCleared && (
        <group position={[0, -0.15, 0.035]}>
          <mesh position={[0, 0, 0]} raycast={() => null}>
            <planeGeometry args={[boardWidth - 0.25, 0.54]} />
            <meshStandardMaterial
              color="#064e3b"
              roughness={0.35}
              polygonOffset
              polygonOffsetFactor={-1}
              polygonOffsetUnits={-1}
            />
          </mesh>
          <mesh position={[0, 0, 0.004]} raycast={() => null}>
            <planeGeometry args={[boardWidth - 0.23, 0.56]} />
            <meshBasicMaterial color="#34d399" wireframe />
          </mesh>

          <Suspense fallback={null}>
            <Text
              position={[0, 0.16, 0.015]}
              fontSize={0.052}
              color="#6ee7b7"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
              depthOffset={-1}
              raycast={() => null}
            >
              ✦ ALCHEMICAL PROBABILITY MACHINE MASTERED ✦
            </Text>
            <Text
              position={[0, 0.02, 0.015]}
              fontSize={0.040}
              maxWidth={boardWidth - 0.45}
              lineHeight={1.35}
              color="#f8fafc"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
              depthOffset={-1}
              raycast={() => null}
            >
              The dual independent wheels have ceased their temporal chaos.{'\n'}
              The occult ward upon the Master Bedchamber door has collapsed!
            </Text>
          </Suspense>
        </group>
      )}

      {/* Dedicated Subtle Fill Light for Crisp Illumination */}
      <pointLight position={[0, 0.3, 0.6]} color="#a5f3fc" intensity={0.8} distance={3.8} />
    </group>
  )
}
