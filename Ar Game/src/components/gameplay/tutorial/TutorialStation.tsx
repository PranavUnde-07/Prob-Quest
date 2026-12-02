import { useState, useCallback, useEffect, useRef } from 'react'
import { TutorialBoard } from './TutorialBoard'
import {
  useTutorialApparatusState,
  CardStationApparatus,
  UrnStationApparatus,
  CoinDiceStationApparatus,
  BayesianStationApparatus,
} from './TutorialApparatus'
import { WorkshopStationTable } from './WorkshopStationTable'
import { useDiceExperimentState } from './diceExperimentState'
import { DiceExperimentTabletop, DiceExperimentBoard } from './DiceExperimentStation'
import {
  TUTORIAL_LESSONS,
  MASTERY_QUESTIONS,
  type ChoiceOption,
} from './TutorialData'
import { useGameStore } from '../../../stores/gameStore'
import type { TutorialLessonId } from '../../../types/game'

interface WorkshopStationLayout {
  id: string
  roman: string
  title: string
  lessons: number[]
  tablePosition: [number, number, number]
  tableRotation: [number, number, number]
  tableWidth: number
  tableDepth: number
  boardDockPosition: [number, number, number]
  boardDockRotation: [number, number, number]
}

export const FOYER_WORKSHOP_LAYOUT: WorkshopStationLayout[] = [
  {
    id: 'dice',
    roman: 'I',
    title: 'Dice Experiment Station',
    lessons: [0, 1],
    tablePosition: [-3.3, 0, 7.05],
    tableRotation: [0, 0, 0],
    tableWidth: 1.8,
    tableDepth: 0.72,
    boardDockPosition: [-3.3, 1.65, 6.29],
    boardDockRotation: [0, 0, 0],
  },
  {
    id: 'card',
    roman: 'II',
    title: 'Card Experiment Station',
    lessons: [2],
    tablePosition: [-3.95, 0, 12.4],
    tableRotation: [0, Math.PI / 2, 0],
    tableWidth: 1.6,
    tableDepth: 0.72,
    boardDockPosition: [-4.71, 1.65, 12.4],
    boardDockRotation: [0, Math.PI / 2, 0],
  },
  {
    id: 'urn',
    roman: 'III',
    title: 'Urn Experiment Station',
    lessons: [3],
    tablePosition: [3.3, 0, 7.05],
    tableRotation: [0, 0, 0],
    tableWidth: 1.8,
    tableDepth: 0.72,
    boardDockPosition: [3.3, 1.65, 6.29],
    boardDockRotation: [0, 0, 0],
  },
  {
    id: 'coin_dice',
    roman: 'IV',
    title: 'Coin & Dice Station',
    lessons: [4],
    tablePosition: [3.95, 0, 9.75],
    tableRotation: [0, -Math.PI / 2, 0],
    tableWidth: 1.7,
    tableDepth: 0.72,
    boardDockPosition: [4.71, 1.65, 9.75],
    boardDockRotation: [0, -Math.PI / 2, 0],
  },
  {
    id: 'bayesian',
    roman: 'V',
    title: 'Bayesian Investigation Desk',
    lessons: [5, 6],
    tablePosition: [3.2, 0, 13.95],
    tableRotation: [0, Math.PI, 0],
    tableWidth: 1.8,
    tableDepth: 0.72,
    boardDockPosition: [3.2, 1.65, 14.71],
    boardDockRotation: [0, Math.PI, 0],
  },
]

function getStationIndexForTab(tab: number): number {
  if (tab <= 1) return 0 // Station 1: Dice (Lessons 1 & 2)
  if (tab === 2) return 1 // Station 2: Cards (Lesson 3)
  if (tab === 3) return 2 // Station 3: Urn (Lesson 4)
  if (tab === 4) return 3 // Station 4: Coin & Dice (Lesson 5)
  return 4 // Station 5: Bayesian & Mastery (Lesson 6 & Mastery)
}

