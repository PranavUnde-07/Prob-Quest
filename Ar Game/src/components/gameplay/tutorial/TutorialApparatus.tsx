import { useState, useCallback, useRef, useEffect, Suspense } from 'react'
import { Text } from '@react-three/drei'
import { useGameStore } from '../../../stores/gameStore'

export interface TutorialApparatusProps {
  activeLessonIndex: number
}

// 52-card suit and rank definitions for tutorial
const SUITS = [
  { symbol: '♠', name: 'Spades', color: '#0f172a' },
  { symbol: '♥', name: 'Hearts', color: '#dc2626' },
  { symbol: '♦', name: 'Diamonds', color: '#dc2626' },
  { symbol: '♣', name: 'Clubs', color: '#0f172a' },
]

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

export interface CardItem {
  rank: string
  suit: string
  color: string
}

function createFullDeck(): CardItem[] {
  const deck: CardItem[] = []
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit: suit.symbol, color: suit.color })
    }
  }
  return deck
}

export interface TutorialApparatusController {
  // Die (Stations 1 & 4)
  dieValue: number
  dieRollCount: number
  dieEvenCount: number
  handleRollDie: () => void
  // Cards (Station 2)
  cardDeck: CardItem[]
  drawnCard: CardItem | null
  cardsDrawnCount: number
  handleDrawCard: () => void
  handleResetCards: () => void
  // Urn (Station 3)
  withReplacement: boolean
  urnRed: number
  urnBlue: number
  lastDrawnBallColor: 'red' | 'blue' | null
  urnDrawHistory: ('red' | 'blue')[]
  handleDrawUrnBall: () => void
  handleToggleReplacement: () => void
  handleResetUrn: () => void
  // Coin (Station 4)
  coinSide: 'HEADS' | 'TAILS'
  coinFlips: number
  handleFlipCoin: () => void
}

/**
 * Shared state hook for all five Probability Workshop apparatus tables.
 * Preserves a single authoritative state and exposes window.__TUTORIAL_APPARATUS__.
 */
