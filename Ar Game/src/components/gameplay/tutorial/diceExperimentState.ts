import { useState, useCallback, useRef, useEffect, useMemo } from 'react'

export type DiceExperimentStage = 1 | 2 | 3 | 4 | 5 | 6

export const TRIAL_MILESTONES = [10, 20, 30, 50] as const
export type TrialMilestone = (typeof TRIAL_MILESTONES)[number]

export interface MilestoneSnapshot {
  milestone: TrialMilestone
  completed: boolean
  evenCount: number
  oddCount: number
  experimentalProb: number
  experimentalPct: number
  diffPct: number
}

export interface CalibrationSlotConfig {
  id: 'sample_space' | 'favourable' | 'theoretical' | 'experimental'
  label: string
  options: string[]
  correctValue: string
}

export interface DiceExperimentControllerState {
  stage: DiceExperimentStage
  displayFace: number
  rollTriggerId: number
  isRolling: boolean
  // Stage 1
  inspectedFaces: boolean[]
  inspectedCount: number
  // Stage 2
  markedEvenFaces: boolean[]
  predictionNumerator: number
  predictionStatus: 'idle' | 'correct' | 'incorrect'
  predictionMessage: string
  predictionLocked: boolean
  // Stage 3 & 4 (Cumulative Milestones: 10 / 20 / 30 / 50)
  trialResults: number[]
  totalTrials: number
  targetMilestone: TrialMilestone
  completedMilestones: TrialMilestone[]
  nextAvailableMilestone: TrialMilestone | null
  remainingTrialsForTarget: number
  milestoneSnapshots: MilestoneSnapshot[]
  evenCount: number
  oddCount: number
  experimentalProb: number
  theoreticalProb: number
  // Stage 5
  hasInspectedComparison: boolean
  // Stage 6
  calibrationSlots: CalibrationSlotConfig[]
  calibrationIndices: [number, number, number, number]
  finalStatus: 'idle' | 'correct' | 'incorrect'
  finalMessage: string
  isCompleted: boolean
  // Actions
  inspectFace: (face: number) => boolean
  advanceFromStage1: () => boolean
  toggleEvenFace: (face: number) => boolean
  adjustPrediction: (delta: number) => boolean
  submitPrediction: () => boolean
  advanceFromStage2: () => boolean
  triggerTrialRoll: () => boolean
  completeTrialRoll: (settledFace: number) => void
  extendToNextMilestone: () => boolean
  advanceFromStage3: () => boolean
  advanceFromStage4: () => boolean
  inspectComparison: () => boolean
  advanceFromStage5: () => boolean
  cycleCalibrationSlot: (slotIndex: 0 | 1 | 2 | 3) => boolean
  setCalibrationSlotValue: (slotIndex: 0 | 1 | 2 | 3, value: string) => boolean
  submitFinalCalibration: () => boolean
  resetExperiment: () => void
}

export function getNextMilestoneAfter(current: TrialMilestone): TrialMilestone | null {
  const idx = TRIAL_MILESTONES.indexOf(current)
  if (idx === -1 || idx >= TRIAL_MILESTONES.length - 1) return null
  return TRIAL_MILESTONES[idx + 1]
}

export function formatPercent(prob: number): string {
  const pct = prob * 100
  const rounded = Math.round(pct * 10) / 10
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`
}

export function formatDiffPercent(experimentalProb: number): string {
  const diff = Math.abs(experimentalProb - 0.5) * 100
  const rounded = Math.round(diff * 10) / 10
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`
}

function buildExperimentalOptions(evenCount: number, totalTrials: number): string[] {
  const denom = Math.max(10, totalTrials)
  const step = denom >= 30 ? 2 : 1
  const candidates = new Set<number>([evenCount])
  const offsets = [-2 * step, -step, step, 2 * step, 3 * step, -3 * step, 1, -1]
  for (const off of offsets) {
    if (candidates.size >= 4) break
    const v = evenCount + off
    if (v >= 0 && v <= denom) {
      candidates.add(v)
    }
  }
  return Array.from(candidates)
    .sort((a, b) => a - b)
    .map((n) => `${n}/${denom}`)
}

