import { useState, useRef, useEffect, useCallback } from 'react'
import { useFrame } from '@react-three/fiber'
import { soundManager } from '../../audio/soundManager'
import { useGameStore } from '../../stores/gameStore'
import { VaultMechanism } from './bayesian/VaultMechanism'
import { VaultQuestionBoard } from './bayesian/VaultQuestionBoard'
import { VaultConsole } from './bayesian/VaultConsole'
import { BAYESIAN_CHALLENGE, evaluateBayesianAnswer } from './bayesian/BayesianData'
import { GoldenKeyReward } from './reward/GoldenKeyReward'

interface FinalVaultChallengeProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
}

export function FinalVaultChallenge({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: FinalVaultChallengeProps) {
  const submitAnswer = useGameStore((state) => state.submitAnswer)
  const isSolvedStore = useGameStore((state) => state.puzzlesSolved[4])
  const currentPuzzleIndex = useGameStore((state) => state.currentPuzzleIndex)
  const showNotification = useGameStore((state) => state.showNotification)

  const [inputBuffer, setInputBuffer] = useState('')
  const inputBufferRef = useRef('')
  const [statusMessage, setStatusMessage] = useState('ENTER PROBABILITY FRACTION (e.g. 1/12)')
  const statusMessageRef = useRef('ENTER PROBABILITY FRACTION (e.g. 1/12)')
  const [statusColor, setStatusColor] = useState('#94a3b8')
  const [hintIndex, setHintIndex] = useState<number | null>(null)
  const [localSolved, setLocalSolved] = useState(isSolvedStore)
  const isSolvedRef = useRef(isSolvedStore)

  // Cinematic Vault Opening Animation States
  const [isAnimatingUnlock, setIsAnimatingUnlock] = useState(false)
  const isAnimatingRef = useRef(false)
  const [unlockProgress, setUnlockProgress] = useState(isSolvedStore ? 1 : 0)
  const unlockProgressRef = useRef(isSolvedStore ? 1 : 0)
  const [doorOpenAngle, setDoorOpenAngle] = useState(isSolvedStore ? 1.42 : 0)
  const doorOpenAngleRef = useRef(isSolvedStore ? 1.42 : 0)
  const hasTriggeredCompletion = useRef(isSolvedStore)
  const animationTimer = useRef(0)
  const [showKeyReward, setShowKeyReward] = useState(false)
  const showKeyRewardRef = useRef(false)
  const hasTriggeredReward = useRef(false)

  const isLocked = currentPuzzleIndex < 4
  const isSolved = localSolved || isSolvedStore || isSolvedRef.current

  // Sync with store if already solved or if reset externally
  useEffect(() => {
    if (isSolvedStore && !localSolved) {
      isSolvedRef.current = true
      unlockProgressRef.current = 1
      doorOpenAngleRef.current = 1.42
      setLocalSolved(true)
      setUnlockProgress(1)
      setDoorOpenAngle(1.42)
      setStatusMessage('ACCESS GRANTED: BAYESIAN PARADOX RESOLVED [VAULT UNSEALED]')
      statusMessageRef.current = 'ACCESS GRANTED: BAYESIAN PARADOX RESOLVED [VAULT UNSEALED]'
      setStatusColor('#34d399')
    } else if (!isSolvedStore && (localSolved || isSolvedRef.current)) {
      isSolvedRef.current = false
      isAnimatingRef.current = false
      unlockProgressRef.current = 0
      doorOpenAngleRef.current = 0
      inputBufferRef.current = ''
      setLocalSolved(false)
      setInputBuffer('')
      setUnlockProgress(0)
      setDoorOpenAngle(0)
      setIsAnimatingUnlock(false)
      hasTriggeredCompletion.current = false
      hasTriggeredReward.current = false
      showKeyRewardRef.current = false
      setShowKeyReward(false)
      setHintIndex(null)
      animationTimer.current = 0
      setStatusMessage('ENTER PROBABILITY FRACTION (e.g. 1/12)')
      statusMessageRef.current = 'ENTER PROBABILITY FRACTION (e.g. 1/12)'
      setStatusColor('#94a3b8')
    }
  }, [isSolvedStore, localSolved])

  // Mathematical validation & submission
  const handleSubmitAnswer = useCallback(
    (val: string) => {
      if (!val || isSolved || isLocked || isAnimatingUnlock) return

      const clean = val.trim()
      const evaluation = evaluateBayesianAnswer(clean)

      if (evaluation.isValid && evaluation.isCorrect) {
        // Correct Answer!
        isSolvedRef.current = true
        isAnimatingRef.current = true
        setLocalSolved(true)
        setIsAnimatingUnlock(true)
        animationTimer.current = 0
        const msg = 'ACCESS GRANTED: BAYESIAN PARADOX RESOLVED [VAULT UNSEALED]'
        statusMessageRef.current = msg
        setStatusMessage(msg)
        setStatusColor('#34d399')

        if (!hasTriggeredReward.current) {
          hasTriggeredReward.current = true
          showKeyRewardRef.current = true
          setShowKeyReward(true)
        }

        // Forward to authoritative game store
        submitAnswer(clean)
      } else {
        // Incorrect Answer: PRESERVE input buffer so player can edit it!
        soundManager.playWrongAnswer()
        const msg = `INCORRECT: ${clean} — Check total alerts (108) vs danger (9)`
        statusMessageRef.current = msg
        setStatusMessage(msg)
        setStatusColor('#ef4444')
        showNotification(
          `INCORRECT: ${clean}. Favorable danger alerts = 9 out of 108 total alerts.`,
          'warning'
        )
      }
    },
    [isSolved, isLocked, isAnimatingUnlock, submitAnswer, showNotification]
  )

  // Keypad key input handler
  const handleKeyPress = useCallback(
    (char: string) => {
      if (isSolved || isLocked || isAnimatingUnlock) return

      if (char === 'CLEAR') {
        inputBufferRef.current = ''
        setInputBuffer('')
        const msg = 'BUFFER CLEARED'
        statusMessageRef.current = msg
        setStatusMessage(msg)
        setStatusColor('#94a3b8')
      } else if (char === 'BACKSPACE') {
        inputBufferRef.current = inputBufferRef.current.slice(0, -1)
        setInputBuffer(inputBufferRef.current)
        const msg = 'EDITING INPUT...'
        statusMessageRef.current = msg
        setStatusMessage(msg)
        setStatusColor('#94a3b8')
      } else if (char === 'SUBMIT') {
        handleSubmitAnswer(inputBufferRef.current)
      } else if (char === '/') {
        if (inputBufferRef.current.length === 0 || inputBufferRef.current.includes('/')) return
        inputBufferRef.current = inputBufferRef.current + '/'
        setInputBuffer(inputBufferRef.current)
      } else {
        // Digits 0-9
        if (inputBufferRef.current.length >= 8) return
        inputBufferRef.current = inputBufferRef.current + char
        setInputBuffer(inputBufferRef.current)
      }
    },
    [isSolved, isLocked, isAnimatingUnlock, handleSubmitAnswer]
  )

  // Hint cycle handler
  const handleRequestHint = useCallback(() => {
    if (isSolved || isLocked) return

    setHintIndex((prev) => {
      const next = prev === null ? 0 : (prev + 1) % BAYESIAN_CHALLENGE.hints.length
      const hintText = BAYESIAN_CHALLENGE.hints[next]
      const msg = `HINT ${next + 1}: ${hintText}`
      statusMessageRef.current = msg
      setStatusMessage(msg)
      setStatusColor('#fbbf24')
      showNotification(`Bayesian Clue: ${hintText}`, 'info')
      return next
    })
  }, [isSolved, isLocked, showNotification])

  // Vault Opening Animation Loop
  useFrame((_, delta) => {
    if (!isAnimatingUnlock) return

    animationTimer.current += delta
    const t = animationTimer.current

    // Phase 1 (0.0s to 1.2s): Tumbler rings spin, locking bolts retract
    if (t <= 1.2) {
      const p = Math.min(1, t / 1.2)
      unlockProgressRef.current = p
      setUnlockProgress(p)
      if (t < 0.05) {
        soundManager.playGearClick()
      }
      if (t >= 1.0 && t - delta < 1.0) {
        soundManager.playLeverClunk()
      }
    }

    // Phase 2 (1.2s to 2.8s): Heavy vault door swings open
    if (t > 1.2 && t <= 2.8) {
      unlockProgressRef.current = 1
      setUnlockProgress(1)
      const doorProgress = Math.min(1, (t - 1.2) / 1.6)
      // Smooth ease-out cubic
      const eased = 1 - Math.pow(1 - doorProgress, 3)
      const angle = eased * 1.42
      doorOpenAngleRef.current = angle
      setDoorOpenAngle(angle) // approx 82 degrees

      if (t - delta <= 1.2) {
        soundManager.playDoorCreak(true)
      }
    }

    // Phase 3 (2.8s+): Completion finished — Vault doors have completed their opening animation!
    if (t > 2.8 && !hasTriggeredCompletion.current) {
      hasTriggeredCompletion.current = true
      isAnimatingRef.current = false
      setIsAnimatingUnlock(false)
      doorOpenAngleRef.current = 1.42
      setDoorOpenAngle(1.42)
      unlockProgressRef.current = 1
      setUnlockProgress(1)

      // Unlock and open doors in gameStore
      const store = useGameStore.getState()
      store.unlockDoor('door_front')
      store.unlockDoor('door_vault')

      // Mark both door_vault and door_front as open and unlocked in store
      useGameStore.setState((state) => ({
        doors: {
          ...state.doors,
          door_vault: state.doors['door_vault']
            ? { ...state.doors['door_vault'], isOpen: true, isLocked: false }
            : state.doors['door_vault'],
          door_front: { ...state.doors['door_front'], isOpen: true, isLocked: false },
        },
      }))

      // Trigger the end-game victory sequence now that the vault doors have completely opened!
      store.triggerVictory()
    }
  })

  // Explicit Room 5 reset handler
  const handleResetRoom5 = useCallback(() => {
    isSolvedRef.current = false
    isAnimatingRef.current = false
    unlockProgressRef.current = 0
    doorOpenAngleRef.current = 0
    inputBufferRef.current = ''
    setInputBuffer('')
    const resetMsg = 'ENTER PROBABILITY FRACTION (e.g. 1/12)'
    statusMessageRef.current = resetMsg
    setStatusMessage(resetMsg)
    setStatusColor('#94a3b8')
    setHintIndex(null)
    setLocalSolved(false)
    setIsAnimatingUnlock(false)
    setUnlockProgress(0)
    setDoorOpenAngle(0)
    hasTriggeredCompletion.current = false
    hasTriggeredReward.current = false
    showKeyRewardRef.current = false
    setShowKeyReward(false)
    animationTimer.current = 0

    // Reset door states in store
    useGameStore.setState((state) => {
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
    showNotification('Room 5 challenge reset to initial locked state.', 'info')
  }, [showNotification])

  // Expose authoritative test & inspection interface
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __FINAL_VAULT__: unknown }).__FINAL_VAULT__ = {
        pressKey: handleKeyPress,
        submit: handleSubmitAnswer,
        requestHint: handleRequestHint,
        resetRoom: handleResetRoom5,
        getBuffer: () => inputBufferRef.current,
        getStatusMessage: () => statusMessageRef.current,
        isSolved: () => isSolvedRef.current || useGameStore.getState().puzzlesSolved[4],
        isAnimating: () => isAnimatingRef.current,
        getDoorOpenAngle: () => doorOpenAngleRef.current,
        getUnlockProgress: () => unlockProgressRef.current,
        isRewardActive: () => showKeyRewardRef.current,
        triggerReward: () => {
          if (!hasTriggeredReward.current) {
            hasTriggeredReward.current = true
            showKeyRewardRef.current = true
            setShowKeyReward(true)
          }
        },
      }
    }
  }, [
    handleKeyPress,
    handleSubmitAnswer,
    handleRequestHint,
    handleResetRoom5,
  ])

  const activeHintText = hintIndex !== null ? BAYESIAN_CHALLENGE.hints[hintIndex] : null

  return (
    <group position={position} rotation={rotation}>
      {/* 1. Large Circular Vault Feature mounted on East Wall */}
      <VaultMechanism
        position={[7.70, 1.75, -12.5]}
        rotation={[0, -Math.PI / 2, 0]}
        isUnlocked={isSolved}
        unlockProgress={unlockProgress}
        doorOpenAngle={doorOpenAngle}
      />

      {/* 2. Physical-Looking Vault Input Console in front of the Vault */}
      <VaultConsole
        position={[6.55, 0.95, -12.5]}
        rotation={[0, -Math.PI / 2, 0]}
        inputBuffer={inputBuffer}
        statusMessage={statusMessage}
        statusColor={statusColor}
        isSolved={isSolved}
        isLocked={isLocked}
        onKeyPress={handleKeyPress}
        onRequestHint={handleRequestHint}
      />

      {/* 3. Clearly Readable Physical World-Space Question Board */}
      <VaultQuestionBoard
        position={[7.70, 1.78, -10.25]}
        rotation={[0, -Math.PI / 2, 0]}
        isSolved={isSolved}
        activeHint={activeHintText}
      />

      {/* 4. Reusable Golden Key Reward Animation Component */}
      <GoldenKeyReward
        roomId="bedroom"
        active={showKeyReward}
        spawnPosition={[6.55, 1.25, -12.5]}
        targetPosition={[7.65, 1.75, -12.5]}
        durationScale={0.65}
        onUnlock={() => {
          // Key inserted into vault lock
        }}
        onComplete={() => {
          showKeyRewardRef.current = false
          setShowKeyReward(false)
        }}
      />
    </group>
  )
}
