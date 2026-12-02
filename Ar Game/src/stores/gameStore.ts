import { create } from 'zustand'
import type { DoorState, RoomId, GamePhase, ChallengePhase, PuzzleDefinition, TutorialLessonId } from '../types/game'
import { soundManager } from '../audio/soundManager'
import { xrStore } from './xrStore'

export type { ChallengePhase }

export const ROOM_BOUNDS: Record<RoomId, { minX: number; maxX: number; minZ: number; maxZ: number; height: number; name: string }> = {
  foyer: { minX: -5.0, maxX: 5.0, minZ: 6.0, maxZ: 15.0, height: 3.8, name: 'Entrance Foyer' },
  corridor: { minX: -2.0, maxX: 2.0, minZ: -8.0, maxZ: 6.0, height: 3.2, name: 'Central Grand Corridor' },
  study: { minX: -13.0, maxX: -2.0, minZ: 0.0, maxZ: 6.0, height: 3.2, name: 'The Study & Library' },
  parlor: { minX: 2.0, maxX: 13.0, minZ: 0.0, maxZ: 6.0, height: 3.2, name: 'The Music Parlor' },
  dining: { minX: -13.0, maxX: -2.0, minZ: -8.0, maxZ: -1.0, height: 3.2, name: 'The Dining Hall' },
  lab: { minX: 2.0, maxX: 13.0, minZ: -8.0, maxZ: -1.0, height: 3.2, name: 'The Alchemist Laboratory' },
  bedroom: { minX: -8.0, maxX: 8.0, minZ: -17.0, maxZ: -8.0, height: 3.5, name: 'The Master Bedroom & Vault' },
}

export const PUZZLES: PuzzleDefinition[] = [
  {
    roomId: 'study',
    roomName: 'The Study & Library',
    roomIndex: 0,
    timeLimit: 90,
    question: 'A fair six-sided die is rolled. What is the probability that it lands on an even number?',
    instructions: 'Roll the physical dice on the study desk tray to observe trials. Select the theoretical probability of rolling an even number.',
    correctAnswer: '1/2',
    distractors: ['1/3', '2/3', '1/6'],
    workedExplanation: 'Sample Space S = {1, 2, 3, 4, 5, 6} (6 total outcomes).\nEven Outcomes E = {2, 4, 6} (3 favorable outcomes).\nP(Even) = |E| / |S| = 3 / 6 = 1 / 2 (50%).',
    hint: 'Count the favorable even faces (2, 4, 6) divided by total die faces (6).',
    unlockDoorId: 'door_parlor',
    consolePosition: [-5.6, 1.05, 3.5],
    consoleRotation: [0, Math.PI / 2, 0],
  },
  {
    roomId: 'parlor',
    roomName: 'The Music Parlor',
    roomIndex: 1,
    timeLimit: 80,
    question: 'What is the probability of drawing an Ace from a complete standard 52-card deck?',
    instructions: 'Draw and reveal cards from the 52-card deck on the parlor table to observe deck depletion. Calculate the probability of drawing an Ace.',
    correctAnswer: '1/13',
    distractors: ['1/4', '1/52', '4/13'],
    workedExplanation: 'Standard deck contains N = 52 cards.\nNumber of Aces = 4 (A♠, A♥, A♦, A♣).\nP(Ace) = 4 / 52 = 1 / 13 (≈ 7.69%).',
    hint: 'A full deck has 52 cards and 4 suits. How many Aces exist across all suits?',
    unlockDoorId: 'door_dining',
    consolePosition: [5.2, 1.05, 3.5],
    consoleRotation: [0, -Math.PI / 2, 0],
  },
  {
    roomId: 'dining',
    roomName: 'The Dining Hall',
    roomIndex: 2,
    timeLimit: 75,
    question: 'An urn contains 4 black balls and 3 white balls. Two balls are drawn without replacement. What is the probability that both are black?',
    instructions: 'Interact with the transparent urn on the dining table. Test draws with and without replacement to see how removing balls alters the sample space.',
    correctAnswer: '2/7',
    distractors: ['4/7', '16/49', '1/7'],
    workedExplanation: 'Total balls = 4 Black + 3 White = 7.\nDraw 1: P(1st Black) = 4 / 7.\nWithout replacement: 6 balls remain (3 Black, 3 White).\nDraw 2: P(2nd Black | 1st Black) = 3 / 6 = 1 / 2.\nP(Both Black) = (4/7) × (3/6) = 12 / 42 = 2 / 7 (≈ 28.57%).',
    hint: 'Draw 1 has probability 4/7. When one black ball is kept, 3 black balls remain out of 6 total balls.',
    unlockDoorId: 'door_lab',
    consolePosition: [-5.2, 1.05, -4.0],
    consoleRotation: [0, Math.PI / 2, 0],
  },
  {
    roomId: 'lab',
    roomName: 'The Alchemist Laboratory',
    roomIndex: 3,
    timeLimit: 70,
    question: 'A fair coin is tossed and a fair six-sided die is rolled. What is the probability of getting Heads and an Even number?',
    instructions: 'Spin the independent number wheels on the laboratory probability machine. Determine the joint probability of two independent events.',
    correctAnswer: '1/4',
    distractors: ['1/2', '1/8', '3/8'],
    workedExplanation: 'Coin toss and die roll are independent events: P(A ∩ B) = P(A) × P(B).\nCoin: P(Heads) = 1 / 2.\nDie: Even numbers = {2, 4, 6} → P(Even) = 3 / 6 = 1 / 2.\nP(Heads and Even) = (1/2) × (1/2) = 1 / 4 (25%).',
    hint: 'The coin and die do not influence each other. Multiply the individual probabilities together.',
    unlockDoorId: 'door_bedroom',
    consolePosition: [6.8, 1.05, -4.0],
    consoleRotation: [0, -Math.PI / 2, 0],
  },
  {
    roomId: 'bedroom',
    roomName: 'The Master Bedchamber & Vault',
    roomIndex: 4,
    timeLimit: 100,
    question: 'Out of 1,000 cases, 10 involve real danger. An alarm detects 9 of those 10 dangerous cases and falsely alerts in 99 of the 990 harmless cases. Given that the alarm alerts, what is the probability of real danger?',
    instructions: 'Input the Bayesian conditional probability on the vault keypad to deactivate the locks and escape.',
    correctAnswer: '1/12',
    distractors: ['9/10', '1/10', '9/100'],
    workedExplanation: "Bayes' Theorem / Conditional Probability:\nP(Danger | Alert) = P(Danger ∩ Alert) / P(Alert)\nTotal Alerts = True Alerts (9) + False Alerts (99) = 108 alerts.\nReal Danger Alerted = 9.\nP(Danger | Alert) = 9 / 108 = 1 / 12 (≈ 8.33%).",
    hint: 'Total alerts = 9 true + 99 false = 108. What fraction of those 108 alerts are actually dangerous?',
    unlockDoorId: 'door_front',
    consolePosition: [0, 1.05, -11.5],
    consoleRotation: [0, 0, 0],
  },
]

