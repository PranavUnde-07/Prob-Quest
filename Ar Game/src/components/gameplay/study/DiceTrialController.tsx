import { useState, useRef, useEffect, useCallback } from 'react'
import { StudyDiceTable } from './StudyDiceTable'
import { StudyQuestionBoard, type QuestionData } from './StudyQuestionBoard'
import type { PhysicalDieHandle } from './PhysicalDie'
import { useGameStore } from '../../../stores/gameStore'
import { soundManager } from '../../../audio/soundManager'
import { GoldenKeyReward } from '../reward/GoldenKeyReward'

const ROUNDS_DATA: QuestionData[] = [
  // Round 1 — The First Omen
  {
    roundTitle: 'ROUND 1: THE FIRST OMEN',
    questionText: 'A fair six-sided die is rolled. What is the probability of obtaining an even number?',
    correctLetter: 'C',
    choices: [
      { letter: 'A', value: '1/6' },
      { letter: 'B', value: '1/3' },
      { letter: 'C', value: '1/2' },
      { letter: 'D', value: '2/3' },
    ],
    explanation: 'Sample Space S = {1, 2, 3, 4, 5, 6} (|S| = 6).\nEven Outcomes E = {2, 4, 6} (|E| = 3).\nP(Even) = |E| / |S| = 3 / 6 = 1 / 2 (50%).',
  },
  // Round 2 — Beyond Four
  {
    roundTitle: 'ROUND 2: BEYOND FOUR',
    questionText: 'A fair six-sided die is rolled. What is the probability of obtaining a number greater than 4?',
    correctLetter: 'B',
    choices: [
      { letter: 'A', value: '1/6' },
      { letter: 'B', value: '1/3' },
      { letter: 'C', value: '1/2' },
      { letter: 'D', value: '2/3' },
    ],
    explanation: 'Numbers strictly greater than 4: E = {5, 6} (|E| = 2).\nTotal outcomes |S| = 6.\nP(X > 4) = |E| / |S| = 2 / 6 = 1 / 3 (≈ 33.3%).',
  },
  // Round 3 — The Parity Trap
  {
    roundTitle: 'ROUND 3: THE PARITY TRAP',
    questionText: 'A fair six-sided die is rolled. What is the probability of obtaining an odd number OR a 6?',
    correctLetter: 'C',
    choices: [
      { letter: 'A', value: '1/6' },
      { letter: 'B', value: '1/2' },
      { letter: 'C', value: '2/3' },
      { letter: 'D', value: '5/6' },
    ],
    explanation: 'Odd outcomes: {1, 3, 5}. Face 6: {6}.\nUnion: E = {1, 3, 5, 6} (|E| = 4 favorable outcomes).\nP(Odd ∪ {6}) = |E| / |S| = 4 / 6 = 2 / 3 (≈ 66.7%).',
  },
]

