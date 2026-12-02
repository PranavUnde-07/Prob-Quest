import { useState, useCallback, useEffect, useRef } from 'react'
import { soundManager } from '../../../audio/soundManager'
import { useGameStore } from '../../../stores/gameStore'
import { LAB_STAGES } from './LabData'
import { LabQuestionBoard } from './LabQuestionBoard'
import { AlchemistMachine } from './AlchemistMachine'
import { GoldenKeyReward } from '../reward/GoldenKeyReward'

export function LabMachineController() {
  const unlockDoor = useGameStore((state) => state.unlockDoor)
  const showNotification = useGameStore((state) => state.showNotification)
  const puzzlesSolved = useGameStore((state) => state.puzzlesSolved[3])

  const [currentStageIdx, setCurrentStageIdx] = useState(0)
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null)
  const [feedbackState, setFeedbackState] = useState<'idle' | 'evaluating' | 'correct' | 'incorrect'>('idle')
  const [showExplanation, setShowExplanation] = useState(false)
  const [isChamberCleared, setIsChamberCleared] = useState(false)
  const [isMachineCalibrated, setIsMachineCalibrated] = useState(false)
  const [showKeyReward, setShowKeyReward] = useState(false)
  const showKeyRewardRef = useRef(false)
  const hasTriggeredReward = useRef(false)

  // Machine state
  const [coinResult, setCoinResult] = useState<'HEADS' | 'TAILS' | null>('HEADS')
  const [dieResult, setDieResult] = useState<number | null>(4)
  const [isSpinning, setIsSpinning] = useState(false)
  const [totalTrials, setTotalTrials] = useState(1)
  const [favorableCount, setFavorableCount] = useState(1)

  const currentStage = LAB_STAGES[currentStageIdx]

  // Answer selection handler
  const handleSelectAnswer = useCallback(
    (letter: string, _value: string) => {
      if (feedbackState !== 'idle' || isChamberCleared) return

      setSelectedLetter(letter)
      setFeedbackState('evaluating')
      soundManager.playButtonClick()

      const option = currentStage.options.find((o) => o.letter === letter)
      const isCorrect = option?.isCorrect ?? false

      if (isCorrect) {
        soundManager.playCorrectUnlock()
        setFeedbackState('correct')
        setShowExplanation(true)

        // Stage 4 Calibration handling
        if (currentStage.isCalibration) {
          setIsMachineCalibrated(true)
          showNotification(
            'CALIBRATION ACCEPTED: THEORETICAL P = 1/4! PULL THE LEVER TO COMPLETE THE EXPERIMENT.',
            'info'
          )
          // For calibration stage, keep explanation visible and await lever pull
          setTimeout(() => {
            setFeedbackState('idle')
          }, 1500)
          return
        }

        // Stages 1..3: advance after showing mathematical proof
        setTimeout(() => {
          setFeedbackState('idle')
          setSelectedLetter(null)
          setShowExplanation(false)

          if (currentStageIdx < LAB_STAGES.length - 1) {
            setCurrentStageIdx((prev) => prev + 1)
          }
        }, 3200)
      } else {
        soundManager.playWrongAnswer()
        setFeedbackState('incorrect')
        showNotification('INCORRECT PROBABILITY! Re-evaluate the independent sample space.', 'warning')

        setTimeout(() => {
          setFeedbackState('idle')
          setSelectedLetter(null)
        }, 1600)
      }
    },
    [currentStage, currentStageIdx, feedbackState, isChamberCleared, showNotification]
  )

  // Lever pull handler (can be pulled anytime to test wheels, or to execute Stage 4 calibration)
  const handlePullLever = useCallback(() => {
    if (isSpinning) return

    setIsSpinning(true)

    // Generate fair independent outcomes
    const nextCoin: 'HEADS' | 'TAILS' = Math.random() < 0.5 ? 'HEADS' : 'TAILS'
    const nextDie: number = Math.floor(Math.random() * 6) + 1

    setCoinResult(nextCoin)
    setDieResult(nextDie)
    setTotalTrials((prev) => prev + 1)

    if (nextCoin === 'HEADS' && nextDie % 2 === 0) {
      setFavorableCount((prev) => prev + 1)
    }
  }, [isSpinning])

  // Called when both wheels finish settling their spin animations
  const handleSpinCompleted = useCallback(() => {
    setIsSpinning(false)

    // If machine was calibrated in Stage 4, complete the chamber with Golden Key reward!
    if (isMachineCalibrated && !isChamberCleared) {
      if (!hasTriggeredReward.current) {
        hasTriggeredReward.current = true
        showKeyRewardRef.current = true
        setShowKeyReward(true)
      }
    }
  }, [isMachineCalibrated, isChamberCleared])

  // Reset Room 4 state when puzzlesSolved[3] becomes false (e.g. on game restart)
  useEffect(() => {
    if (!puzzlesSolved) {
      setCurrentStageIdx(0)
      setSelectedLetter(null)
      setFeedbackState('idle')
      setShowExplanation(false)
      setIsChamberCleared(false)
      setIsMachineCalibrated(false)
      setIsSpinning(false)
      setShowKeyReward(false)
      showKeyRewardRef.current = false
      hasTriggeredReward.current = false
    }
  }, [puzzlesSolved])

  // Expose controller for automated verification tests
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __LAB_CONTROLLER__: unknown }).__LAB_CONTROLLER__ = {
        pullLever: handlePullLever,
        selectAnswer: handleSelectAnswer,
        getCurrentStage: () => currentStageIdx,
        getCoinResult: () => coinResult,
        getDieResult: () => dieResult,
        isSpinning: () => isSpinning,
        isCalibrated: () => isMachineCalibrated,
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
    handlePullLever,
    handleSelectAnswer,
    currentStageIdx,
    coinResult,
    dieResult,
    isSpinning,
    isMachineCalibrated,
    isChamberCleared,
  ])

  return (
    <group>
      {/* 1. Wall-Mounted Alchemical Question Board against East Wall behind Workbench */}
      <LabQuestionBoard
        position={[12.72, 1.70, -4.5]}
        rotation={[0, -Math.PI / 2, 0]}
        stageData={currentStage}
        selectedLetter={selectedLetter}
        feedbackState={feedbackState}
        showExplanation={showExplanation}
        onSelectAnswer={handleSelectAnswer}
        isChamberCleared={isChamberCleared}
        isMachineCalibrated={isMachineCalibrated}
      />

      {/* 2. Interactive Tabletop Probability Machine on Slate Workbench (Shifted to side to clear Question Board) */}
      <AlchemistMachine
        position={[12.15, 0.75, -2.1]}
        rotation={[0, -Math.PI / 2, 0]}
        coinResult={coinResult}
        dieResult={dieResult}
        isSpinning={isSpinning}
        isCalibrated={isMachineCalibrated}
        totalTrials={totalTrials}
        favorableCount={favorableCount}
        onPullLever={handlePullLever}
        onSpinCompleted={handleSpinCompleted}
      />

      {/* 3. Reusable Golden Key Reward Animation Component */}
      <GoldenKeyReward
        roomId="lab"
        active={showKeyReward}
        spawnPosition={[12.15, 1.15, -2.1]}
        targetPosition={[0.0, 1.2, -7.9]}
        waypoint={[2.0, 1.45, -4.0]}
        onUnlock={() => {
          setIsChamberCleared(true)
          unlockDoor('door_bedroom')
          const store = useGameStore.getState()
          const newSolved = [...store.puzzlesSolved] as [boolean, boolean, boolean, boolean, boolean]
          newSolved[3] = true
          useGameStore.setState({
            puzzlesSolved: newSolved,
            currentPuzzleIndex: Math.max(store.currentPuzzleIndex, 4),
          })
          showNotification(
            'THE PROBABILITY MACHINE HAS SETTLED! THE MASTER BEDROOM IS UNLOCKED!',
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