const getInitialDoors = (): Record<string, DoorState> => ({
  door_study: {
    id: 'door_study',
    name: 'The Study Door',
    fromRoom: 'corridor',
    toRoom: 'study',
    isOpen: false,
    isLocked: false, // Challenge 1 is ready!
    position: [-2.0, 1.2, 3.5],
    rotation: [0, Math.PI / 2, 0],
    hingeSide: 'left',
  },
  door_parlor: {
    id: 'door_parlor',
    name: 'The Parlor Door',
    fromRoom: 'corridor',
    toRoom: 'parlor',
    isOpen: false,
    isLocked: true,
    lockReason: 'Temporal ward: Solve Room 1 (The Study) first.',
    position: [2.0, 1.2, 3.5],
    rotation: [0, -Math.PI / 2, 0],
    hingeSide: 'right',
  },
  door_dining: {
    id: 'door_dining',
    name: 'The Dining Room Door',
    fromRoom: 'corridor',
    toRoom: 'dining',
    isOpen: false,
    isLocked: true,
    lockReason: 'Temporal ward: Solve Room 2 (The Parlor) first.',
    position: [-2.0, 1.2, -4.0],
    rotation: [0, Math.PI / 2, 0],
    hingeSide: 'left',
  },
  door_lab: {
    id: 'door_lab',
    name: 'The Laboratory Door',
    fromRoom: 'corridor',
    toRoom: 'lab',
    isOpen: false,
    isLocked: true,
    lockReason: 'Temporal ward: Solve Room 3 (The Dining Room) first.',
    position: [2.0, 1.2, -4.0],
    rotation: [0, -Math.PI / 2, 0],
    hingeSide: 'right',
  },
  door_bedroom: {
    id: 'door_bedroom',
    name: 'Master Bedroom Door',
    fromRoom: 'corridor',
    toRoom: 'bedroom',
    isOpen: false,
    isLocked: true,
    lockReason: 'Temporal ward: Solve Room 4 (The Laboratory) first.',
    position: [0.0, 1.2, -8.0],
    rotation: [0, 0, 0],
    hingeSide: 'left',
  },
  door_front: {
    id: 'door_front',
    name: 'Grand Entrance Door',
    fromRoom: 'foyer',
    toRoom: 'foyer',
    isOpen: false,
    isLocked: true,
    lockReason: 'The heavy chains and occult wards seal the exit from the outside.',
    position: [0.0, 1.4, 14.85],
    rotation: [0, Math.PI, 0],
    hingeSide: 'left',
  },
  door_vault: {
    id: 'door_vault',
    name: 'The Master Bedchamber Vault Door',
    fromRoom: 'bedroom',
    toRoom: 'bedroom',
    isOpen: false,
    isLocked: true,
    lockReason: 'Sealed by Bayesian conditional probability locks. Solve Room 5.',
    position: [7.70, 1.75, -12.5],
    rotation: [0, -Math.PI / 2, 0],
    hingeSide: 'right',
  },
})