export function TutorialStation() {
  const setTutorialCompleted = useGameStore((state) => state.setTutorialCompleted)
  const setTutorialLesson = useGameStore((state) => state.setTutorialLesson)
  const showNotification = useGameStore((state) => state.showNotification)
  const tutorialCompleted = useGameStore((state) => state.tutorialCompleted)

  // Shared apparatus controller for Stations II–V (and legacy apparatus verification hook)
  const apparatus = useTutorialApparatusState()

  // Active Tab: 0..5 for lessons, 6 for Mastery Check
  const [activeTab, setActiveTab] = useState<number>(0)
  // Station I displays the Guided Even Number Experiment by default;
  // Lessons 1 (Basics) & 2 (Dice) remain accessible via Station I buttons or top tabs.
  const [station1View, setStation1View] = useState<'experiment' | 'lesson'>('experiment')
  const [diceExperimentCompleted, setDiceExperimentCompleted] = useState<boolean>(false)

  // Phase 2A: Guided 6-Stage Dice Experiment State Machine
  const diceExp = useDiceExperimentState({
    onExperimentCompleted: () => {
      diceExperimentCompletedRef.current = true
      setDiceExperimentCompleted(true)
      showNotification(
        'MISSION COMPLETE: Even Number Experiment Mastered! Continue to Station II: Cards.',
        'info'
      )
    },
  })

  // Lesson Practice Question States
  const [practiceSelectedLetter, setPracticeSelectedLetter] = useState<string | null>(null)
  const [practiceFeedback, setPracticeFeedback] = useState<'idle' | 'correct' | 'incorrect'>('idle')

  // Mastery Check States
  const [masteryQuestionIndex, setMasteryQuestionIndex] = useState<number>(0)
  const [masteryAnswers, setMasteryAnswers] = useState<(string | null)[]>([
    null,
    null,
    null,
    null,
    null,
  ])
  const [masteryCorrect, setMasteryCorrect] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
  ])
  const [masterySelectedLetter, setMasterySelectedLetter] = useState<string | null>(null)
  const [masteryFeedback, setMasteryFeedback] = useState<'idle' | 'correct' | 'incorrect'>('idle')
  const [isMasteryCompleted, setIsMasteryCompleted] = useState<boolean>(tutorialCompleted)

  // Live refs for synchronous testability & zero stale closure
  const activeTabRef = useRef(0)
  const station1ViewRef = useRef<'experiment' | 'lesson'>('experiment')
  const diceExperimentCompletedRef = useRef<boolean>(false)
  const practiceSelectedLetterRef = useRef<string | null>(null)
  const practiceFeedbackRef = useRef<'idle' | 'correct' | 'incorrect'>('idle')

  useEffect(() => {
    station1ViewRef.current = station1View
  }, [station1View])

  useEffect(() => {
    diceExperimentCompletedRef.current = diceExperimentCompleted
  }, [diceExperimentCompleted])

  const masteryQuestionIndexRef = useRef<number>(0)
  const masteryAnswersRef = useRef<(string | null)[]>([null, null, null, null, null])
  const masteryCorrectRef = useRef<boolean[]>([false, false, false, false, false])
  const masterySelectedLetterRef = useRef<string | null>(null)
  const masteryFeedbackRef = useRef<'idle' | 'correct' | 'incorrect'>('idle')
  const isMasteryCompletedRef = useRef<boolean>(tutorialCompleted)

  // Map tab index to TutorialLessonId
  const getLessonIdForTab = (tab: number): TutorialLessonId => {
    switch (tab) {
      case 0:
        return 'fundamentals'
      case 1:
        return 'dice'
      case 2:
        return 'cards'
      case 3:
        return 'replacement'
      case 4:
        return 'independent'
      case 5:
        return 'bayesian'
      case 6:
      default:
        return 'mastery_check'
    }
  }

  // Open the guided Dice Experiment view at Station I
  const handleOpenDiceExperiment = useCallback(() => {
    activeTabRef.current = 0
    station1ViewRef.current = 'experiment'
    setActiveTab(0)
    setStation1View('experiment')
    setTutorialLesson('fundamentals')
  }, [setTutorialLesson])

  // Handle Tab Switch (also docks shared TutorialBoard to the corresponding workstation)
  // tab === -1 opens Station I's guided Mission: The Even Number Experiment.
  const handleSelectTab = useCallback(
    (tab: number) => {
      if (tab === -1) {
        handleOpenDiceExperiment()
        return
      }
      activeTabRef.current = tab
      station1ViewRef.current = 'lesson'
      setActiveTab(tab)
      setStation1View('lesson')
      setTutorialLesson(getLessonIdForTab(tab))
      // Reset feedback states on tab switch
      practiceSelectedLetterRef.current = null
      practiceFeedbackRef.current = 'idle'
      masterySelectedLetterRef.current = null
      masteryFeedbackRef.current = 'idle'
      setPracticeSelectedLetter(null)
      setPracticeFeedback('idle')
      setMasterySelectedLetter(null)
      setMasteryFeedback('idle')
    },
    [handleOpenDiceExperiment, setTutorialLesson]
  )

  // Handle Practice Answer Selection
  const handleSelectPracticeAnswer = useCallback((choice: ChoiceOption) => {
    practiceSelectedLetterRef.current = choice.letter
    practiceFeedbackRef.current = choice.isCorrect ? 'correct' : 'incorrect'
    setPracticeSelectedLetter(choice.letter)
    setPracticeFeedback(choice.isCorrect ? 'correct' : 'incorrect')
  }, [])

  // Handle Advance to Next Lesson
  const handleNextLesson = useCallback(() => {
    const cur = activeTabRef.current
    if (cur < 5) {
      handleSelectTab(cur + 1)
    } else {
      handleSelectTab(6) // Advance to Mastery Check
    }
  }, [handleSelectTab])

  const handlePrevLesson = useCallback(() => {
    const cur = activeTabRef.current
    if (cur > 0) {
      handleSelectTab(cur - 1)
    }
  }, [handleSelectTab])

  // Handle Mastery Question Answer Selection
  const handleSelectMasteryAnswer = useCallback((choice: ChoiceOption) => {
    masterySelectedLetterRef.current = choice.letter
    masteryFeedbackRef.current = choice.isCorrect ? 'correct' : 'incorrect'
    setMasterySelectedLetter(choice.letter)
    setMasteryFeedback(choice.isCorrect ? 'correct' : 'incorrect')

    if (choice.isCorrect) {
      const qIdx = masteryQuestionIndexRef.current
      masteryAnswersRef.current[qIdx] = choice.letter
      masteryCorrectRef.current[qIdx] = true
      setMasteryAnswers([...masteryAnswersRef.current])
      setMasteryCorrect([...masteryCorrectRef.current])
    }
  }, [])

  // Handle Next Mastery Question or Final Mastery Completion
  const handleNextMasteryQuestion = useCallback(() => {
    masterySelectedLetterRef.current = null
    masteryFeedbackRef.current = 'idle'
    setMasterySelectedLetter(null)
    setMasteryFeedback('idle')

    if (masteryQuestionIndexRef.current < 4) {
      masteryQuestionIndexRef.current += 1
      setMasteryQuestionIndex(masteryQuestionIndexRef.current)
    } else {
      // Checked question 5: verify all 5 are correct
      const allPassed = masteryCorrectRef.current.every(Boolean)
      if (allPassed) {
        isMasteryCompletedRef.current = true
        setIsMasteryCompleted(true)
        setTutorialCompleted(true)
        showNotification(
          'PROBABILITY MASTERY ACHIEVED! Entrance Foyer Tutorial Cleared.',
          'info'
        )
      }
    }
  }, [setTutorialCompleted, showNotification])

  // Retry active question
  const handleRetry = useCallback(() => {
    if (activeTabRef.current >= 6) {
      masterySelectedLetterRef.current = null
      masteryFeedbackRef.current = 'idle'
      setMasterySelectedLetter(null)
      setMasteryFeedback('idle')
    } else {
      practiceSelectedLetterRef.current = null
      practiceFeedbackRef.current = 'idle'
      setPracticeSelectedLetter(null)
      setPracticeFeedback('idle')
    }
  }, [])

  // Expose controller API on window for rigorous verification and tests
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __TUTORIAL_CONTROLLER__: unknown }).__TUTORIAL_CONTROLLER__ = {
        getActiveTab: () => activeTabRef.current,
        getStation1View: () => station1ViewRef.current,
        isDiceExperimentCompleted: () => diceExperimentCompletedRef.current,
        openDiceExperiment: handleOpenDiceExperiment,
        getActiveStationId: () =>
          FOYER_WORKSHOP_LAYOUT[getStationIndexForTab(activeTabRef.current)].id,
        getStationsLayout: () => FOYER_WORKSHOP_LAYOUT,
        selectTab: handleSelectTab,
        getPracticeState: () => ({
          lesson: TUTORIAL_LESSONS[activeTabRef.current]?.id,
          selectedLetter: practiceSelectedLetterRef.current,
          feedback: practiceFeedbackRef.current,
        }),
        selectPracticeAnswer: (letter: 'A' | 'B' | 'C' | 'D') => {
          const lesson = TUTORIAL_LESSONS[activeTabRef.current]
          const choice = lesson?.choices.find((c) => c.letter === letter)
          if (choice) handleSelectPracticeAnswer(choice)
        },
        advanceNextLesson: handleNextLesson,
        getMasteryState: () => ({
          questionIndex: masteryQuestionIndexRef.current,
          answers: [...masteryAnswersRef.current],
          correct: [...masteryCorrectRef.current],
          selectedLetter: masterySelectedLetterRef.current,
          feedback: masteryFeedbackRef.current,
          isCompleted: isMasteryCompletedRef.current,
        }),
        selectMasteryAnswer: (letter: 'A' | 'B' | 'C' | 'D') => {
          const q = MASTERY_QUESTIONS[masteryQuestionIndexRef.current]
          const choice = q?.choices.find((c) => c.letter === letter)
          if (choice) handleSelectMasteryAnswer(choice)
        },
        advanceMasteryQuestion: handleNextMasteryQuestion,
        completeAllMastery: () => {
          masteryCorrectRef.current = [true, true, true, true, true]
          isMasteryCompletedRef.current = true
          setMasteryCorrect([true, true, true, true, true])
          setIsMasteryCompleted(true)
          setTutorialCompleted(true)
        },
      }
    }
  }, [
    handleOpenDiceExperiment,
    handleSelectTab,
    handleSelectPracticeAnswer,
    handleNextLesson,
    handleSelectMasteryAnswer,
    handleNextMasteryQuestion,
    setTutorialCompleted,
  ])

  const currentLesson = TUTORIAL_LESSONS[Math.min(activeTab, 5)]
  const currentMasteryQuestion = MASTERY_QUESTIONS[masteryQuestionIndex]
  const activeStationIdx = getStationIndexForTab(activeTab)
  const activeStation = FOYER_WORKSHOP_LAYOUT[activeStationIdx]
  const showDiceExperimentBoard = activeStationIdx === 0 && station1View === 'experiment'

  return (
    <group name="foyer-probability-workshop">
      {/* ================================================================== */}
      {/* SHARED WALL BOARD:                                                 */}
      {/* Station I defaults to Guided Even Number Experiment Board;         */}
      {/* Lesson tabs (1..6 & Mastery) dock the standard TutorialBoard.      */}
      {/* ================================================================== */}
      {showDiceExperimentBoard ? (
        <DiceExperimentBoard
          position={FOYER_WORKSHOP_LAYOUT[0].boardDockPosition}
          rotation={FOYER_WORKSHOP_LAYOUT[0].boardDockRotation}
          exp={diceExp}
          isMasteryCompleted={isMasteryCompleted}
          onSelectLessonTab={handleSelectTab}
          onUnlockNextStation={() => handleSelectTab(2)}
        />
      ) : (
        <TutorialBoard
          position={activeStation.boardDockPosition}
          rotation={activeStation.boardDockRotation}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          currentLesson={currentLesson}
          masteryQuestionIndex={masteryQuestionIndex}
          currentMasteryQuestion={currentMasteryQuestion}
          masteryAnswers={masteryAnswers}
          masteryCorrect={masteryCorrect}
          isMasteryCompleted={isMasteryCompleted}
          onSelectPracticeAnswer={handleSelectPracticeAnswer}
          practiceSelectedLetter={practiceSelectedLetter}
          practiceFeedback={practiceFeedback}
          onSelectMasteryAnswer={handleSelectMasteryAnswer}
          masterySelectedLetter={masterySelectedLetter}
          masteryFeedback={masteryFeedback}
          onNextLesson={handleNextLesson}
          onPrevLesson={handlePrevLesson}
          onNextMasteryQuestion={handleNextMasteryQuestion}
          onRetry={handleRetry}
        />
      )}

      {/* ================================================================== */}
      {/* STATION 1 — DICE EXPERIMENT STATION (North-West Alcove)            */}
      {/* Guided Even Number Experiment + Lessons 1 & 2 (Basics & Dice)      */}
      {/* ================================================================== */}
      <WorkshopStationTable
        stationId={FOYER_WORKSHOP_LAYOUT[0].id}
        stationRoman={FOYER_WORKSHOP_LAYOUT[0].roman}
        stationTitle={FOYER_WORKSHOP_LAYOUT[0].title}
        lessonSubtitle={
          diceExperimentCompleted
            ? '★ Even Number Experiment Complete • Lessons 1 & 2'
            : 'Mission: The Even Number Experiment • Lessons 1 & 2'
        }
        instructionText="Follow the 6-stage guided experiment on the board: inspect faces, predict, roll 10 trials, and compare."
        position={FOYER_WORKSHOP_LAYOUT[0].tablePosition}
        rotation={FOYER_WORKSHOP_LAYOUT[0].tableRotation}
        boardDockPosition={FOYER_WORKSHOP_LAYOUT[0].boardDockPosition}
        boardDockRotation={FOYER_WORKSHOP_LAYOUT[0].boardDockRotation}
        tableWidth={FOYER_WORKSHOP_LAYOUT[0].tableWidth}
        tableDepth={FOYER_WORKSHOP_LAYOUT[0].tableDepth}
        woodColor="#2d160e"
        inlayColor="#064e3b"
        isBoardDockedHere={activeStationIdx === 0}
        activeTab={showDiceExperimentBoard ? -1 : activeTab}
        lessonActions={[
          {
            tabIndex: -1,
            label: diceExperimentCompleted ? '★ EXP ✓' : '★ EXP',
            prompt: 'Open Mission: The Even Number Experiment',
          },
          { tabIndex: 0, label: '1. BASICS', prompt: 'Open Lesson 1: Probability Fundamentals' },
          { tabIndex: 1, label: '2. DICE', prompt: 'Open Lesson 2: Dice Trials' },
        ]}
        onSelectTab={handleSelectTab}
      >
        <DiceExperimentTabletop exp={diceExp} onEnsureExperimentView={handleOpenDiceExperiment} />
      </WorkshopStationTable>

      {/* ================================================================== */}
      {/* STATION 2 — CARD EXPERIMENT STATION (West Wall South Bay)          */}
      {/* Lesson 3: Card Probability                                         */}
      {/* ================================================================== */}
      <WorkshopStationTable
        stationId={FOYER_WORKSHOP_LAYOUT[1].id}
        stationRoman={FOYER_WORKSHOP_LAYOUT[1].roman}
        stationTitle={FOYER_WORKSHOP_LAYOUT[1].title}
        lessonSubtitle="Lesson 3: Card Probability"
        instructionText="Deal from the 52-card deck to inspect suits, ranks, and deck depletion."
        position={FOYER_WORKSHOP_LAYOUT[1].tablePosition}
        rotation={FOYER_WORKSHOP_LAYOUT[1].tableRotation}
        boardDockPosition={FOYER_WORKSHOP_LAYOUT[1].boardDockPosition}
        boardDockRotation={FOYER_WORKSHOP_LAYOUT[1].boardDockRotation}
        tableWidth={FOYER_WORKSHOP_LAYOUT[1].tableWidth}
        tableDepth={FOYER_WORKSHOP_LAYOUT[1].tableDepth}
        woodColor="#331510"
        inlayColor="#0d3b2e"
        isBoardDockedHere={activeStationIdx === 1}
        activeTab={activeTab}
        lessonActions={[
          { tabIndex: 2, label: 'OPEN LESSON 3: CARDS', prompt: 'Open Lesson 3: Card Probability' },
        ]}
        onSelectTab={handleSelectTab}
      >
        <CardStationApparatus apparatus={apparatus} />
      </WorkshopStationTable>

      {/* ================================================================== */}
      {/* STATION 3 — URN EXPERIMENT STATION (North-East Alcove)             */}
      {/* Lesson 4: With & Without Replacement                               */}
      {/* ================================================================== */}
      <WorkshopStationTable
        stationId={FOYER_WORKSHOP_LAYOUT[2].id}
        stationRoman={FOYER_WORKSHOP_LAYOUT[2].roman}
        stationTitle={FOYER_WORKSHOP_LAYOUT[2].title}
        lessonSubtitle="Lesson 4: With & Without Replacement"
        instructionText="Draw coloured balls and switch replacement mode to watch the sample space update."
        position={FOYER_WORKSHOP_LAYOUT[2].tablePosition}
        rotation={FOYER_WORKSHOP_LAYOUT[2].tableRotation}
        boardDockPosition={FOYER_WORKSHOP_LAYOUT[2].boardDockPosition}
        boardDockRotation={FOYER_WORKSHOP_LAYOUT[2].boardDockRotation}
        tableWidth={FOYER_WORKSHOP_LAYOUT[2].tableWidth}
        tableDepth={FOYER_WORKSHOP_LAYOUT[2].tableDepth}
        woodColor="#231710"
        inlayColor="#162238"
        isBoardDockedHere={activeStationIdx === 2}
        activeTab={activeTab}
        lessonActions={[
          {
            tabIndex: 3,
            label: 'OPEN LESSON 4: URNS',
            prompt: 'Open Lesson 4: With & Without Replacement',
          },
        ]}
        onSelectTab={handleSelectTab}
      >
        <UrnStationApparatus apparatus={apparatus} />
      </WorkshopStationTable>

      {/* ================================================================== */}
      {/* STATION 4 — COIN & DICE STATION (East Wall North Bay)              */}
      {/* Lesson 5: Independent Events                                       */}
      {/* ================================================================== */}
      <WorkshopStationTable
        stationId={FOYER_WORKSHOP_LAYOUT[3].id}
        stationRoman={FOYER_WORKSHOP_LAYOUT[3].roman}
        stationTitle={FOYER_WORKSHOP_LAYOUT[3].title}
        lessonSubtitle="Lesson 5: Independent Events"
        instructionText="Flip the brass coin and roll the die separately to test joint probability P(A) × P(B)."
        position={FOYER_WORKSHOP_LAYOUT[3].tablePosition}
        rotation={FOYER_WORKSHOP_LAYOUT[3].tableRotation}
        boardDockPosition={FOYER_WORKSHOP_LAYOUT[3].boardDockPosition}
        boardDockRotation={FOYER_WORKSHOP_LAYOUT[3].boardDockRotation}
        tableWidth={FOYER_WORKSHOP_LAYOUT[3].tableWidth}
        tableDepth={FOYER_WORKSHOP_LAYOUT[3].tableDepth}
        woodColor="#2f1a11"
        inlayColor="#0f343b"
        isBoardDockedHere={activeStationIdx === 3}
        activeTab={activeTab}
        lessonActions={[
          {
            tabIndex: 4,
            label: 'OPEN LESSON 5: JOINT',
            prompt: 'Open Lesson 5: Independent & Combined Events',
          },
        ]}
        onSelectTab={handleSelectTab}
      >
        <CoinDiceStationApparatus apparatus={apparatus} />
      </WorkshopStationTable>

      {/* ================================================================== */}
      {/* STATION 5 — BAYESIAN INVESTIGATION DESK (South-East Alcove)        */}
      {/* Lesson 6: Bayesian Reasoning + 5-Question Mastery Check            */}
      {/* ================================================================== */}
      <WorkshopStationTable
        stationId={FOYER_WORKSHOP_LAYOUT[4].id}
        stationRoman={FOYER_WORKSHOP_LAYOUT[4].roman}
        stationTitle={FOYER_WORKSHOP_LAYOUT[4].title}
        lessonSubtitle="Lesson 6: Bayesian Reasoning & Mastery"
        instructionText="Inspect true vs. false alerts in the 1,000-case audit to avoid the base-rate fallacy."
        position={FOYER_WORKSHOP_LAYOUT[4].tablePosition}
        rotation={FOYER_WORKSHOP_LAYOUT[4].tableRotation}
        boardDockPosition={FOYER_WORKSHOP_LAYOUT[4].boardDockPosition}
        boardDockRotation={FOYER_WORKSHOP_LAYOUT[4].boardDockRotation}
        tableWidth={FOYER_WORKSHOP_LAYOUT[4].tableWidth}
        tableDepth={FOYER_WORKSHOP_LAYOUT[4].tableDepth}
        woodColor="#251811"
        inlayColor="#3f1518"
        isBoardDockedHere={activeStationIdx === 4}
        activeTab={activeTab}
        lessonActions={[
          { tabIndex: 5, label: '6. BAYES', prompt: 'Open Lesson 6: Bayesian Reasoning' },
          { tabIndex: 6, label: '★ MASTERY', prompt: 'Open 5-Question Probability Mastery Check' },
        ]}
        onSelectTab={handleSelectTab}
      >
        <BayesianStationApparatus />
      </WorkshopStationTable>
    </group>
  )
}
