import type { TutorialLessonId } from '../../../types/game'

export interface ChoiceOption {
  letter: 'A' | 'B' | 'C' | 'D'
  text: string
  isCorrect: boolean
}

export interface TutorialLessonData {
  id: TutorialLessonId
  lessonIndex: number
  tabTitle: string
  title: string
  subtitle: string
  conciseTheory: string
  workedExample: string
  practiceQuestion: string
  choices: ChoiceOption[]
  explanation: string
}

export interface MasteryQuestionData {
  index: number
  topic: string
  question: string
  choices: ChoiceOption[]
  explanation: string
}

export const TUTORIAL_LESSONS: TutorialLessonData[] = [
  {
    id: 'fundamentals',
    lessonIndex: 0,
    tabTitle: '1. BASICS',
    title: 'LESSON 1: PROBABILITY FUNDAMENTALS',
    subtitle: 'Sample Space, Favorable Events, and Ratios',
    conciseTheory:
      'Probability measures the likelihood of an event occurring among equally likely outcomes.\n' +
      '• Sample Space (S): The set of all possible outcomes.\n' +
      '• Favorable Event (E): The specific subset of outcomes we are interested in.\n' +
      '• Fundamental Formula: P(E) = |E| / |S| (Favorable Outcomes ÷ Total Outcomes).\n' +
      'Probability is always bounded between 0 (impossible) and 1 (certain).',
    workedExample:
      'WORKED EXAMPLE (Standard Fair 6-Sided Die):\n' +
      '• Sample space S = {1, 2, 3, 4, 5, 6} → |S| = 6 outcomes.\n' +
      '• Event E (Even number) = {2, 4, 6} → |E| = 3 favorable outcomes.\n' +
      '• P(Even) = |E| / |S| = 3 / 6 = 1 / 2 (or 50%).',
    practiceQuestion:
      'A fair 6-sided die is rolled. What is the theoretical probability of rolling a number strictly greater than 4?',
    choices: [
      { letter: 'A', text: '1/6', isCorrect: false },
      { letter: 'B', text: '1/3', isCorrect: true },
      { letter: 'C', text: '1/2', isCorrect: false },
      { letter: 'D', text: '2/3', isCorrect: false },
    ],
    explanation:
      'The outcomes strictly greater than 4 on a standard die are {5, 6} (2 outcomes). Total outcomes = 6. Therefore, P(X > 4) = 2/6 = 1/3.',
  },
  {
    id: 'dice',
    lessonIndex: 1,
    tabTitle: '2. DICE',
    title: 'LESSON 2: DICE PROBABILITY & TRIALS',
    subtitle: 'Theoretical Probability vs. Observed Empirical Outcomes',
    conciseTheory:
      'A single die roll is uniform: every face has probability 1/6.\n' +
      '• Event subsets can combine conditions using OR (e.g. Odd OR 6).\n' +
      '• Theoretical probability is fixed by mathematics.\n' +
      '• Empirical probability is observed from real trials (Favorable Rolls ÷ Total Rolls).\n' +
      'By the Law of Large Numbers, empirical frequency converges to theoretical probability as trials increase.',
    workedExample:
      'THEORY VS. EMPIRICAL OBSERVATION:\n' +
      '• Theoretical: P(Even) = 3/6 = 0.50 (exact mathematical truth).\n' +
      '• In 10 real rolls, you might observe 6 evens: P_emp = 6/10 = 0.60.\n' +
      'The random outcome of an experimental roll does NOT alter the mathematical probability!',
    practiceQuestion:
      'A fair 6-sided die is rolled. What is the theoretical probability of rolling an odd number OR a 6?',
    choices: [
      { letter: 'A', text: '1/2', isCorrect: false },
      { letter: 'B', text: '2/3', isCorrect: true },
      { letter: 'C', text: '1/3', isCorrect: false },
      { letter: 'D', text: '5/6', isCorrect: false },
    ],
    explanation:
      'Odd numbers are {1, 3, 5} (3 faces), and the number 6 is {6} (1 face). The combined favorable set is {1, 3, 5, 6} (4 faces). P = 4/6 = 2/3.',
  },
  {
    id: 'cards',
    lessonIndex: 2,
    tabTitle: '3. CARDS',
    title: 'LESSON 3: CARD PROBABILITY',
    subtitle: 'The Standard 52-Card Deck Hierarchy & Suit Counts',
    conciseTheory:
      'A complete standard playing card deck contains exactly 52 cards:\n' +
      '• 4 Suits: Spades (♠), Hearts (♥), Diamonds (♦), Clubs (♣) — 13 cards each.\n' +
      '• 13 Ranks per suit: Ace, 2 through 10, Jack, Queen, King.\n' +
      '• Exactly 4 cards of each rank (one per suit: e.g. 4 Aces, 4 Kings).\n' +
      '• 12 Face cards total (4 Jacks, 4 Queens, 4 Kings).',
    workedExample:
      'DRAWING AN ACE FROM A FRESH DECK:\n' +
      '• Total population N = 52 unique cards.\n' +
      '• Favorable cards: {A♠, A♥, A♦, A♣} → 4 Aces.\n' +
      '• P(Ace) = 4 / 52 = 1 / 13 (approx 7.69%).',
    practiceQuestion:
      'From a complete standard 52-card deck, what is the probability of drawing any Heart (♥)?',
    choices: [
      { letter: 'A', text: '1/13', isCorrect: false },
      { letter: 'B', text: '1/4', isCorrect: true },
      { letter: 'C', text: '1/52', isCorrect: false },
      { letter: 'D', text: '4/13', isCorrect: false },
    ],
    explanation:
      'There are 13 Hearts in a standard deck of 52 cards. P(Heart) = 13/52 = 1/4 (25%).',
  },
  {
    id: 'replacement',
    lessonIndex: 3,
    tabTitle: '4. URNS',
    title: 'LESSON 4: WITH VS. WITHOUT REPLACEMENT',
    subtitle: 'Population Depletion and Sample Space Mutation',
    conciseTheory:
      'When drawing items sequentially from an urn:\n' +
      '• WITH Replacement: The drawn item is returned. The sample space resets, keeping successive draws independent: P(A and B) = P(A) × P(B).\n' +
      '• WITHOUT Replacement: The drawn item is removed. Both the favorable count and total denominator decrease: P(A and B) = P(A) × P(B | A).\n' +
      'Removing items dynamically updates all subsequent probabilities!',
    workedExample:
      'URN WITH 3 RED AND 2 BLUE BALLS (Total = 5):\n' +
      '• Without replacement (2 Red): Draw 1 is 3/5. Draw 2 has 2 Red out of 4 remaining balls (2/4).\n' +
      '  P(Both Red) = (3/5) × (2/4) = 6/20 = 3/10 (30%).\n' +
      '• With replacement (2 Red): Draw 1 is 3/5. Ball is returned. Draw 2 is 3/5.\n' +
      '  P(Both Red) = (3/5) × (3/5) = 9/25 (36%).',
    practiceQuestion:
      'The urn has 3 red and 2 blue balls (5 total). If two balls are drawn WITHOUT replacement, what is the probability that both are blue?',
    choices: [
      { letter: 'A', text: '4/25', isCorrect: false },
      { letter: 'B', text: '1/10', isCorrect: true },
      { letter: 'C', text: '1/5', isCorrect: false },
      { letter: 'D', text: '2/5', isCorrect: false },
    ],
    explanation:
      'Draw 1 (Blue) = 2/5. One blue ball is removed, leaving 1 blue out of 4 total balls. Draw 2 (Blue | 1st Blue) = 1/4. P(Both Blue) = (2/5) × (1/4) = 2/20 = 1/10.',
  },
  {
    id: 'independent',
    lessonIndex: 4,
    tabTitle: '5. JOINT',
    title: 'LESSON 5: INDEPENDENT & COMBINED EVENTS',
    subtitle: 'The Multiplication Rule (AND) and Addition Rule (OR)',
    conciseTheory:
      '• Independent Events: The outcome of event A does not influence event B.\n' +
      '  Multiplication Rule: P(A AND B) = P(A) × P(B).\n' +
      '• Combined Overlapping Events: When events can occur together:\n' +
      '  Addition Rule: P(A OR B) = P(A) + P(B) − P(A AND B).\n' +
      '  Subtracting the intersection prevents counting shared outcomes twice.',
    workedExample:
      'COIN FLIP & DIE ROLL:\n' +
      '• P(Tails AND Die > 4) = P(Tails) × P(Die > 4) = (1/2) × (2/6) = 2/12 = 1/6.\n' +
      '• P(Heads OR Odd Die) = P(Heads) + P(Odd) − P(Heads AND Odd)\n' +
      '  = 1/2 + 1/2 − (1/2 × 1/2) = 1 − 1/4 = 3/4 (75%).',
    practiceQuestion:
      'A fair coin is flipped and a fair 6-sided die is rolled. What is the probability of getting Heads AND rolling a 3 or higher ({3, 4, 5, 6})?',
    choices: [
      { letter: 'A', text: '1/6', isCorrect: false },
      { letter: 'B', text: '1/3', isCorrect: true },
      { letter: 'C', text: '1/2', isCorrect: false },
      { letter: 'D', text: '2/3', isCorrect: false },
    ],
    explanation:
      'Coin and die are independent. P(Heads) = 1/2. Die outcomes >= 3 are {3, 4, 5, 6} (4 outcomes out of 6, or 2/3). P(Heads AND >= 3) = (1/2) × (2/3) = 2/6 = 1/3.',
  },
  {
    id: 'bayesian',
    lessonIndex: 5,
    tabTitle: '6. BAYES',
    title: 'LESSON 6: CONDITIONAL PROBABILITY & BAYES',
    subtitle: 'Why the Denominator Must Include True and False Alerts',
    conciseTheory:
      'Conditional probability P(A | B) is the probability of event A given that condition B has occurred.\n' +
      'Formula: P(A | B) = P(A ∩ B) / P(B).\n' +
      '• The "Base Rate Fallacy" occurs when people forget how many harmless cases exist.\n' +
      '• Even a low false-alarm rate produces many false positives when the population is large!\n' +
      '• The denominator MUST be ALL alerts: Total Alerts = True Alerts + False Alerts.',
    workedExample:
      'SECURITY SYSTEM ANALYSIS (1,000 cases):\n' +
      '• 20 Real-danger cases: Alarm correctly alerts on 18 (2 missed).\n' +
      '• 980 Harmless cases: Alarm falsely alerts on 49 (931 quiet).\n' +
      'Question: Given that the alarm sounds, what is the probability of real danger?\n' +
      '• Total Alerts = 18 True + 49 False = 67 alerts.\n' +
      '• P(Danger | Alert) = 18 / (18 + 49) = 18/67 ≈ 26.87%.',
    practiceQuestion:
      'In a medical test of 500 patients: 10 have a condition (8 test positive, 2 missed). 490 are healthy, but 32 trigger false alarms. Given a positive test, what is the probability the patient has the condition?',
    choices: [
      { letter: 'A', text: '8/10', isCorrect: false },
      { letter: 'B', text: '1/5', isCorrect: true },
      { letter: 'C', text: '8/500', isCorrect: false },
      { letter: 'D', text: '32/40', isCorrect: false },
    ],
    explanation:
      'Total positive alarms = 8 (true positives) + 32 (false positives) = 40 alarms. Of those 40 alarms, only 8 represent the actual condition. P = 8/40 = 1/5 (20%).',
  },
]