export function useTutorialApparatusState(): TutorialApparatusController {
  // 1. Die State (Lessons 0, 1, 4)
  const [dieValue, setDieValue] = useState<number>(3)
  const [dieRollCount, setDieRollCount] = useState<number>(0)
  const [dieEvenCount, setDieEvenCount] = useState<number>(0)

  const dieValueRef = useRef(dieValue)
  const dieRollCountRef = useRef(dieRollCount)
  const dieEvenCountRef = useRef(dieEvenCount)

  // 2. Card Deck State (Lesson 2)
  const [cardDeck, setCardDeck] = useState<CardItem[]>(() => createFullDeck())
  const [drawnCard, setDrawnCard] = useState<CardItem | null>({
    rank: 'A',
    suit: '♠',
    color: '#0f172a',
  })
  const [cardsDrawnCount, setCardsDrawnCount] = useState<number>(1)

  const cardDeckRef = useRef(cardDeck)
  const drawnCardRef = useRef(drawnCard)
  const cardsDrawnCountRef = useRef(cardsDrawnCount)

  // 3. Transparent Urn State (Lesson 3)
  const [withReplacement, setWithReplacement] = useState<boolean>(false)
  const [urnRed, setUrnRed] = useState<number>(3)
  const [urnBlue, setUrnBlue] = useState<number>(2)
  const [lastDrawnBallColor, setLastDrawnBallColor] = useState<'red' | 'blue' | null>(null)
  const [urnDrawHistory, setUrnDrawHistory] = useState<('red' | 'blue')[]>([])

  const urnRedRef = useRef(urnRed)
  const urnBlueRef = useRef(urnBlue)
  const withReplacementRef = useRef(withReplacement)
  const urnDrawHistoryRef = useRef(urnDrawHistory)

  // 4. Coin State (Lesson 4)
  const [coinSide, setCoinSide] = useState<'HEADS' | 'TAILS'>('HEADS')
  const [coinFlips, setCoinFlips] = useState<number>(0)

  const coinSideRef = useRef(coinSide)
  const coinFlipsRef = useRef(coinFlips)

  const handleRollDie = useCallback(() => {
    const nextVal = Math.floor(Math.random() * 6) + 1
    dieValueRef.current = nextVal
    dieRollCountRef.current += 1
    if (nextVal % 2 === 0) dieEvenCountRef.current += 1
    setDieValue(nextVal)
    setDieRollCount(dieRollCountRef.current)
    setDieEvenCount(dieEvenCountRef.current)
  }, [])

  const handleDrawCard = useCallback(() => {
    let deck = cardDeckRef.current
    if (deck.length === 0) {
      deck = [...createFullDeck()].sort(() => Math.random() - 0.5)
    }
    const idx = Math.floor(Math.random() * deck.length)
    const card = deck[idx]
    const remaining = [...deck.slice(0, idx), ...deck.slice(idx + 1)]
    cardDeckRef.current = remaining
    drawnCardRef.current = card
    cardsDrawnCountRef.current += 1
    setCardDeck(remaining)
    setDrawnCard(card)
    setCardsDrawnCount(cardsDrawnCountRef.current)
  }, [])

  const handleResetCards = useCallback(() => {
    const full = createFullDeck()
    cardDeckRef.current = full
    drawnCardRef.current = { rank: 'A', suit: '♥', color: '#dc2626' }
    cardsDrawnCountRef.current = 0
    setCardDeck(full)
    setDrawnCard({ rank: 'A', suit: '♥', color: '#dc2626' })
    setCardsDrawnCount(0)
  }, [])

  const handleDrawUrnBall = useCallback(() => {
    const total = urnRedRef.current + urnBlueRef.current
    if (total === 0) {
      urnRedRef.current = 3
      urnBlueRef.current = 2
      urnDrawHistoryRef.current = []
      setUrnRed(3)
      setUrnBlue(2)
      setUrnDrawHistory([])
      setLastDrawnBallColor(null)
      return
    }

    const isRed = Math.random() < urnRedRef.current / total
    const color: 'red' | 'blue' = isRed ? 'red' : 'blue'
    setLastDrawnBallColor(color)
    urnDrawHistoryRef.current = [color, ...urnDrawHistoryRef.current].slice(0, 4) as (
      | 'red'
      | 'blue'
    )[]
    setUrnDrawHistory(urnDrawHistoryRef.current)

    if (!withReplacementRef.current) {
      if (isRed) {
        urnRedRef.current = Math.max(0, urnRedRef.current - 1)
        setUrnRed(urnRedRef.current)
      } else {
        urnBlueRef.current = Math.max(0, urnBlueRef.current - 1)
        setUrnBlue(urnBlueRef.current)
      }
    }
  }, [])

  const handleToggleReplacement = useCallback(() => {
    withReplacementRef.current = !withReplacementRef.current
    setWithReplacement(withReplacementRef.current)
  }, [])

  const handleResetUrn = useCallback(() => {
    urnRedRef.current = 3
    urnBlueRef.current = 2
    urnDrawHistoryRef.current = []
    setUrnRed(3)
    setUrnBlue(2)
    setUrnDrawHistory([])
    setLastDrawnBallColor(null)
  }, [])

  const handleFlipCoin = useCallback(() => {
    const side: 'HEADS' | 'TAILS' = Math.random() < 0.5 ? 'HEADS' : 'TAILS'
    coinSideRef.current = side
    coinFlipsRef.current += 1
    setCoinSide(side)
    setCoinFlips(coinFlipsRef.current)
  }, [])

  // Expose inspection object for tests
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __TUTORIAL_APPARATUS__: unknown }).__TUTORIAL_APPARATUS__ = {
        getDieState: () => ({
          value: dieValueRef.current,
          rolls: dieRollCountRef.current,
          evens: dieEvenCountRef.current,
        }),
        rollDie: handleRollDie,
        getCardState: () => ({
          drawnCard: drawnCardRef.current,
          remaining: cardDeckRef.current.length,
          totalDrawn: cardsDrawnCountRef.current,
        }),
        drawCard: handleDrawCard,
        resetCards: handleResetCards,
        getUrnState: () => ({
          red: urnRedRef.current,
          blue: urnBlueRef.current,
          withReplacement: withReplacementRef.current,
          history: urnDrawHistoryRef.current,
        }),
        drawUrnBall: handleDrawUrnBall,
        toggleReplacement: handleToggleReplacement,
        resetUrn: handleResetUrn,
        getCoinState: () => ({
          side: coinSideRef.current,
          flips: coinFlipsRef.current,
        }),
        flipCoin: handleFlipCoin,
      }
    }
  }, [
    handleRollDie,
    handleDrawCard,
    handleResetCards,
    handleDrawUrnBall,
    handleToggleReplacement,
    handleResetUrn,
    handleFlipCoin,
  ])

  return {
    dieValue,
    dieRollCount,
    dieEvenCount,
    handleRollDie,
    cardDeck,
    drawnCard,
    cardsDrawnCount,
    handleDrawCard,
    handleResetCards,
    withReplacement,
    urnRed,
    urnBlue,
    lastDrawnBallColor,
    urnDrawHistory,
    handleDrawUrnBall,
    handleToggleReplacement,
    handleResetUrn,
    coinSide,
    coinFlips,
    handleFlipCoin,
  }
}