interface Notification {
  id: string
  text: string
  type: 'info' | 'warning' | 'horror'
}

interface GameState {
  gamePhase: GamePhase
  gameStarted: boolean
  isPaused: boolean
  isInVR: boolean
  isVRSupported: boolean | null
  activeRoom: RoomId
  playerPosition: [number, number, number]
  playerRotationY: number
  flashlightOn: boolean
  interactionPrompt: string | null
  doors: Record<string, DoorState>
  notification: Notification | null
  audioVolume: number
  audioMuted: boolean

  // Tutorial State
  tutorialCompleted: boolean
  tutorialLesson: TutorialLessonId
  tutorialAudioMode: boolean
  setTutorialCompleted: (completed: boolean) => void
  setTutorialLesson: (lesson: TutorialLessonId) => void
  setTutorialAudioMode: (silent: boolean) => void

  // Spatial Occlusion & Double Door State
  isCorridorDoubleDoorOpen: boolean
  setCorridorDoubleDoorOpen: (open: boolean) => void

  // Global 10-Min / 1-Min Challenge Timer State
  challengeTimerStarted: boolean
  challengePhase: ChallengePhase
  challengeTimeRemaining: number
  isCorridorDoubleDoorPermanentlyLocked: boolean
  startGlobalChallengeTimer: () => void
  setChallengeTimeRemaining: (time: number) => void
  triggerFinalEscapePhase: () => void
  hasTriggeredRoom3Crying: boolean
  triggeredGhostMilestones: number[]

  // Escape-Room Puzzle State
  currentPuzzleIndex: number
  roomTimeRemaining: number
  puzzlesSolved: [boolean, boolean, boolean, boolean, boolean]
  challengeStarted: [boolean, boolean, boolean, boolean, boolean]
  penaltyActive: boolean
  totalEscapeTime: number

  // WebXR Physical Floor & Ergonomic Height Offset
  vrFloorOffset: number
  isSeatedMode: boolean
  setVrFloorOffset: (offset: number) => void
  toggleVrSeatedMode: () => void

  // Actions
  startGame: (vr?: boolean) => void
  togglePause: (forceState?: boolean) => void
  setInVR: (inVR: boolean) => void
  setVRSupported: (supported: boolean) => void
  toggleFlashlight: () => void
  setInteractionPrompt: (prompt: string | null) => void
  showNotification: (text: string, type?: 'info' | 'warning' | 'horror') => void
  clearNotification: () => void
  toggleDoor: (doorId: string) => boolean
  unlockDoor: (doorId: string) => void
  setPlayerPosition: (pos: [number, number, number], rotY?: number) => void
  setActiveRoom: (room: RoomId) => void
  resetToFoyer: () => void
  setAudioVolume: (volume: number) => void
  toggleAudioMute: () => void
  flashlightIntensity: 'normal' | 'high'
  setFlashlightIntensity: (intensity: 'normal' | 'high') => void
  fadeOpacity: number
  setFadeOpacity: (opacity: number) => void
  teleportWithFade: (destPos: [number, number, number], newRoom: RoomId) => void
  wristMenuOpen: boolean
  toggleWristMenu: () => void
  wristTab: 'OBJECTIVES' | 'TORCH' | 'AUDIO' | 'MAP' | 'SYSTEM'
  setWristTab: (tab: 'OBJECTIVES' | 'TORCH' | 'AUDIO' | 'MAP' | 'SYSTEM') => void
  activeHint: string | null
  showHint: () => void
  activateRoomChallenge: (roomIndex: number) => void

  // Puzzle Actions
  tickTimer: (delta: number) => void
  submitAnswer: (answer: string) => boolean
  triggerVictory: () => void
  triggerDeathSequence: () => void
  completeDeathSequence: () => void
  restartGame: () => void
  closeGame: () => Promise<void>
  resetRoom5: () => void
}

