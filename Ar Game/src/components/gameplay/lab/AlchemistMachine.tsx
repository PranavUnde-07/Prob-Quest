import { useState, useRef, useEffect, useMemo, Suspense } from 'react'
import { Group, Mesh, Vector2, Vector3, Raycaster } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { soundManager } from '../../../audio/soundManager'
import { useGameStore } from '../../../stores/gameStore'
import { CoinWheel } from './CoinWheel'
import { DieWheel } from './DieWheel'

interface AlchemistMachineProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  coinResult: 'HEADS' | 'TAILS' | null
  dieResult: number | null
  isSpinning: boolean
  isCalibrated: boolean
  totalTrials: number
  favorableCount: number
  onPullLever: () => void
  onSpinCompleted: () => void
}

export function AlchemistMachine({
  position = [12.15, 0.75, -2.1],
  rotation = [0, -Math.PI / 2, 0],
  coinResult,
  dieResult,
  isSpinning,
  isCalibrated,
  totalTrials,
  favorableCount,
  onPullLever,
  onSpinCompleted,
}: AlchemistMachineProps) {
  const { camera } = useThree()
  const isInVR = useGameStore((state) => state.isInVR)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const [hoveredLever, setHoveredLever] = useState(false)
  const hoveredLeverRef = useRef(false)
  hoveredLeverRef.current = hoveredLever

  const leverHitboxRef = useRef<Mesh | null>(null)
  const leverArmRef = useRef<Group>(null)
  const gearRef1 = useRef<Group>(null)
  const gearRef2 = useRef<Group>(null)

  const centerVec = useMemo(() => new Vector2(0, 0), [])
  const centerRaycaster = useMemo(() => new Raycaster(), [])
  const machineWorldPos = useMemo(() => new Vector3(...position), [position])

  // Track wheel settle callbacks
  const coinSettled = useRef(false)
  const dieSettled = useRef(false)

  // Lever pull animation state
  const leverAngle = useRef(-0.35)
  const targetLeverAngle = useRef(-0.35)

  // Authoritative desktop center-screen raycast loop for PULL LEVER
  useFrame((_, delta) => {
    if (useGameStore.getState().activeRoom !== 'lab') return

    // Interlocking gear rotation while spinning
    if (isSpinning) {
      if (gearRef1.current) gearRef1.current.rotation.z += delta * 6
      if (gearRef2.current) gearRef2.current.rotation.z -= delta * 4
    }

    // Lever arm rotation animation
    if (isSpinning) {
      targetLeverAngle.current = 0.55
    } else {
      targetLeverAngle.current = -0.35
    }
    leverAngle.current += (targetLeverAngle.current - leverAngle.current) * Math.min(1, delta * 12)
    if (leverArmRef.current) {
      leverArmRef.current.rotation.x = leverAngle.current
    }

    // Raycast check for desktop center reticle
    if (isInVR || isSpinning) {
      if (hoveredLeverRef.current) {
        setHoveredLever(false)
      }
      return
    }

    const dist = camera.position.distanceTo(machineWorldPos)
    if (dist > 4.5) {
      if (hoveredLeverRef.current) {
        setHoveredLever(false)
        const cur = useGameStore.getState().interactionPrompt
        if (cur?.startsWith('PULL LEVER')) setInteractionPrompt(null)
      }
      return
    }

    centerRaycaster.setFromCamera(centerVec, camera)
    if (leverHitboxRef.current) {
      const hits = centerRaycaster.intersectObject(leverHitboxRef.current, false)
      if (hits.length > 0) {
        if (!hoveredLeverRef.current) {
          setHoveredLever(true)
          setInteractionPrompt(
            isCalibrated
              ? 'PULL LEVER [Click or E to Execute Calibrated Trial]'
              : 'PULL LEVER [Click or E to Test Probability Wheels]'
          )
        }
        return
      }
    }

    if (hoveredLeverRef.current) {
      setHoveredLever(false)
      const cur = useGameStore.getState().interactionPrompt
      if (cur?.startsWith('PULL LEVER')) {
        setInteractionPrompt(null)
      }
    }
  })

  // Desktop 'E' key and click interaction for lever
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' && hoveredLeverRef.current && !isSpinning) {
        coinSettled.current = false
        dieSettled.current = false
        soundManager.playLeverClunk()
        onPullLever()
      }
    }

    const handleWindowClick = () => {
      if (hoveredLeverRef.current && !isSpinning) {
        coinSettled.current = false
        dieSettled.current = false
        soundManager.playLeverClunk()
        onPullLever()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('click', handleWindowClick)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('click', handleWindowClick)
    }
  }, [isSpinning, onPullLever])

  // Expose machine state for automated tests
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __LAB_MACHINE__: unknown }).__LAB_MACHINE__ = {
        isHoveredLever: () => hoveredLeverRef.current,
        getLeverWorldPos: () => {
          if (!leverHitboxRef.current) return null
          const wp = new Vector3()
          leverHitboxRef.current.getWorldPosition(wp)
          return [wp.x, wp.y, wp.z]
        },
      }
    }
  }, [])

  const handleLeverClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    if (isSpinning) return
    coinSettled.current = false
    dieSettled.current = false
    soundManager.playLeverClunk()
    onPullLever()
  }

  const handleCoinSettled = () => {
    coinSettled.current = true
    if (dieSettled.current) {
      onSpinCompleted()
    }
  }

  const handleDieSettled = () => {
    dieSettled.current = true
    if (coinSettled.current) {
      onSpinCompleted()
    }
  }

  const isFavorable = coinResult === 'HEADS' && dieResult !== null && dieResult % 2 === 0
  const empiricalPercent =
    totalTrials > 0 ? ((favorableCount / totalTrials) * 100).toFixed(1) : '25.0'

  return (
    <group position={position} rotation={rotation}>
      {/* 1. Heavy Cast-Iron & Brass Machine Chassis Base */}
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow raycast={() => null}>
        <boxGeometry args={[1.08, 0.04, 0.68]} />
        <meshStandardMaterial color="#0b0f19" metalness={0.8} roughness={0.5} />
      </mesh>

      {/* Polished Victorian Brass Perimeter Bevel Rim */}
      <mesh position={[0, 0.042, 0]} raycast={() => null}>
        <boxGeometry args={[1.10, 0.008, 0.70]} />
        <meshStandardMaterial color="#c59b27" metalness={0.88} roughness={0.25} />
      </mesh>

      {/* Upright Apparatus Housing Backplate */}
      <mesh position={[0, 0.35, -0.22]} castShadow receiveShadow raycast={() => null}>
        <boxGeometry args={[0.96, 0.58, 0.06]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.35, -0.185]} raycast={() => null}>
        <planeGeometry args={[0.92, 0.54]} />
        <meshStandardMaterial
          color="#0f172a"
          roughness={0.7}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* 2. Central Interlocking Mechanical Brass Gears */}
      <group position={[0, 0.42, -0.16]}>
        <group ref={gearRef1} position={[-0.04, 0.04, 0]}>
          <mesh castShadow rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.06, 0.06, 0.02, 16]} />
            <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.25} />
          </mesh>
        </group>
        <group ref={gearRef2} position={[0.05, -0.04, 0.005]}>
          <mesh castShadow rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.045, 0.045, 0.02, 12]} />
            <meshStandardMaterial color="#854d0e" metalness={0.9} roughness={0.28} />
          </mesh>
        </group>
      </group>

      {/* 3. WHEEL 1: COIN WHEEL (Left: Local X = -0.32) */}
      <CoinWheel
        position={[-0.32, 0.38, -0.12]}
        targetOutcome={coinResult}
        isSpinning={isSpinning}
        onSpinSettled={handleCoinSettled}
      />

      {/* 4. WHEEL 2: DIE WHEEL (Right: Local X = +0.32) */}
      <DieWheel
        position={[0.32, 0.38, -0.12]}
        targetOutcome={dieResult}
        isSpinning={isSpinning}
        onSpinSettled={handleDieSettled}
      />

      {/* 5. INTERACTIVE PULL LEVER ASSEMBLY (Front: Local Z = +0.18) */}
      <group position={[0, 0.05, 0.18]}>
        {/* Lever Base Housing */}
        <mesh castShadow receiveShadow raycast={() => null}>
          <boxGeometry args={[0.26, 0.035, 0.14]} />
          <meshStandardMaterial
            color={isSpinning ? '#0f172a' : hoveredLever ? '#854d0e' : '#2b180d'}
            emissive={hoveredLever ? '#d97706' : '#000000'}
            emissiveIntensity={hoveredLever ? 0.4 : 0}
            metalness={0.65}
            roughness={0.3}
          />
        </mesh>

        {/* Pivot Fulcrum Bracket */}
        <mesh position={[0, 0.025, 0]} castShadow raycast={() => null}>
          <cylinderGeometry args={[0.025, 0.025, 0.05, 16]} />
          <meshStandardMaterial color="#85642a" metalness={0.88} roughness={0.3} />
        </mesh>

        {/* Animated Lever Arm & Crimson Grip Knob */}
        <group ref={leverArmRef} position={[0, 0.035, 0]}>
          <mesh position={[0, 0.08, 0]} castShadow raycast={() => null}>
            <cylinderGeometry args={[0.012, 0.016, 0.16, 12]} />
            <meshStandardMaterial color="#c59b27" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.165, 0]} castShadow raycast={() => null}>
            <sphereGeometry args={[0.028, 20, 20]} />
            <meshStandardMaterial color="#dc2626" roughness={0.2} metalness={0.15} />
          </mesh>
        </group>

        {/* Tactile Lever Label */}
        <Suspense fallback={null}>
          <Text
            position={[0, 0.02, 0.085]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.018}
            color={hoveredLever ? '#ffffff' : '#fef08a'}
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
            letterSpacing={0.04}
            depthOffset={-1}
            raycast={() => null}
          >
            {isSpinning
              ? '⚙ MECHANISM ENGAGED...'
              : isCalibrated
              ? '⚡ PULL LEVER TO EXECUTE'
              : '⚙ PULL LEVER TO SPIN'}
          </Text>
        </Suspense>

        {/* Transparent Authoritative Raycast Hitbox for Desktop Reticle & VR */}
        <mesh
          ref={leverHitboxRef}
          position={[0, 0.10, 0]}
          onClick={handleLeverClick}
          onPointerDown={handleLeverClick}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHoveredLever(true)
            if (isInVR) {
              setInteractionPrompt(
                isCalibrated
                  ? 'PULL LEVER [Click or Trigger to Execute Calibrated Trial]'
                  : 'PULL LEVER [Click or Trigger to Test Probability Wheels]'
              )
            }
          }}
          onPointerOut={() => {
            setHoveredLever(false)
            if (isInVR) {
              const cur = useGameStore.getState().interactionPrompt
              if (cur?.startsWith('PULL LEVER')) setInteractionPrompt(null)
            }
          }}
        >
          <boxGeometry args={[0.24, 0.26, 0.18]} />
          <meshBasicMaterial transparent opacity={0} wireframe={false} depthWrite={false} />
        </mesh>
      </group>

      {/* 6. COMPACT STATUS & OUTCOME READOUT PLAQUE (Local Z = -0.02) */}
      <group position={[0, 0.055, -0.01]} rotation={[-0.32, 0, 0]}>
        {/* Brass Bevel Frame */}
        <mesh receiveShadow raycast={() => null}>
          <boxGeometry args={[0.84, 0.14, 0.008]} />
          <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
        </mesh>

        {/* Dark Slate Inset Display */}
        <mesh position={[0, 0, 0.005]} raycast={() => null}>
          <planeGeometry args={[0.81, 0.11]} />
          <meshStandardMaterial
            color="#090d16"
            roughness={0.5}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        <Suspense fallback={null}>
          {/* Main Outcome Line */}
          <Text
            position={[0, 0.034, 0.012]}
            fontSize={0.022}
            color={isFavorable ? '#34d399' : '#f8fafc'}
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
            letterSpacing={0.02}
            depthOffset={-1}
            raycast={() => null}
          >
            {coinResult && dieResult !== null
              ? `OUTCOME: [${coinResult}] & [DIE ${dieResult}] (${
                  dieResult % 2 === 0 ? 'EVEN' : 'ODD'
                }) → ${isFavorable ? 'TARGET MATCHED ✓' : 'INDEPENDENT TRIAL'}`
              : 'OUTCOME: [READY] — ENGAGE LEVER TO RUN TRIAL'}
          </Text>

          {/* Statistics and Empirical Rate */}
          <Text
            position={[0, -0.002, 0.012]}
            fontSize={0.017}
            color="#38bdf8"
            anchorX="center"
            anchorY="middle"
            depthOffset={-1}
            raycast={() => null}
          >
            {`Observed Trials: ${totalTrials} | Favorable (Heads ∩ Even): ${favorableCount} | Empirical: ${empiricalPercent}%`}
          </Text>

          {/* Mathematical Multiplicative Law */}
          <Text
            position={[0, -0.034, 0.012]}
            fontSize={0.015}
            color="#fbbf24"
            anchorX="center"
            anchorY="middle"
            depthOffset={-1}
            raycast={() => null}
          >
            Theoretical Joint Probability: P(Heads ∩ Even) = (1/2) × (3/6) = 1/4 (25.0%)
          </Text>
        </Suspense>
      </group>
    </group>
  )
}