/* ============================================================================
 * STATION 1 APPARATUS — DICE EXPERIMENT (Lessons 1 & 2)
 * ============================================================================ */
export function DiceStationApparatus({
  apparatus,
  showEmpiricalComparison = true,
}: {
  apparatus: TutorialApparatusController
  showEmpiricalComparison?: boolean
}) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  return (
    <group position={[0, 0, 0.04]}>
      {/* Wooden Dice Tray with Raised Rim */}
      <group position={[-0.24, 0, 0]}>
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <boxGeometry args={[0.46, 0.04, 0.42]} />
          <meshStandardMaterial color="#2d1b10" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.041, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.4, 0.36]} />
          <meshStandardMaterial color="#064e3b" roughness={0.9} />
        </mesh>

        {/* Primary Interactive 6-Sided Die */}
        <group position={[0, 0.08, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.075, 0.075, 0.075]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.3} metalness={0.05} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.039, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.05}
              color="#000000"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {apparatus.dieValue.toString()}
            </Text>
          </Suspense>
        </group>

        {/* Decorative Reference Brass Die resting beside tray */}
        <mesh position={[0.13, 0.062, -0.1]} rotation={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[0.042, 0.042, 0.042]} />
          <meshStandardMaterial color="#c49a45" metalness={0.82} roughness={0.3} />
        </mesh>
      </group>

      {/* Right-side Brass Trial Counter Stand & Roll Control */}
      <group position={[0.36, 0, 0]}>
        {/* Brass Counter Stand */}
        <mesh position={[0, 0.08, -0.06]} rotation={[-0.35, 0, 0]} castShadow>
          <boxGeometry args={[0.56, 0.14, 0.02]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
        <Suspense fallback={null}>
          <Text
            position={[0, 0.105, -0.042]}
            rotation={[-0.35, 0, 0]}
            fontSize={0.025}
            color="#fef08a"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
          >
            {`Die Face: [ ${apparatus.dieValue} ] | Trials: ${apparatus.dieRollCount} (Evens: ${apparatus.dieEvenCount})`}
          </Text>
          {showEmpiricalComparison && (
            <Text
              position={[0, 0.065, -0.028]}
              rotation={[-0.35, 0, 0]}
              fontSize={0.02}
              color="#93c5fd"
              anchorX="center"
              anchorY="middle"
            >
              {apparatus.dieRollCount > 0
                ? `Observed: ${(apparatus.dieEvenCount / apparatus.dieRollCount).toFixed(2)} vs Theory: 0.50`
                : 'Theory P(Even) = 3/6 = 0.50'}
            </Text>
          )}
        </Suspense>

        {/* Interactive "ROLL DIE" Button */}
        <group
          position={[0, 0.022, 0.14]}
          onClick={(e) => {
            e.stopPropagation()
            apparatus.handleRollDie()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setInteractionPrompt('Interact: Roll Fair 6-Sided Die')
          }}
          onPointerOut={() => setInteractionPrompt(null)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.36, 0.032, 0.1]} />
            <meshStandardMaterial color="#854d0e" roughness={0.4} metalness={0.6} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.018, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.03}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              ROLL DIE
            </Text>
          </Suspense>
        </group>
      </group>
    </group>
  )
}