export function DiceTrialController() {
  const dieRef = useRef<PhysicalDieHandle>(null)

  // Game store connections
  const activeRoom = useGameStore((state) => state.activeRoom)
  const challengeStarted = useGameStore((state) => state.challengeStarted[0])
  const puzzlesSolved = useGameStore((state) => state.puzzlesSolved[0])
  const activateRoomChallenge = useGameStore((state) => state.activateRoomChallenge)
  const submitAnswer = useGameStore((state) => state.submitAnswer)
  const showNotification = useGameStore((state) => state.showNotification)

  const [currentRound, setCurrentRound] = useState(0)
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null)
  const [feedbackState, setFeedbackState] = useState<'idle' | 'correct' | 'incorrect'>('idle')
  const [showExplanation, setShowExplanation] = useState(false)
  const [lastRollValue, setLastRollValue] = useState<number | null>(null)
  const [experimentalRolls, setExperimentalRolls] = useState<number[]>([])
  const [showKeyReward, setShowKeyReward] = useState(false)
  const showKeyRewardRef = useRef(false)
  const hasTriggeredReward = useRef(false)

  const isChamberCleared = puzzlesSolved

  // Auto-activate Room 1 challenge when player enters Study
  useEffect(() => {
    if (activeRoom === 'study' && !challengeStarted) {
      activateRoomChallenge(0)
    }
  }, [activeRoom, challengeStarted, activateRoomChallenge])

  // Reset Room 1 state when puzzlesSolved[0] becomes false (e.g. on game restart)
  useEffect(() => {
    if (!puzzlesSolved) {
      setCurrentRound(0)
      setSelectedLetter(null)
      setFeedbackState('idle')
      setShowExplanation(false)
      setLastRollValue(null)
      setExperimentalRolls([])
      setShowKeyReward(false)
      showKeyRewardRef.current = false
      hasTriggeredReward.current = false
    }
  }, [puzzlesSolved])

  // Handle die roll completion
  const handleRollComplete = useCallback((value: number) => {
    setLastRollValue(value)

    // In Experimental Mode (Round 3)
    setCurrentRound((round) => {
      if (round === 3) {
        setExperimentalRolls((prev) => {
          if (prev.length >= 10) return prev
          const next = [...prev, value]

          if (next.length === 10) {
            // 10th roll complete! Trigger Golden Key reward sequence
            if (!hasTriggeredReward.current) {
              hasTriggeredReward.current = true
              showKeyRewardRef.current = true
              setTimeout(() => {
                setShowKeyReward(true)
              }, 400)
            }
          } else {
            showNotification(
              `Observed Roll #${next.length}: [${value}] (${value % 2 === 0 ? 'EVEN' : 'ODD'})`,
              'info'
            )
          }
          return next
        })
      }
      return round
    })
  }, [showNotification])

  // Programmatic and VR trigger for rolling die
  const handleTriggerRoll = useCallback(() => {
    if (showKeyReward || isChamberCleared) return
    dieRef.current?.roll()
  }, [showKeyReward, isChamberCleared])

  // Handle answer plaque selection
  const handleSelectAnswer = (letter: string, _value: string) => {
    if (feedbackState !== 'idle' || isChamberCleared || showKeyReward || currentRound >= 3) return

    const roundData = ROUNDS_DATA[currentRound]
    if (!roundData) return

    setSelectedLetter(letter)
    const isCorrect = letter === roundData.correctLetter

    if (isCorrect) {
      soundManager.playCorrectUnlock()
      setFeedbackState('correct')
      setShowExplanation(true)

      showNotification(`CORRECT! Round ${currentRound + 1} Cleared.`, 'info')

      setTimeout(() => {
        setFeedbackState('idle')
        setSelectedLetter(null)
        setShowExplanation(false)

        if (currentRound < 2) {
          setCurrentRound((prev) => prev + 1)
        } else {
          // Advance to 10-roll empirical trial
          setCurrentRound(3)
          showNotification(
            'FINAL STAGE UNLOCKED: Cast the die 10 times to complete the empirical trial.',
            'warning'
          )
        }
      }, 2600)
    } else {
      soundManager.playWrongAnswer()
      setFeedbackState('incorrect')

      showNotification('INCORRECT SELECTION! Re-evaluate the sample space.', 'warning')

      setTimeout(() => {
        setFeedbackState('idle')
        setSelectedLetter(null)
      }, 1500)
    }
  }

  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __DICE_CONTROLLER__: unknown }).__DICE_CONTROLLER__ = {
        roll: handleTriggerRoll,
        selectAnswer: handleSelectAnswer,
        getCurrentRound: () => currentRound,
        getExperimentalRolls: () => experimentalRolls,
        getLastRollValue: () => lastRollValue,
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
  }, [handleTriggerRoll, handleSelectAnswer, currentRound, experimentalRolls, lastRollValue])

  const currentQuestionData = ROUNDS_DATA[Math.min(currentRound, 2)]

  return (
    <group>
      {/* 1. Permanent Wall-Mounted Question Board on West Wall (facing approach from East door) */}
      <StudyQuestionBoard
        position={[-12.70, 1.65, 3.5]}
        rotation={[0, Math.PI / 2, 0]}
        currentRound={currentRound}
        questionData={currentQuestionData}
        selectedLetter={selectedLetter}
        feedbackState={feedbackState}
        showExplanation={showExplanation}
        onSelectAnswer={handleSelectAnswer}
        experimentalRolls={experimentalRolls}
        isChamberCleared={isChamberCleared}
      />

      {/* 2. In Front of Wall: Centrally Aligned Blackened Mahogany Dice Table */}
      <StudyDiceTable
        ref={dieRef}
        position={[-8.8, 0, 3.5]}
        rotation={[0, 0, 0]}
        onRollComplete={handleRollComplete}
        lastRollValue={lastRollValue}
      />

      {/* 3. Reusable Golden Key Reward Animation Component */}
      <GoldenKeyReward
        roomId="study"
        active={showKeyReward}
        spawnPosition={[-8.8, 1.20, 3.5]}
        targetPosition={[1.9, 1.2, 3.5]}
        onUnlock={() => {
          submitAnswer('1/2')
          showNotification(
            'THE EMPIRICAL TRIAL IS CONCLUDED! PARLOR DOOR UNSEALED!',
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
