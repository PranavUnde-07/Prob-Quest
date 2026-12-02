import { useState, useMemo, useRef, useEffect, useCallback, Suspense } from 'react'
import { Group, Mesh, Vector2, Vector3, Raycaster } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { TransparentUrn } from './TransparentUrn'
import { BallCollectionTray } from './BallCollectionTray'
import { ProbabilityBall } from './ProbabilityBall'
import type { ProbabilityBallInfo, UrnRoundData } from './UrnData'
import { useGameStore } from '../../../stores/gameStore'

interface UrnExperimentStationProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  ballsInUrn: ProbabilityBallInfo[]
  drawnBalls: (ProbabilityBallInfo | null)[]
  withReplacement: boolean
  isDrawing: boolean
  animatingBall: ProbabilityBallInfo | null
  animatingReturn: boolean
  currentRoundData: UrnRoundData
  onDrawBall: () => void
  onToggleMode: () => void
  onResetUrn: () => void
}

export function UrnExperimentStation({
  position = [-7.50, 0.82, -4.50],
  rotation = [0, Math.PI / 2, 0],
  ballsInUrn,
  drawnBalls,
  withReplacement,
  isDrawing,
  animatingBall,
  animatingReturn,
  currentRoundData,
  onDrawBall,
  onToggleMode,
  onResetUrn,
}: UrnExperimentStationProps) {
  const isInVR = useGameStore((state) => state.isInVR)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  // Interactive control targets: 'draw' | 'mode' | 'reset' | null
  const drawButtonRef = useRef<Mesh>(null)
  const modeButtonRef = useRef<Mesh>(null)
  const resetButtonRef = useRef<Mesh>(null)

  const [hoveredControl, setHoveredControl] = useState<'draw' | 'mode' | 'reset' | null>(null)
  const hoveredControlRef = useRef<'draw' | 'mode' | 'reset' | null>(null)
  hoveredControlRef.current = hoveredControl

  // Authoritative desktop center-screen reticle raycaster
  const centerVec = useMemo(() => new Vector2(0, 0), [])
  const centerRaycaster = useMemo(() => new Raycaster(), [])

  // Throttle action execution to prevent duplicate triggers
  const lastActionTime = useRef(0)

  const handleDrawAction = useCallback(() => {
    const now = performance.now()
    if (now - lastActionTime.current < 250) return
    lastActionTime.current = now
    if (isDrawing || ballsInUrn.length === 0) return
    onDrawBall()
  }, [isDrawing, ballsInUrn.length, onDrawBall])

  const handleModeAction = useCallback(() => {
    const now = performance.now()
    if (now - lastActionTime.current < 250) return
    lastActionTime.current = now
    if (isDrawing) return
    onToggleMode()
  }, [isDrawing, onToggleMode])

  const handleResetAction = useCallback(() => {
    const now = performance.now()
    if (now - lastActionTime.current < 250) return
    lastActionTime.current = now
    if (isDrawing) return
    onResetUrn()
  }, [isDrawing, onResetUrn])

  // Flight rig for animating ball smoothly between urn and tray
  const flightBallRef = useRef<Group>(null)
  const flightTime = useRef(0)

  useFrame(({ camera }, delta) => {
    // Flight animation:
    // Urn is at [-0.28, 0.12, -0.04], Tray is at [+0.28, 0.05, -0.04]
    if (isDrawing && animatingBall && flightBallRef.current) {
      flightTime.current += delta
      const duration = 0.85
      const p = Math.min(1, flightTime.current / duration)

      const startX = animatingReturn ? 0.28 : -0.28
      const endX = animatingReturn ? -0.28 : 0.28
      const peakY = 0.44

      // Parabolic arc with smooth step
      const t = p
      flightBallRef.current.position.x = startX + (endX - startX) * t
      flightBallRef.current.position.y =
        0.12 + Math.sin(t * Math.PI) * (peakY - 0.12)
      flightBallRef.current.position.z = -0.04
    } else {
      flightTime.current = 0
    }

    // In VR, WebXR controller rays handle hover/click events directly
    if (isInVR) return

    // Desktop pointer-lock: Cast ray from center of screen (0, 0)
    centerRaycaster.setFromCamera(centerVec, camera)
    const validTargets = [
      drawButtonRef.current,
      modeButtonRef.current,
      resetButtonRef.current,
    ].filter(Boolean) as Mesh[]

    const hits = centerRaycaster.intersectObjects(validTargets, false)

    // Check hit within reachable table interaction range (distance < 3.2m)
    if (hits.length > 0 && hits[0].distance < 3.2) {
      const topHit = hits[0]
      const control = topHit.object.userData?.control as 'draw' | 'mode' | 'reset' | undefined

      if (control && control !== hoveredControlRef.current) {
        hoveredControlRef.current = control
        setHoveredControl(control)

        if (control === 'draw') {
          setInteractionPrompt('DRAW BALL [Click or E to Draw from Urn]')
        } else if (control === 'mode') {
          setInteractionPrompt(
            `REPLACEMENT MODE: ${withReplacement ? 'WITH REPLACEMENT' : 'WITHOUT REPLACEMENT'} [Click or E to Toggle]`
          )
        } else if (control === 'reset') {
          setInteractionPrompt('RESET URN [Click or E to Restore 7 Balls]')
        }
      }
    } else {
      // Ray points away from controls
      if (hoveredControlRef.current !== null) {
        hoveredControlRef.current = null
        setHoveredControl(null)

        const curPrompt = useGameStore.getState().interactionPrompt
        if (
          curPrompt?.startsWith('DRAW BALL') ||
          curPrompt?.startsWith('REPLACEMENT MODE') ||
          curPrompt?.startsWith('RESET URN')
        ) {
          setInteractionPrompt(null)
        }
      }
    }
  })

  // Desktop global Click and 'E' key listeners bound to active reticle control
  useEffect(() => {
    if (isInVR) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' || e.key?.toLowerCase() === 'e') {
        const current = hoveredControlRef.current
        if (current === 'draw') {
          e.preventDefault()
          e.stopPropagation()
          handleDrawAction()
        } else if (current === 'mode') {
          e.preventDefault()
          e.stopPropagation()
          handleModeAction()
        } else if (current === 'reset') {
          e.preventDefault()
          e.stopPropagation()
          handleResetAction()
        }
      }
    }

    const handleClick = (e: MouseEvent) => {
      const current = hoveredControlRef.current
      if (current === 'draw') {
        e.stopPropagation()
        handleDrawAction()
      } else if (current === 'mode') {
        e.stopPropagation()
        handleModeAction()
      } else if (current === 'reset') {
        e.stopPropagation()
        handleResetAction()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('click', handleClick)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('click', handleClick)
    }
  }, [isInVR, handleDrawAction, handleModeAction, handleResetAction])

  // Expose table interaction metrics for inspection and CDP tests
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __URN_TABLE__: unknown }).__URN_TABLE__ = {
        getHoveredControl: () => hoveredControlRef.current,
        getDrawButtonWorldPos: () => {
          if (!drawButtonRef.current) return null
          const v = new Vector3()
          drawButtonRef.current.getWorldPosition(v)
          return [v.x, v.y, v.z]
        },
        getModeButtonWorldPos: () => {
          if (!modeButtonRef.current) return null
          const v = new Vector3()
          modeButtonRef.current.getWorldPosition(v)
          return [v.x, v.y, v.z]
        },
        getResetButtonWorldPos: () => {
          if (!resetButtonRef.current) return null
          const v = new Vector3()
          resetButtonRef.current.getWorldPosition(v)
          return [v.x, v.y, v.z]
        },
        drawBall: handleDrawAction,
        toggleMode: handleModeAction,
        resetUrn: handleResetAction,
      }
    }
  }, [handleDrawAction, handleModeAction, handleResetAction])

  // Counts of available balls in urn
  const blackCount = useMemo(() => ballsInUrn.filter((b) => b.color === 'black').length, [ballsInUrn])
  const whiteCount = useMemo(() => ballsInUrn.filter((b) => b.color === 'white').length, [ballsInUrn])
  const totalCount = ballsInUrn.length

  const validDrawn = drawnBalls.filter(Boolean)
  const drawSummaryText =
    validDrawn.length === 0
      ? 'NO BALLS DRAWN YET — ACTIVATE DRAW BALL'
      : validDrawn.length === 1
      ? `1st DRAW: [${validDrawn[0]!.color.toUpperCase()} BALL] | AWAITING 2nd DRAW`
      : `1st: [${validDrawn[0]!.color.toUpperCase()}]  |  2nd: [${validDrawn[1]!.color.toUpperCase()}] (${withReplacement ? 'WITH REPLACEMENT' : 'WITHOUT REPLACEMENT'})`

  return (
    <group position={position} rotation={rotation}>
      {/* 1. Inset Dark Charcoal & Brass Tabletop Runner Mat */}
      <mesh position={[0, 0.004, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.44, 0.008, 0.88]} />
        <meshStandardMaterial color="#1a140f" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.009, 0]}>
        <boxGeometry args={[1.40, 0.002, 0.84]} />
        <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
      </mesh>

      {/* 2. Transparent Glass Urn with 7 Balls (Local -X: Player's Left) */}
      <TransparentUrn
        position={[-0.28, 0.015, -0.04]}
        ballsInUrn={ballsInUrn}
        animatingBallId={animatingBall?.id}
      />

      {/* 3. Ball Collection Specimen Tray (Local +X: Player's Right) */}
      <BallCollectionTray
        position={[0.28, 0.015, -0.04]}
        drawnBalls={drawnBalls}
      />

      {/* 4. Flight Rig for Animating Ball in Motion */}
      {isDrawing && animatingBall && (
        <group ref={flightBallRef} position={[-0.28, 0.12, -0.04]}>
          <ProbabilityBall
            id={animatingBall.id}
            color={animatingBall.color}
            position={[0, 0, 0]}
            isHighlighted={true}
          />
        </group>
      )}

      {/* 5. FRONT BRASS CONTROLS ROW (Local Z = +0.28, closest to player) */}
      <group position={[0, 0.015, 0.28]}>
        {/* A. DRAW BALL BUTTON (Local X = -0.28, Left / in front of Urn) */}
        <group position={[-0.28, 0, 0]}>
          {/* Base Housing */}
          <mesh position={[0, 0.006, 0]} castShadow>
            <boxGeometry args={[0.23, 0.012, 0.09]} />
            <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
          </mesh>

          {/* Button Hitbox */}
          <mesh
            ref={drawButtonRef}
            userData={{ control: 'draw' }}
            position={[0, 0.016, 0]}
            castShadow
            onPointerOver={(e) => {
              if (isInVR) {
                e.stopPropagation()
                hoveredControlRef.current = 'draw'
                setHoveredControl('draw')
                setInteractionPrompt('DRAW BALL [Draw from Urn]')
              }
            }}
            onPointerOut={() => {
              if (isInVR && hoveredControlRef.current === 'draw') {
                hoveredControlRef.current = null
                setHoveredControl(null)
                const cur = useGameStore.getState().interactionPrompt
                if (cur?.startsWith('DRAW BALL')) setInteractionPrompt(null)
              }
            }}
            onClick={(e) => {
              if (isInVR) {
                e.stopPropagation()
                handleDrawAction()
              }
            }}
            onPointerDown={(e) => {
              if (isInVR) {
                e.stopPropagation()
                handleDrawAction()
              }
            }}
          >
            <boxGeometry args={[0.21, 0.020, 0.076]} />
            <meshStandardMaterial
              color={
                ballsInUrn.length === 0
                  ? '#475569'
                  : hoveredControl === 'draw'
                  ? '#16a34a'
                  : '#15803d'
              }
              metalness={0.7}
              roughness={0.3}
              emissive={hoveredControl === 'draw' ? '#22c55e' : '#000000'}
              emissiveIntensity={hoveredControl === 'draw' ? 0.6 : 0}
            />
          </mesh>

          <Suspense fallback={null}>
            <Text
              position={[0, 0.028, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.019}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              🔮 DRAW BALL
            </Text>
          </Suspense>
        </group>

        {/* B. REPLACEMENT MODE TOGGLE (Local X = 0.00, Center) */}
        <group position={[0.0, 0, 0]}>
          {/* Base Housing */}
          <mesh position={[0, 0.006, 0]} castShadow>
            <boxGeometry args={[0.27, 0.012, 0.09]} />
            <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
          </mesh>

          {/* Button Hitbox */}
          <mesh
            ref={modeButtonRef}
            userData={{ control: 'mode' }}
            position={[0, 0.016, 0]}
            castShadow
            onPointerOver={(e) => {
              if (isInVR) {
                e.stopPropagation()
                hoveredControlRef.current = 'mode'
                setHoveredControl('mode')
                setInteractionPrompt(
                  `REPLACEMENT MODE: ${withReplacement ? 'WITH REPLACEMENT' : 'WITHOUT REPLACEMENT'}`
                )
              }
            }}
            onPointerOut={() => {
              if (isInVR && hoveredControlRef.current === 'mode') {
                hoveredControlRef.current = null
                setHoveredControl(null)
                const cur = useGameStore.getState().interactionPrompt
                if (cur?.startsWith('REPLACEMENT MODE')) setInteractionPrompt(null)
              }
            }}
            onClick={(e) => {
              if (isInVR) {
                e.stopPropagation()
                handleModeAction()
              }
            }}
            onPointerDown={(e) => {
              if (isInVR) {
                e.stopPropagation()
                handleModeAction()
              }
            }}
          >
            <boxGeometry args={[0.25, 0.020, 0.076]} />
            <meshStandardMaterial
              color={
                hoveredControl === 'mode'
                  ? withReplacement
                    ? '#0284c7'
                    : '#d97706'
                  : withReplacement
                  ? '#0369a1'
                  : '#b45309'
              }
              metalness={0.8}
              roughness={0.3}
              emissive={
                hoveredControl === 'mode'
                  ? withReplacement
                    ? '#38bdf8'
                    : '#fbbf24'
                  : withReplacement
                  ? '#0284c7'
                  : '#d97706'
              }
              emissiveIntensity={hoveredControl === 'mode' ? 0.65 : 0.25}
            />
          </mesh>

          <Suspense fallback={null}>
            <Text
              position={[0, 0.028, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.016}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {withReplacement ? '♻ WITH REPLACEMENT' : '🚫 WITHOUT REPLACEMENT'}
            </Text>
          </Suspense>
        </group>

        {/* C. RESET URN BUTTON (Local X = +0.28, Right / in front of Tray) */}
        <group position={[0.28, 0, 0]}>
          {/* Base Housing */}
          <mesh position={[0, 0.006, 0]} castShadow>
            <boxGeometry args={[0.21, 0.012, 0.09]} />
            <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
          </mesh>

          {/* Button Hitbox */}
          <mesh
            ref={resetButtonRef}
            userData={{ control: 'reset' }}
            position={[0, 0.016, 0]}
            castShadow
            onPointerOver={(e) => {
              if (isInVR) {
                e.stopPropagation()
                hoveredControlRef.current = 'reset'
                setHoveredControl('reset')
                setInteractionPrompt('RESET URN [Restore 7 Balls]')
              }
            }}
            onPointerOut={() => {
              if (isInVR && hoveredControlRef.current === 'reset') {
                hoveredControlRef.current = null
                setHoveredControl(null)
                const cur = useGameStore.getState().interactionPrompt
                if (cur?.startsWith('RESET URN')) setInteractionPrompt(null)
              }
            }}
            onClick={(e) => {
              if (isInVR) {
                e.stopPropagation()
                handleResetAction()
              }
            }}
            onPointerDown={(e) => {
              if (isInVR) {
                e.stopPropagation()
                handleResetAction()
              }
            }}
          >
            <boxGeometry args={[0.19, 0.020, 0.076]} />
            <meshStandardMaterial
              color={hoveredControl === 'reset' ? '#1d4ed8' : '#0f172a'}
              metalness={0.8}
              roughness={0.3}
              emissive={hoveredControl === 'reset' ? '#38bdf8' : '#000000'}
              emissiveIntensity={hoveredControl === 'reset' ? 0.5 : 0}
            />
          </mesh>

          <Suspense fallback={null}>
            <Text
              position={[0, 0.028, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.018}
              color="#93c5fd"
              anchorX="center"
              anchorY="middle"
            >
              🔄 RESET URN
            </Text>
          </Suspense>
        </group>
      </group>

      {/* 6. PHYSICAL BRASS RESULTS DISPLAY (Back of Table at Local Z = -0.32, tilted 26° up) */}
      <group position={[0, 0.045, -0.32]} rotation={[-0.45, 0, 0]}>
        {/* Brass Bevel Plate Frame */}
        <mesh receiveShadow>
          <boxGeometry args={[1.08, 0.15, 0.012]} />
          <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
        </mesh>

        {/* Dark Obsidian Blackboard Display Face */}
        <mesh position={[0, 0, 0.008]} receiveShadow>
          <planeGeometry args={[1.04, 0.13]} />
          <meshStandardMaterial
            color="#0c121e"
            roughness={0.4}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        <Suspense fallback={null}>
          {/* Header Line: Population Status */}
          <Text
            position={[0, 0.042, 0.015]}
            fontSize={0.021}
            color="#fef08a"
            anchorX="center"
            anchorY="middle"
            letterSpacing={0.04}
            depthOffset={-1}
          >
            {`URN POPULATION: ${blackCount} BLACK / ${whiteCount} WHITE (${totalCount} TOTAL) | MODE: ${
              withReplacement ? 'WITH REPLACEMENT' : 'WITHOUT REPLACEMENT'
            }`}
          </Text>

          {/* Middle Line: Observed Draw Result */}
          <Text
            position={[0, 0.008, 0.015]}
            fontSize={0.024}
            color={validDrawn.length > 0 ? '#38bdf8' : '#64748b'}
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
            depthOffset={-1}
          >
            {drawSummaryText}
          </Text>

          {/* Bottom Line: Active Target Metric */}
          <Text
            position={[0, -0.034, 0.015]}
            fontSize={0.019}
            color="#34d399"
            anchorX="center"
            anchorY="middle"
            depthOffset={-1}
          >
            {currentRoundData.probabilityFormula}
          </Text>
        </Suspense>
      </group>
    </group>
  )
}