/* ============================================================================
 * STATION 2 APPARATUS — CARD EXPERIMENT (Lesson 3)
 * ============================================================================ */
export function CardStationApparatus({ apparatus }: { apparatus: TutorialApparatusController }) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  return (
    <group position={[0, 0, 0.04]}>
      {/* Left: 52-Card Deck Stack */}
      <group position={[-0.34, 0, -0.02]}>
        <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.18, 0.05, 0.26]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.051, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.16, 0.24]} />
          <meshStandardMaterial color="#991b1b" roughness={0.4} />
        </mesh>
        {/* Brass Deck Holder Corners */}
        <mesh position={[0, 0.008, 0]}>
          <boxGeometry args={[0.2, 0.014, 0.28]} />
          <meshStandardMaterial color="#8c6c2d" metalness={0.8} roughness={0.32} />
        </mesh>
      </group>

      {/* Center: Velvet Card Drawing Surface & Face-Up Card */}
      <group position={[0.04, 0, -0.02]}>
        <mesh position={[0, 0.008, 0]} receiveShadow>
          <boxGeometry args={[0.28, 0.014, 0.34]} />
          <meshStandardMaterial color="#0f172a" roughness={0.8} />
        </mesh>
        {apparatus.drawnCard && (
          <group position={[0, 0.017, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[0.19, 0.27]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.22} />
            </mesh>
            <Suspense fallback={null}>
              <Text
                position={[0, 0.005, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.068}
                color={apparatus.drawnCard.color}
                anchorX="center"
                anchorY="middle"
                fontWeight="bold"
              >
                {`${apparatus.drawnCard.rank} ${apparatus.drawnCard.suit}`}
              </Text>
              <Text
                position={[-0.068, 0.005, -0.1]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.024}
                color={apparatus.drawnCard.color}
                anchorX="center"
                anchorY="middle"
              >
                {apparatus.drawnCard.rank}
              </Text>
            </Suspense>
          </group>
        )}
      </group>

      {/* Right: Controls & Deck Stats */}
      <group position={[0.45, 0, 0]}>
        <Suspense fallback={null}>
          <Text
            position={[0, 0.09, -0.08]}
            rotation={[-0.35, 0, 0]}
            fontSize={0.022}
            color="#e2e8f0"
            anchorX="center"
            anchorY="middle"
          >
            {`Deck: ${apparatus.cardDeck.length} / 52`}
          </Text>
          <Text
            position={[0, 0.055, -0.06]}
            rotation={[-0.35, 0, 0]}
            fontSize={0.018}
            color="#93c5fd"
            anchorX="center"
            anchorY="middle"
          >
            {'4 Suits (♠ ♥ ♦ ♣) × 13'}
          </Text>
        </Suspense>

        {/* DEAL CARD Button */}
        <group
          position={[0, 0.022, 0.06]}
          onClick={(e) => {
            e.stopPropagation()
            apparatus.handleDrawCard()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setInteractionPrompt('Interact: Deal Card from 52-Card Deck')
          }}
          onPointerOut={() => setInteractionPrompt(null)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.3, 0.03, 0.085]} />
            <meshStandardMaterial color="#1e3a8a" roughness={0.4} metalness={0.5} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.016, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.026}
              color="#93c5fd"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              DEAL CARD
            </Text>
          </Suspense>
        </group>

        {/* RESET (52) Button */}
        <group
          position={[0, 0.022, 0.17]}
          onClick={(e) => {
            e.stopPropagation()
            apparatus.handleResetCards()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setInteractionPrompt('Interact: Reset to Full 52 Cards')
          }}
          onPointerOut={() => setInteractionPrompt(null)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.26, 0.028, 0.072]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.015, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.022}
              color="#e2e8f0"
              anchorX="center"
              anchorY="middle"
            >
              RESET (52)
            </Text>
          </Suspense>
        </group>
      </group>
    </group>
  )
}