function computeMilestoneSnapshots(results: number[]): MilestoneSnapshot[] {
  return TRIAL_MILESTONES.map((milestone) => {
    if (results.length < milestone) {
      return {
        milestone,
        completed: false,
        evenCount: 0,
        oddCount: 0,
        experimentalProb: 0,
        experimentalPct: 0,
        diffPct: 0,
      }
    }
    const slice = results.slice(0, milestone)
    const evens = slice.filter((v) => v % 2 === 0).length
    const prob = evens / milestone
    return {
      milestone,
      completed: true,
      evenCount: evens,
      oddCount: milestone - evens,
      experimentalProb: prob,
      experimentalPct: Math.round(prob * 1000) / 10,
      diffPct: Math.round(Math.abs(prob - 0.5) * 1000) / 10,
    }
  })
}

export function formatSimplifiedSixth(numerator: number): string {
  switch (numerator) {
    case 0:
      return '0/6 (0%)'
    case 1:
      return '1/6 (16.7%)'
    case 2:
      return '2/6 = 1/3 (33.3%)'
    case 3:
      return '3/6 = 1/2 (50%)'
    case 4:
      return '4/6 = 2/3 (66.7%)'
    case 5:
      return '5/6 (83.3%)'
    case 6:
      return '6/6 = 1 (100%)'
    default:
      return `${numerator}/6`
  }
}

