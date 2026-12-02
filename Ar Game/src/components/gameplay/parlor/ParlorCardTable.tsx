import { useState, useMemo, useRef, useEffect, useCallback, Suspense } from 'react'
import { Group, Mesh, Vector2, Vector3, Raycaster } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { RigidBody } from '@react-three/rapier'
import { PlayingCard3D } from './PlayingCard3D'
import type { PlayingCardInfo } from './CardData'
import { createGreenBaizeTexture, createOccultCardBackTexture } from '../../../utils/proceduralTextures'
import { useGameStore } from '../../../stores/gameStore'

interface ParlorCardTableProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  deck: PlayingCardInfo[]
  drawnCards: PlayingCardInfo[]
  revealedCards: PlayingCardInfo[]
  currentRound: number
  isDealing: boolean
  onDealCard: () => void
  onResetDeck: () => void
  onDiscardRevealed?: () => void
}

export function ParlorCardTable({
  position = [7.5, 0, 4.5],
  rotation = [0, 0, 0],
  deck,
  drawnCards,
  revealedCards,
  currentRound,
  isDealing,
  onDealCard,
  onResetDeck,
  onDiscardRevealed: _onDiscardRevealed,
}: ParlorCardTableProps) {
  const isInVR = useGameStore((state) => state.isInVR)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const baizeTex = useMemo(() => createGreenBaizeTexture(), [])
  const cardBackTex = useMemo(() => createOccultCardBackTexture(), [])

  // Interactive control targets: 'deal' | 'shuffle' | null
  const dealButtonRef = useRef<Mesh>(null)
  const shuffleButtonRef = useRef<Mesh>(null)

  const [hoveredControl, setHoveredControl] = useState<'deal' | 'shuffle' | null>(null)
  const hoveredControlRef = useRef<'deal' | 'shuffle' | null>(null)
  hoveredControlRef.current = hoveredControl

  // Authoritative desktop center-screen reticle raycaster
  const centerVec = useMemo(() => new Vector2(0, 0), [])
  const centerRaycaster = useMemo(() => new Raycaster(), [])

  // Throttle action execution to prevent duplicate triggers
  const lastActionTime = useRef(0)

  const handleDealAction = useCallback(() => {
    const now = performance.now()
    if (now - lastActionTime.current < 250) return
    lastActionTime.current = now
    if (isDealing) return
    onDealCard()
  }, [isDealing, onDealCard])

  const handleShuffleAction = useCallback(() => {
    const now = performance.now()
    if (now - lastActionTime.current < 250) return
    lastActionTime.current = now
    if (isDealing) return
    onResetDeck()
  }, [isDealing, onResetDeck])

  // Animated card flight group
  const animCardRef = useRef<Group>(null)
  const animTime = useRef(0)

  // Authoritative desktop center-screen raycast loop
  useFrame(({ camera }, delta) => {
    if (useGameStore.getState().activeRoom !== 'parlor') return

    // Deal animation update
    if (isDealing && animCardRef.current) {
      animTime.current += delta
      const p = Math.min(1, animTime.current / 0.55) // 0.55s flight
      const startX = 0.32
      const targetX = currentRound === 3 && revealedCards.length > 1 ? -0.075 : 0.0
      animCardRef.current.position.x = startX + (targetX - startX) * p
      animCardRef.current.position.y = 0.02 + Math.sin(p * Math.PI) * 0.08
      animCardRef.current.position.z = p * 0.04
      animCardRef.current.rotation.x = (1 - p) * Math.PI
      animCardRef.current.rotation.y = Math.sin(p * Math.PI) * 0.2
    } else {
      animTime.current = 0
    }

    // In VR, WebXR controller rays handle hover/click events directly
    if (isInVR) {
      return
    }

    // Desktop pointer-lock: Cast ray from center of screen (0,0)
    centerRaycaster.setFromCamera(centerVec, camera)
    const validTargets = [dealButtonRef.current, shuffleButtonRef.current].filter(Boolean) as Mesh[]
    const hits = centerRaycaster.intersectObjects(validTargets, false)

    // Check hit within reachable table interaction range (distance < 3.2m)
    if (hits.length > 0 && hits[0].distance < 3.2) {
      const topHit = hits[0]
      const control = topHit.object.userData?.control as 'deal' | 'shuffle' | undefined

      if (control && control !== hoveredControlRef.current) {
        hoveredControlRef.current = control
        setHoveredControl(control)

        if (control === 'deal') {
          setInteractionPrompt('DEAL / DRAW [Click or E to Draw Card]')
        } else if (control === 'shuffle') {
          setInteractionPrompt('SHUFFLE DECK [Click or E to Reset 52 Cards]')
        }
      }
    } else {
      // Ray points away from both controls or exceeds distance
      if (hoveredControlRef.current !== null) {
        hoveredControlRef.current = null
        setHoveredControl(null)

        const curPrompt = useGameStore.getState().interactionPrompt
        if (
          curPrompt?.startsWith('DEAL / DRAW') ||
          curPrompt?.startsWith('SHUFFLE DECK')
        ) {
          setInteractionPrompt(null)
        }
      }
    }
  })

  // Desktop global Click and 'E' key listeners bound to active reticle control
  useEffect(() => {
    if (isInVR) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' || e.key?.toLowerCase() === 'e') {
        const current = hoveredControlRef.current
        if (current === 'deal') {
          e.preventDefault()
          e.stopPropagation()
          handleDealAction()
        } else if (current === 'shuffle') {
          e.preventDefault()
          e.stopPropagation()
          handleShuffleAction()
        }
      }
    }

    const handleClick = (e: MouseEvent) => {
      const current = hoveredControlRef.current
      if (current === 'deal') {
        e.stopPropagation()
        handleDealAction()
      } else if (current === 'shuffle') {
        e.stopPropagation()
        handleShuffleAction()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('click', handleClick)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('click', handleClick)
    }
  }, [isInVR, handleDealAction, handleShuffleAction])

  // Expose table interaction metrics for inspection and CDP tests
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __PARLOR_TABLE__: unknown }).__PARLOR_TABLE__ = {
        getHoveredControl: () => hoveredControlRef.current,
        getDealButtonWorldPos: () => {
          if (!dealButtonRef.current) return null
          const v = new Vector3()
          dealButtonRef.current.getWorldPosition(v)
          return [v.x, v.y, v.z]
        },
        getShuffleButtonWorldPos: () => {
          if (!shuffleButtonRef.current) return null
          const v = new Vector3()
          shuffleButtonRef.current.getWorldPosition(v)
          return [v.x, v.y, v.z]
        },
        dealCard: handleDealAction,
        shuffleDeck: handleShuffleAction,
      }
    }
  }, [handleDealAction, handleShuffleAction])

  // Table dimensions: 1.4m wide, 0.9m deep, standard ergonomic surface at Y = 0.75m
  const tableW = 1.4
  const tableD = 0.9
  const tableH = 0.75

  const remainingCount = deck.length
  const deckThickness = Math.max(0.004, Math.min(0.032, remainingCount * 0.0006))

  // Metrics for active target
  const acesLeft = useMemo(() => deck.filter((c) => c.isAce).length, [deck])
  const heartsLeft = useMemo(() => deck.filter((c) => c.isHeart).length, [deck])
  const facesLeft = useMemo(() => deck.filter((c) => c.isFaceCard).length, [deck])

  const targetMetricText =
    currentRound === 0
      ? `Aces Left in Deck: ${acesLeft}/4 | Full Deck P(Ace) = 4/52 = 1/13`
      : currentRound === 1
      ? `Hearts Left in Deck: ${heartsLeft}/13 | Full Deck P(Heart) = 13/52 = 1/4`
      : currentRound === 2
      ? `Face Cards Left: ${facesLeft}/12 | Full Deck P(Face) = 12/52 = 3/13`
      : `Two Aces Without Replacement | Target P(Both Aces) = (4/52)×(3/51) = 1/221`

  return (
    <group position={position} rotation={rotation}>
      {/* Physical Victorian Table Collider & Geometry */}
      <RigidBody type="fixed" colliders="cuboid">
        {/* Tabletop Main Mahogany Slab */}
        <mesh position={[0, tableH - 0.025, 0]} castShadow receiveShadow>
          <boxGeometry args={[tableW, 0.05, tableD]} />
          <meshStandardMaterial color="#2d150c" roughness={0.65} />
        </mesh>

        {/* 4 Carved Victorian Turned Legs */}
        {[-0.62, 0.62].map((x) =>
          [-0.37, 0.37].map((z) => (
            <group key={`leg-${x}-${z}`} position={[x, tableH / 2 - 0.025, z]}>
              <mesh castShadow receiveShadow>
                <cylinderGeometry args={[0.045, 0.03, tableH - 0.05, 12]} />
                <meshStandardMaterial color="#241008" roughness={0.7} />
              </mesh>
              {/* Antique Brass Caster Feet */}
              <mesh position={[0, -(tableH / 2 - 0.04), 0]} castShadow>
                <cylinderGeometry args={[0.035, 0.038, 0.03, 12]} />
                <meshStandardMaterial color="#c59b27" metalness={0.8} roughness={0.3} />
              </mesh>
            </group>
          ))
        )}
      </RigidBody>

      {/* TABLETOP WORKSPACE (Y = tableH) */}
      <group position={[0, tableH, 0]}>
        {/* Polished Brass Bevel Border base */}
        <mesh position={[0, 0.001, 0]}>
          <boxGeometry args={[tableW - 0.04, 0.002, tableD - 0.04]} />
          <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.25} />
        </mesh>

        {/* Inset Dark Green Baize Felt Surface */}
        <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[tableW - 0.08, tableD - 0.08]} />
          <meshStandardMaterial
            map={baizeTex}
            roughness={0.8}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        {/* 1. DRAW PILE (Stack on Left from player's view: local +X) */}
        <group position={[0.32, 0, 0]}>
          {/* Deck Felt Border Outline */}
          <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.136, 0.186]} />
            <meshBasicMaterial color="#047857" wireframe />
          </mesh>

          {/* Physical Deck Thickness based on remaining cards */}
          {remainingCount > 0 && (
            <mesh position={[0, deckThickness / 2 + 0.005, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.12, deckThickness, 0.17]} />
              <meshStandardMaterial color="#f5f0e8" roughness={0.6} />
            </mesh>
          )}

          {/* Top Card Back with Occult Velvet Pattern */}
          {remainingCount > 0 && (
            <mesh
              position={[0, deckThickness + 0.006, 0]}
              rotation={[-Math.PI / 2, 0, Math.PI]}
              receiveShadow
            >
              <planeGeometry args={[0.116, 0.166]} />
              <meshStandardMaterial
                map={cardBackTex}
                roughness={0.4}
              />
            </mesh>
          )}

          <Suspense fallback={null}>
            <Text
              position={[0, deckThickness + 0.012, -0.11]}
              rotation={[-Math.PI / 2, 0, Math.PI]}
              fontSize={0.019}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
              depthOffset={-1}
            >
              {`DECK: ${remainingCount} / 52`}
            </Text>
          </Suspense>
        </group>

        {/* 2. REVEAL AREA (Center: Currently Drawn Card / Cards) */}
        <group position={[0, 0, 0.04]}>
          {/* Card Felt Outline Box */}
          <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[currentRound === 3 ? 0.30 : 0.14, 0.19]} />
            <meshBasicMaterial color="#b45309" wireframe />
          </mesh>

          <Suspense fallback={null}>
            <Text
              position={[0, 0.006, -0.11]}
              rotation={[-Math.PI / 2, 0, Math.PI]}
              fontSize={0.016}
              color="#fbbf24"
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.05}
              depthOffset={-1}
            >
              {currentRound === 3 ? 'REVEAL AREA [TWO-CARD DRAW]' : 'REVEAL AREA [ACTIVE CARD]'}
            </Text>
          </Suspense>

          {/* Revealed Cards Display */}
          {!isDealing && revealedCards.length > 0 && (
            <group>
              {revealedCards.map((card, idx) => {
                const posX =
                  revealedCards.length === 1
                    ? 0
                    : idx === 0
                    ? 0.075
                    : -0.075

                return (
                  <PlayingCard3D
                    key={`rev-${card.id}-${idx}`}
                    card={card}
                    position={[posX, 0.006, 0]}
                    rotation={[0, 0, 0]}
                    faceUp={true}
                  />
                )
              })}
            </group>
          )}

          {/* Animating Card in Flight */}
          {isDealing && (
            <group ref={animCardRef} position={[0.32, 0.03, 0]}>
              {revealedCards.length > 0 && (
                <PlayingCard3D
                  card={revealedCards[revealedCards.length - 1]}
                  faceUp={true}
                />
              )}
            </group>
          )}
        </group>

        {/* 3. DISCARD AREA (Right from player's view: local -X) */}
        <group position={[-0.32, 0, 0]}>
          <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.136, 0.186]} />
            <meshBasicMaterial color="#1e293b" />
          </mesh>

          {drawnCards.length > 0 && (
            <mesh position={[0, Math.min(0.02, drawnCards.length * 0.0006), 0]} castShadow>
              <boxGeometry args={[0.12, Math.max(0.003, drawnCards.length * 0.0006), 0.17]} />
              <meshStandardMaterial color="#334155" roughness={0.8} />
            </mesh>
          )}

          <Suspense fallback={null}>
            <Text
              position={[0, 0.025, 0]}
              rotation={[-Math.PI / 2, 0, Math.PI]}
              fontSize={0.017}
              color="#94a3b8"
              anchorX="center"
              anchorY="middle"
            >
              {`DISCARD\n(${drawnCards.length})`}
            </Text>
          </Suspense>
        </group>

        {/* 4. BRASS CONTROLS (Front of Table, closest to player at Z = -0.30)
            DEAL at +0.22 (Screen Left) | Gap of 0.22m felt | SHUFFLE at -0.22 (Screen Right)
        */}
        <group position={[0, 0.01, -0.30]}>
          {/* DEAL / DRAW BUTTON (Left, below deck) */}
          <group position={[0.22, 0, 0]}>
            {/* Base Housing */}
            <mesh position={[0, 0.006, 0]} castShadow>
              <boxGeometry args={[0.23, 0.012, 0.09]} />
              <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
            </mesh>

            {/* Tactile Button Hitbox & Mesh */}
            <mesh
              ref={dealButtonRef}
              userData={{ control: 'deal' }}
              position={[0, 0.016, 0]}
              castShadow
              onPointerOver={(e) => {
                if (isInVR) {
                  e.stopPropagation()
                  hoveredControlRef.current = 'deal'
                  setHoveredControl('deal')
                  setInteractionPrompt('DEAL / DRAW [Observe Random Card Draw]')
                }
              }}
              onPointerOut={() => {
                if (isInVR && hoveredControlRef.current === 'deal') {
                  hoveredControlRef.current = null
                  setHoveredControl(null)
                  const curPrompt = useGameStore.getState().interactionPrompt
                  if (curPrompt?.startsWith('DEAL / DRAW')) {
                    setInteractionPrompt(null)
                  }
                }
              }}
              onClick={(e) => {
                if (isInVR) {
                  e.stopPropagation()
                  handleDealAction()
                }
              }}
              onPointerDown={(e) => {
                if (isInVR) {
                  e.stopPropagation()
                  handleDealAction()
                }
              }}
            >
              <boxGeometry args={[0.21, 0.020, 0.076]} />
              <meshStandardMaterial
                color={remainingCount === 0 ? '#475569' : hoveredControl === 'deal' ? '#16a34a' : '#15803d'}
                metalness={0.7}
                roughness={0.3}
                emissive={hoveredControl === 'deal' ? '#22c55e' : '#000000'}
                emissiveIntensity={hoveredControl === 'deal' ? 0.55 : 0}
              />
            </mesh>

            <Suspense fallback={null}>
              <Text
                position={[0, 0.028, 0]}
                rotation={[-Math.PI / 2, 0, Math.PI]}
                fontSize={0.019}
                color="#ffffff"
                anchorX="center"
                anchorY="middle"
                fontWeight="bold"
              >
                🃏 DEAL / DRAW
              </Text>
            </Suspense>
          </group>

          {/* SHUFFLE / RESET DECK BUTTON (Right, below discard) */}
          <group position={[-0.22, 0, 0]}>
            {/* Base Housing */}
            <mesh position={[0, 0.006, 0]} castShadow>
              <boxGeometry args={[0.23, 0.012, 0.09]} />
              <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
            </mesh>

            {/* Tactile Button Hitbox & Mesh */}
            <mesh
              ref={shuffleButtonRef}
              userData={{ control: 'shuffle' }}
              position={[0, 0.016, 0]}
              castShadow
              onPointerOver={(e) => {
                if (isInVR) {
                  e.stopPropagation()
                  hoveredControlRef.current = 'shuffle'
                  setHoveredControl('shuffle')
                  setInteractionPrompt('SHUFFLE DECK [Reset & Shuffle Complete Deck]')
                }
              }}
              onPointerOut={() => {
                if (isInVR && hoveredControlRef.current === 'shuffle') {
                  hoveredControlRef.current = null
                  setHoveredControl(null)
                  const curPrompt = useGameStore.getState().interactionPrompt
                  if (curPrompt?.startsWith('SHUFFLE DECK')) {
                    setInteractionPrompt(null)
                  }
                }
              }}
              onClick={(e) => {
                if (isInVR) {
                  e.stopPropagation()
                  handleShuffleAction()
                }
              }}
              onPointerDown={(e) => {
                if (isInVR) {
                  e.stopPropagation()
                  handleShuffleAction()
                }
              }}
            >
              <boxGeometry args={[0.21, 0.020, 0.076]} />
              <meshStandardMaterial
                color={hoveredControl === 'shuffle' ? '#1d4ed8' : '#0f172a'}
                metalness={0.8}
                roughness={0.3}
                emissive={hoveredControl === 'shuffle' ? '#38bdf8' : '#000000'}
                emissiveIntensity={hoveredControl === 'shuffle' ? 0.5 : 0}
              />
            </mesh>

            <Suspense fallback={null}>
              <Text
                position={[0, 0.028, 0]}
                rotation={[-Math.PI / 2, 0, Math.PI]}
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

        {/* 5. PHYSICAL BRASS RESULT DISPLAY (Back of Table, angled 26° towards player) */}
        <group position={[0, 0.045, 0.30]} rotation={[0.45, Math.PI, 0]}>
          {/* Brass Bevel Plate Frame */}
          <mesh receiveShadow>
            <boxGeometry args={[0.96, 0.14, 0.012]} />
            <meshStandardMaterial color="#85642a" metalness={0.85} roughness={0.3} />
          </mesh>

          {/* Dark Obsidian Blackboard Display Face */}
          <mesh position={[0, 0, 0.007]} receiveShadow>
            <planeGeometry args={[0.92, 0.12]} />
            <meshStandardMaterial color="#0c121e" roughness={0.4} />
          </mesh>

          <Suspense fallback={null}>
            {/* Header */}
            <Text
              position={[0, 0.038, 0.012]}
              fontSize={0.020}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.04}
            >
              {`CURSED DECK RECORD — ${remainingCount}/52 CARDS REMAINING | DRAWN: ${drawnCards.length}`}
            </Text>

            {/* Middle: Last Revealed Card */}
            <Text
              position={[0, 0.006, 0.012]}
              fontSize={0.023}
              color={revealedCards.length > 0 ? '#38bdf8' : '#64748b'}
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {revealedCards.length === 0
                ? 'NO CARDS REVEALED — PRESS DEAL TO DRAW'
                : revealedCards.length === 1
                ? `REVEALED: [ ${revealedCards[0].rank} ${revealedCards[0].suitSymbol} — ${revealedCards[0].rank} of ${revealedCards[0].suit.toUpperCase()} ]`
                : `1st: [ ${revealedCards[0].rank}${revealedCards[0].suitSymbol} ]  |  2nd: [ ${revealedCards[1].rank}${revealedCards[1].suitSymbol} ] (WITHOUT REPLACEMENT)`}
            </Text>

            {/* Bottom: Active Theoretical Metric */}
            <Text
              position={[0, -0.032, 0.012]}
              fontSize={0.018}
              color="#34d399"
              anchorX="center"
              anchorY="middle"
            >
              {targetMetricText}
            </Text>
          </Suspense>
        </group>
      </group>
    </group>
  )
}
