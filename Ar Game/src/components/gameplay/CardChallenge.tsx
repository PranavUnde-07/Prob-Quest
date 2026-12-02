import { useState, useMemo, useRef, Suspense } from 'react'
import { Group } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { soundManager } from '../../audio/soundManager'
import { useGameStore } from '../../stores/gameStore'

interface CardChallengeProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
}

interface CardData {
  suit: 'hearts' | 'diamonds' | 'clubs' | 'spades'
  suitSymbol: string
  rank: string
  isAce: boolean
  color: string
}

const SUITS: { suit: CardData['suit']; symbol: string; color: string }[] = [
  { suit: 'spades', symbol: '♠', color: '#0f172a' },
  { suit: 'hearts', symbol: '♥', color: '#b91c1c' },
  { suit: 'diamonds', symbol: '♦', color: '#b91c1c' },
  { suit: 'clubs', symbol: '♣', color: '#0f172a' },
]

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']

function buildStandardDeck(): CardData[] {
  const deck: CardData[] = []
  for (const s of SUITS) {
    for (const r of RANKS) {
      deck.push({
        suit: s.suit,
        suitSymbol: s.symbol,
        rank: r,
        isAce: r === 'A',
        color: s.color,
      })
    }
  }
  // Shuffle array using Fisher-Yates
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

export function CardChallenge({
  position = [5.5, 0.95, 2.8],
  rotation = [0, -0.4, 0],
}: CardChallengeProps) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const [deck, setDeck] = useState<CardData[]>(() => buildStandardDeck())
  const [drawnCards, setDrawnCards] = useState<CardData[]>([])
  const [currentCard, setCurrentCard] = useState<CardData | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hoveredDraw, setHoveredDraw] = useState(false)
  const [hoveredReset, setHoveredReset] = useState(false)

  const cardRef = useRef<Group>(null)
  const animTime = useRef(0)

  // Draw card without replacement
  const handleDrawCard = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    if (isDrawing || deck.length === 0) return

    soundManager.playCardDraw()
    setIsDrawing(true)
    animTime.current = 0

    const nextCard = deck[0]
    const remainingDeck = deck.slice(1)

    setCurrentCard(nextCard)
    setDeck(remainingDeck)
    setDrawnCards((prev) => [nextCard, ...prev])

    setTimeout(() => {
      setIsDrawing(false)
    }, 600)
  }

  // Shuffle and reset 52-card deck
  const handleResetDeck = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    soundManager.playCardDraw()
    const freshDeck = buildStandardDeck()
    setDeck(freshDeck)
    setDrawnCards([])
    setCurrentCard(null)
  }

  // Card slide & flip animation
  useFrame((_, delta) => {
    if (isDrawing && cardRef.current) {
      animTime.current += delta
      const p = Math.min(1, animTime.current / 0.6)
      // Slide from draw stack (x = -0.18) to reveal area (x = 0.05)
      cardRef.current.position.x = -0.18 + p * 0.23
      cardRef.current.position.y = 0.03 + Math.sin(p * Math.PI) * 0.08
      // Flip from face-down (PI) to face-up (0)
      cardRef.current.rotation.y = (1 - p) * Math.PI
    }
  })

  // Remaining statistics
  const remainingAces = useMemo(() => deck.filter((c) => c.isAce).length, [deck])
  const remainingCardsCount = deck.length
  const drawnAcesCount = useMemo(() => drawnCards.filter((c) => c.isAce).length, [drawnCards])
  const currentAceProb =
    remainingCardsCount > 0 ? ((remainingAces / remainingCardsCount) * 100).toFixed(2) : '0.00'

  return (
    <group position={position} rotation={rotation}>
      {/* Green Baize Card Table Surface Plate */}
      <mesh position={[0, 0, 0]} receiveShadow>
        <boxGeometry args={[0.82, 0.03, 0.58]} />
        <meshStandardMaterial color="#064e3b" roughness={0.7} />
      </mesh>
      {/* Brass Edge Trim */}
      <mesh position={[0, 0.015, 0]}>
        <boxGeometry args={[0.84, 0.01, 0.60]} />
        <meshStandardMaterial color="#b45309" metalness={0.8} roughness={0.3} />
      </mesh>

      {/* DRAW PILE (Stack on Left) */}
      <group
        position={[-0.22, 0.03, 0]}
        onClick={handleDrawCard}
        onPointerDown={handleDrawCard}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHoveredDraw(true)
          setInteractionPrompt(`Draw Card from Deck (${remainingCardsCount} left)`)
        }}
        onPointerOut={() => {
          setHoveredDraw(false)
          setInteractionPrompt(null)
        }}
      >
        {/* Physical Deck Thickness based on remaining count */}
        <mesh castShadow receiveShadow position={[0, Math.min(0.04, remainingCardsCount * 0.0008), 0]}>
          <boxGeometry args={[0.13, Math.max(0.005, remainingCardsCount * 0.0012), 0.18]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>

        {/* Top Card Back (Ornate Victorian Pattern) */}
        {remainingCardsCount > 0 && (
          <mesh position={[0, Math.min(0.045, remainingCardsCount * 0.0012 + 0.005), 0]}>
            <planeGeometry args={[0.12, 0.17]} />
            <meshStandardMaterial
              color={hoveredDraw ? '#dc2626' : '#991b1b'}
              emissive={hoveredDraw ? '#ef4444' : '#000000'}
              emissiveIntensity={hoveredDraw ? 0.35 : 0}
            />
          </mesh>
        )}

        <Suspense fallback={null}>
          <Text
            position={[0, 0.06, 0.11]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.018}
            color="#fef08a"
            anchorX="center"
          >
            {`DECK: ${remainingCardsCount} / 52`}
          </Text>
        </Suspense>
      </group>

      {/* REVEAL AREA (Center: Currently Drawn Card) */}
      <group position={[0.06, 0.02, 0]}>
        {/* Card Felt Outline Box */}
        <mesh position={[0, 0.005, 0]}>
          <planeGeometry args={[0.14, 0.20]} />
          <meshBasicMaterial color="#047857" wireframe />
        </mesh>

        {currentCard && (
          <group ref={cardRef} position={[0, 0.015, 0]}>
            {/* Playing Card Body */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.13, 0.002, 0.18]} />
              <meshStandardMaterial color="#ffffff" roughness={0.3} />
            </mesh>

            {/* Face Text: Suit and Rank */}
            <Suspense fallback={null}>
              <Text
                position={[-0.038, 0.003, -0.065]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.026}
                color={currentCard.color}
                anchorX="center"
                anchorY="middle"
              >
                {currentCard.rank}
              </Text>
              <Text
                position={[0, 0.003, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.065}
                color={currentCard.color}
                anchorX="center"
                anchorY="middle"
              >
                {currentCard.suitSymbol}
              </Text>
              <Text
                position={[0.038, 0.003, 0.065]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.026}
                color={currentCard.color}
                anchorX="center"
                anchorY="middle"
              >
                {currentCard.rank}
              </Text>
            </Suspense>
          </group>
        )}
      </group>

      {/* DISCARD AREA (Right: Pile of used cards) */}
      <group position={[0.26, 0.02, 0]}>
        <mesh position={[0, 0.005, 0]}>
          <planeGeometry args={[0.13, 0.18]} />
          <meshBasicMaterial color="#1f2937" />
        </mesh>
        <Suspense fallback={null}>
          <Text
            position={[0, 0.015, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.016}
            color="#94a3b8"
            anchorX="center"
            anchorY="middle"
          >
            {`DISCARD\n(${drawnCards.length})`}
          </Text>
        </Suspense>
      </group>

      {/* Action Buttons: DRAW CARD & RESET DECK */}
      <group position={[0, 0.03, 0.22]}>
        {/* Draw Button */}
        <group
          position={[-0.14, 0, 0]}
          onClick={handleDrawCard}
          onPointerDown={handleDrawCard}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHoveredDraw(true)
            setInteractionPrompt('Draw Top Card without Replacement')
          }}
          onPointerOut={() => {
            setHoveredDraw(false)
            setInteractionPrompt(null)
          }}
        >
          <mesh castShadow>
            <boxGeometry args={[0.22, 0.03, 0.08]} />
            <meshStandardMaterial
              color={remainingCardsCount === 0 ? '#334155' : hoveredDraw ? '#15803d' : '#166534'}
              emissive={hoveredDraw ? '#22c55e' : '#000000'}
              emissiveIntensity={hoveredDraw ? 0.4 : 0}
            />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.018, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.018}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
            >
              🃏 DRAW CARD
            </Text>
          </Suspense>
        </group>

        {/* Reset / Shuffle Button */}
        <group
          position={[0.14, 0, 0]}
          onClick={handleResetDeck}
          onPointerDown={handleResetDeck}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHoveredReset(true)
            setInteractionPrompt('Shuffle & Reset Deck to 52 Cards')
          }}
          onPointerOut={() => {
            setHoveredReset(false)
            setInteractionPrompt(null)
          }}
        >
          <mesh castShadow>
            <boxGeometry args={[0.22, 0.03, 0.08]} />
            <meshStandardMaterial
              color={hoveredReset ? '#1e293b' : '#0f172a'}
              emissive={hoveredReset ? '#38bdf8' : '#000000'}
              emissiveIntensity={hoveredReset ? 0.35 : 0}
            />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.018, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.018}
              color="#93c5fd"
              anchorX="center"
              anchorY="middle"
            >
              🔄 SHUFFLE DECK
            </Text>
          </Suspense>
        </group>
      </group>

      {/* Deck Depletion Readout Plaque */}
      <group position={[0, 0.04, -0.21]} rotation={[-0.35, 0, 0]}>
        <mesh receiveShadow>
          <planeGeometry args={[0.76, 0.12]} />
          <meshStandardMaterial color="#1a1410" roughness={0.5} />
        </mesh>
        <Suspense fallback={null}>
          <Text
            position={[0, 0.028, 0.005]}
            fontSize={0.020}
            color="#f8fafc"
            anchorX="center"
            anchorY="middle"
          >
            {`REMAINING: ${remainingCardsCount}/52 Cards | Aces Left in Deck: ${remainingAces}/4 | Drawn Aces: ${drawnAcesCount}`}
          </Text>
          <Text
            position={[0, -0.024, 0.005]}
            fontSize={0.018}
            color="#38bdf8"
            anchorX="center"
            anchorY="middle"
          >
            {`Current P(Draw Ace): ${remainingAces}/${remainingCardsCount} = ${currentAceProb}% | (Fresh Deck: 4/52 = 1/13 ≈ 7.69%)`}
          </Text>
        </Suspense>
      </group>
    </group>
  )
}
