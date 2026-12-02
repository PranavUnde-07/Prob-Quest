import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { RapierRigidBody, RigidBody, CapsuleCollider } from '@react-three/rapier'
import { useGameStore, getRoomAtPosition } from '../../stores/gameStore'
import { soundManager } from '../../audio/soundManager'

// Module-level reusable scratch vectors to eliminate per-frame GC allocations
const _forward = new THREE.Vector3()
const _right = new THREE.Vector3()
const _up = new THREE.Vector3(0, 1, 0)
const _moveDir = new THREE.Vector3()
const _dirToDoor = new THREE.Vector3()

export function DesktopControls() {
  const rigidBodyRef = useRef<RapierRigidBody>(null)
  const { camera, gl, pointer } = useThree()

  const gameStarted = useGameStore((state) => state.gameStarted)
  const isPaused = useGameStore((state) => state.isPaused)
  const isInVR = useGameStore((state) => state.isInVR)
  const playerRotationY = useGameStore((state) => state.playerRotationY)
  const setPlayerPosition = useGameStore((state) => state.setPlayerPosition)
  const setActiveRoom = useGameStore((state) => state.setActiveRoom)
  const activeRoom = useGameStore((state) => state.activeRoom)
  const toggleFlashlight = useGameStore((state) => state.toggleFlashlight)
  const togglePause = useGameStore((state) => state.togglePause)
  const doors = useGameStore((state) => state.doors)
  const toggleDoor = useGameStore((state) => state.toggleDoor)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)
  const gamePhase = useGameStore((state) => state.gamePhase)

  // Exit pointer lock when entering Victory or Death
  useEffect(() => {
    if (gamePhase === 'VICTORY' || gamePhase === 'DEATH' || gamePhase === 'DEATH_SEQUENCE') {
      if (document.pointerLockElement) {
        try {
          document.exitPointerLock?.()
        } catch {
          // ignore
        }
      }
    }
  }, [gamePhase])

  // Stable initial position read once on mount to prevent dynamic RigidBody prop re-initialization
  const initialPosition = useRef(useGameStore.getState().playerPosition).current

  // Track keyboard keys
  const keys = useRef<{ [key: string]: boolean }>({})
  const euler = useRef(new THREE.Euler(0, playerRotationY ?? 0, 0, 'YXZ'))
  const isLocked = useRef(false)
  const stepTimer = useRef(0)
  const lastSyncedPos = useRef<[number, number, number]>([...initialPosition])
  const activeRoomRef = useRef(activeRoom)
  const focusedDoorId = useRef<string | null>(null)

  activeRoomRef.current = activeRoom

  // Handle pointer lock and keyboard listeners
  useEffect(() => {
    if (isInVR) return

    const domElement = gl.domElement

    const onKeyDown = (e: KeyboardEvent) => {
      const phase = useGameStore.getState().gamePhase
      if (phase === 'VICTORY' || phase === 'DEATH' || phase === 'DEATH_SEQUENCE') return

      keys.current[e.code] = true
      if (e.key) keys.current[e.key.toLowerCase()] = true

      if (e.code === 'KeyF' || e.key?.toLowerCase() === 'f') {
        soundManager.playFlashlightClick()
        toggleFlashlight()
      }

      if (e.code === 'Escape' || e.key === 'Escape') {
        togglePause()
      }

      if (e.code === 'Tab' || e.code === 'KeyM' || e.key?.toLowerCase() === 'm') {
        e.preventDefault()
        useGameStore.getState().toggleWristMenu()
      }

      // Interact with nearest door or tabletop device on 'E'
      if (e.code === 'KeyE' || e.key?.toLowerCase() === 'e') {
        if (focusedDoorId.current) {
          toggleDoor(focusedDoorId.current)
        } else if (
          useGameStore.getState().interactionPrompt?.includes('Die') ||
          useGameStore.getState().interactionPrompt?.includes('Roll')
        ) {
          if (
            typeof window !== 'undefined' &&
            (window as unknown as { __DICE_CONTROLLER__?: { roll?: () => void } }).__DICE_CONTROLLER__?.roll
          ) {
            ;(window as unknown as { __DICE_CONTROLLER__: { roll: () => void } }).__DICE_CONTROLLER__.roll()
          }
        }
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false
      if (e.key) keys.current[e.key.toLowerCase()] = false
    }

    const onMouseMove = (e: MouseEvent) => {
      const phase = useGameStore.getState().gamePhase
      if (isPaused || phase === 'VICTORY' || phase === 'DEATH' || phase === 'DEATH_SEQUENCE') return
      // Allow mouse look if pointer locked OR if left click is dragged
      if (!isLocked.current && e.buttons !== 1) return

      const movementX = e.movementX || 0
      const movementY = e.movementY || 0

      euler.current.setFromQuaternion(camera.quaternion)
      euler.current.y -= movementX * 0.0024
      euler.current.x -= movementY * 0.0024
      // Clamp vertical pitch to avoid flipping
      euler.current.x = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, euler.current.x))
      camera.quaternion.setFromEuler(euler.current)
    }

    const onPointerLockChange = () => {
      isLocked.current = document.pointerLockElement === domElement
    }

    const onClick = () => {
      const phase = useGameStore.getState().gamePhase
      if (phase === 'VICTORY' || phase === 'DEATH' || phase === 'DEATH_SEQUENCE') return
      if (gameStarted && !isPaused && !isInVR) {
        if (document.pointerLockElement !== domElement) {
          try {
            domElement.requestPointerLock?.()
          } catch {
            // ignore
          }
        }
        // If clicking while aiming at a door, toggle it
        if (focusedDoorId.current) {
          toggleDoor(focusedDoorId.current)
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('click', onClick)
    document.addEventListener('pointerlockchange', onPointerLockChange)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('click', onClick)
      document.removeEventListener('pointerlockchange', onPointerLockChange)
    }
  }, [camera, gl.domElement, gameStarted, isPaused, isInVR, toggleFlashlight, togglePause, toggleDoor])

  // Expose camera controls for testing and precise raycast alignment verification
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __CAMERA_CONTROLS__: unknown }).__CAMERA_CONTROLS__ = {
        lookAt: (x: number, y: number, z: number) => {
          camera.lookAt(x, y, z)
          euler.current.setFromQuaternion(camera.quaternion)
        },
        setPosition: (x: number, y: number, z: number) => {
          camera.position.set(x, y, z)
          if (rigidBodyRef.current) {
            rigidBodyRef.current.setTranslation({ x, y: y - 1.0, z }, true)
            rigidBodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true)
          }
          lastSyncedPos.current = [x, y, z]
        },
        getEuler: () => ({ x: euler.current.x, y: euler.current.y, z: euler.current.z }),
      }
    }
  }, [camera])

  // Authoritative single subscription: sync teleport & reset events from store without vertical displacement
  useEffect(() => {
    if (isInVR) return

    const unsub = useGameStore.subscribe((state) => {
      const rb = rigidBodyRef.current
      if (!rb) return

      const [tx, , tz] = state.playerPosition
      const cur = rb.translation()
      const distSq = (cur.x - tx) ** 2 + (cur.z - tz) ** 2

      // Only synchronize on external teleports / resets (distance > 0.5m)
      if (distSq > 0.25) {
        // Authoritative standing capsule center Y is always 0.85m (floor 0.0 + capsule half-height 0.85m)
        rb.setTranslation({ x: tx, y: 0.85, z: tz }, true)
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
        camera.position.set(tx, 1.85, tz)
        lastSyncedPos.current = [tx, 1.85, tz]
        activeRoomRef.current = state.activeRoom
      }
    })
    return () => unsub()
  }, [isInVR, camera])

  // Sync rotation on teleport / reset
  useEffect(() => {
    if (playerRotationY !== undefined) {
      euler.current.set(0, playerRotationY, 0, 'YXZ')
      camera.quaternion.setFromEuler(euler.current)
    }
  }, [playerRotationY, camera])

  // Movement physics frame loop
  useFrame((_, delta) => {
    if (isInVR || !rigidBodyRef.current || !gameStarted || isPaused || gamePhase === 'VICTORY' || gamePhase === 'DEATH' || gamePhase === 'DEATH_SEQUENCE') {
      if (rigidBodyRef.current && (gamePhase === 'VICTORY' || gamePhase === 'DEATH' || gamePhase === 'DEATH_SEQUENCE')) {
        rigidBodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true)
      }
      return
    }

    // Keep R3F pointer aligned with crosshair center when pointer is locked
    if (isLocked.current) {
      pointer.set(0, 0)
    }

    const pos = rigidBodyRef.current.translation()

    // Floor safety clamp: prevent falling through floor
    if (pos.y < 0.2) {
      rigidBodyRef.current.setTranslation({ x: pos.x, y: 0.85, z: pos.z }, true)
      rigidBodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true)
    }

    const moveSpeed =
      (keys.current['ShiftLeft'] || keys.current['ShiftRight'] ? 4.5 : 2.8) *
      Math.min(delta * 60, 2)

    camera.getWorldDirection(_forward)
    _forward.y = 0
    _forward.normalize()

    _right.crossVectors(_forward, _up).normalize()

    _moveDir.set(0, 0, 0)

    if (keys.current['KeyW'] || keys.current['w'] || keys.current['ArrowUp']) _moveDir.add(_forward)
    if (keys.current['KeyS'] || keys.current['s'] || keys.current['ArrowDown']) _moveDir.sub(_forward)
    if (keys.current['KeyD'] || keys.current['d'] || keys.current['ArrowRight']) _moveDir.add(_right)
    if (keys.current['KeyA'] || keys.current['a'] || keys.current['ArrowLeft']) _moveDir.sub(_right)

    const isMoving = _moveDir.lengthSq() > 0.001

    if (isMoving) {
      _moveDir.normalize().multiplyScalar(moveSpeed)

      // Footstep sound timing
      stepTimer.current += delta
      if (stepTimer.current > (keys.current['ShiftLeft'] || keys.current['ShiftRight'] ? 0.32 : 0.48)) {
        soundManager.playFootstep()
        stepTimer.current = 0
      }
    } else {
      stepTimer.current = 0
    }

    // Apply linear velocity in Rapier
    const currentVel = rigidBodyRef.current.linvel()
    rigidBodyRef.current.setLinvel(
      {
        x: isMoving ? _moveDir.x : currentVel.x * 0.7,
        y: currentVel.y,
        z: isMoving ? _moveDir.z : currentVel.z * 0.7,
      },
      true
    )

    // Update camera position to follow character capsule at eye height (1.85m standing height)
    camera.position.set(pos.x, pos.y + 1.0, pos.z)

    // Raycast check for doors in front of player
    let nearestDoorId: string | null = null
    let nearestDoorPrompt: string | null = null

    for (const [doorId, door] of Object.entries(doors)) {
      const dx = door.position[0] - pos.x
      const dz = door.position[2] - pos.z
      const dist = Math.hypot(dx, dz)
      // For door_vault, the console is positioned at x=6.55 (player at x=5.70, dist=2.18m).
      // Require player to be right at the vault portal aperture (dist < 1.4m) so console interactions are never eclipsed.
      const threshold = doorId === 'door_vault' ? 1.4 : 2.6
      if (dist < threshold) {
        _dirToDoor.set(dx, 0, dz).normalize()
        const dot = _forward.dot(_dirToDoor)
        if (dot > 0.6) {
          nearestDoorId = doorId
          nearestDoorPrompt = door.isLocked
            ? `Locked: ${door.name}`
            : `${door.isOpen ? 'Close' : 'Open'} ${door.name}`
          break
        }
      }
    }

    if (nearestDoorId !== focusedDoorId.current) {
      focusedDoorId.current = nearestDoorId
      if (nearestDoorPrompt) {
        setInteractionPrompt(nearestDoorPrompt)
      } else if (!nearestDoorId && focusedDoorId.current === null) {
        // Only clear if not over another interactive object
        setInteractionPrompt(null)
      }
    }

    // Update game store room tracking only when changed
    const room = getRoomAtPosition(pos.x, pos.z)
    if (room !== activeRoomRef.current) {
      activeRoomRef.current = room
      setActiveRoom(room)
    }

    // Throttle playerPosition store update to avoid 60Hz React re-renders
    const distSq =
      (pos.x - lastSyncedPos.current[0]) ** 2 + (pos.z - lastSyncedPos.current[2]) ** 2
    if (distSq > 0.04) {
      lastSyncedPos.current = [pos.x, pos.y + 1.0, pos.z]
      setPlayerPosition(lastSyncedPos.current)
    }
  })

  if (isInVR) return null

  return (
    <RigidBody
      ref={rigidBodyRef}
      position={[initialPosition[0], 0.85, initialPosition[2]]}
      type="dynamic"
      colliders={false}
      enabledRotations={[false, false, false]}
      linearDamping={8}
      mass={75}
    >
      {/* Player character collision capsule (0.35m radius, 1.0m height = 1.7m total height) */}
      <CapsuleCollider args={[0.5, 0.35]} position={[0, 0, 0]} />
    </RigidBody>
  )
}
