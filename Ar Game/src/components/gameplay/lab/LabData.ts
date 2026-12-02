export interface LabAnswerOption {
  letter: string
  value: string
  isCorrect: boolean
}

export interface LabStageData {
  stageIndex: number
  title: string
  subtitle: string
  question: string
  options: LabAnswerOption[]
  correctLetter: string
  correctValue: string
  explanation: string
  isCalibration?: boolean
}

export const LAB_STAGES: LabStageData[] = [
  {
    stageIndex: 0,
    title: 'THE FIRST CONVERGENCE',
    subtitle: 'Independent Joint Probability: P(Heads ∩ Even)',
    question:
      'A fair coin is tossed and a fair six-sided die is rolled. What is the probability of getting Heads and an even number?',
    options: [
      { letter: 'A', value: '1/2', isCorrect: false },
      { letter: 'B', value: '1/3', isCorrect: false },
      { letter: 'C', value: '1/4', isCorrect: true },
      { letter: 'D', value: '1/6', isCorrect: false },
    ],
    correctLetter: 'C',
    correctValue: '1/4',
    explanation:
      'Multiplication Rule for Independent Events:\nP(Heads AND Even) = P(Heads) × P(Even) = (1/2) × (3/6) = 1/4 (25.0%).',
  },
  {
    stageIndex: 1,
    title: 'OPPOSITE FATES',
    subtitle: 'Complementary Joint Probability: P(Tails ∩ Odd)',
    question: 'What is the probability of getting Tails and an odd number?',
    options: [
      { letter: 'A', value: '1/4', isCorrect: true },
      { letter: 'B', value: '1/2', isCorrect: false },
      { letter: 'C', value: '1/3', isCorrect: false },
      { letter: 'D', value: '3/4', isCorrect: false },
    ],
    correctLetter: 'A',
    correctValue: '1/4',
    explanation:
      'Multiplication Rule for Independent Events:\nP(Tails AND Odd) = P(Tails) × P(Odd) = (1/2) × (3/6) = 1/4 (25.0%).',
  },
  {
    stageIndex: 2,
    title: 'THE COMBINED EVENT',
    subtitle: 'Addition Rule with Inclusion-Exclusion: P(Heads ∪ Even)',
    question:
      'What is the probability of getting Heads OR an even number? Count outcomes satisfying either condition, including outcomes satisfying both only once.',
    options: [
      { letter: 'A', value: '1/4', isCorrect: false },
      { letter: 'B', value: '1/2', isCorrect: false },
      { letter: 'C', value: '2/3', isCorrect: false },
      { letter: 'D', value: '3/4', isCorrect: true },
    ],
    correctLetter: 'D',
    correctValue: '3/4',
    explanation:
      'General Addition Rule:\nP(Heads OR Even) = P(Heads) + P(Even) − P(Heads AND Even) = 1/2 + 1/2 − 1/4 = 3/4 (75.0%).\nOutcomes: 6 with Heads + 3 Even with Tails = 9/12 = 3/4.',
  },
  {
    stageIndex: 3,
    title: 'CALIBRATE THE MACHINE',
    subtitle: 'Target Event: HEADS AND EVEN — Calibrate & Pull Lever',
    question:
      'TARGET EVENT: [HEADS AND EVEN]\nSelect the predicted theoretical probability, then engage the pull lever to observe the physical trial.',
    options: [
      { letter: 'A', value: '1/2', isCorrect: false },
      { letter: 'B', value: '1/3', isCorrect: false },
      { letter: 'C', value: '1/4', isCorrect: true },
      { letter: 'D', value: '1/6', isCorrect: false },
    ],
    correctLetter: 'C',
    correctValue: '1/4',
    explanation:
      'CALIBRATION ACCEPTED: Theoretical P(Heads ∩ Even) = 1/4 (25.0%).\nThe apparatus is calibrated! Pull the brass lever to observe the independent dual spinners.',
    isCalibration: true,
  },
]
