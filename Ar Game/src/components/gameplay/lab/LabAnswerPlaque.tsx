import { useState, useRef, Suspense } from 'react'
import { Mesh } from 'three'
import { Text } from '@react-three/drei'
import { useGameStore } from '../../../stores/gameStore'

interface LabAnswerPlaqueProps {
  letter: string
  value: string
  isCorrect: boolean
  position: [number, number, number]
  scale?: number
  isSelected: boolean
  feedbackState: 'idle' | 'evaluating' | 'correct' | 'incorrect'
  onClick: (letter: string, value: string) => void
  hitboxRef?: (el: Mesh | null) => void
}

export function LabAnswerPlaque({
  letter,
  value,
  isCorrect,
  position,
  scale = 1.0,
  isSelected,
  feedbackState,
  onClick,
  hitboxRef,
}: LabAnswerPlaqueProps) {
  const isInVR = useGameStore((state) => state.isInVR)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)
  const [isPointerOver, setIsPointerOver] = useState(false)
  const localMeshRef = useRef<Mesh>(null)

  // Determine visual styling state
  let plaqueEmissive = '#000000'
  let plaqueEmissiveIntensity = 0
  let faceColor = '#0f172a'
  let brassBorderColor = '#85642a'

  if (feedbackState === 'correct' && isCorrect) {
    plaqueEmissive = '#10b981'
    plaqueEmissiveIntensity = 0.85
    faceColor = '#064e3b'
    brassBorderColor = '#34d399'
  } else if (feedbackState === 'incorrect' && isSelected) {
    plaqueEmissive = '#ef4444'
    plaqueEmissiveIntensity = 0.85
    faceColor = '#7f1d1d'
    brassBorderColor = '#f87171'
  } else if (isSelected) {
    plaqueEmissive = '#d97706'
    plaqueEmissiveIntensity = 0.55
    faceColor = '#78350f'
    brassBorderColor = '#fbbf24'
  } else if (isPointerOver) {
    plaqueEmissive = '#0284c7'
    plaqueEmissiveIntensity = 0.45
    faceColor = '#1e293b'
    brassBorderColor = '#38bdf8'
  }

  const handlePlaqueClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    if (feedbackState !== 'idle') return
    onClick(letter, value)
  }

  // Dimensions: 1.10m wide, 0.28m high, 0.035m deep
  const width = 1.10 * scale
  const height = 0.28 * scale
  const depth = 0.035

  return (
    <group position={position}>
      {/* 1. Heavy Cast-Brass Frame & Primary 3D Hitbox */}
      <mesh
        ref={(el) => {
          localMeshRef.current = el
          if (hitboxRef) hitboxRef(el)
        }}
        userData={{ letter, value, isCorrect }}
        castShadow
        receiveShadow
        onClick={handlePlaqueClick}
        onPointerDown={handlePlaqueClick}
        onPointerOver={(e) => {
          e.stopPropagation()
          setIsPointerOver(true)
          if (isInVR) {
            setInteractionPrompt(`Select Answer: [${letter} — ${value}]`)
          }
        }}
        onPointerOut={() => {
          setIsPointerOver(false)
          if (isInVR) {
            const cur = useGameStore.getState().interactionPrompt
            if (cur?.startsWith('Select Answer:')) {
              setInteractionPrompt(null)
            }
          }
        }}
      >
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color={brassBorderColor}
          metalness={0.85}
          roughness={0.28}
          emissive={plaqueEmissive}
          emissiveIntensity={plaqueEmissiveIntensity * 0.3}
        />
      </mesh>

      {/* 2. Dark Slate Faceplate with polygonOffset */}
      <mesh position={[0, 0, depth / 2 + 0.004]} castShadow receiveShadow raycast={() => null}>
        <planeGeometry args={[width - 0.04 * scale, height - 0.04 * scale]} />
        <meshStandardMaterial
          color={faceColor}
          roughness={0.4}
          metalness={0.15}
          emissive={plaqueEmissive}
          emissiveIntensity={plaqueEmissiveIntensity}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* 3. Text Label: Choice Letter (Bold Gold) and Mathematical Value */}
      <Suspense fallback={null}>
        <group position={[0, 0, depth / 2 + 0.014]}>
          {/* Choice Letter (e.g. "A", "B", "C", "D") */}
          <Text
            position={[-(width / 2) + 0.12 * scale, 0, 0]}
            fontSize={0.09 * scale}
            color={isPointerOver || isSelected ? '#ffffff' : '#fbbf24'}
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
            depthOffset={-1}
            raycast={() => null}
          >
            {letter}
          </Text>

          {/* Divider Dot */}
          <Text
            position={[-(width / 2) + 0.23 * scale, 0, 0]}
            fontSize={0.065 * scale}
            color="#94a3b8"
            anchorX="center"
            anchorY="middle"
            depthOffset={-1}
            raycast={() => null}
          >
            —
          </Text>

          {/* Probability Value (e.g. "1/4", "3/4") */}
          <Text
            position={[0.04 * scale, 0, 0]}
            fontSize={0.095 * scale}
            color="#f8fafc"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
            letterSpacing={0.04}
            depthOffset={-1}
            raycast={() => null}
          >
            {value}
          </Text>
        </group>
      </Suspense>
    </group>
  )
}
