import { Vector3 } from 'three'
import type { RoomId } from '../types/game'
import { ROOM_BOUNDS, useGameStore, getRoomAtPosition } from '../stores/gameStore'
import { soundManager } from '../audio/soundManager'

export const ROOM_DOOR_MAP: Record<RoomId, string | null> = {
  foyer: null,
  corridor: null,
  study: 'door_study',
  parlor: 'door_parlor',
  dining: 'door_dining',
  lab: 'door_lab',
  bedroom: 'door_bedroom',
}

export function isRoomAccessible(
  roomId: RoomId,
  state?: { doors: Record<string, { isLocked?: boolean }> }
): boolean {
  if (roomId === 'foyer' || roomId === 'corridor') return true
  const s = state || useGameStore.getState()
  const doorId = ROOM_DOOR_MAP[roomId]
  if (!doorId) return true
  const door = s.doors?.[doorId]
  if (!door) return true
  return !door.isLocked
}

export function validateTeleportDestination(
  targetPos: Vector3,
  onValid: (pos: Vector3, newRoom: RoomId) => void
): boolean {
  const state = useGameStore.getState()
  if (state.gamePhase === 'DEATH_SEQUENCE' || state.gamePhase === 'DEATH' || state.gamePhase === 'VICTORY') {
    return false
  }
  const currentRoom = getRoomAtPosition(state.playerPosition[0], state.playerPosition[2])
  const targetRoom = getRoomAtPosition(targetPos.x, targetPos.z)
  const bounds = ROOM_BOUNDS[targetRoom]

  // Enforce outer house boundaries
  if (
    targetPos.x < -13.5 ||
    targetPos.x > 13.5 ||
    targetPos.z < -17.5 ||
    targetPos.z > 15.5
  ) {
    soundManager.playLockedThud()
    state.showNotification('Cannot teleport outside the house.', 'warning')
    return false
  }

  // Never allow teleporting into a locked/inaccessible chamber
  if (!isRoomAccessible(targetRoom, state)) {
    soundManager.playLockedThud()
    const doorId = ROOM_DOOR_MAP[targetRoom]
    const doorName = doorId ? state.doors[doorId]?.name ?? bounds.name : bounds.name
    state.showNotification(
      `${doorName} is locked. Solve the active chamber puzzles to advance.`,
      'warning'
    )
    return false
  }

  // Same room teleport is valid within accessible room
  if (currentRoom === targetRoom) {
    onValid(targetPos, targetRoom)
    return true
  }

  // Open archway between foyer and corridor is always freely traversable in both directions
  if (
    (currentRoom === 'foyer' && targetRoom === 'corridor') ||
    (currentRoom === 'corridor' && targetRoom === 'foyer')
  ) {
    onValid(targetPos, targetRoom)
    return true
  }

  // Check connecting door between current room and target room
  const connectingDoor = Object.values(state.doors).find(
    (d) =>
      (d.fromRoom === currentRoom && d.toRoom === targetRoom) ||
      (d.fromRoom === targetRoom && d.toRoom === currentRoom)
  )

  if (!connectingDoor) {
    // Non-adjacent room (would require passing through solid interior walls)
    soundManager.playLockedThud()
    state.showNotification('Cannot teleport through solid mansion walls.', 'warning')
    return false
  }

  if (connectingDoor.isLocked) {
    soundManager.playLockedThud()
    state.showNotification(
      `${connectingDoor.name} is sealed shut. Solve the active puzzle first.`,
      'warning'
    )
    return false
  }

  if (!connectingDoor.isOpen) {
    soundManager.playLockedThud()
    state.showNotification(
      `The door to ${bounds.name} is closed. You must open it first.`,
      'warning'
    )
    return false
  }

  // Door is open and path is valid
  onValid(targetPos, targetRoom)
  return true
}

