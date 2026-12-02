export type RoomId = 'foyer' | 'corridor' | 'study' | 'parlor' | 'dining' | 'lab' | 'bedroom'

export type GamePhase = 'START' | 'PLAYING' | 'ROOM_CLEARED' | 'DEATH_SEQUENCE' | 'DEATH' | 'VICTORY'

export type ChallengePhase = 'NOT_STARTED' | 'ROOM_CHALLENGE' | 'FINAL_ESCAPE' | 'DEATH_SEQUENCE' | 'COMPLETED'

export type TutorialLessonId =
  | 'fundamentals'
  | 'dice'
  | 'cards'
  | 'replacement'
  | 'independent'
  | 'bayesian'
  | 'mastery_check'
  | 'sample_space'
  | 'favorable_events'
  | 'theoretical_probability'

export interface DoorState {
  id: string
  name: string
  fromRoom: RoomId
  toRoom: RoomId
  isOpen: boolean
  isLocked: boolean
  lockReason?: string
  position: [number, number, number]
  rotation: [number, number, number]
  hingeSide: 'left' | 'right'
}

export interface PlayerPosition {
  x: number
  y: number
  z: number
  rotationY: number
}

export interface RoomBounds {
  id: RoomId
  name: string
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  height: number
  floorColor?: string
}

export interface PuzzleChoice {
  text: string
  isCorrect: boolean
}

export interface PuzzleDefinition {
  roomId: RoomId
  roomName: string
  roomIndex: number
  timeLimit: number
  question: string
  instructions: string
  correctAnswer: string
  distractors: string[]
  workedExplanation: string
  hint: string
  unlockDoorId: string
  consolePosition: [number, number, number]
  consoleRotation: [number, number, number]
}