const PUZZLE_HINTS = [
  'Study Hint: Count favorable even faces (2, 4, 6) divided by total die faces (6).',
  'Parlor Hint: A full standard deck has 52 cards and 4 suits. Exactly 4 cards are Aces.',
  'Dining Hint: Draw 1 has probability 4/7. When one black ball is kept, 3 black remain out of 6 total balls.',
  'Lab Hint: The coin flip (1/2) and even die roll (3/6 = 1/2) are independent: multiply them.',
  'Bedroom Hint: Total alerts = 9 true + 99 false = 108. Favorable danger cases = 9 / 108.',
]

export const useGameStore = create<GameState>((set, get) => ({
  gamePhase: 'START',
  gameStarted: false,
  isPaused: false,
  isInVR: false,
  isVRSupported: null,
  vrFloorOffset: 0.2,
  isSeatedMode: false,
  activeRoom: 'foyer',
  playerPosition: [0, 1.85, 11],
  playerRotationY: 0,
  flashlightOn: true,
  flashlightIntensity: 'normal',
  setFlashlightIntensity: (intensity) => set({ flashlightIntensity: intensity }),
  fadeOpacity: 0,
  setFadeOpacity: (opacity) => set({ fadeOpacity: opacity }),
  teleportWithFade: (destPos, newRoom) => {
    set({ fadeOpacity: 1 })
    soundManager.playTeleport()
    setTimeout(() => {
      set({
        playerPosition: destPos,
      })
      get().setActiveRoom(newRoom)
      setTimeout(() => {
        set({ fadeOpacity: 0 })
      }, 150)
    }, 200)
  },
  wristMenuOpen: false,
  toggleWristMenu: () => set((state) => ({ wristMenuOpen: !state.wristMenuOpen })),
  wristTab: 'OBJECTIVES',
  setWristTab: (tab) => set({ wristTab: tab }),
  activeHint: null,
  showHint: () => {
    const idx = get().currentPuzzleIndex
    const hint = PUZZLE_HINTS[idx] || 'Listen carefully to the resonance of the room.'
    set({ activeHint: hint })
    get().showNotification(hint, 'info')
  },
  interactionPrompt: null,
  doors: getInitialDoors(),
  notification: null,
  audioVolume: 0.7,
  audioMuted: false,

  tutorialCompleted: false,
  tutorialLesson: 'sample_space',
  tutorialAudioMode: false,
  setTutorialCompleted: (completed) => set({ tutorialCompleted: completed }),
  setTutorialLesson: (lesson) => set({ tutorialLesson: lesson }),
  setTutorialAudioMode: (silent) => {
    set({ tutorialAudioMode: silent })
    soundManager.setTutorialMode(silent)
  },

  isCorridorDoubleDoorOpen: true,
  setCorridorDoubleDoorOpen: (open) => set({ isCorridorDoubleDoorOpen: open }),

  challengeTimerStarted: false,
  challengePhase: 'NOT_STARTED',
  challengeTimeRemaining: 600,
  isCorridorDoubleDoorPermanentlyLocked: false,
  hasTriggeredRoom3Crying: false,
  triggeredGhostMilestones: [],
  startGlobalChallengeTimer: () => {
    if (get().challengeTimerStarted) return
    soundManager.resetGhostMilestones()
    set({
      challengeTimerStarted: true,
      challengePhase: 'ROOM_CHALLENGE',
      challengeTimeRemaining: 600,
      isCorridorDoubleDoorOpen: true,
      isCorridorDoubleDoorPermanentlyLocked: false,
      triggeredGhostMilestones: [],
    })
    get().showNotification(
      'CHALLENGE ENGAGED: 10:00 remaining! Resolve the chambers.',
      'info'
    )
  },
  setChallengeTimeRemaining: (time) => set({ challengeTimeRemaining: time }),
  triggerFinalEscapePhase: () => {
    const nextMilestones = get().triggeredGhostMilestones.includes(5)
      ? get().triggeredGhostMilestones
      : [...get().triggeredGhostMilestones, 5]
    set({
      challengePhase: 'FINAL_ESCAPE',
      challengeTimeRemaining: 60,
      triggeredGhostMilestones: nextMilestones,
    })
    try {
      soundManager.playGhostMilestone(5)
      soundManager.startFinalEscapeHorrorAudio()
    } catch (e) {
      console.warn('Audio fallback error:', e)
    }
    get().showNotification(
      'TIME EXPIRED! The mansion destabilizes! FINAL ESCAPE: 1 MINUTE!',
      'horror'
    )
  },
  triggerDeathSequence: () => {
    const { gamePhase } = get()
    if (gamePhase === 'VICTORY' || gamePhase === 'DEATH' || gamePhase === 'DEATH_SEQUENCE') return
    set({
      challengePhase: 'DEATH_SEQUENCE',
      gamePhase: 'DEATH_SEQUENCE',
      challengeTimeRemaining: 0,
    })
    try {
      soundManager.triggerJumpScareScream()
    } catch (e) {
      console.warn('Audio fallback error:', e)
    }
    get().showNotification(
      'TIME EXPIRED. THE ENTITY HAS APPEARED!',
      'horror'
    )
  },
  completeDeathSequence: () => {
    const { gamePhase } = get()
    if (gamePhase === 'VICTORY') return
    set({
      challengePhase: 'COMPLETED',
      gamePhase: 'DEATH',
    })
  },

  currentPuzzleIndex: 0,
  roomTimeRemaining: PUZZLES[0].timeLimit,
  puzzlesSolved: [false, false, false, false, false],
  challengeStarted: [false, false, false, false, false],
  penaltyActive: false,
  totalEscapeTime: 0,

  startGame: (vr = false) => {
    const isTutorial = !get().tutorialCompleted
    soundManager.setTutorialMode(isTutorial)
    soundManager.setRoomAmbience('foyer')
    soundManager.stopMansionAmbience()
    soundManager.resetGhostMilestones()
    try {
      soundManager.stopHorrorAudio()
      soundManager.resetGhostMilestones()
    } catch {}
    set({
      gamePhase: 'PLAYING',
      gameStarted: true,
      isPaused: false,
      isInVR: vr,
      currentPuzzleIndex: 0,
      roomTimeRemaining: PUZZLES[0].timeLimit,
      puzzlesSolved: [false, false, false, false, false],
      challengeStarted: [false, false, false, false, false],
      doors: getInitialDoors(),
      playerPosition: [0, 1.85, 11],
      playerRotationY: 0,
      activeRoom: 'foyer',
      fadeOpacity: 0,
      wristMenuOpen: true,
      wristTab: 'OBJECTIVES',
      activeHint: null,
      totalEscapeTime: 0,
      tutorialCompleted: false,
      tutorialLesson: 'sample_space',
      tutorialAudioMode: isTutorial,
      challengeTimerStarted: false,
      challengePhase: 'NOT_STARTED',
      challengeTimeRemaining: 600,
      isCorridorDoubleDoorPermanentlyLocked: false,
      isCorridorDoubleDoorOpen: true,
      hasTriggeredRoom3Crying: false,
      triggeredGhostMilestones: [],
    })
    soundManager.setRoomAmbience('foyer')
    soundManager.stopMansionAmbience()
    get().showNotification(
      'TEMPORAL LOCK ENGAGED! Investigate each chamber and resolve the quantum paradoxes. Enter Room 1: The Study.',
      'horror'
    )
  },

  togglePause: (forceState) => {
    set((state) => ({
      isPaused: forceState !== undefined ? forceState : !state.isPaused,
    }))
  },

  setInVR: (inVR) => set({ isInVR: inVR }),
  setVRSupported: (supported) => set({ isVRSupported: supported }),
  setVrFloorOffset: (offset) => set({ vrFloorOffset: offset }),
  toggleVrSeatedMode: () =>
    set((state) => {
      const nextSeated = !state.isSeatedMode
      return {
        isSeatedMode: nextSeated,
        vrFloorOffset: nextSeated ? 0.65 : 0.2,
      }
    }),

  toggleFlashlight: () => set((state) => ({ flashlightOn: !state.flashlightOn })),

  setInteractionPrompt: (prompt) => set({ interactionPrompt: prompt }),

  showNotification: (text, type = 'info') => {
    const id = Date.now().toString()
    set({ notification: { id, text, type } })
    setTimeout(() => {
      const current = get().notification
      if (current?.id === id) {
        set({ notification: null })
      }
    }, 4200)
  },

  clearNotification: () => set({ notification: null }),

  toggleDoor: (doorId) => {
    const door = get().doors[doorId]
    if (!door) return false

    if (door.isLocked) {
      soundManager.playLockedThud()
      get().showNotification(door.lockReason || 'The door is sealed shut.', 'warning')
      return false
    }

    const nextState = !door.isOpen
    set((state) => ({
      doors: {
        ...state.doors,
        [doorId]: {
          ...door,
          isOpen: nextState,
        },
      },
    }))
    get().showNotification(nextState ? `Opened ${door.name}` : `Closed ${door.name}`, 'info')
    return true
  },

  unlockDoor: (doorId) => {
    set((state) => {
      const door = state.doors[doorId]
      if (!door) return state
      return {
        doors: {
          ...state.doors,
          [doorId]: {
            ...door,
            isLocked: false,
            lockReason: undefined,
          },
        },
      }
    })
  },

  setPlayerPosition: (pos, rotY) => {
    set((state) => ({
      playerPosition: pos,
      playerRotationY: rotY !== undefined ? rotY : state.playerRotationY,
    }))
  },

  setActiveRoom: (room) => {
    set({ activeRoom: room })

    if (room !== 'foyer' && get().tutorialAudioMode) {
      get().setTutorialAudioMode(false)
    } else if (room === 'foyer' && !get().tutorialCompleted && !get().tutorialAudioMode) {
      get().setTutorialAudioMode(true)
    }

    soundManager.setRoomAmbience(room)
    if (room === 'foyer') {
      soundManager.stopMansionAmbience()
    }

    // Auto-start global challenge timer if player enters any challenge room directly
    if (
      ['study', 'parlor', 'dining', 'lab', 'bedroom'].includes(room) &&
      !get().challengeTimerStarted
    ) {
      get().startGlobalChallengeTimer()
    }

    // Room 3 Female Crying: First time entering Room 3 (Dining Hall) after completing Room 1 & Room 2
    if (
      room === 'dining' &&
      get().puzzlesSolved[0] &&
      get().puzzlesSolved[1] &&
      !get().hasTriggeredRoom3Crying
    ) {
      set({ hasTriggeredRoom3Crying: true })
      try {
        soundManager.playRoom3FemaleCrying()
      } catch (e) {
        console.warn('Audio playRoom3FemaleCrying error:', e)
      }
    }

    const { currentPuzzleIndex, challengeStarted } = get()
    const targetRoom = PUZZLES[currentPuzzleIndex]?.roomId
    if (room === targetRoom && !challengeStarted[currentPuzzleIndex]) {
      get().activateRoomChallenge(currentPuzzleIndex)
    }
  },

  activateRoomChallenge: (roomIndex) => {
    const { challengeStarted, currentPuzzleIndex } = get()
    if (challengeStarted[roomIndex] || roomIndex !== currentPuzzleIndex) return

    const updated = [...challengeStarted] as [boolean, boolean, boolean, boolean, boolean]
    updated[roomIndex] = true
    const puzzle = PUZZLES[roomIndex]
    set({
      challengeStarted: updated,
      gamePhase: 'PLAYING',
    })
    try {
      soundManager.playDoorCreak(false)
    } catch {
      // ignore
    }
    get().showNotification(
      `CHAMBER UNSEALED: ${puzzle.roomName.toUpperCase()}`,
      'info'
    )
  },

  resetToFoyer: () => {
    soundManager.setRoomAmbience('foyer')
    soundManager.stopMansionAmbience()
    soundManager.resetGhostMilestones()
    set({
      playerPosition: [0, 1.85, 11],
      playerRotationY: 0,
      activeRoom: 'foyer',
      isPaused: false,
      isCorridorDoubleDoorOpen: true,
      isCorridorDoubleDoorPermanentlyLocked: false,
      challengeTimerStarted: false,
      challengePhase: 'NOT_STARTED',
      challengeTimeRemaining: 600,
      triggeredGhostMilestones: [],
    })
    get().showNotification('Returned to the Entrance Foyer.', 'info')
  },

  setAudioVolume: (volume) => set({ audioVolume: Math.max(0, Math.min(1, volume)) }),
  toggleAudioMute: () => set((state) => ({ audioMuted: !state.audioMuted })),

  // Escape-Room Gameplay Actions (Untimed exploration: tracks total escape time without deadlines or expiry)
  tickTimer: (delta) => {
    const {
      gamePhase,
      isPaused,
      totalEscapeTime,
      challengeTimerStarted,
      challengePhase,
      challengeTimeRemaining,
      puzzlesSolved,
      triggeredGhostMilestones,
    } = get()
    if (gamePhase !== 'PLAYING' || isPaused) return

    let nextTimeRemaining = challengeTimeRemaining
    let nextPhase = challengePhase
    let nextGamePhase: GamePhase = gamePhase
    let nextTriggeredMilestones = triggeredGhostMilestones

    if (challengeTimerStarted) {
      if (challengePhase === 'ROOM_CHALLENGE') {
        nextTimeRemaining = Math.max(0, challengeTimeRemaining - delta)

        // 5 Escalating Female Ghost Scream Milestones:
        // Event 1: 02:00 elapsed (08:00 / 480s remaining) - Distant, faint ghost wail
        // Event 2: 04:00 elapsed (06:00 / 360s remaining) - Unsettling ghost manifestation
        // Event 3: 06:00 elapsed (04:00 / 240s remaining) - Stronger female wail and howl
        // Event 4: 08:00 elapsed (02:00 / 120s remaining) - Agonized female ghost scream
        const ghostMilestones: { time: number; eventIndex: 1 | 2 | 3 | 4 }[] = [
          { time: 480, eventIndex: 1 },
          { time: 360, eventIndex: 2 },
          { time: 240, eventIndex: 3 },
          { time: 120, eventIndex: 4 },
        ]

        for (const m of ghostMilestones) {
          if (
            challengeTimeRemaining >= m.time &&
            nextTimeRemaining < m.time &&
            !triggeredGhostMilestones.includes(m.eventIndex)
          ) {
            nextTriggeredMilestones = [...nextTriggeredMilestones, m.eventIndex]
            try {
              soundManager.playGhostMilestone(m.eventIndex)
            } catch (e) {
              console.warn(`Audio playGhostMilestone(${m.eventIndex}) error:`, e)
            }
          }
        }

        if (nextTimeRemaining <= 0) {
          if (puzzlesSolved.every(Boolean)) {
            get().triggerVictory()
            return
          } else {
            get().triggerFinalEscapePhase()
            return
          }
        }
      } else if (challengePhase === 'FINAL_ESCAPE') {
        nextTimeRemaining = Math.max(0, challengeTimeRemaining - delta)
        try {
          soundManager.updateFinalEscapeAudio(nextTimeRemaining)
        } catch {}
        if (nextTimeRemaining <= 0) {
          get().triggerDeathSequence()
          return
        }
      }
    }

    if (get().challengePhase !== challengePhase || get().gamePhase !== gamePhase) {
      return
    }

    set({
      totalEscapeTime: totalEscapeTime + delta,
      challengeTimeRemaining: nextTimeRemaining,
      challengePhase: nextPhase,
      gamePhase: nextGamePhase,
      triggeredGhostMilestones: nextTriggeredMilestones,
    })
  },

  submitAnswer: (answer) => {
    const { currentPuzzleIndex, puzzlesSolved, gamePhase } = get()
    if (gamePhase !== 'PLAYING') return false

    const puzzle = PUZZLES[currentPuzzleIndex]
    if (!puzzle) return false

    const clean = answer.trim()
    let isCorrect = clean === puzzle.correctAnswer

    // For Room 5 (puzzle index 4), mathematically equivalent fractions are accepted (e.g. 9/108 == 1/12)
    if (!isCorrect && currentPuzzleIndex === 4) {
      const fracMatch = clean.match(/^(\d+)\s*\/\s*(\d+)$/)
      if (fracMatch) {
        const num = parseInt(fracMatch[1], 10)
        const den = parseInt(fracMatch[2], 10)
        if (den !== 0) {
          isCorrect = Math.abs(num / den - 1 / 12) < 0.001
        }
      }
    }

    if (isCorrect) {
      // Correct answer!
      soundManager.playCorrectUnlock()
      const newSolved = [...puzzlesSolved] as [boolean, boolean, boolean, boolean, boolean]
      newSolved[currentPuzzleIndex] = true

      // Unlock next door
      const unlockDoorId = puzzle.unlockDoorId
      get().unlockDoor(unlockDoorId)

      if (currentPuzzleIndex === 4) {
        // Solved final puzzle (Bedroom)
        // Record puzzle solved and unlock exit door warded state.
        // Keep gamePhase as 'PLAYING' while final key flies and vault opening animation completes!
        get().unlockDoor('door_front')
        set({
          puzzlesSolved: newSolved,
        })
        get().showNotification(
          'CORRECT! BAYESIAN PARADOX RESOLVED. The final Golden Key manifests before the vault.',
          'info'
        )
        return true
      } else {
        const nextIndex = currentPuzzleIndex + 1
        const nextPuzzle = PUZZLES[nextIndex]
        set({
          puzzlesSolved: newSolved,
          currentPuzzleIndex: nextIndex,
          roomTimeRemaining: nextPuzzle.timeLimit,
          gamePhase: 'ROOM_CLEARED',
        })
        get().showNotification(
          `CORRECT! ${puzzle.roomName} cleared! Door to ${nextPuzzle.roomName} unlocked.`,
          'info'
        )

        // Resume playing after 2 seconds
        setTimeout(() => {
          if (get().gamePhase === 'ROOM_CLEARED') {
            set({ gamePhase: 'PLAYING' })
          }
        }, 2200)
        return true
      }
    } else {
      soundManager.playWrongAnswer()
      get().showNotification('INCORRECT PROBABILITY! Re-evaluate the sample space.', 'warning')
      return false
    }
  },

  triggerVictory: () => {
    const { gamePhase, puzzlesSolved } = get()
    if (gamePhase === 'VICTORY' || gamePhase === 'DEATH') return
    // Ensure all 5 puzzles are solved
    if (!puzzlesSolved.every(Boolean)) return

    try {
      soundManager.stopHorrorAudio()
      soundManager.resetGhostMilestones()
    } catch {}

    get().unlockDoor('door_vault')
    get().unlockDoor('door_front')

    set((state) => ({
      gamePhase: 'VICTORY',
      challengePhase: 'COMPLETED',
      doors: {
        ...state.doors,
        door_vault: state.doors['door_vault']
          ? { ...state.doors['door_vault'], isOpen: true, isLocked: false }
          : state.doors['door_vault'],
        door_front: { ...state.doors['door_front'], isOpen: true, isLocked: false },
      },
    }))

    get().showNotification(
      'VICTORY: THE HOUSE HAS BEEN CONQUERED! Every mystery has an answer.',
      'info'
    )
  },

  closeGame: async () => {
    try {
      const session = xrStore.getState().session
      if (session) {
        await session.end()
      }
    } catch (e) {
      console.warn('Error ending WebXR session:', e)
    }

    soundManager.setTutorialMode(true)
    soundManager.setRoomAmbience('foyer')
    soundManager.stopMansionAmbience()
    try {
      soundManager.stopHorrorAudio()
      soundManager.resetGhostMilestones()
    } catch {}
    set({
      gamePhase: 'START',
      gameStarted: false,
      isPaused: false,
      isInVR: false,
      currentPuzzleIndex: 0,
      roomTimeRemaining: PUZZLES[0].timeLimit,
      puzzlesSolved: [false, false, false, false, false],
      challengeStarted: [false, false, false, false, false],
      doors: getInitialDoors(),
      playerPosition: [0, 1.85, 11],
      playerRotationY: 0,
      activeRoom: 'foyer',
      penaltyActive: false,
      totalEscapeTime: 0,
      tutorialCompleted: false,
      tutorialLesson: 'sample_space',
      tutorialAudioMode: true,
      challengeTimerStarted: false,
      challengePhase: 'NOT_STARTED',
      challengeTimeRemaining: 600,
      isCorridorDoubleDoorPermanentlyLocked: false,
      isCorridorDoubleDoorOpen: true,
      hasTriggeredRoom3Crying: false,
      triggeredGhostMilestones: [],
      fadeOpacity: 0,
      wristMenuOpen: false,
      notification: null,
      interactionPrompt: null,
    })
  },

  resetRoom5: () => {
    set((state) => {
      const newSolved = [...state.puzzlesSolved] as [boolean, boolean, boolean, boolean, boolean]
      newSolved[4] = false
      return {
        puzzlesSolved: newSolved,
        currentPuzzleIndex: 4,
        gamePhase: 'PLAYING',
        doors: {
          ...state.doors,
          door_vault: state.doors['door_vault']
            ? { ...state.doors['door_vault'], isOpen: false, isLocked: true }
            : state.doors['door_vault'],
          door_front: { ...state.doors['door_front'], isOpen: false, isLocked: true },
        },
      }
    })
    get().showNotification('Room 5 challenge reset to initial locked state.', 'info')
  },

  restartGame: () => {
    soundManager.setTutorialMode(true)
    soundManager.setRoomAmbience('foyer')
    soundManager.stopMansionAmbience()
    try {
      soundManager.stopHorrorAudio()
      soundManager.resetGhostMilestones()
    } catch {}
    set({
      gamePhase: 'PLAYING',
      gameStarted: true,
      isPaused: false,
      currentPuzzleIndex: 0,
      roomTimeRemaining: PUZZLES[0].timeLimit,
      puzzlesSolved: [false, false, false, false, false],
      challengeStarted: [false, false, false, false, false],
      doors: getInitialDoors(),
      playerPosition: [0, 1.85, 11],
      playerRotationY: 0,
      activeRoom: 'foyer',
      penaltyActive: false,
      totalEscapeTime: 0,
      tutorialCompleted: false,
      tutorialLesson: 'sample_space',
      tutorialAudioMode: true,
      challengeTimerStarted: false,
      challengePhase: 'NOT_STARTED',
      challengeTimeRemaining: 600,
      isCorridorDoubleDoorPermanentlyLocked: false,
      isCorridorDoubleDoorOpen: true,
      hasTriggeredRoom3Crying: false,
      triggeredGhostMilestones: [],
      fadeOpacity: 0,
      wristMenuOpen: false,
      notification: null,
      interactionPrompt: null,
    })
    get().showNotification('RUN RESTARTED: Solve Room 1 (The Study).', 'info')
  },
}))

export function getRoomAtPosition(x: number, z: number): RoomId {
  // Any position at or south of doorway threshold (z >= 4.8) is inside Entrance Foyer
  if (z >= 4.8) {
    return 'foyer'
  }
  for (const [roomId, bounds] of Object.entries(ROOM_BOUNDS) as [RoomId, (typeof ROOM_BOUNDS)[RoomId]][]) {
    if (roomId === 'foyer') continue
    if (x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ) {
      return roomId
    }
  }
  return 'corridor'
}

if (typeof window !== 'undefined') {
  ;(window as unknown as { __GAME_STORE__: unknown }).__GAME_STORE__ = useGameStore
}
