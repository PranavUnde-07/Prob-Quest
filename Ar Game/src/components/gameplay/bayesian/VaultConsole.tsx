import { useState, useEffect, useRef, Suspense } from 'react'
import { Text } from '@react-three/drei'
import { soundManager } from '../../../audio/soundManager'
import { useGameStore } from '../../../stores/gameStore'

interface KeypadButtonConfig {
  key: string
  label: string
  x: number
  y: number
  width: number
  height: number
  bgColor: string
  hoverColor: string
  emissiveColor: string
  textColor: string
  fontSize: number
  prompt: string
}

interface VaultConsoleProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  inputBuffer: string
  statusMessage: string
  statusColor: string
  isSolved: boolean
  isLocked: boolean
  onKeyPress: (char: string) => void
  onRequestHint: () => void
}

export function VaultConsole({
  position = [6.55, 0.95, -12.5],
  rotation = [0, -Math.PI / 2, 0],
  inputBuffer,
  statusMessage,
  statusColor,
  isSolved,
  isLocked,
  onKeyPress,
  onRequestHint,
}: VaultConsoleProps) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)
  const [pressedKey, setPressedKey] = useState<string | null>(null)
  const hoveredKeyRef = useRef<string | null>(null)
  hoveredKeyRef.current = hoveredKey

  const isInputDisabled = isSolved || isLocked

  const handleButtonAction = (key: string) => {
    if (isInputDisabled) return

    soundManager.playButtonClick()
    setPressedKey(key)
    setTimeout(() => {
      setPressedKey((cur) => (cur === key ? null : cur))
    }, 100)

    if (key === 'HINT') {
      onRequestHint()
    } else {
      onKeyPress(key)
    }
  }

  // Expose authoritative console interface for automated browser verification and debugging
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __VAULT_CONSOLE__: unknown }).__VAULT_CONSOLE__ = {
        pressButton: handleButtonAction,
        getHoveredKey: () => hoveredKeyRef.current,
        getPressedKey: () => pressedKey,
      }
    }
  }, [isInputDisabled, onKeyPress, onRequestHint, pressedKey])

  // Keypad Layout Grid
  // Keypad button configuration in 4x4 matrix
  // Columns: -0.27, -0.09, 0.09, 0.27
  // Rows: 0.04, -0.04, -0.12, -0.20
  const buttons: KeypadButtonConfig[] = [
    // Row 1 (y = 0.04)
    {
      key: '1',
      label: '1',
      x: -0.27,
      y: 0.04,
      width: 0.14,
      height: 0.056,
      bgColor: '#1e293b',
      hoverColor: '#334155',
      emissiveColor: '#38bdf8',
      textColor: '#f8fafc',
      fontSize: 0.028,
      prompt: 'Digit [1]',
    },
    {
      key: '2',
      label: '2',
      x: -0.09,
      y: 0.04,
      width: 0.14,
      height: 0.056,
      bgColor: '#1e293b',
      hoverColor: '#334155',
      emissiveColor: '#38bdf8',
      textColor: '#f8fafc',
      fontSize: 0.028,
      prompt: 'Digit [2]',
    },
    {
      key: '3',
      label: '3',
      x: 0.09,
      y: 0.04,
      width: 0.14,
      height: 0.056,
      bgColor: '#1e293b',
      hoverColor: '#334155',
      emissiveColor: '#38bdf8',
      textColor: '#f8fafc',
      fontSize: 0.028,
      prompt: 'Digit [3]',
    },
    {
      key: 'BACKSPACE',
      label: '⌫ BACK',
      x: 0.27,
      y: 0.04,
      width: 0.14,
      height: 0.056,
      bgColor: '#78350f',
      hoverColor: '#92400e',
      emissiveColor: '#f59e0b',
      textColor: '#fef3c7',
      fontSize: 0.018,
      prompt: 'Backspace [Delete]',
    },

    // Row 2 (y = -0.04)
    {
      key: '4',
      label: '4',
      x: -0.27,
      y: -0.04,
      width: 0.14,
      height: 0.056,
      bgColor: '#1e293b',
      hoverColor: '#334155',
      emissiveColor: '#38bdf8',
      textColor: '#f8fafc',
      fontSize: 0.028,
      prompt: 'Digit [4]',
    },
    {
      key: '5',
      label: '5',
      x: -0.09,
      y: -0.04,
      width: 0.14,
      height: 0.056,
      bgColor: '#1e293b',
      hoverColor: '#334155',
      emissiveColor: '#38bdf8',
      textColor: '#f8fafc',
      fontSize: 0.028,
      prompt: 'Digit [5]',
    },
    {
      key: '6',
      label: '6',
      x: 0.09,
      y: -0.04,
      width: 0.14,
      height: 0.056,
      bgColor: '#1e293b',
      hoverColor: '#334155',
      emissiveColor: '#38bdf8',
      textColor: '#f8fafc',
      fontSize: 0.028,
      prompt: 'Digit [6]',
    },
    {
      key: 'CLEAR',
      label: 'C CLEAR',
      x: 0.27,
      y: -0.04,
      width: 0.14,
      height: 0.056,
      bgColor: '#7f1d1d',
      hoverColor: '#991b1b',
      emissiveColor: '#ef4444',
      textColor: '#fee2e2',
      fontSize: 0.018,
      prompt: 'Clear Buffer',
    },

    // Row 3 (y = -0.12)
    {
      key: '7',
      label: '7',
      x: -0.27,
      y: -0.12,
      width: 0.14,
      height: 0.056,
      bgColor: '#1e293b',
      hoverColor: '#334155',
      emissiveColor: '#38bdf8',
      textColor: '#f8fafc',
      fontSize: 0.028,
      prompt: 'Digit [7]',
    },
    {
      key: '8',
      label: '8',
      x: -0.09,
      y: -0.12,
      width: 0.14,
      height: 0.056,
      bgColor: '#1e293b',
      hoverColor: '#334155',
      emissiveColor: '#38bdf8',
      textColor: '#f8fafc',
      fontSize: 0.028,
      prompt: 'Digit [8]',
    },
    {
      key: '9',
      label: '9',
      x: 0.09,
      y: -0.12,
      width: 0.14,
      height: 0.056,
      bgColor: '#1e293b',
      hoverColor: '#334155',
      emissiveColor: '#38bdf8',
      textColor: '#f8fafc',
      fontSize: 0.028,
      prompt: 'Digit [9]',
    },
    {
      key: '/',
      label: '/',
      x: 0.27,
      y: -0.12,
      width: 0.14,
      height: 0.056,
      bgColor: '#1e293b',
      hoverColor: '#334155',
      emissiveColor: '#fbbf24',
      textColor: '#fef08a',
      fontSize: 0.030,
      prompt: 'Fraction Separator [/]',
    },

    // Row 4 (y = -0.20)
    {
      key: '0',
      label: '0',
      x: -0.27,
      y: -0.20,
      width: 0.14,
      height: 0.056,
      bgColor: '#1e293b',
      hoverColor: '#334155',
      emissiveColor: '#38bdf8',
      textColor: '#f8fafc',
      fontSize: 0.028,
      prompt: 'Digit [0]',
    },
    {
      key: 'HINT',
      label: '💡 HINT',
      x: -0.09,
      y: -0.20,
      width: 0.14,
      height: 0.056,
      bgColor: '#4c1d95',
      hoverColor: '#5b21b6',
      emissiveColor: '#c084fc',
      textColor: '#f3e8ff',
      fontSize: 0.018,
      prompt: 'Request Bayesian Hint',
    },
    {
      key: 'SUBMIT',
      label: '✓ SUBMIT',
      x: 0.18,
      y: -0.20,
      width: 0.32,
      height: 0.056,
      bgColor: '#065f46',
      hoverColor: '#047857',
      emissiveColor: '#34d399',
      textColor: '#ecfdf5',
      fontSize: 0.022,
      prompt: 'Submit Probability Fraction',
    },
  ]

  // Physical Desktop Keyboard listener for comfortable typing & E-key interaction
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isInputDisabled) return
      if (e.repeat) return

      if (e.key >= '0' && e.key <= '9') {
        handleButtonAction(e.key)
      } else if (e.key === '/') {
        handleButtonAction('/')
      } else if (e.key === 'Backspace') {
        handleButtonAction('BACKSPACE')
      } else if (e.key === 'Enter') {
        handleButtonAction('SUBMIT')
      } else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') {
        handleButtonAction('CLEAR')
      } else if (e.key.toLowerCase() === 'h') {
        handleButtonAction('HINT')
      } else if ((e.key.toLowerCase() === 'e' || e.code === 'KeyE') && hoveredKeyRef.current) {
        handleButtonAction(hoveredKeyRef.current)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isInputDisabled])

  return (
    <group position={position} rotation={rotation}>
      {/* 1. Heavy Pedestal Console Stand (Recessed completely underneath the deck) */}
      {/* Floor Footing Base */}
      <mesh position={[0, -0.92, -0.05]} castShadow receiveShadow>
        <boxGeometry args={[0.78, 0.06, 0.44]} />
        <meshStandardMaterial color="#0c1017" metalness={0.85} roughness={0.4} />
      </mesh>

      {/* Main Pedestal Pillar */}
      <mesh position={[0, -0.48, -0.05]} castShadow receiveShadow>
        <boxGeometry args={[0.70, 0.84, 0.36]} />
        <meshStandardMaterial color="#0c1017" metalness={0.85} roughness={0.4} />
      </mesh>

      {/* Ornate Brass Collar (recessed under the deck) */}
      <mesh position={[0, -0.05, -0.05]} castShadow>
        <boxGeometry args={[0.74, 0.04, 0.38]} />
        <meshStandardMaterial color="#b48c36" metalness={0.9} roughness={0.25} />
      </mesh>

      {/* 2. Angled Obsidian Control Deck (Tilted -0.45 rad towards player, cleanly elevated with no foreground obstruction) */}
      <group position={[0, 0.12, 0.02]} rotation={[-0.45, 0, 0]}>
        {/* Outer Heavy Steel Housing Rim */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.94, 0.76, 0.05]} />
          <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.35} />
        </mesh>

        {/* Polished Brass Deck Inlay */}
        <mesh position={[0, 0, 0.026]}>
          <planeGeometry args={[0.90, 0.72]} />
          <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.22} />
        </mesh>

        {/* Obsidian Glass Deck Faceplate with active state emissive glow */}
        <mesh
          position={[0, 0, 0.028]}
          onPointerOver={(e) => {
            e.stopPropagation()
            if (!hoveredKey && !isInputDisabled) {
              setInteractionPrompt('Vault Terminal [Input Bayesian Probability]')
            }
          }}
          onPointerOut={() => {
            if (!hoveredKey) {
              setInteractionPrompt(null)
            }
          }}
        >
          <planeGeometry args={[0.88, 0.70]} />
          <meshStandardMaterial
            color="#050811"
            emissive={isSolved ? '#10b981' : isLocked ? '#000000' : '#0284c7'}
            emissiveIntensity={isSolved ? 0.15 : isLocked ? 0 : 0.08}
            roughness={0.25}
          />
        </mesh>

        {/* Dedicated Local Deck Reading Light */}
        <pointLight position={[0, 0.25, 0.40]} color="#bae6fd" intensity={1.5} distance={3.0} />

        {/* 3. Screen Header & Status Message Area */}
        <Suspense fallback={null}>
          <Text
            position={[0, 0.30, 0.035]}
            fontSize={0.025}
            color="#cbd5e1"
            anchorX="center"
            anchorY="middle"
            letterSpacing={0.05}
          >
            BAYESIAN CONDITIONAL PROBABILITY TERMINAL
          </Text>

          {/* Dynamic Status / Feedback Screen */}
          <Text
            position={[0, 0.23, 0.035]}
            fontSize={0.022}
            color={statusColor}
            anchorX="center"
            anchorY="middle"
            maxWidth={0.84}
            textAlign="center"
          >
            {isLocked
              ? 'CHAMBER LOCKED: COMPLETE PREVIOUS CHAMBERS'
              : statusMessage}
          </Text>

          {/* 4. Large Digital Input Buffer Readout Screen */}
          <group position={[0, 0.14, 0.035]}>
            {/* Dark Digital CRT Bevel Inset */}
            <mesh>
              <planeGeometry args={[0.80, 0.08]} />
              <meshStandardMaterial color="#020408" roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, 0.002]}>
              <planeGeometry args={[0.79, 0.075]} />
              <meshBasicMaterial color="#082f49" wireframe />
            </mesh>

            <Text
              position={[0, 0, 0.005]}
              fontSize={0.046}
              color={isSolved ? '#34d399' : '#38bdf8'}
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {`INPUT: [ ${inputBuffer || '_'} ]`}
            </Text>
          </group>
        </Suspense>

        {/* 5. TACTILE 3D NUMERIC KEYPAD BUTTONS */}
        <group position={[0, 0, 0.045]}>
          {buttons.map((btn) => {
            const isHovered = hoveredKey === btn.key
            const isPressed = pressedKey === btn.key
            const buttonColor = isPressed
              ? btn.emissiveColor
              : isHovered
              ? btn.hoverColor
              : btn.bgColor
            const emissiveIntensity = isPressed ? 0.9 : isHovered ? 0.6 : 0

            return (
              <group
                key={btn.key}
                position={[btn.x, btn.y, isPressed ? -0.005 : 0]}
                onClick={(e) => {
                  e.stopPropagation()
                  handleButtonAction(btn.key)
                }}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  if (!isInputDisabled) {
                    setHoveredKey(btn.key)
                    setInteractionPrompt(btn.prompt)
                  }
                }}
                onPointerOut={() => {
                  setHoveredKey(null)
                  setInteractionPrompt(null)
                }}
              >
                {/* 3D Button Push Surface */}
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[btn.width, btn.height, 0.024]} />
                  <meshStandardMaterial
                    color={buttonColor}
                    emissive={isHovered || isPressed ? btn.emissiveColor : '#000000'}
                    emissiveIntensity={emissiveIntensity}
                    roughness={0.3}
                    metalness={0.2}
                  />
                </mesh>

                {/* Polished Button Border Bevel */}
                <mesh position={[0, 0, 0.013]} raycast={() => null}>
                  <planeGeometry args={[btn.width - 0.004, btn.height - 0.004]} />
                  <meshBasicMaterial
                    color={isHovered || isPressed ? btn.emissiveColor : '#475569'}
                    wireframe
                  />
                </mesh>

                {/* Button Label */}
                <Suspense fallback={null}>
                  <Text
                    position={[0, 0, 0.016]}
                    fontSize={btn.fontSize}
                    color={btn.textColor}
                    anchorX="center"
                    anchorY="middle"
                    fontWeight="bold"
                    raycast={() => null}
                  >
                    {btn.label}
                  </Text>
                </Suspense>
              </group>
            )
          })}
        </group>
      </group>
    </group>
  )
}
