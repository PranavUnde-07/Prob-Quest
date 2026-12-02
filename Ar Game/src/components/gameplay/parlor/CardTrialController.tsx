import { useState, useEffect, useCallback, useRef } from 'react'
import { ParlorCardTable } from './ParlorCardTable'
import { ParlorQuestionBoard } from './ParlorQuestionBoard'
import {
  PARLOR_ROUNDS,
  buildComplete52CardDeck,
  shuffleDeck,
  type PlayingCardInfo,
} from './CardData'
import { useGameStore } from '../../../stores/gameStore'
import { soundManager } from '../../../audio/soundManager'
import { GoldenKeyReward } from '../reward/GoldenKeyReward'

export function CardTrialController() {
  // Game store connections
  const activeRoom = useGameStore((state) => state.activeRoom)
  const challengeStarted = useGameStore((state) => state.challengeStarted[1])
  const puzzlesSolved = useGameStore((state) => state.puzzlesSolved[1])
  const activateRoomChallenge = useGameStore((state) => state.activateRoomChallenge)
  const unlockDoor = useGameStore((state) => state.unlockDoor)
  const showNotification = useGameStore((state) => state.showNotification)

  // Challenge round state: 0=Ace of Fate, 1=Blood-Red Heart, 2=Face Behind Mask, 3=Two Aces, 4=Cleared
  const [currentRound, setCurrentRound] = useState(0)
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null)
  const [feedbackState, setFeedbackState] = useState<'idle' | 'correct' | 'incorrect'>('idle')
  const [showExplanation, setShowExplanation] = useState(false)

  // Card deck & draw state
  const [deck, setDeck] = useState<PlayingCardInfo[]>(() => shuffleDeck(buildComplete52CardDeck()))
  const [drawnCards, setDrawnCards] = useState<PlayingCardInfo[]>([])
  const [revealedCards, setRevealedCards] = useState<PlayingCardInfo[]>([])
  const [isDealing, setIsDealing] = useState(false)
  const [showKeyReward, setShowKeyReward] = useState(false)
  const showKeyRewardRef = useRef(false)
  const hasTriggeredReward = useRef(false)

  const isChamberCleared = puzzlesSolved

  // Auto-activate Room 2 challenge when player enters Parlor
  useEffect(() => {
    if (activeRoom === 'parlor' && !challengeStarted) {
      activateRoomChallenge(1)
    }
  }, [activeRoom, challengeStarted, activateRoomChallenge])

  // Reset Room 2 state when puzzlesSolved[1] becomes false (e.g. on game restart)
  useEffect(() => {
    if (!puzzlesSolved) {
      setCurrentRound(0)
      setSelectedLetter(null)
      setFeedbackState('idle')
      setShowExplanation(false)
      setDeck(shuffleDeck(buildComplete52CardDeck()))
      setDrawnCards([])
      setRevealedCards([])
      setIsDealing(false)
      setShowKeyReward(false)
      showKeyRewardRef.current = false
      hasTriggeredReward.current = false
    }
  }, [puzzlesSolved])

  // Reset & shuffle deck to a fresh complete 52-card deck
  const handleResetDeck = useCallback(() => {
    soundManager.playCardShuffle()
    const fresh = shuffleDeck(buildComplete52CardDeck())
    setDeck(fresh)
    setDrawnCards([])
    setRevealedCards([])
    showNotification('The 52-card deck is gathered, shuffled, and reset.', 'info')
  }, [showNotification])

  // Clear revealed cards to the discard pile
  const handleDiscardRevealed = useCallback(() => {
    if (revealedCards.length === 0) return
    soundManager.playCardDraw()
    setDrawnCards((prev) => [...revealedCards, ...prev])
    setRevealedCards([])
  }, [revealedCards])

  // Interactive Card Deal
  const handleDealCard = useCallback(() => {
    if (isDealing) return

    // If deck has fewer than required cards (1 for rounds 0..2, 2 for round 3), auto-reshuffle
    const neededCount = currentRound === 3 ? 2 : 1
    let activeDeck = deck
    if (activeDeck.length < neededCount) {
      soundManager.playCardShuffle()
      activeDeck = shuffleDeck(buildComplete52CardDeck())
      setDeck(activeDeck)
      setDrawnCards([])
      setRevealedCards([])
    }

    setIsDealing(true)
    soundManager.playCardDraw()

    if (currentRound === 3) {
      // Round 4: Draw 2 cards consecutively WITHOUT replacement
      const firstCard = activeDeck[0]
      const secondCard = activeDeck[1]
      const remaining = activeDeck.slice(2)

      setTimeout(() => {
        soundManager.playCardFlip()
      }, 260)

      setTimeout(() => {
        setDeck(remaining)
        setDrawnCards((prev) => [secondCard, firstCard, ...prev])
        setRevealedCards([firstCard, secondCard])
        setIsDealing(false)

        showNotification(
          `Consecutive Draw (No Replacement): [1st: ${firstCard.rank}${firstCard.suitSymbol}] & [2nd: ${secondCard.rank}${secondCard.suitSymbol}]`,
          'info'
        )
      }, 550)
    } else {
      // Rounds 1..3: Draw 1 card without replacement
      const nextCard = activeDeck[0]
      const remaining = activeDeck.slice(1)

      setTimeout(() => {
        soundManager.playCardFlip()
      }, 240)

      setTimeout(() => {
        setDeck(remaining)
        setDrawnCards((prev) => [nextCard, ...prev])
        setRevealedCards([nextCard])
        setIsDealing(false)

        showNotification(
          `Revealed Card: [ ${nextCard.rank} of ${nextCard.suit.toUpperCase()} (${nextCard.suitSymbol}) ]`,
          'info'
        )
      }, 520)
    }
  }, [isDealing, currentRound, deck, showNotification])

  // Answer plaque selection handler
  const handleSelectAnswer = useCallback(
    (letter: string, _value: string) => {
      if (feedbackState !== 'idle' || isChamberCleared || showKeyReward || currentRound >= 4) return

      const roundData = PARLOR_ROUNDS[currentRound]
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

          if (currentRound < 3) {
            // Advance to next challenge round & reset fresh deck for next theoretical question
            const nextRound = currentRound + 1
            setCurrentRound(nextRound)
            const freshDeck = shuffleDeck(buildComplete52CardDeck())
            setDeck(freshDeck)
            setDrawnCards([])
            setRevealedCards([])
          } else {
            // Final challenge (Round 4) cleared! Trigger Golden Key reward animation
            setCurrentRound(4)
            if (!hasTriggeredReward.current) {
              hasTriggeredReward.current = true
              showKeyRewardRef.current = true
              setShowKeyReward(true)
            }
          }
        }, 2200)
      } else {
        soundManager.playWrongAnswer()
        setFeedbackState('incorrect')

        showNotification('INCORRECT PROBABILITY! Re-evaluate the sample space.', 'warning')

        setTimeout(() => {
          setFeedbackState('idle')
          setSelectedLetter(null)
        }, 1500)
      }
    },
    [feedbackState, isChamberCleared, showKeyReward, currentRound, showNotification]
  )

  // Expose controller methods to window for automated testing
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __CARD_CONTROLLER__: unknown }).__CARD_CONTROLLER__ = {
        dealCard: handleDealCard,
        resetDeck: handleResetDeck,
        discardRevealed: handleDiscardRevealed,
        selectAnswer: handleSelectAnswer,
        getCurrentRound: () => currentRound,
        getDeck: () => deck,
        getRevealedCards: () => revealedCards,
        getDrawnCards: () => drawnCards,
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
    handleDealCard,
    handleResetDeck,
    handleDiscardRevealed,
    handleSelectAnswer,
    currentRound,
    deck,
    revealedCards,
    drawnCards,
    isChamberCleared,
  ])

  const currentQuestionData = PARLOR_ROUNDS[Math.min(currentRound, 3)]

  return (
    <group>
      {/* 1. Permanent Wall-Mounted Question Board on North Wall (Z = 5.70, facing South towards player) */}
      <ParlorQuestionBoard
        position={[7.5, 1.65, 5.70]}
        rotation={[0, Math.PI, 0]}
        currentRound={currentRound}
        questionData={currentQuestionData}
        selectedLetter={selectedLetter}
        feedbackState={feedbackState}
        showExplanation={showExplanation}
        onSelectAnswer={handleSelectAnswer}
        isChamberCleared={isChamberCleared}
      />

      {/* 2. In Front of Wall: Victorian Mahogany Card Table with Green Baize */}
      <ParlorCardTable
        position={[7.5, 0, 4.5]}
        rotation={[0, 0, 0]}
        deck={deck}
        drawnCards={drawnCards}
        revealedCards={revealedCards}
        currentRound={currentRound}
        isDealing={isDealing}
        onDealCard={handleDealCard}
        onResetDeck={handleResetDeck}
        onDiscardRevealed={handleDiscardRevealed}
      />

      {/* 3. Reusable Golden Key Reward Animation Component */}
      <GoldenKeyReward
        roomId="parlor"
        active={showKeyReward}
        spawnPosition={[7.5, 1.20, 4.5]}
        targetPosition={[-1.9, 1.2, -4.0]}
        waypoint={[2.0, 1.45, 3.5]}
        onUnlock={() => {
          unlockDoor('door_dining')
          const store = useGameStore.getState()
          const newSolved = [...store.puzzlesSolved] as [boolean, boolean, boolean, boolean, boolean]
          newSolved[1] = true
          useGameStore.setState({
            puzzlesSolved: newSolved,
            currentPuzzleIndex: Math.max(store.currentPuzzleIndex, 2),
          })
          showNotification(
            'THE CURSED DECK IS PURIFIED! DOOR TO THE DINING HALL UNSEALED!',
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