/* ============================================================================
 * STATION 3 APPARATUS — URN EXPERIMENT (Lesson 4)
 * ============================================================================ */
export function UrnStationApparatus({ apparatus }: { apparatus: TutorialApparatusController }) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  return (
    <group position={[0, 0, 0.04]}>
      {/* Left: Transparent Urn with Visible Red & Blue Balls */}
      <group position={[-0.36, 0, -0.02]}>
        {/* Brass-rimmed Urn Pedestal */}
        <mesh position={[0, 0.028, 0]} receiveShadow>
          <cylinderGeometry args={[0.17, 0.19, 0.056, 20]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.058, 0]}>
          <torusGeometry args={[0.155, 0.008, 8, 20]} />
          <meshStandardMaterial color="#c49a45" metalness={0.85} roughness={0.3} />
        </mesh>

        {/* Lightweight Transparent Glass Cylinder (VR-optimized, no transmission pass) */}
        <mesh position={[0, 0.19, 0]}>
          <cylinderGeometry args={[0.15, 0.15, 0.26, 20, 1, true]} />
          <meshStandardMaterial
            color="#93c5fd"
            transparent
            opacity={0.28}
            roughness={0.12}
            metalness={0.15}
            depthWrite={false}
          />
        </mesh>
        {/* Top Brass Rim */}
        <mesh position={[0, 0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.15, 0.009, 8, 20]} />
          <meshStandardMaterial color="#c49a45" metalness={0.85} roughness={0.3} />
        </mesh>

        {/* Red Balls inside Urn */}
        {Array.from({ length: apparatus.urnRed }).map((_, i) => {
          const angle = (i * Math.PI * 2) / 3
          const r = 0.068
          return (
            <mesh
              key={`red-${i}`}
              position={[Math.cos(angle) * r, 0.1 + (i % 2) * 0.045, Math.sin(angle) * r]}
            >
              <sphereGeometry args={[0.035, 14, 14]} />
              <meshStandardMaterial color="#dc2626" roughness={0.3} metalness={0.1} />
            </mesh>
          )
        })}

        {/* Blue Balls inside Urn */}
        {Array.from({ length: apparatus.urnBlue }).map((_, i) => {
          const angle = Math.PI / 4 + i * Math.PI
          const r = 0.06
          return (
            <mesh key={`blue-${i}`} position={[Math.cos(angle) * r, 0.17, Math.sin(angle) * r]}>
              <sphereGeometry args={[0.035, 14, 14]} />
              <meshStandardMaterial color="#2563eb" roughness={0.3} metalness={0.1} />
            </mesh>
          )
        })}
      </group>

      {/* Center-Right: Separate Drawn-Ball Inspection & Return Tray */}
      <group position={[0.14, 0, -0.02]}>
        <mesh position={[0, 0.014, 0]} receiveShadow>
          <boxGeometry args={[0.4, 0.028, 0.28]} />
          <meshStandardMaterial color="#1f140d" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.029, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.35, 0.23]} />
          <meshStandardMaterial color="#0f172a" roughness={0.85} />
        </mesh>

        <Suspense fallback={null}>
          <Text
            position={[0, 0.032, -0.085]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.018}
            color="#fef08a"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
          >
            {apparatus.withReplacement ? 'RETURN TRAY (REPLACED)' : 'DRAWN BALLS (REMOVED)'}
          </Text>
          <Text
            position={[0, 0.032, 0.085]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.017}
            color="#cbd5e1"
            anchorX="center"
            anchorY="middle"
          >
            {`Urn: ${apparatus.urnRed}R + ${apparatus.urnBlue}B = ${apparatus.urnRed + apparatus.urnBlue}`}
          </Text>
        </Suspense>

        {/* Visible Drawn Balls resting in separate tray */}
        {apparatus.urnDrawHistory.map((ballCol, idx) => (
          <mesh key={`hist-${idx}`} position={[-0.11 + idx * 0.075, 0.058, 0]}>
            <sphereGeometry args={[0.03, 14, 14]} />
            <meshStandardMaterial
              color={ballCol === 'red' ? '#ef4444' : '#3b82f6'}
              roughness={0.25}
            />
          </mesh>
        ))}
      </group>

      {/* Front Controls Row: DRAW BALL, MODE TOGGLE, RESET URN */}
      <group position={[0, 0.022, 0.19]}>
        {/* DRAW BALL */}
        <group
          position={[-0.4, 0, 0]}
          onClick={(e) => {
            e.stopPropagation()
            apparatus.handleDrawUrnBall()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setInteractionPrompt('Interact: Draw Ball from Urn')
          }}
          onPointerOut={() => setInteractionPrompt(null)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.28, 0.03, 0.085]} />
            <meshStandardMaterial color="#047857" roughness={0.4} metalness={0.5} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.016, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.024}
              color="#a7f3d0"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              DRAW BALL
            </Text>
          </Suspense>
        </group>

        {/* MODE SWITCH */}
        <group
          position={[0.04, 0, 0]}
          onClick={(e) => {
            e.stopPropagation()
            apparatus.handleToggleReplacement()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setInteractionPrompt(
              apparatus.withReplacement
                ? 'Switch to: WITHOUT REPLACEMENT'
                : 'Switch to: WITH REPLACEMENT'
            )
          }}
          onPointerOut={() => setInteractionPrompt(null)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.03, 0.085]} />
            <meshStandardMaterial
              color={apparatus.withReplacement ? '#1d4ed8' : '#b45309'}
              roughness={0.4}
              metalness={0.5}
            />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.016, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.021}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {apparatus.withReplacement ? 'MODE: WITH REPL.' : 'MODE: NO REPL.'}
            </Text>
          </Suspense>
        </group>

        {/* RESET URN */}
        <group
          position={[0.46, 0, 0]}
          onClick={(e) => {
            e.stopPropagation()
            apparatus.handleResetUrn()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setInteractionPrompt('Interact: Refill Urn (3 Red, 2 Blue)')
          }}
          onPointerOut={() => setInteractionPrompt(null)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.26, 0.03, 0.085]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.016, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.022}
              color="#e2e8f0"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              RESET URN
            </Text>
          </Suspense>
        </group>
      </group>
    </group>
  )
}