export const MASTERY_QUESTIONS: MasteryQuestionData[] = [
  {
    index: 0,
    topic: '1. Basic Sample Space',
    question:
      'A velvet pouch contains 8 brass tokens numbered 1 through 8. One token is drawn at random. What is the probability of drawing a multiple of 3 (tokens {3, 6})?',
    choices: [
      { letter: 'A', text: '1/8', isCorrect: false },
      { letter: 'B', text: '1/4', isCorrect: true },
      { letter: 'C', text: '3/8', isCorrect: false },
      { letter: 'D', text: '1/2', isCorrect: false },
    ],
    explanation:
      'Multiples of 3 between 1 and 8 are {3, 6} (2 favorable tokens). Total tokens = 8. P = 2/8 = 1/4.',
  },
  {
    index: 1,
    topic: '2. Card Probability',
    question:
      'From a complete standard 52-card deck, what is the probability of drawing a King or a Queen in a single draw?',
    choices: [
      { letter: 'A', text: '1/13', isCorrect: false },
      { letter: 'B', text: '2/13', isCorrect: true },
      { letter: 'C', text: '1/4', isCorrect: false },
      { letter: 'D', text: '4/13', isCorrect: false },
    ],
    explanation:
      'A 52-card deck has 4 Kings and 4 Queens (8 cards total). P(King or Queen) = 8/52 = 2/13.',
  },
  {
    index: 2,
    topic: '3. Sampling Without Replacement',
    question:
      'A jewelry chest holds 5 gold medallions and 3 silver medallions (8 total). Two medallions are drawn without replacement. What is the probability that both are silver?',
    choices: [
      { letter: 'A', text: '9/64', isCorrect: false },
      { letter: 'B', text: '3/28', isCorrect: true },
      { letter: 'C', text: '1/4', isCorrect: false },
      { letter: 'D', text: '3/8', isCorrect: false },
    ],
    explanation:
      'First silver draw: 3/8. Since it is kept out, 2 silver remain out of 7 medallions: 2/7. P(Both Silver) = (3/8) × (2/7) = 6/56 = 3/28.',
  },
  {
    index: 3,
    topic: '4. Independent Events',
    question:
      'A fair 6-sided die is rolled twice in succession. What is the probability of rolling a 5 or 6 on the first roll AND an odd number on the second roll?',
    choices: [
      { letter: 'A', text: '1/12', isCorrect: false },
      { letter: 'B', text: '1/6', isCorrect: true },
      { letter: 'C', text: '1/3', isCorrect: false },
      { letter: 'D', text: '5/6', isCorrect: false },
    ],
    explanation:
      'The two rolls are independent. Roll 1: {5, 6} = 2/6 = 1/3. Roll 2: {1, 3, 5} = 3/6 = 1/2. P = (1/3) × (1/2) = 1/6.',
  },
  {
    index: 4,
    topic: '5. Bayesian Reasoning',
    question:
      'Out of 1,000 security scans:\n• 15 detect real intruders (12 trigger alarms, 3 missed).\n• 985 are safe, but produce 28 false alarms.\nGiven that an alarm sounds, what is the probability a real intruder is present?',
    choices: [
      { letter: 'A', text: '12/15', isCorrect: false },
      { letter: 'B', text: '3/10', isCorrect: true },
      { letter: 'C', text: '15/1000', isCorrect: false },
      { letter: 'D', text: '28/40', isCorrect: false },
    ],
    explanation:
      'Total alarms = 12 (true) + 28 (false) = 40 alarms. Real intruder alarms = 12. P(Intruder | Alarm) = 12/40 = 3/10 (30%).',
  },
]

