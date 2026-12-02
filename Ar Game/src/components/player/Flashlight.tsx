import { useRef, useState, useEffect, useCallback } from 'react'
import * as THREE from 'three'
import { SpotLight, PointLight, Group } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useXR } from '@react-three/xr'
import { useGameStore } from '../../stores/gameStore'
import { soundManager } from '../../audio/soundManager'

/**
 * Flashlight:
 * - High-power directional spotlight and proximity ambient fill following the player camera.
 * - Desktop control: 'F' key and clickable in-game HUD button.
 * - VR controls:
 *   1. Controller button: secondary buttons ('Y' / 'B' / 'X' / 'A') toggle the torch instantly.
 *   2. Accessible VR 3D button: a physical Victorian brass toggle switch mounted at the player's
 *      left hip/belt. Accessible via hand-tracking pinch-ray or controller ray pointer.
 *      Positioned down at the hip so it never obscures or interferes with puzzle tables or plaques.
 * - Fully decoupled from hand gestures (zero fist gestures, zero wrist menus, zero floating panels).
 */
export function Flashlight() {
  const spotLightRef = useRef<SpotLight>(null)
  const targetRef = useRef<THREE.Object3D>(null)
  const pointLightRef = useRef<PointLight>(null)
  const switchGroupRef = useRef<Group>(null)

  const { camera } = useThree()
  const session = useXR((state) => state.session)
  const isInVR = useGameStore((state) => state.isInVR)
  const flashlightOn = useGameStore((state) => state.flashlightOn)
  const gamePhase = useGameStore((state) => state.gamePhase)
  const isDeathSequence = gamePhase === 'DEATH_SEQUENCE'
  const isTorchActive = flashlightOn && !isDeathSequence
  const toggleFlashlight = useGameStore((state) => state.toggleFlashlight)
  const flashlightIntensity = useGameStore((state) => state.flashlightIntensity)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const [hovered, setHovered] = useState(false)
  const controllerBtnPressedRef = useRef(false)

  const dir = useRef(new THREE.Vector3())
  const worldPos = useRef(new THREE.Vector3())
  const leftDir = useRef(new THREE.Vector3())

  const beamPower = flashlightIntensity === 'high' ? 15.0 : 10.0
  const beamDist = flashlightIntensity === 'high' ? 50 : 40
  const fillPower = flashlightIntensity === 'high' ? 6.0 : 4.5

  const handleToggle = useCallback(
    (e?: { stopPropagation?: () => void }) => {
      if (e?.stopPropagation) e.stopPropagation()
      try {
        soundManager.playFlashlightClick()
      } catch {
        // audio fallback
      }
      toggleFlashlight()
    },
    [toggleFlashlight]
  )

  // Desktop 'F' key listener fallback when pointer lock isn't active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyF' || e.key?.toLowerCase() === 'f') {
        const store = useGameStore.getState()
        if (!store.isInVR && !session) {
          // Check if target is not an input/textarea
          const target = e.target as HTMLElement | null
          if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
          handleToggle()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [session, handleToggle])

  useFrame(() => {
    // 1. Update lighting beam & fill to track player view
    camera.getWorldPosition(worldPos.current)
    camera.getWorldDirection(dir.current)

    if (flashlightOn) {
      if (spotLightRef.current && targetRef.current) {
        spotLightRef.current.position.copy(worldPos.current).addScaledVector(dir.current, 0.15)
        targetRef.current.position.copy(worldPos.current).addScaledVector(dir.current, 10.0)
        spotLightRef.current.target = targetRef.current
      }

      if (pointLightRef.current) {
        pointLightRef.current.position.copy(worldPos.current).addScaledVector(dir.current, 0.4)
      }
    }

    // 2. VR controller button detection (buttons 4 and 5: 'X', 'Y', 'A', 'B')
    if (session) {
      let anySecondaryPressed = false
      for (const source of session.inputSources) {
        if (source.gamepad && source.targetRayMode === 'tracked-pointer') {
          const buttons = source.gamepad.buttons
          // Check secondary buttons (index 4 or 5)
          if ((buttons[4] && buttons[4].pressed) || (buttons[5] && buttons[5].pressed)) {
            anySecondaryPressed = true
            break
          }
        }
      }

      if (anySecondaryPressed && !controllerBtnPressedRef.current) {
        controllerBtnPressedRef.current = true
        handleToggle()
      } else if (!anySecondaryPressed && controllerBtnPressedRef.current) {
        controllerBtnPressedRef.current = false
      }
    }

    // 3. Position the accessible 3D Victorian Torch Switch on player's left hip in VR
    const isVRActive = Boolean(session) || isInVR
    if (isVRActive && switchGroupRef.current) {
      const camPos = worldPos.current
      const camDir = dir.current
      camDir.y = 0
      if (camDir.lengthSq() > 0.0001) {
        camDir.normalize()
        leftDir.current.set(-camDir.z, 0, camDir.x)
      }

      // Height: comfortable hip height ~0.68m below camera (moves naturally with player standing & crouching)
      const hipY = Math.max(0.35, camPos.y - 0.68)
      switchGroupRef.current.position.set(
        camPos.x + leftDir.current.x * 0.28 + camDir.x * 0.04,
        hipY,
        camPos.z + leftDir.current.z * 0.28 + camDir.z * 0.04
      )
      // Angle slightly upward and inward toward player's body for effortless pinch-ray selection
      switchGroupRef.current.rotation.set(
        -0.3,
        Math.atan2(camDir.x, camDir.z) + 0.35,
        0
      )
    }
  })

  const isVRActive = Boolean(session) || isInVR

  return (
    <>
      <object3D ref={targetRef} />
      {/* Primary High-Power Beam */}
      <spotLight
        ref={spotLightRef}
        color="#ffffff"
        intensity={isTorchActive ? beamPower : 0}
        angle={0.8}
        penumbra={0.5}
        distance={beamDist}
        visible={isTorchActive}
      />

      {/* Proximity Ambient Fill: Illuminates nearby floor, doorway, and side walls */}
      <pointLight
        ref={pointLightRef}
        color="#fef9c3"
        intensity={isTorchActive ? fillPower : 0}
        distance={16}
        visible={isTorchActive}
      />

      {/* Accessible 3D Victorian Belt/Hip Torch Switch for VR */}
      {isVRActive && (
        <group
          ref={switchGroupRef}
          name="vr-flashlight-hip-switch"
          onClick={handleToggle}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHovered(true)
            setInteractionPrompt(flashlightOn ? 'Extinguish Torch' : 'Ignite Torch')
          }}
          onPointerOut={() => {
            setHovered(false)
            setInteractionPrompt(null)
          }}
        >
          {/* Invisible forgiving raycast hitbox (10cm x 12cm) for easy pinch-ray targeting */}
          <mesh visible={false}>
            <boxGeometry args={[0.1, 0.12, 0.06]} />
            <meshBasicMaterial transparent opacity={0} />
          </mesh>

          {/* Ornate Victorian Brass Mounting Escutcheon */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.065, 0.085, 0.014]} />
            <meshStandardMaterial
              color={hovered ? '#b89445' : '#8c6a2e'}
              metalness={0.85}
              roughness={0.32}
              emissive={hovered ? '#78350f' : '#000000'}
              emissiveIntensity={hovered ? 0.25 : 0}
            />
          </mesh>

          {/* Brass Beveled Trim Ring */}
          <mesh position={[0, 0, 0.009]}>
            <cylinderGeometry args={[0.026, 0.028, 0.008, 16]} />
            <meshStandardMaterial
              color={hovered ? '#e2be5a' : '#a68136'}
              metalness={0.88}
              roughness={0.26}
            />
          </mesh>

          {/* Glowing Indicator Jewel Switch: Amber when ON, dark bronze when OFF */}
          <mesh position={[0, 0, 0.015]}>
            <cylinderGeometry args={[0.018, 0.02, 0.01, 16]} />
            <meshStandardMaterial
              color={flashlightOn ? '#f59e0b' : '#3d2516'}
              emissive={
                flashlightOn
                  ? hovered
                    ? '#fbbf24'
                    : '#f59e0b'
                  : hovered
                    ? '#78350f'
                    : '#000000'
              }
              emissiveIntensity={flashlightOn ? 0.9 : hovered ? 0.35 : 0}
              roughness={0.22}
              metalness={0.4}
            />
          </mesh>

          {/* Antique Brass Toggle Lever Pin */}
          <mesh position={[0, flashlightOn ? 0.008 : -0.008, 0.022]} rotation={[flashlightOn ? -0.25 : 0.25, 0, 0]}>
            <cylinderGeometry args={[0.004, 0.005, 0.018, 10]} />
            <meshStandardMaterial
              color="#d4af37"
              metalness={0.9}
              roughness={0.2}
            />
          </mesh>
        </group>
      )}
    </>
  )
}

