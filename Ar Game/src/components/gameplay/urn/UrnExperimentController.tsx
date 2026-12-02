import { useState, useCallback, useEffect, useRef } from 'react'
import { UrnQuestionBoard } from './UrnQuestionBoard'
import { UrnExperimentStation } from './UrnExperimentStation'
import {
  INITIAL_URN_BALLS,
  URN_ROUNDS,
  type ProbabilityBallInfo,
} from './UrnData'
import { soundManager } from '../../../audio/soundManager'
import { useGameStore } from '../../../stores/gameStore'
import { GoldenKeyReward } from '../reward/GoldenKeyReward'

export function UrnExperimentController() {
  const activeRoom = useGameStore((state) => state.activeRoom)
  const challengeStarted = useGameStore((state) => state.challengeStarted[2])
  const activateRoomChallenge = useGameStore((state) => state.activateRoomChallenge)
  const unlockDoor = useGameStore((state) => state.unlockDoor)
  const showNotification = useGameStore((state) => state.showNotification)
  const puzzlesSolved = useGameStore((state) => state.puzzlesSolved[2])

  const [currentRound, setCurrentRound] = useState(0)
  const [ballsInUrn, setBallsInUrn] = useState<ProbabilityBallInfo[]>(INITIAL_URN_BALLS)
  const [drawnBalls, setDrawnBalls] = useState<(ProbabilityBallInfo | null)[]>([null, null])
  const [withReplacement, setWithReplacement] = useState(false)
  const [isDrawing, setIsDrawing] = useState(false)
  const [animatingBall, setAnimatingBall] = useState<ProbabilityBallInfo | null>(null)
  const [animatingReturn, setAnimatingReturn] = useState(false)

  const [selectedLetter, setSelectedLetter] = useState<string | null>(null)
  const [feedbackState, setFeedbackState] = useState<'idle' | 'evaluating' | 'correct' | 'incorrect'>('idle')
  const [showExplanation, setShowExplanation] = useState(false)
  const [showKeyReward, setShowKeyReward] = useState(false)
  const showKeyRewardRef = useRef(false)
  const hasTriggeredReward = useRef(false)

  const isChamberCleared = puzzlesSolved

  // Auto-activate Room 3 challenge when player enters Dining Hall
  useEffect(() => {
    if (activeRoom === 'dining' && !challengeStarted) {
      activateRoomChallenge(2)
    }
  }, [activeRoom, challengeStarted, activateRoomChallenge])

  // Reset Room 3 state when puzzlesSolved[2] becomes false (e.g. on game restart)
  useEffect(() => {
    if (!puzzlesSolved) {
      setCurrentRound(0)
      setSelectedLetter(null)
      setFeedbackState('idle')
      setShowExplanation(false)
      setBallsInUrn(INITIAL_URN_BALLS)
      setDrawnBalls([null, null])
      setWithReplacement(false)
      setAnimatingBall(null)
      setIsDrawing(false)
      setShowKeyReward(false)
      showKeyRewardRef.current = false
      hasTriggeredReward.current = false
    }
  }, [puzzlesSolved])

  // Sync default replacement mode when round changes
  useEffect(() => {
    const roundData = URN_ROUNDS[Math.min(currentRound, 3)]
    setWithReplacement(roundData.requiredMode === 'with_replacement')
  }, [currentRound])

  // Reset urn to full 7-ball population
  const handleResetUrn = useCallback(() => {
    soundManager.playUrnClink()
    setBallsInUrn(INITIAL_URN_BALLS)
    setDrawnBalls([null, null])
    setAnimatingBall(null)
    setIsDrawing(false)
    showNotification('The Urn is restored to 4 Black and 3 White balls.', 'info')
  }, [showNotification])

  // Toggle sampling mode
  const handleToggleMode = useCallback(() => {
    soundManager.playGearClick()
    setWithReplacement((prev) => !prev)
    // Clear previous draw history when mode toggles
    setBallsInUrn(INITIAL_URN_BALLS)
    setDrawnBalls([null, null])
    setAnimatingBall(null)
    setIsDrawing(false)
  }, [])

  // Draw one ball from available balls in urn
  const handleDrawBall = useCallback(() => {
    if (isDrawing || ballsInUrn.length === 0) return

    setIsDrawing(true)
    setAnimatingReturn(false)
    soundManager.playUrnClink()

    // Determine target tray slot:
    // If slot 0 is empty, place in slot 0. If slot 0 full and slot 1 empty, place in slot 1.
    // If both slots already full, clear and start new trial at slot 0.
    const slotIdx = drawnBalls[0] === null ? 0 : drawnBalls[1] === null ? 1 : 0
    if (slotIdx === 0 && drawnBalls[0] !== null) {
      setDrawnBalls([null, null])
    }

    // Pick uniform random ball from available balls in urn
    const randomIndex = Math.floor(Math.random() * ballsInUrn.length)
    const drawn = ballsInUrn[randomIndex]

    setAnimatingBall(drawn)

    // Complete flight into tray after flight duration (0.85s)
    setTimeout(() => {
      setDrawnBalls((prev) => {
        const next = [...prev]
        next[slotIdx] = drawn
        return next
      })

      showNotification(
        `Observed Draw ${slotIdx + 1}: [${drawn.color.toUpperCase()} BALL]`,
        'info'
      )

      if (withReplacement) {
        // In WITH REPLACEMENT mode: ball returns to urn after display
        setTimeout(() => {
          setAnimatingReturn(true)
          soundManager.playUrnClink()

          setTimeout(() => {
            setIsDrawing(false)
            setAnimatingBall(null)
            setAnimatingReturn(false)
          }, 850)
        }, 1200)
      } else {
        // In WITHOUT REPLACEMENT mode: remove from urn population
        setBallsInUrn((prev) => prev.filter((b) => b.id !== drawn.id))
        setIsDrawing(false)
        setAnimatingBall(null)
      }
    }, 850)
  }, [isDrawing, ballsInUrn, drawnBalls, withReplacement, showNotification])

  // Answer validation on the wall question board
  const handleSelectAnswer = useCallback(
    (letter: string, _value: string) => {
      if (feedbackState !== 'idle' || isChamberCleared || showKeyReward) return

      setSelectedLetter(letter)
      setFeedbackState('evaluating')

      const roundData = URN_ROUNDS[Math.min(currentRound, 3)]
      const choice = roundData.choices.find((c) => c.letter === letter)
      const isCorrect = choice?.isCorrect ?? false

      if (isCorrect) {
        soundManager.playCorrectUnlock()
        setFeedbackState('correct')
        setShowExplanation(true)

        showNotification(
          `CORRECT! Round ${currentRound + 1} Cleared. Mathematical Verification Confirmed.`,
          'info'
        )

        setTimeout(() => {
          setFeedbackState('idle')
          setSelectedLetter(null)
          setShowExplanation(false)

          if (currentRound < 3) {
            const nextRound = currentRound + 1
            setCurrentRound(nextRound)
            setBallsInUrn(INITIAL_URN_BALLS)
            setDrawnBalls([null, null])
          } else {
            // Final challenge cleared! Trigger Golden Key reward animation
            if (!hasTriggeredReward.current) {
              hasTriggeredReward.current = true
              showKeyRewardRef.current = true
              setShowKeyReward(true)
            }
          }
        }, 2200)
      } else {
        soundManager.playWrongAnswer()
        setFeedbackState('incorrect')

        showNotification('INCORRECT PROBABILITY! Re-evaluate the urn sample space.', 'warning')

        setTimeout(() => {
          setFeedbackState('idle')
          setSelectedLetter(null)
        }, 1800)
      }
    },
    [
      feedbackState,
      isChamberCleared,
      showKeyReward,
      currentRound,
      showNotification,
    ]
  )

  // Expose controller for CDP tests and inspection
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __URN_CONTROLLER__: unknown }).__URN_CONTROLLER__ = {
        drawBall: handleDrawBall,
        toggleMode: handleToggleMode,
        resetUrn: handleResetUrn,
        selectAnswer: handleSelectAnswer,
        getCurrentRound: () => currentRound,
        getBallsInUrn: () => ballsInUrn,
        getDrawnBalls: () => drawnBalls,
        getWithReplacement: () => withReplacement,
        isChamberCleared: () => isChamberCleared,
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
    handleDrawBall,
    handleToggleMode,
    handleResetUrn,
    handleSelectAnswer,
    currentRound,
    ballsInUrn,
    drawnBalls,
    withReplacement,
    isChamberCleared,
  ])

  const currentQuestionData = URN_ROUNDS[Math.min(currentRound, 3)]

  return (
    <group>
      {/* 1. Permanent Wall-Mounted Question Board on West Wall (X = -12.70, facing East towards player) */}
      <UrnQuestionBoard
        position={[-12.70, 1.65, -4.50]}
        rotation={[0, Math.PI / 2, 0]}
        currentRound={currentRound}
        questionData={currentQuestionData}
        selectedLetter={selectedLetter}
        feedbackState={feedbackState}
        showExplanation={showExplanation}
        onSelectAnswer={handleSelectAnswer}
        isChamberCleared={isChamberCleared}
      />

      {/* 2. Interactive Urn Experiment Station mounted on Dining Banquet Table (X = -7.50, Y = 0.75, Z = -4.50) */}
      <UrnExperimentStation
        position={[-7.50, 0.75, -4.50]}
        rotation={[0, Math.PI / 2, 0]}
        ballsInUrn={ballsInUrn}
        drawnBalls={drawnBalls}
        withReplacement={withReplacement}
        isDrawing={isDrawing}
        animatingBall={animatingBall}
        animatingReturn={animatingReturn}
        currentRoundData={currentQuestionData}
        onDrawBall={handleDrawBall}
        onToggleMode={handleToggleMode}
        onResetUrn={handleResetUrn}
      />

      {/* 3. Reusable Golden Key Reward Animation Component */}
      <GoldenKeyReward
        roomId="dining"
        active={showKeyReward}
        spawnPosition={[-7.50, 1.20, -4.50]}
        targetPosition={[1.9, 1.2, -4.0]}
        onUnlock={() => {
          unlockDoor('door_lab')
          const store = useGameStore.getState()
          const newSolved = [...store.puzzlesSolved] as [boolean, boolean, boolean, boolean, boolean]
          newSolved[2] = true
          useGameStore.setState({
            puzzlesSolved: newSolved,
            currentPuzzleIndex: Math.max(store.currentPuzzleIndex, 3),
          })
          showNotification(
            'THE URN EXPERIMENT IS CONCLUDED! DOOR TO THE ALCHEMIST LABORATORY UNSEALED!',
            'horror'
          )
        }}
        onComplete={() => {
          showKeyRewardRef.current = false
          setShowKeyReward(false)
        }}
      />
    </group>
  )
}
