export type BallColor = 'black' | 'white'

export interface ProbabilityBallInfo {
  id: string
  color: BallColor
  label: string
}

export interface UrnChoice {
  letter: string
  value: string
  isCorrect: boolean
}

export interface UrnRoundData {
  roundIndex: number
  title: string
  subtitle: string
  question: string
  hint: string
  correctAnswer: string
  choices: UrnChoice[]
  workedExplanation: string
  requiredMode: 'without_replacement' | 'with_replacement'
  requiredDraws: number
  theoreticalProbability: number
  probabilityFormula: string
}

export const INITIAL_URN_BALLS: ProbabilityBallInfo[] = [
  // 4 Black Balls
  { id: 'b1', color: 'black', label: 'B₁' },
  { id: 'b2', color: 'black', label: 'B₂' },
  { id: 'b3', color: 'black', label: 'B₃' },
  { id: 'b4', color: 'black', label: 'B₄' },
  // 3 White Balls
  { id: 'w1', color: 'white', label: 'W₁' },
  { id: 'w2', color: 'white', label: 'W₂' },
  { id: 'w3', color: 'white', label: 'W₃' },
]

export const URN_ROUNDS: UrnRoundData[] = [
  {
    roundIndex: 0,
    title: 'ROUND I — THE BLACK OMEN',
    subtitle: 'Single Draw Random Trial',
    question: 'The urn contains four black balls and three white balls. One ball is drawn at random. What is the probability of drawing a black ball?',
    hint: 'Count the favourable black balls (4) divided by the total number of balls in the urn (7).',
    correctAnswer: '4/7',
    choices: [
      { letter: 'A', value: '3/7', isCorrect: false },
      { letter: 'B', value: '4/7', isCorrect: true },
      { letter: 'C', value: '1/2', isCorrect: false },
      { letter: 'D', value: '2/7', isCorrect: false },
    ],
    workedExplanation:
      'Total balls in urn |S| = 4 Black + 3 White = 7 balls.\nFavourable black balls |E| = 4.\nP(Black) = |E| / |S| = 4/7 (≈ 57.14%).',
    requiredMode: 'without_replacement',
    requiredDraws: 1,
    theoreticalProbability: 4 / 7,
    probabilityFormula: 'P(Black) = 4/7 ≈ 0.5714',
  },
  {
    roundIndex: 1,
    title: 'ROUND II — TWO OF THE DARK',
    subtitle: 'Consecutive Draws Without Replacement',
    question: 'Two balls are drawn consecutively without replacement from the urn (4 black, 3 white). What is the probability that both balls are black?',
    hint: 'Draw 1 has probability 4/7. When one black ball is kept outside, 3 black balls remain out of 6 total balls.',
    correctAnswer: '2/7',
    choices: [
      { letter: 'A', value: '2/7', isCorrect: true },
      { letter: 'B', value: '4/7', isCorrect: false },
      { letter: 'C', value: '1/3', isCorrect: false },
      { letter: 'D', value: '1/7', isCorrect: false },
    ],
    workedExplanation:
      'Draw 1: P(1st Black) = 4/7.\nWithout replacement: 6 balls remain in urn (3 Black, 3 White).\nDraw 2: P(2nd Black | 1st Black) = 3/6 = 1/2.\nP(Both Black) = P(B₁) × P(B₂|B₁) = (4/7) × (3/6) = 12/42 = 2/7 (≈ 28.57%).',
    requiredMode: 'without_replacement',
    requiredDraws: 2,
    theoreticalProbability: 2 / 7,
    probabilityFormula: 'P(Both Black) = (4/7) × (3/6) = 2/7 ≈ 0.2857',
  },
  {
    roundIndex: 2,
    title: 'ROUND III — ONE OF EACH',
    subtitle: 'Compound Event in Any Order',
    question: 'Two balls are drawn consecutively without replacement from the urn (4 black, 3 white). What is the probability of drawing exactly one black ball and one white ball, in either order?',
    hint: 'Consider both disjoint sequences: Black followed by White, OR White followed by Black. Sum their probabilities.',
    correctAnswer: '4/7',
    choices: [
      { letter: 'A', value: '2/7', isCorrect: false },
      { letter: 'B', value: '3/7', isCorrect: false },
      { letter: 'C', value: '4/7', isCorrect: true },
      { letter: 'D', value: '5/7', isCorrect: false },
    ],
    workedExplanation:
      'Order 1 (Black then White): P(B₁ ∩ W₂) = (4/7) × (3/6) = 12/42 = 2/7.\nOrder 2 (White then Black): P(W₁ ∩ B₂) = (3/7) × (4/6) = 12/42 = 2/7.\nTotal P(One of Each) = P(B then W) + P(W then B) = 2/7 + 2/7 = 4/7 (≈ 57.14%).',
    requiredMode: 'without_replacement',
    requiredDraws: 2,
    theoreticalProbability: 4 / 7,
    probabilityFormula: 'P(One of Each) = (4/7)(3/6) + (3/7)(4/6) = 4/7 ≈ 0.5714',
  },
  {
    roundIndex: 3,
    title: 'FINAL CHALLENGE — FATE REPEATS ITSELF',
    subtitle: 'Consecutive Draws With Replacement',
    question: 'Two balls are drawn consecutively with replacement from the urn (4 black, 3 white). What is the probability that both balls are black?',
    hint: 'Because the first ball is replaced before the second draw, the urn population resets to 7 balls. The draws are independent.',
    correctAnswer: '16/49',
    choices: [
      { letter: 'A', value: '12/49', isCorrect: false },
      { letter: 'B', value: '4/7', isCorrect: false },
      { letter: 'C', value: '2/7', isCorrect: false },
      { letter: 'D', value: '16/49', isCorrect: true },
    ],
    workedExplanation:
      'Draw 1: P(1st Black) = 4/7.\nWith replacement: The first ball is returned, restoring all 7 balls (4 Black, 3 White).\nDraw 2: P(2nd Black) = 4/7 (independent events).\nP(Both Black with Replacement) = (4/7) × (4/7) = 16/49 (≈ 32.65%).',
    requiredMode: 'with_replacement',
    requiredDraws: 2,
    theoreticalProbability: 16 / 49,
    probabilityFormula: 'P(Both Black) = (4/7) × (4/7) = 16/49 ≈ 0.3265',
  },
]
