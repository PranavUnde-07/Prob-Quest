import { useState, Suspense } from 'react'
import type { Mesh } from 'three'
import { Text } from '@react-three/drei'
import { soundManager } from '../../../audio/soundManager'
import { useGameStore } from '../../../stores/gameStore'

export type PlaqueState = 'idle' | 'hovered' | 'selected' | 'correct' | 'incorrect'

interface ParlorAnswerPlaqueProps {
  letter: string // 'A' | 'B' | 'C' | 'D'
  value: string // e.g. '1/13'
  position: [number, number, number]
  rotation?: [number, number, number]
  isCorrect: boolean
  disabled?: boolean
  onSelect: (letter: string, value: string) => void
  plaqueState?: PlaqueState
  hitboxRef?: (mesh: Mesh | null) => void
}

export function ParlorAnswerPlaque({
  letter,
  value,
  position,
  rotation = [0, 0, 0],
  disabled = false,
  onSelect,
  plaqueState = 'idle',
  hitboxRef,
}: ParlorAnswerPlaqueProps) {
  const isInVR = useGameStore((state) => state.isInVR)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)
  const [localHover, setLocalHover] = useState(false)

  const isHighlighted = plaqueState !== 'idle' ? plaqueState : localHover ? 'hovered' : 'idle'

  let frameColor = '#85642a' // Distressed antique brass
  let plateColor = '#0b0f17' // Deep dark slate
  let plateEmissive = '#000000'
  let plateEmissiveInt = 0
  let textColor = '#f8fafc'
  let labelPrefix = `${letter} — `

  if (isHighlighted === 'correct') {
    frameColor = '#34d399'
    plateColor = '#064e3b'
    plateEmissive = '#10b981'
    plateEmissiveInt = 0.8
    textColor = '#ecfdf5'
    labelPrefix = `✓ ${letter} — `
  } else if (isHighlighted === 'incorrect') {
    frameColor = '#f87171'
    plateColor = '#7f1d1d'
    plateEmissive = '#ef4444'
    plateEmissiveInt = 0.85
    textColor = '#fef2f2'
    labelPrefix = `✗ ${letter} — `
  } else if (isHighlighted === 'selected') {
    frameColor = '#fbbf24'
    plateColor = '#1e293b'
    plateEmissive = '#f59e0b'
    plateEmissiveInt = 0.6
    textColor = '#fef3c7'
  } else if (isHighlighted === 'hovered' && !disabled) {
    frameColor = '#fbbf24'
    plateColor = '#1e2530'
    plateEmissive = '#d97706'
    plateEmissiveInt = 0.45
    textColor = '#fef08a'
  }

  // VR controller selection handler
  const handleVRClick = (e: { stopPropagation: () => void }) => {
    if (!isInVR) return
    e.stopPropagation()
    if (disabled) return
    soundManager.playButtonClick()
    onSelect(letter, value)
  }

  // Plaque dimensions: 0.94m wide, 0.24m tall (exact visible bounds)
  const width = 0.94
  const height = 0.24

  return (
    <group position={position} rotation={rotation}>
      {/* Heavy Distressed Brass Plaque Outer Rim Frame:
          Acts as the sole, precise interaction hitbox matching the visible plaque bounds.
      */}
      <mesh
        ref={hitboxRef}
        userData={{ letter, value, type: 'parlor-answer-plaque' }}
        castShadow
        receiveShadow
        onClick={handleVRClick}
        onPointerDown={handleVRClick}
        onPointerOver={(e) => {
          if (!isInVR) return
          e.stopPropagation()
          if (disabled) return
          setLocalHover(true)
          setInteractionPrompt(`Select Answer: [${letter} — ${value}]`)
        }}
        onPointerOut={() => {
          if (!isInVR) return
          setLocalHover(false)
          setInteractionPrompt(null)
        }}
      >
        <boxGeometry args={[width, height, 0.024]} />
        <meshStandardMaterial
          color={frameColor}
          metalness={0.85}
          roughness={0.28}
          emissive={plateEmissive}
          emissiveIntensity={plateEmissiveInt * 0.4}
        />
      </mesh>

      {/* Recessed Inset Chalkboard Plate (Raycast disabled so ray hits frame hitbox directly) */}
      <mesh position={[0, 0, 0.013]} raycast={() => null}>
        <planeGeometry args={[width - 0.04, height - 0.04]} />
        <meshStandardMaterial
          color={plateColor}
          emissive={plateEmissive}
          emissiveIntensity={plateEmissiveInt}
          roughness={0.4}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Answer Choice Typography */}
      <Suspense fallback={null}>
        <Text
          position={[0, 0, 0.020]}
          fontSize={0.088}
          color={textColor}
          anchorX="center"
          anchorY="middle"
          letterSpacing={0.03}
          depthOffset={-1}
          raycast={() => null}
        >
          {`${labelPrefix}${value}`}
        </Text>
      </Suspense>
    </group>
  )
}
