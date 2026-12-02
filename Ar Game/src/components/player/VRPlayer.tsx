import { useEffect, useRef } from 'react'
import { Group, Vector3 } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { XROrigin, useXR, useXRControllerLocomotion } from '@react-three/xr'
import { useGameStore, getRoomAtPosition } from '../../stores/gameStore'

// Canonical safe center spawn inside THE PROBABILITY WORKSHOP — THE LEARNING LOBBY (Entrance Foyer)
// Foyer bounds: X [-5.0, +5.0], Z [6.0, 15.0].
// At [0, 0, 11.0] with rotation Y = 0 (-Z forward):
// - 5.0m clear central runner path North to Grand Corridor Double Door (Z = 6.0)
// - 3.75m clear South to Front Door (Z = 14.75)
// - 3.59m clear West & East to perimeter workstations
// - Directly faces THE PROBABILITY WORKSHOP welcome signboard, directional plaques, and Stations I & III.
const FOYER_VR_SPAWN_XZ: readonly [number, number] = [0, 11.0]

export function VRPlayer() {
  const originRef = useRef<Group>(null)
  const { gl } = useThree()
  const session = useXR((state) => state.session)

  const setInVR = useGameStore((state) => state.setInVR)
  const startGame = useGameStore((state) => state.startGame)
  const setActiveRoom = useGameStore((state) => state.setActiveRoom)
  const setPlayerPosition = useGameStore((state) => state.setPlayerPosition)

  const prevSessionRef = useRef<XRSession | undefined>(undefined)
  const lastSyncedRef = useRef<[number, number]>([FOYER_VR_SPAWN_XZ[0], FOYER_VR_SPAWN_XZ[1]])
  const activeRoomRef = useRef(useGameStore.getState().activeRoom)

  // 1. Place <XROrigin> inside the Entrance Foyer immediately on mount (before WebXR session begins)
  useEffect(() => {
    if (!originRef.current) return
    const state = useGameStore.getState()
    const [sx, , sz] = state.playerPosition
    originRef.current.position.set(sx, state.vrFloorOffset, sz)
    originRef.current.rotation.set(0, 0, 0)
    lastSyncedRef.current = [sx, sz]
    activeRoomRef.current = getRoomAtPosition(sx, sz)
  }, [])

  // 2. Handle WebXR session start/end transitions cleanly (supports BOTH in-page ENTER VR button
  //    AND Meta Quest Browser's native offerSession / sessiongranted entry).
  useEffect(() => {
    const prev = prevSessionRef.current
    prevSessionRef.current = session

    if (session && !prev) {
      const state = useGameStore.getState()
      // Ensure player starts cleanly inside THE PROBABILITY WORKSHOP (Foyer) if entering from start screen
      if (!state.gameStarted) {
        startGame(true)
      } else {
        setInVR(true)
      }

      const fresh = useGameStore.getState()
      const targetX = fresh.playerPosition[0]
      const targetZ = fresh.playerPosition[2]
      if (originRef.current) {
        originRef.current.position.set(targetX, fresh.vrFloorOffset, targetZ)
        originRef.current.rotation.set(0, 0, 0)
      }
      lastSyncedRef.current = [targetX, targetZ]
      activeRoomRef.current = getRoomAtPosition(targetX, targetZ)
      setActiveRoom(activeRoomRef.current)
    } else if (!session && prev) {
      // Only clear isInVR when an active XR session genuinely ends
      setInVR(false)
    }
  }, [session, setInVR, startGame, setActiveRoom])

  // 3. Subscribe imperatively to external teleports, resetToFoyer(), and vrFloorOffset changes
  //    (avoids passing reactive position prop to <XROrigin> which would snap thumbstick locomotion back)
  useEffect(() => {
    const unsub = useGameStore.subscribe((state) => {
      const origin = originRef.current
      if (!origin) return

      const [tx, , tz] = state.playerPosition
      const dx = tx - lastSyncedRef.current[0]
      const dz = tz - lastSyncedRef.current[1]

      // If store position differs from our last locomotion-synced position, apply teleport / reset immediately
      if (dx * dx + dz * dz > 0.0025) {
        origin.position.set(tx, state.vrFloorOffset, tz)
        lastSyncedRef.current = [tx, tz]
        const room = getRoomAtPosition(tx, tz)
        activeRoomRef.current = room
      } else if (Math.abs(origin.position.y - state.vrFloorOffset) > 0.001) {
        origin.position.y = state.vrFloorOffset
      }
    })
    return unsub
  }, [])

  // 4. Meta Quest controller locomotion: Left thumbstick smooth walk, Right thumbstick 45° snap turn
  const gamePhase = useGameStore((state) => state.gamePhase)
  const isLocomotionLocked = gamePhase === 'VICTORY' || gamePhase === 'DEATH' || gamePhase === 'DEATH_SEQUENCE'

  useXRControllerLocomotion(
    originRef,
    { speed: isLocomotionLocked ? 0 : 1.8 },
    { type: 'snap', degrees: isLocomotionLocked ? 0 : 45, deadZone: 0.5 },
    'left'
  )

  // 5. Track active room, clamp within mansion outer envelope, and sync locomotion back to store
  useFrame(() => {
    const origin = originRef.current
    if (!origin) return
    const isVRActive = Boolean(session) || useGameStore.getState().isInVR
    if (!isVRActive) return
    const currentPhase = useGameStore.getState().gamePhase
    if (currentPhase === 'VICTORY' || currentPhase === 'DEATH' || currentPhase === 'DEATH_SEQUENCE') return

    // Soft outer house boundary clamp so smooth thumbstick walking never exits the mansion
    if (origin.position.x < -12.7) origin.position.x = -12.7
    if (origin.position.x > 12.7) origin.position.x = 12.7
    if (origin.position.z < -16.6) origin.position.z = -16.6
    if (origin.position.z > 14.5) origin.position.z = 14.5

    const px = origin.position.x
    const pz = origin.position.z
    const room = getRoomAtPosition(px, pz)
    if (room !== activeRoomRef.current) {
      activeRoomRef.current = room
      setActiveRoom(room)
    }

    const dx = px - lastSyncedRef.current[0]
    const dz = pz - lastSyncedRef.current[1]
    if (dx * dx + dz * dz > 0.0225) {
      lastSyncedRef.current = [px, pz]
      setPlayerPosition([px, 1.85, pz])
    }
  })

  // 6. Expose diagnostic verification hook for automated XR spawn & teleport checks
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const worldPos = new Vector3()
      ;(window as unknown as { __VR_PLAYER__: unknown }).__VR_PLAYER__ = {
        getOriginPosition: () => {
          if (!originRef.current) return null
          originRef.current.getWorldPosition(worldPos)
          return [
            Number(worldPos.x.toFixed(3)),
            Number(worldPos.y.toFixed(3)),
            Number(worldPos.z.toFixed(3)),
          ]
        },
        getOriginRotationY: () => (originRef.current ? originRef.current.rotation.y : null),
        isXRCameraParentedToOrigin: () => {
          const xrCam = gl?.xr?.getCamera?.()
          return Boolean(xrCam && originRef.current && xrCam.parent === originRef.current)
        },
        getOriginRoom: () => {
          if (!originRef.current) return null
          return getRoomAtPosition(originRef.current.position.x, originRef.current.position.z)
        },
      }
    }
  }, [gl])

  // Render <XROrigin> without a reactive position prop so imperative teleports & locomotion never snap back
  return <XROrigin ref={originRef} name="vr-player-origin" />
}
