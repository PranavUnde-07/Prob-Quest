import { useRef, useState, useEffect, useCallback } from 'react'
import { Group, Vector3 } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useGameStore } from '../../stores/gameStore'
import { soundManager } from '../../audio/soundManager'

const DOOR_CENTER_Z = 6.0
const HINGE_Z = 5.96
const OPEN_ANGLE = Math.PI * 0.52 // ~93.6 deg inward into Corridor (-Z), clear of Study/Parlor doors

/**
 * Victorian Grand Double Door fitted cleanly into the 3.60m × 3.00m Foyer-to-Corridor passage.
 * - Starts closed, unlocked, and accessible immediately without tutorial or key requirements.
 * - Swings smoothly inward into the Corridor (-Z) so leaves never obstruct Foyer workstations
 *   or the player's central walking / teleportation route.
 * - Supports both desktop click / 'E' interaction and WebXR pointer click on leaves & handles.
 */
export function CorridorDoubleDoor() {
  const { camera } = useThree()
  const isInVR = useGameStore((state) => state.isInVR)
  const gameStarted = useGameStore((state) => state.gameStarted)
  const isPaused = useGameStore((state) => state.isPaused)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)
  const storeDoorOpen = useGameStore((state) => state.isCorridorDoubleDoorOpen)

  const [isOpen, setIsOpen] = useState(storeDoorOpen)
  const [hovered, setHovered] = useState(false)

  const isOpenRef = useRef(storeDoorOpen)
  const hoveredRef = useRef(false)
  const isNearFocusedRef = useRef(false)

  const leftHingeRef = useRef<Group>(null)
  const rightHingeRef = useRef<Group>(null)
  const camWorldPos = useRef(new Vector3())
  const camForward = useRef(new Vector3())
  const toDoorDir = useRef(new Vector3())

  useEffect(() => {
    isOpenRef.current = storeDoorOpen
    setIsOpen(storeDoorOpen)
  }, [storeDoorOpen])

  useEffect(() => {
    hoveredRef.current = hovered
  }, [hovered])

  const setDoorOpen = useCallback(
    (nextOpen: boolean) => {
      if (isOpenRef.current === nextOpen) return
      isOpenRef.current = nextOpen
      setIsOpen(nextOpen)
      useGameStore.getState().setCorridorDoubleDoorOpen(nextOpen)
      try {
        soundManager.playDoorCreak(nextOpen)
      } catch {
        // Respect silent / uninitialized audio gracefully
      }
      if (hoveredRef.current || isNearFocusedRef.current) {
        setInteractionPrompt(
          nextOpen ? 'Close Grand Corridor Double Doors' : 'Open Grand Corridor Double Doors'
        )
      }
    },
    [setInteractionPrompt]
  )

  const toggleDoubleDoor = useCallback(() => {
    setDoorOpen(!isOpenRef.current)
  }, [setDoorOpen])

  // Expose verification hook for automated browser inspection
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __CORRIDOR_DOOR__: unknown }).__CORRIDOR_DOOR__ = {
        isOpen: () => isOpenRef.current,
        toggle: toggleDoubleDoor,
        open: () => setDoorOpen(true),
        close: () => setDoorOpen(false),
        getMetrics: () => ({
          center: [0, 0, DOOR_CENTER_Z],
          hingeZ: HINGE_Z,
          openingWidth: 3.6,
          openingHeight: 3.0,
          clearPassageWidth: 2.6,
          clearPassageHeight: 2.6,
          leafWidth: 1.28,
          leafHeight: 2.56,
          openAngleRad: OPEN_ANGLE,
          swingDirection: '-Z (into corridor)',
        }),
      }
    }
  }, [toggleDoubleDoor, setDoorOpen])

  // Desktop 'E' key interaction when standing near and facing the double doors
  useEffect(() => {
    if (isInVR || !gameStarted || isPaused) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' || e.key?.toLowerCase() === 'e') {
        if (hoveredRef.current || isNearFocusedRef.current) {
          e.preventDefault()
          e.stopPropagation()
          toggleDoubleDoor()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isInVR, gameStarted, isPaused, toggleDoubleDoor])

  // Animate both leaves symmetrically on hinges & update desktop proximity focus
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const targetLeft = isOpenRef.current ? OPEN_ANGLE : 0
    const targetRight = isOpenRef.current ? -OPEN_ANGLE : 0

    if (leftHingeRef.current) {
      leftHingeRef.current.rotation.y +=
        (targetLeft - leftHingeRef.current.rotation.y) * Math.min(1, dt * 6.5)
    }
    if (rightHingeRef.current) {
      rightHingeRef.current.rotation.y +=
        (targetRight - rightHingeRef.current.rotation.y) * Math.min(1, dt * 6.5)
    }

    // Physical crossing detection: player enters Grand Corridor from Entrance Foyer
    if (gameStarted && !isPaused) {
      const store = useGameStore.getState()
      if (!store.challengeTimerStarted) {
        camera.getWorldPosition(camWorldPos.current)
        const pz = camWorldPos.current.z
        const px = camWorldPos.current.x
        // Door center at Z = 6.0, hinges at Z = 5.96, leaves swing into -Z down to Z ~ 4.7.
        // Once player physically reaches Z <= 4.5 and |X| <= 2.2, they have cleared the doorway into the corridor.
        // Timer starts, but the double doors remain fully open and accessible!
        if (pz <= 4.5 && Math.abs(px) <= 2.2 && pz >= -7.8 && store.playerPosition[2] <= 5.0) {
          store.startGlobalChallengeTimer()
        }
      }
    }

    // Proximity look-at prompt for desktop players approaching the double doors
    if (!isInVR && gameStarted && !isPaused) {
      camera.getWorldPosition(camWorldPos.current)
      const dx = 0 - camWorldPos.current.x
      const dz = DOOR_CENTER_Z - camWorldPos.current.z
      const dist = Math.hypot(dx, dz)

      let focused = false
      if (dist < 2.8 && Math.abs(camWorldPos.current.x) < 1.6) {
        camera.getWorldDirection(camForward.current)
        camForward.current.y = 0
        if (camForward.current.lengthSq() > 0.0001) {
          camForward.current.normalize()
          toDoorDir.current.set(dx, 0, dz).normalize()
          if (camForward.current.dot(toDoorDir.current) > 0.55) {
            focused = true
          }
        }
      }

      if (focused !== isNearFocusedRef.current) {
        isNearFocusedRef.current = focused
        if (focused) {
          setInteractionPrompt(
            isOpenRef.current
              ? 'Close Grand Corridor Double Doors'
              : 'Open Grand Corridor Double Doors'
          )
        } else if (!hoveredRef.current) {
          const curPrompt = useGameStore.getState().interactionPrompt
          if (curPrompt?.includes('Grand Corridor Double Doors')) {
            setInteractionPrompt(null)
          }
        }
      }
    }
  })

  const handleClick = (e: { stopPropagation?: () => void }) => {
    if (e?.stopPropagation) e.stopPropagation()
    toggleDoubleDoor()
  }

  const handlePointerOver = (e: { stopPropagation?: () => void }) => {
    if (e?.stopPropagation) e.stopPropagation()
    setHovered(true)
    setInteractionPrompt(
      isOpenRef.current
        ? 'Close Grand Corridor Double Doors'
        : 'Open Grand Corridor Double Doors'
    )
  }

  const handlePointerOut = () => {
    setHovered(false)
    if (!isNearFocusedRef.current) {
      const curPrompt = useGameStore.getState().interactionPrompt
      if (curPrompt?.includes('Grand Corridor Double Doors')) {
        setInteractionPrompt(null)
      }
    }
  }

  const leafWoodColor = hovered ? '#523826' : '#3a2619'
  const leafPanelColor = hovered ? '#432d1e' : '#2d1c12'
  const handleEmissive = hovered ? '#c49a45' : '#000000'
  const handleEmissiveIntensity = hovered ? 0.35 : 0

  const renderDoorLeafVisuals = (isLeft: boolean) => {
    // Handle positioned near the center meeting edge of each 1.28m leaf
    const handleX = isLeft ? 0.48 : -0.48
    const leverDir = isLeft ? -1 : 1
    const astragalX = isLeft ? 0.635 : -0.635

    return (
      <group>
        {/* Main Heavy Walnut Door Leaf */}
        <mesh
          castShadow
          receiveShadow
          onClick={handleClick}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
        >
          <boxGeometry args={[1.28, 2.56, 0.07]} />
          <meshStandardMaterial
            color={leafWoodColor}
            roughness={0.62}
            emissive={hovered ? '#78350f' : '#000000'}
            emissiveIntensity={hovered ? 0.18 : 0}
          />
        </mesh>

        {/* Victorian Raised Molding Panels — Front (+Z Foyer) & Back (-Z Corridor) */}
        {[0.04, -0.04].map((zOff, sideIdx) => (
          <group key={`panels-${sideIdx}`} position={[0, 0, zOff]}>
            {/* Upper Tall Inset Panel */}
            <mesh position={[0, 0.52, 0]} castShadow>
              <boxGeometry args={[0.92, 1.02, 0.015]} />
              <meshStandardMaterial color={leafPanelColor} roughness={0.7} />
            </mesh>
            {/* Subtle Brass Upper Border Frame */}
            <mesh position={[0, 0.52, zOff > 0 ? 0.004 : -0.004]}>
              <boxGeometry args={[0.96, 1.06, 0.006]} />
              <meshStandardMaterial color="#8c6c2d" metalness={0.78} roughness={0.35} />
            </mesh>

            {/* Lower Inset Panel */}
            <mesh position={[0, -0.58, 0]} castShadow>
              <boxGeometry args={[0.92, 0.78, 0.015]} />
              <meshStandardMaterial color={leafPanelColor} roughness={0.7} />
            </mesh>
            {/* Brass Kickplate Strip along bottom */}
            <mesh position={[0, -1.19, zOff > 0 ? 0.004 : -0.004]}>
              <boxGeometry args={[1.22, 0.14, 0.008]} />
              <meshStandardMaterial color="#8c6c2d" metalness={0.82} roughness={0.32} />
            </mesh>
          </group>
        ))}

        {/* Vertical Brass Meeting Astragal Trim */}
        <mesh position={[astragalX, 0, 0]}>
          <boxGeometry args={[0.022, 2.54, 0.082]} />
          <meshStandardMaterial color="#a68136" metalness={0.82} roughness={0.32} />
        </mesh>

        {/* Antique Brass Door Handles on Both Sides (Y = -0.23 relative to leaf center 1.28 => 1.05m world) */}
        {[0.045, -0.045].map((zOff, hIdx) => (
          <group
            key={`handle-${hIdx}`}
            position={[handleX, -0.23, zOff]}
            onClick={handleClick}
            onPointerOver={handlePointerOver}
            onPointerOut={handlePointerOut}
          >
            {/* Ornate Escutcheon Backplate */}
            <mesh>
              <boxGeometry args={[0.065, 0.24, 0.014]} />
              <meshStandardMaterial
                color="#c49a45"
                metalness={0.85}
                roughness={0.28}
                emissive={handleEmissive}
                emissiveIntensity={handleEmissiveIntensity}
              />
            </mesh>
            {/* Handle Spindle */}
            <mesh position={[0, 0.02, zOff > 0 ? 0.024 : -0.024]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.045, 10]} />
              <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.25} />
            </mesh>
            {/* Victorian Curved Pull Lever */}
            <mesh position={[leverDir * 0.055, 0.02, zOff > 0 ? 0.044 : -0.044]}>
              <boxGeometry args={[0.125, 0.024, 0.022]} />
              <meshStandardMaterial
                color="#e2be5a"
                metalness={0.9}
                roughness={0.22}
                emissive={handleEmissive}
                emissiveIntensity={handleEmissiveIntensity}
              />
            </mesh>
          </group>
        ))}
      </group>
    )
  }

  return (
    <group name="corridor-double-door">
      {/* ================================================================== */}
      {/* 1. ARCHITECTURAL VICTORIAN ARCHWAY FRAME (Spans 3.60m × 3.00m)     */}
      {/* ================================================================== */}
      <group position={[0, 0, DOOR_CENTER_Z]}>
        {/* Left Fixed Side Pilaster (X: -1.80 to -1.30) */}
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[-1.55, 1.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.5, 2.6, 0.54]} />
            <meshStandardMaterial color="#2b1d14" roughness={0.68} />
          </mesh>
        </RigidBody>
        {/* Left Pilaster Brass Trim Accent */}
        <mesh position={[-1.31, 1.3, 0.275]}>
          <boxGeometry args={[0.03, 2.58, 0.015]} />
          <meshStandardMaterial color="#9c7a33" metalness={0.82} roughness={0.32} />
        </mesh>

        {/* Right Fixed Side Pilaster (X: +1.30 to +1.80) */}
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[1.55, 1.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.5, 2.6, 0.54]} />
            <meshStandardMaterial color="#2b1d14" roughness={0.68} />
          </mesh>
        </RigidBody>
        {/* Right Pilaster Brass Trim Accent */}
        <mesh position={[1.31, 1.3, 0.275]}>
          <boxGeometry args={[0.03, 2.58, 0.015]} />
          <meshStandardMaterial color="#9c7a33" metalness={0.82} roughness={0.32} />
        </mesh>

        {/* Upper Carved Transom & Crown Lintel (Y: 2.60 to 3.00) */}
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 2.8, 0]} castShadow receiveShadow>
            <boxGeometry args={[3.6, 0.4, 0.54]} />
            <meshStandardMaterial color="#2b1d14" roughness={0.68} />
          </mesh>
        </RigidBody>
        {/* Horizontal Brass Frieze Bar */}
        <mesh position={[0, 2.61, 0.275]}>
          <boxGeometry args={[2.68, 0.035, 0.02]} />
          <meshStandardMaterial color="#b38d3e" metalness={0.85} roughness={0.28} />
        </mesh>
        {/* Floor Brass Threshold Strip */}
        <mesh position={[0, 0.008, 0]} receiveShadow>
          <boxGeometry args={[2.64, 0.016, 0.52]} />
          <meshStandardMaterial color="#7d6128" metalness={0.78} roughness={0.4} />
        </mesh>
      </group>

      {/* ================================================================== */}
      {/* 2. CLOSED-STATE PHYSICS COLLIDER (Removed cleanly when open)       */}
      {/* ================================================================== */}
      {!isOpen && (
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[1.3, 1.28, 0.08]} position={[0, 1.28, HINGE_Z]} />
        </RigidBody>
      )}

      {/* ================================================================== */}
      {/* 3. HINGED LEFT & RIGHT DOOR LEAVES (Swing inward into Corridor -Z) */}
      {/* ================================================================== */}
      {/* Left Door Leaf — Hinge at X = -1.29 */}
      <group position={[-1.29, 1.28, HINGE_Z]}>
        <group ref={leftHingeRef}>
          <group position={[0.64, 0, 0]}>{renderDoorLeafVisuals(true)}</group>
        </group>
      </group>

      {/* Right Door Leaf — Hinge at X = +1.29 */}
      <group position={[1.29, 1.28, HINGE_Z]}>
        <group ref={rightHingeRef}>
          <group position={[-0.64, 0, 0]}>{renderDoorLeafVisuals(false)}</group>
        </group>
      </group>
    </group>
  )
}
