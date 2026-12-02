// CardData.ts - Complete Standard 52-Card Deck and 4-Round Probability Challenge Data

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs'

export interface PlayingCardInfo {
  id: string
  suit: Suit
  suitSymbol: string
  rank: string
  color: string
  isAce: boolean
  isFaceCard: boolean
  isHeart: boolean
  value: number // Numeric value for sorting/comparisons: 2..10, J=11, Q=12, K=13, A=14
}

export interface ParlorQuestionData {
  roundIndex: number
  roundTitle: string
  questionText: string
  correctLetter: 'A' | 'B' | 'C' | 'D'
  choices: { letter: 'A' | 'B' | 'C' | 'D'; value: string }[]
  calculation: string
  explanation: string
}

export const SUITS_CONFIG: { suit: Suit; symbol: string; color: string }[] = [
  { suit: 'spades', symbol: '♠', color: '#0f172a' },
  { suit: 'hearts', symbol: '♥', color: '#b91c1c' },
  { suit: 'diamonds', symbol: '♦', color: '#b91c1c' },
  { suit: 'clubs', symbol: '♣', color: '#0f172a' },
]

export const RANKS_CONFIG = [
  { rank: '2', val: 2 },
  { rank: '3', val: 3 },
  { rank: '4', val: 4 },
  { rank: '5', val: 5 },
  { rank: '6', val: 6 },
  { rank: '7', val: 7 },
  { rank: '8', val: 8 },
  { rank: '9', val: 9 },
  { rank: '10', val: 10 },
  { rank: 'J', val: 11 },
  { rank: 'Q', val: 12 },
  { rank: 'K', val: 13 },
  { rank: 'A', val: 14 },
]

/**
 * Builds the complete 52-card standard deck (4 suits × 13 ranks, no duplicates).
 */
export function buildComplete52CardDeck(): PlayingCardInfo[] {
  const deck: PlayingCardInfo[] = []
  for (const s of SUITS_CONFIG) {
    for (const r of RANKS_CONFIG) {
      deck.push({
        id: `${r.rank}-${s.suit}`,
        suit: s.suit,
        suitSymbol: s.symbol,
        rank: r.rank,
        color: s.color,
        isAce: r.rank === 'A',
        isFaceCard: r.rank === 'J' || r.rank === 'Q' || r.rank === 'K',
        isHeart: s.suit === 'hearts',
        value: r.val,
      })
    }
  }
  return deck
}

/**
 * Performs an in-place Fisher-Yates shuffle on a card deck.
 */
export function shuffleDeck(deck: PlayingCardInfo[]): PlayingCardInfo[] {
  const copy = [...deck]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * The 4 successive card-probability challenges for Room 2: The Music Parlor.
 */
export const PARLOR_ROUNDS: ParlorQuestionData[] = [
  // Round 1 — The Ace of Fate
  {
    roundIndex: 0,
    roundTitle: 'ROUND 1: THE ACE OF FATE',
    questionText: 'What is the probability of drawing an ace from a complete standard 52-card deck?',
    correctLetter: 'B',
    choices: [
      { letter: 'A', value: '1/52' },
      { letter: 'B', value: '1/13' },
      { letter: 'C', value: '1/4' },
      { letter: 'D', value: '4/13' },
    ],
    calculation: '4 / 52 = 1 / 13',
    explanation:
      'Standard deck |S| = 52 cards.\nTotal Aces |E| = 4 (A♠, A♥, A♦, A♣).\nP(Ace) = |E| / |S| = 4 / 52 = 1 / 13 (≈ 7.69%).',
  },
  // Round 2 — The Blood-Red Heart
  {
    roundIndex: 1,
    roundTitle: 'ROUND 2: THE BLOOD-RED HEART',
    questionText: 'What is the probability of drawing a heart from a complete standard 52-card deck?',
    correctLetter: 'C',
    choices: [
      { letter: 'A', value: '1/13' },
      { letter: 'B', value: '1/2' },
      { letter: 'C', value: '1/4' },
      { letter: 'D', value: '1/3' },
    ],
    calculation: '13 / 52 = 1 / 4',
    explanation:
      'Standard deck |S| = 52 cards.\nTotal Hearts |E| = 13 (2♥ through A♥).\nP(Heart) = |E| / |S| = 13 / 52 = 1 / 4 (25.0%).',
  },
  // Round 3 — The Face Behind the Mask
  {
    roundIndex: 2,
    roundTitle: 'ROUND 3: THE FACE BEHIND THE MASK',
    questionText:
      'What is the probability of drawing a face card (Jack, Queen, or King) from a complete standard 52-card deck?',
    correctLetter: 'B',
    choices: [
      { letter: 'A', value: '1/13' },
      { letter: 'B', value: '3/13' },
      { letter: 'C', value: '1/4' },
      { letter: 'D', value: '4/13' },
    ],
    calculation: '12 / 52 = 3 / 13',
    explanation:
      'Face Cards = {Jack, Queen, King} across all 4 suits.\nFavorable outcomes |E| = 3 ranks × 4 suits = 12 cards.\nP(Face Card) = 12 / 52 = 3 / 13 (≈ 23.08%).',
  },
  // Final Challenge — Two Aces, One Fate
  {
    roundIndex: 3,
    roundTitle: 'FINAL CHALLENGE: TWO ACES, ONE FATE',
    questionText:
      'Two cards are drawn consecutively without replacement from a complete standard 52-card deck. What is the probability that both cards are aces?',
    correctLetter: 'C',
    choices: [
      { letter: 'A', value: '1/169' },
      { letter: 'B', value: '1/52' },
      { letter: 'C', value: '1/221' },
      { letter: 'D', value: '2/13' },
    ],
    calculation: '(4 / 52) × (3 / 51) = 1 / 221',
    explanation:
      'Dependent compound draw without replacement:\nCard 1: P(1st Ace) = 4 / 52.\nCard 2: 3 aces remain out of 51 cards → P(2nd Ace | 1st Ace) = 3 / 51.\nP(Both Aces) = (4/52) × (3/51) = 12 / 2652 = 1 / 221 (≈ 0.452%).',
  },
]