/* ============================================================================
 * STATION 4 APPARATUS — COIN & DICE JOINT EXPERIMENT (Lesson 5)
 * ============================================================================ */
export function CoinDiceStationApparatus({
  apparatus,
}: {
  apparatus: TutorialApparatusController
}) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  return (
    <group position={[0, 0, 0.04]}>
      {/* LEFT ZONE: COIN MECHANISM */}
      <group position={[-0.38, 0, 0]}>
        <Suspense fallback={null}>
          <Text
            position={[0, 0.008, -0.17]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.02}
            color="#fde047"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
          >
            COIN ZONE (P = 1/2)
          </Text>
        </Suspense>

        {/* Slate Coin Pedestal */}
        <mesh position={[0, 0.02, -0.02]} receiveShadow>
          <cylinderGeometry args={[0.13, 0.15, 0.04, 20]} />
          <meshStandardMaterial color="#334155" roughness={0.55} />
        </mesh>

        {/* Antique Brass Coin */}
        <group position={[0, 0.052, -0.02]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.085, 0.085, 0.014, 24]} />
            <meshStandardMaterial color="#eab308" metalness={0.85} roughness={0.25} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.009, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.034}
              color="#451a03"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {apparatus.coinSide === 'HEADS' ? 'H' : 'T'}
            </Text>
          </Suspense>
        </group>

        {/* FLIP COIN Button */}
        <group
          position={[0, 0.022, 0.16]}
          onClick={(e) => {
            e.stopPropagation()
            apparatus.handleFlipCoin()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setInteractionPrompt('Interact: Flip Fair Coin')
          }}
          onPointerOut={() => setInteractionPrompt(null)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.3, 0.03, 0.085]} />
            <meshStandardMaterial color="#ca8a04" roughness={0.4} metalness={0.6} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.016, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.024}
              color="#451a03"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              FLIP COIN
            </Text>
          </Suspense>
        </group>
      </group>

      {/* CENTRAL BRASS DIVIDER STRIP (Visually separates Coin & Dice zones) */}
      <mesh position={[0, 0.012, 0.02]}>
        <boxGeometry args={[0.022, 0.024, 0.44]} />
        <meshStandardMaterial color="#c49a45" metalness={0.85} roughness={0.28} />
      </mesh>
      <Suspense fallback={null}>
        <Text
          position={[0, 0.032, -0.02]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.024}
          color="#fef08a"
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
        >
          ×
        </Text>
      </Suspense>

      {/* RIGHT ZONE: DICE MECHANISM */}
      <group position={[0.38, 0, 0]}>
        <Suspense fallback={null}>
          <Text
            position={[0, 0.008, -0.17]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.02}
            color="#93c5fd"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
          >
            DICE ZONE (P = 1/6)
          </Text>
        </Suspense>

        {/* Compact Dice Tray */}
        <mesh position={[0, 0.018, -0.02]} receiveShadow>
          <boxGeometry args={[0.3, 0.036, 0.24]} />
          <meshStandardMaterial color="#2d1b10" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.037, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.25, 0.19]} />
          <meshStandardMaterial color="#064e3b" roughness={0.9} />
        </mesh>

        {/* Physical 6-Sided Die */}
        <group position={[0, 0.072, -0.02]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.068, 0.068, 0.068]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.3} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.036, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.044}
              color="#000000"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {apparatus.dieValue.toString()}
            </Text>
          </Suspense>
        </group>

        {/* ROLL DIE Button */}
        <group
          position={[0, 0.022, 0.16]}
          onClick={(e) => {
            e.stopPropagation()
            apparatus.handleRollDie()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setInteractionPrompt('Interact: Roll Fair 6-Sided Die')
          }}
          onPointerOut={() => setInteractionPrompt(null)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.3, 0.03, 0.085]} />
            <meshStandardMaterial color="#854d0e" roughness={0.4} metalness={0.6} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.016, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.024}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              ROLL DIE
            </Text>
          </Suspense>
        </group>
      </group>

      {/* Joint Readout Strip along Front Edge */}
      <Suspense fallback={null}>
        <Text
          position={[0, 0.008, 0.26]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.021}
          color="#e2e8f0"
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
        >
          {`Joint Outcome: [ ${apparatus.coinSide} ] & [ ${apparatus.dieValue} ]  •  P(A ∩ B) = P(A) × P(B)`}
        </Text>
      </Suspense>
    </group>
  )
}