export function useDiceExperimentState(options?: {
  onExperimentCompleted?: () => void
}): DiceExperimentControllerState {
  const [stage, setStage] = useState<DiceExperimentStage>(1)
  const [displayFace, setDisplayFace] = useState<number>(1)
  const [rollTriggerId, setRollTriggerId] = useState<number>(0)
  const [isRolling, setIsRolling] = useState<boolean>(false)

  // Stage 1: Inspect all 6 faces of the die
  const [inspectedFaces, setInspectedFaces] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
  ])

  // Stage 2: Mark favourable even faces & dial theoretical ratio
  const [markedEvenFaces, setMarkedEvenFaces] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
  ])
  const [predictionNumerator, setPredictionNumerator] = useState<number>(1)
  const [predictionStatus, setPredictionStatus] = useState<'idle' | 'correct' | 'incorrect'>('idle')
  const [predictionMessage, setPredictionMessage] = useState<string>('')
  const [predictionLocked, setPredictionLocked] = useState<boolean>(false)

  // Stage 3 & 4: Manual guided trials with cumulative milestones (10 -> 20 -> 30 -> 50)
  const [trialResults, setTrialResults] = useState<number[]>([])
  const [targetMilestone, setTargetMilestone] = useState<TrialMilestone>(10)

  // Stage 5: Comparison inspection
  const [hasInspectedComparison, setHasInspectedComparison] = useState<boolean>(false)

  // Stage 6: 4-slot experiment calibration console
  const [calibrationIndices, setCalibrationIndices] = useState<[number, number, number, number]>([
    0,
    0,
    0,
    0,
  ])
  const [finalStatus, setFinalStatus] = useState<'idle' | 'correct' | 'incorrect'>('idle')
  const [finalMessage, setFinalMessage] = useState<string>('')
  const [isCompleted, setIsCompleted] = useState<boolean>(false)

  // Synchronous refs for strict duplicate-click / stage-skip protection
  const stageRef = useRef<DiceExperimentStage>(1)
  const inspectedFacesRef = useRef<boolean[]>([false, false, false, false, false, false])
  const markedEvenFacesRef = useRef<boolean[]>([false, false, false, false, false, false])
  const predictionNumeratorRef = useRef<number>(1)
  const predictionLockedRef = useRef<boolean>(false)
  const trialResultsRef = useRef<number[]>([])
  const targetMilestoneRef = useRef<TrialMilestone>(10)
  const isRollingRef = useRef<boolean>(false)
  const hasInspectedComparisonRef = useRef<boolean>(false)
  const calibrationIndicesRef = useRef<[number, number, number, number]>([0, 0, 0, 0])
  const isCompletedRef = useRef<boolean>(false)
  const onCompletedRef = useRef(options?.onExperimentCompleted)

  useEffect(() => {
    onCompletedRef.current = options?.onExperimentCompleted
  }, [options?.onExperimentCompleted])

  const inspectedCount = inspectedFaces.filter(Boolean).length
  const totalTrials = trialResults.length
  const evenCount = trialResults.filter((v) => v % 2 === 0).length
  const oddCount = totalTrials - evenCount
  const experimentalProb = totalTrials > 0 ? evenCount / totalTrials : 0
  const theoreticalProb = 0.5

  const completedMilestones = useMemo<TrialMilestone[]>(
    () => TRIAL_MILESTONES.filter((m) => totalTrials >= m),
    [totalTrials]
  )
  const nextAvailableMilestone = useMemo<TrialMilestone | null>(
    () => (totalTrials >= targetMilestone ? getNextMilestoneAfter(targetMilestone) : null),
    [totalTrials, targetMilestone]
  )
  const remainingTrialsForTarget = Math.max(0, targetMilestone - totalTrials)

  const milestoneSnapshots = useMemo<MilestoneSnapshot[]>(
    () => computeMilestoneSnapshots(trialResults),
    [trialResults]
  )

  const calibrationSlots = useMemo<CalibrationSlotConfig[]>(() => {
    const denom = Math.max(10, totalTrials)
    const expOptions = buildExperimentalOptions(evenCount, denom)
    return [
      {
        id: 'sample_space',
        label: 'SAMPLE SPACE |S|',
        options: ['4', '6', '8', '10'],
        correctValue: '6',
      },
      {
        id: 'favourable',
        label: 'FAVOURABLE EVENS |E|',
        options: ['1', '2', '3', '4'],
        correctValue: '3',
      },
      {
        id: 'theoretical',
        label: 'THEORETICAL P(EVEN)',
        options: ['1/6', '1/3', '1/2', '2/3'],
        correctValue: '1/2',
      },
      {
        id: 'experimental',
        label: 'YOUR EXPERIMENTAL P',
        options: expOptions,
        correctValue: `${evenCount}/${denom}`,
      },
    ]
  }, [evenCount, totalTrials])

  const calibrationSlotsRef = useRef(calibrationSlots)
  useEffect(() => {
    calibrationSlotsRef.current = calibrationSlots
  }, [calibrationSlots])

  // Stage 1: Inspect face 1..6
  const inspectFace = useCallback((face: number): boolean => {
    if (stageRef.current !== 1 || face < 1 || face > 6) return false
    setDisplayFace(face)
    const next = [...inspectedFacesRef.current]
    next[face - 1] = true
    inspectedFacesRef.current = next
    setInspectedFaces(next)
    return true
  }, [])

  const advanceFromStage1 = useCallback((): boolean => {
    if (stageRef.current !== 1) return false
    if (!inspectedFacesRef.current.every(Boolean)) return false
    stageRef.current = 2
    setStage(2)
    return true
  }, [])

  // Stage 2: Mark favourable even faces & set ratio dial
  const toggleEvenFace = useCallback((face: number): boolean => {
    if (stageRef.current !== 2 || predictionLockedRef.current || face < 1 || face > 6) return false
    setDisplayFace(face)
    const next = [...markedEvenFacesRef.current]
    next[face - 1] = !next[face - 1]
    markedEvenFacesRef.current = next
    setMarkedEvenFaces(next)
    setPredictionStatus('idle')
    setPredictionMessage('')
    return true
  }, [])

  const adjustPrediction = useCallback((delta: number): boolean => {
    if (stageRef.current !== 2 || predictionLockedRef.current) return false
    const next = Math.max(0, Math.min(6, predictionNumeratorRef.current + delta))
    predictionNumeratorRef.current = next
    setPredictionNumerator(next)
    setPredictionStatus('idle')
    setPredictionMessage('')
    return true
  }, [])

  const submitPrediction = useCallback((): boolean => {
    if (stageRef.current !== 2 || predictionLockedRef.current) return false
    const marked = markedEvenFacesRef.current
    const facesCorrect =
      !marked[0] && marked[1] && !marked[2] && marked[3] && !marked[4] && marked[5]
    const dialCorrect = predictionNumeratorRef.current === 3

    if (facesCorrect && dialCorrect) {
      predictionLockedRef.current = true
      setPredictionLocked(true)
      setPredictionStatus('correct')
      setPredictionMessage(
        'CONFIRMED! Favourable even outcomes are {2, 4, 6} (3 of 6 faces) → Theoretical P(Even) = 3/6 = 1/2 = 50%.'
      )
      return true
    }

    setPredictionStatus('incorrect')
    if (!facesCorrect && !dialCorrect) {
      setPredictionMessage(
        'Check both controls: mark ONLY the even faces {2, 4, 6}, then dial 3/6 (= 1/2 = 50%). Try again!'
      )
    } else if (!facesCorrect) {
      setPredictionMessage(
        'Even numbers are divisible by 2: mark faces 2, 4, and 6 only (unmark odd faces 1, 3, 5). Try again!'
      )
    } else {
      setPredictionMessage(
        'You marked 3 favourable even faces out of 6 total faces. Dial the prediction ratio to 3/6 (1/2 = 50%). Try again!'
      )
    }
    return false
  }, [])

  const advanceFromStage2 = useCallback((): boolean => {
    if (stageRef.current !== 2 || !predictionLockedRef.current) return false
    stageRef.current = 3
    setStage(3)
    return true
  }, [])

  // Stage 3: Strictly manual dice rolls up to active cumulative milestone (10 / 20 / 30 / 50)
  const triggerTrialRoll = useCallback((): boolean => {
    if (stageRef.current !== 3) return false
    if (isRollingRef.current) return false
    if (trialResultsRef.current.length >= targetMilestoneRef.current) return false

    isRollingRef.current = true
    setIsRolling(true)
    // Genuinely uniform fair 1..6 outcome — never simulated or coerced to 50%
    const fairRoll = Math.floor(Math.random() * 6) + 1
    setDisplayFace(fairRoll)
    setRollTriggerId((prev) => prev + 1)
    return true
  }, [])

  const completeTrialRoll = useCallback((settledFace: number) => {
    if (!isRollingRef.current) return
    isRollingRef.current = false
    setIsRolling(false)

    if (trialResultsRef.current.length >= targetMilestoneRef.current) return
    const next = [...trialResultsRef.current, settledFace]
    trialResultsRef.current = next
    setTrialResults(next)
  }, [])

  // Optional sequential milestone extension: 10 -> 20 -> 30 -> 50 (never forced)
  const extendToNextMilestone = useCallback((): boolean => {
    if (isRollingRef.current || isCompletedRef.current) return false
    if (stageRef.current < 3 || stageRef.current > 5) return false
    if (trialResultsRef.current.length < targetMilestoneRef.current) return false

    const nextTarget = getNextMilestoneAfter(targetMilestoneRef.current)
    if (!nextTarget) return false

    targetMilestoneRef.current = nextTarget
    setTargetMilestone(nextTarget)
    hasInspectedComparisonRef.current = false
    setHasInspectedComparison(false)
    stageRef.current = 3
    setStage(3)
    return true
  }, [])

  const advanceFromStage3 = useCallback((): boolean => {
    if (stageRef.current !== 3) return false
    if (isRollingRef.current || trialResultsRef.current.length < targetMilestoneRef.current) {
      return false
    }
    stageRef.current = 4
    setStage(4)
    return true
  }, [])

  // Stage 4 -> Stage 5
  const advanceFromStage4 = useCallback((): boolean => {
    if (stageRef.current !== 4) return false
    stageRef.current = 5
    setStage(5)
    return true
  }, [])

  // Stage 5: Inspect comparison & advance to Stage 6
  const inspectComparison = useCallback((): boolean => {
    if (stageRef.current !== 5) return false
    hasInspectedComparisonRef.current = true
    setHasInspectedComparison(true)
    return true
  }, [])

  const advanceFromStage5 = useCallback((): boolean => {
    if (stageRef.current !== 5 || !hasInspectedComparisonRef.current) return false
    const expSlot = calibrationSlotsRef.current[3]
    const defaultExpIdx = expSlot.options[0] === expSlot.correctValue ? 1 : 0
    const initIndices: [number, number, number, number] = [0, 0, 0, defaultExpIdx]
    calibrationIndicesRef.current = initIndices
    setCalibrationIndices(initIndices)
    setFinalStatus('idle')
    setFinalMessage('')
    stageRef.current = 6
    setStage(6)
    return true
  }, [])

  // Stage 6: 4-slot calibration synthesis using final milestone's actual data
  const cycleCalibrationSlot = useCallback((slotIndex: 0 | 1 | 2 | 3): boolean => {
    if (stageRef.current !== 6 || isCompletedRef.current) return false
    const slot = calibrationSlotsRef.current[slotIndex]
    const next: [number, number, number, number] = [...calibrationIndicesRef.current]
    next[slotIndex] = (next[slotIndex] + 1) % slot.options.length
    calibrationIndicesRef.current = next
    setCalibrationIndices(next)
    setFinalStatus('idle')
    setFinalMessage('')
    return true
  }, [])

  const setCalibrationSlotValue = useCallback(
    (slotIndex: 0 | 1 | 2 | 3, value: string): boolean => {
      if (stageRef.current !== 6 || isCompletedRef.current) return false
      const slot = calibrationSlotsRef.current[slotIndex]
      const idx = slot.options.indexOf(value)
      if (idx === -1) return false
      const next: [number, number, number, number] = [...calibrationIndicesRef.current]
      next[slotIndex] = idx
      calibrationIndicesRef.current = next
      setCalibrationIndices(next)
      setFinalStatus('idle')
      setFinalMessage('')
      return true
    },
    []
  )

  const submitFinalCalibration = useCallback((): boolean => {
    if (stageRef.current !== 6 || isCompletedRef.current) return false
    const slots = calibrationSlotsRef.current
    const indices = calibrationIndicesRef.current
    const mismatches: string[] = []

    slots.forEach((slot, i) => {
      if (slot.options[indices[i]] !== slot.correctValue) {
        mismatches.push(slot.label)
      }
    })

    if (mismatches.length === 0) {
      const total = trialResultsRef.current.length
      isCompletedRef.current = true
      setIsCompleted(true)
      setFinalStatus('correct')
      setFinalMessage(
        `EXPERIMENT MASTERED (${total} TRIALS)! Verified Sample Space (6), Favourable Evens (3), Theoretical P (1/2), and your observed Experimental P.`
      )
      onCompletedRef.current?.()
      return true
    }

    const total = trialResultsRef.current.length
    setFinalStatus('incorrect')
    setFinalMessage(
      `Recheck gauge(s): ${mismatches.join(', ')}. Use your recorded ${total} trials and try again (unlimited retries).`
    )
    return false
  }, [])

  const resetExperiment = useCallback(() => {
    stageRef.current = 1
    inspectedFacesRef.current = [false, false, false, false, false, false]
    markedEvenFacesRef.current = [false, false, false, false, false, false]
    predictionNumeratorRef.current = 1
    predictionLockedRef.current = false
    trialResultsRef.current = []
    targetMilestoneRef.current = 10
    isRollingRef.current = false
    hasInspectedComparisonRef.current = false
    calibrationIndicesRef.current = [0, 0, 0, 0]
    isCompletedRef.current = false

    setStage(1)
    setDisplayFace(1)
    setIsRolling(false)
    setInspectedFaces([false, false, false, false, false, false])
    setMarkedEvenFaces([false, false, false, false, false, false])
    setPredictionNumerator(1)
    setPredictionStatus('idle')
    setPredictionMessage('')
    setPredictionLocked(false)
    setTrialResults([])
    setTargetMilestone(10)
    setHasInspectedComparison(false)
    setCalibrationIndices([0, 0, 0, 0])
    setFinalStatus('idle')
    setFinalMessage('')
    setIsCompleted(false)
  }, [])

  // Expose live verification API on window.__DICE_EXPERIMENT__
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __DICE_EXPERIMENT__: unknown }).__DICE_EXPERIMENT__ = {
        getState: () => {
          const results = trialResultsRef.current
          const target = targetMilestoneRef.current
          const evens = results.filter((v) => v % 2 === 0).length
          return {
            stage: stageRef.current,
            inspectedFaces: [...inspectedFacesRef.current],
            inspectedCount: inspectedFacesRef.current.filter(Boolean).length,
            markedEvenFaces: [...markedEvenFacesRef.current],
            predictionNumerator: predictionNumeratorRef.current,
            predictionLocked: predictionLockedRef.current,
            trialResults: [...results],
            totalTrials: results.length,
            targetMilestone: target,
            completedMilestones: TRIAL_MILESTONES.filter((m) => results.length >= m),
            nextAvailableMilestone: results.length >= target ? getNextMilestoneAfter(target) : null,
            remainingTrialsForTarget: Math.max(0, target - results.length),
            milestoneSnapshots: computeMilestoneSnapshots(results),
            evenCount: evens,
            oddCount: results.length - evens,
            experimentalProb: results.length > 0 ? evens / results.length : 0,
            theoreticalProb: 0.5,
            isRolling: isRollingRef.current,
            hasInspectedComparison: hasInspectedComparisonRef.current,
            calibrationSlots: calibrationSlotsRef.current,
            calibrationSelected: calibrationSlotsRef.current.map(
              (s, i) => s.options[calibrationIndicesRef.current[i]]
            ),
            isCompleted: isCompletedRef.current,
          }
        },
        inspectFace,
        advanceFromStage1,
        toggleEvenFace,
        adjustPrediction,
        submitPrediction,
        advanceFromStage2,
        triggerTrialRoll,
        extendToNextMilestone,
        advanceFromStage3,
        advanceFromStage4,
        inspectComparison,
        advanceFromStage5,
        cycleCalibrationSlot,
        setCalibrationSlotValue,
        submitFinalCalibration,
        resetExperiment,
      }
    }
  }, [
    inspectFace,
    advanceFromStage1,
    toggleEvenFace,
    adjustPrediction,
    submitPrediction,
    advanceFromStage2,
    triggerTrialRoll,
    extendToNextMilestone,
    advanceFromStage3,
    advanceFromStage4,
    inspectComparison,
    advanceFromStage5,
    cycleCalibrationSlot,
    setCalibrationSlotValue,
    submitFinalCalibration,
    resetExperiment,
  ])

  return {
    stage,
    displayFace,
    rollTriggerId,
    isRolling,
    inspectedFaces,
    inspectedCount,
    markedEvenFaces,
    predictionNumerator,
    predictionStatus,
    predictionMessage,
    predictionLocked,
    trialResults,
    totalTrials,
    targetMilestone,
    completedMilestones,
    nextAvailableMilestone,
    remainingTrialsForTarget,
    milestoneSnapshots,
    evenCount,
    oddCount,
    experimentalProb,
    theoreticalProb,
    hasInspectedComparison,
    calibrationSlots,
    calibrationIndices,
    finalStatus,
    finalMessage,
    isCompleted,
    inspectFace,
    advanceFromStage1,
    toggleEvenFace,
    adjustPrediction,
    submitPrediction,
    advanceFromStage2,
    triggerTrialRoll,
    completeTrialRoll,
    extendToNextMilestone,
    advanceFromStage3,
    advanceFromStage4,
    inspectComparison,
    advanceFromStage5,
    cycleCalibrationSlot,
    setCalibrationSlotValue,
    submitFinalCalibration,
    resetExperiment,
  }
}
