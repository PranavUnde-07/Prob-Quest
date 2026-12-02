import { useMemo, Suspense } from 'react'
import { Text } from '@react-three/drei'
import type { PlayingCardInfo } from './CardData'
import { createOccultCardBackTexture } from '../../../utils/proceduralTextures'

interface PlayingCard3DProps {
  card: PlayingCardInfo
  position?: [number, number, number]
  rotation?: [number, number, number]
  faceUp?: boolean
  isHovered?: boolean
  onClick?: (e: { stopPropagation: () => void }) => void
}

export function PlayingCard3D({
  card,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  faceUp = true,
  isHovered = false,
  onClick,
}: PlayingCard3DProps) {
  const cardBackTex = useMemo(() => createOccultCardBackTexture(), [])

  // Card Dimensions: width = 0.12m, height = 0.17m, thickness = 0.002m (2mm solid cardstock)
  const cardWidth = 0.12
  const cardHeight = 0.17
  const cardThickness = 0.002

  const faceBadge =
    card.rank === 'K' ? '♚ KING' : card.rank === 'Q' ? '♛ QUEEN' : card.rank === 'J' ? '⚔ JACK' : null

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={onClick}
      onPointerDown={onClick}
    >
      {/* Solid Cardstock Core Body */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[cardWidth, cardThickness, cardHeight]} />
        <meshStandardMaterial
          color={isHovered ? '#fef08a' : '#faf7f2'}
          roughness={0.4}
        />
      </mesh>

      {/* FRONT FACE (Ivory Linen Surface with Corner Indices and Suit Artwork) */}
      {faceUp && (
        <group position={[0, cardThickness / 2 + 0.0002, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[cardWidth - 0.004, cardHeight - 0.004]} />
            <meshStandardMaterial
              color="#fdfcf7"
              roughness={0.3}
            />
          </mesh>

        <Suspense fallback={null}>
          {/* Top-Left Corner Index (from player's viewpoint) */}
          <group position={[0.043, 0.0004, 0.062]}>
            <Text
              rotation={[-Math.PI / 2, 0, Math.PI]}
              fontSize={0.018}
              color={card.color}
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {card.rank}
            </Text>
            <Text
              position={[0, 0, -0.016]}
              rotation={[-Math.PI / 2, 0, Math.PI]}
              fontSize={0.015}
              color={card.color}
              anchorX="center"
              anchorY="middle"
            >
              {card.suitSymbol}
            </Text>
          </group>

          {/* Bottom-Right Corner Index (Inverted 180° for standard playing card authenticity) */}
          <group position={[-0.043, 0.0004, -0.062]}>
            <Text
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.018}
              color={card.color}
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {card.rank}
            </Text>
            <Text
              position={[0, 0, 0.016]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.015}
              color={card.color}
              anchorX="center"
              anchorY="middle"
            >
              {card.suitSymbol}
            </Text>
          </group>

          {/* Central Suit Emblem */}
          <Text
            position={[0, 0.0004, card.isFaceCard ? 0.012 : 0]}
            rotation={[-Math.PI / 2, 0, Math.PI]}
            fontSize={card.isFaceCard ? 0.042 : 0.056}
            color={card.color}
            anchorX="center"
            anchorY="middle"
          >
            {card.suitSymbol}
          </Text>

          {/* Face Card Courtly Banner */}
          {faceBadge && (
            <Text
              position={[0, 0.0004, -0.038]}
              rotation={[-Math.PI / 2, 0, Math.PI]}
              fontSize={0.013}
              color={card.color}
              letterSpacing={0.04}
              anchorX="center"
              anchorY="middle"
            >
              {faceBadge}
            </Text>
          )}

          {/* Ace Medallion */}
          {card.isAce && (
            <Text
              position={[0, 0.0004, -0.040]}
              rotation={[-Math.PI / 2, 0, Math.PI]}
              fontSize={0.012}
              color="#b45309"
              letterSpacing={0.08}
              anchorX="center"
              anchorY="middle"
            >
              ★ ACE ★
            </Text>
          )}
        </Suspense>
      </group>
      )}

      {/* BACK FACE (Occult Victorian Velvet Pattern) */}
      <group position={[0, -(cardThickness / 2 + 0.0002), 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[cardWidth - 0.004, cardHeight - 0.004]} />
          <meshStandardMaterial
            map={cardBackTex}
            roughness={0.4}
            metalness={0.15}
          />
        </mesh>
      </group>
    </group>
  )
}