/* ============================================================================
 * STATION 5 APPARATUS — BAYESIAN INVESTIGATION DESK (Lesson 6 & Mastery)
 * ============================================================================ */
export function BayesianStationApparatus() {
  return (
    <group position={[0, 0, 0.04]}>
      {/* Left: Investigation Case Dossier Papers & Brass Magnifying Glass */}
      <group position={[-0.58, 0, 0.04]}>
        {/* Stacked Parchment Case Papers */}
        <mesh position={[0, 0.006, 0]} rotation={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[0.24, 0.01, 0.32]} />
          <meshStandardMaterial color="#e7dcc4" roughness={0.85} />
        </mesh>
        <mesh position={[0.02, 0.013, -0.01]} rotation={[0, -0.08, 0]} receiveShadow>
          <boxGeometry args={[0.22, 0.006, 0.3]} />
          <meshStandardMaterial color="#f5ebd6" roughness={0.82} />
        </mesh>
        <Suspense fallback={null}>
          <Text
            position={[0.02, 0.018, -0.03]}
            rotation={[-Math.PI / 2, 0, -0.08]}
            fontSize={0.016}
            color="#3f1518"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
          >
            {'CASE FILE #1000\nALARM AUDIT'}
          </Text>
        </Suspense>

        {/* Brass Detective Magnifying Glass resting on papers */}
        <group position={[0.04, 0.025, 0.09]} rotation={[0, 0.55, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.042, 0.007, 8, 18]} />
            <meshStandardMaterial color="#c49a45" metalness={0.88} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, 0.085]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.009, 0.011, 0.09, 8]} />
            <meshStandardMaterial color="#2d160e" roughness={0.6} />
          </mesh>
        </group>
      </group>

      {/* Center-Right: Scanning Statistics Evidence Matrix Board */}
      <group position={[0.18, 0.02, 0.02]}>
        {/* Dark Slate Evidence Base Plate */}
        <mesh receiveShadow>
          <boxGeometry args={[1.04, 0.035, 0.48]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>

        {/* Box 1: True Danger Alerts (18) */}
        <mesh position={[-0.25, 0.026, -0.085]} castShadow>
          <boxGeometry args={[0.45, 0.02, 0.14]} />
          <meshStandardMaterial color="#dc2626" roughness={0.5} />
        </mesh>
        <Suspense fallback={null}>
          <Text
            position={[-0.25, 0.038, -0.085]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.024}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
          >
            18 TRUE ALERTS (Danger)
          </Text>
        </Suspense>

        {/* Box 2: False Alerts (49) */}
        <mesh position={[0.25, 0.026, -0.085]} castShadow>
          <boxGeometry args={[0.45, 0.02, 0.14]} />
          <meshStandardMaterial color="#d97706" roughness={0.5} />
        </mesh>
        <Suspense fallback={null}>
          <Text
            position={[0.25, 0.038, -0.085]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.024}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
          >
            49 FALSE ALERTS (Harmless)
          </Text>
        </Suspense>

        {/* Box 3: Danger Missed (2) */}
        <mesh position={[-0.25, 0.026, 0.085]} castShadow>
          <boxGeometry args={[0.45, 0.02, 0.14]} />
          <meshStandardMaterial color="#7f1d1d" roughness={0.8} />
        </mesh>
        <Suspense fallback={null}>
          <Text
            position={[-0.25, 0.038, 0.085]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.022}
            color="#fca5a5"
            anchorX="center"
            anchorY="middle"
          >
            2 Missed Danger Cases
          </Text>
        </Suspense>

        {/* Box 4: Harmless Quiet (931) */}
        <mesh position={[0.25, 0.026, 0.085]} castShadow>
          <boxGeometry args={[0.45, 0.02, 0.14]} />
          <meshStandardMaterial color="#1e293b" roughness={0.9} />
        </mesh>
        <Suspense fallback={null}>
          <Text
            position={[0.25, 0.038, 0.085]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.022}
            color="#94a3b8"
            anchorX="center"
            anchorY="middle"
          >
            931 Harmless Quiet Cases
          </Text>
        </Suspense>

        {/* Bottom Summary Bar */}
        <Suspense fallback={null}>
          <Text
            position={[0, 0.024, 0.2]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.023}
            color="#38bdf8"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
          >
            TOTAL ALERTS = 18 + 49 = 67 | P(Danger | Alert) = 18 / 67 ≈ 26.87%
          </Text>
        </Suspense>
      </group>
    </group>
  )
}

/**
 * Legacy wrapper preserved for standalone compatibility.
 */
export function TutorialApparatus({ activeLessonIndex }: TutorialApparatusProps) {
  const apparatus = useTutorialApparatusState()

  if (activeLessonIndex === 2) return <CardStationApparatus apparatus={apparatus} />
  if (activeLessonIndex === 3) return <UrnStationApparatus apparatus={apparatus} />
  if (activeLessonIndex === 4) return <CoinDiceStationApparatus apparatus={apparatus} />
  if (activeLessonIndex === 5) return <BayesianStationApparatus />
  return (
    <DiceStationApparatus
      apparatus={apparatus}
      showEmpiricalComparison={activeLessonIndex === 1}
    />
  )
}
