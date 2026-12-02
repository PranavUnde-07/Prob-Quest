import { useRef, Suspense, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { useGameStore } from '../../stores/gameStore'
import { soundManager } from '../../audio/soundManager'

export function ScreenFade() {
  const { camera } = useThree()
  const meshRef = useRef<THREE.Mesh>(null)
  const bannerRef = useRef<THREE.Group>(null)

  const fadeOpacity = useGameStore((state) => state.fadeOpacity)
  const gamePhase = useGameStore((state) => state.gamePhase)
  const restartGame = useGameStore((state) => state.restartGame)
  const closeGame = useGameStore((state) => state.closeGame)
  const totalEscapeTime = useGameStore((state) => state.totalEscapeTime)

  const [hoveredRestart, setHoveredRestart] = useState(false)
  const [hoveredMainMenu, setHoveredMainMenu] = useState(false)
  const [hoveredPlayAgain, setHoveredPlayAgain] = useState(false)
  const [hoveredCloseGame, setHoveredCloseGame] = useState(false)

  // Death effect creates a deep red blackout pulse
  const isDeath = gamePhase === 'DEATH'
  const isVictory = gamePhase === 'VICTORY'
  const targetOpacity = isDeath ? 0.92 : fadeOpacity
  const targetColor = isDeath ? '#300508' : '#000000'

  useFrame(() => {
    if (meshRef.current) {
      const mat = meshRef.current.material as THREE.MeshBasicMaterial
      if (Math.abs(targetOpacity - mat.opacity) > 0.005 || mat.opacity > 0.02) {
        meshRef.current.position.copy(camera.position)
        meshRef.current.quaternion.copy(camera.quaternion)
        meshRef.current.translateZ(-0.25)

        mat.color.set(targetColor)
        mat.opacity += (targetOpacity - mat.opacity) * 0.18
        meshRef.current.visible = mat.opacity > 0.02
      } else {
        meshRef.current.visible = false
      }
    }

    if (bannerRef.current) {
      if (isDeath || isVictory) {
        bannerRef.current.position.copy(camera.position)
        bannerRef.current.quaternion.copy(camera.quaternion)
        bannerRef.current.translateZ(-1.8)
        bannerRef.current.translateY(-0.1)
        bannerRef.current.visible = true
      } else {
        bannerRef.current.visible = false
      }
    }
  })

  const mins = Math.floor(totalEscapeTime / 60)
  const secs = Math.floor(totalEscapeTime % 60)

  return (
    <>
      {/* Full-view Camera Blackout Quad for VR Comfort Teleport */}
      <mesh ref={meshRef} visible={false} renderOrder={9999}>
        <planeGeometry args={[2, 2]} />
        <meshBasicMaterial
          color="#000000"
          transparent
          opacity={0}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>

      {/* 3D Stereoscopic Death & Victory Announcement in VR space */}
      <group ref={bannerRef} visible={false} renderOrder={10000}>
        {isDeath && (
          <group>
            {/* Invisible raycast blocking plane to prevent interaction with objects behind game over screen */}
            <mesh
              position={[0, 0, -0.01]}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <planeGeometry args={[3.2, 2.4]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Victorian Dark Crimson / Charcoal Altar Slab */}
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[1.94, 1.32, 0.02]} />
              <meshStandardMaterial color="#7f1d1d" metalness={0.8} roughness={0.35} />
            </mesh>

            {/* Dark Charcoal Inner Slab */}
            <mesh position={[0, 0, 0.012]}>
              <boxGeometry args={[1.88, 1.26, 0.025]} />
              <meshStandardMaterial color="#0c0708" roughness={0.7} metalness={0.2} />
            </mesh>

            {/* Crimson Divider Line */}
            <mesh position={[0, 0.22, 0.026]}>
              <boxGeometry args={[1.4, 0.006, 0.005]} />
              <meshStandardMaterial color="#ef4444" emissive="#b91c1c" emissiveIntensity={0.4} />
            </mesh>

            <Suspense fallback={null}>
              {/* Heading: GAME OVER */}
              <Text
                position={[0, 0.42, 0.03]}
                fontSize={0.11}
                color="#ef4444"
                anchorX="center"
                anchorY="middle"
                letterSpacing={0.14}
              >
                GAME OVER
              </Text>

              {/* Supporting Text: THE HOUSE HAS CLAIMED ANOTHER SOUL. */}
              <Text
                position={[0, 0.29, 0.03]}
                fontSize={0.044}
                color="#fca5a5"
                anchorX="center"
                anchorY="middle"
                letterSpacing={0.06}
              >
                THE HOUSE HAS CLAIMED ANOTHER SOUL.
              </Text>

              {/* Secondary Message: You failed to escape Probability House. */}
              <Text
                position={[0, 0.12, 0.03]}
                fontSize={0.038}
                color="#cbd5e1"
                anchorX="center"
                anchorY="middle"
                maxWidth={1.65}
                textAlign="center"
                lineHeight={1.4}
              >
                You failed to escape Probability House.
              </Text>

              {/* Telemetry Summary */}
              <Text
                position={[0, -0.01, 0.03]}
                fontSize={0.032}
                color="#94a3b8"
                anchorX="center"
                anchorY="middle"
                letterSpacing={0.05}
              >
                {`Time Survived: ${mins}m ${secs < 10 ? `0${secs}` : secs}s`}
              </Text>
            </Suspense>

            {/* 3D Button 1: RESTART */}
            <group
              position={[-0.44, -0.28, 0.035]}
              onClick={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                restartGame()
              }}
              onPointerDown={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                restartGame()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setHoveredRestart(true)
              }}
              onPointerOut={() => setHoveredRestart(false)}
            >
              <mesh>
                <boxGeometry args={[0.66, 0.16, 0.035]} />
                <meshStandardMaterial
                  color={hoveredRestart ? '#dc2626' : '#991b1b'}
                  emissive="#ef4444"
                  emissiveIntensity={hoveredRestart ? 0.6 : 0.22}
                  roughness={0.3}
                  metalness={0.7}
                />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0, 0.025]}
                  fontSize={0.046}
                  color="#ffffff"
                  anchorX="center"
                  anchorY="middle"
                  letterSpacing={0.05}
                >
                  RESTART
                </Text>
              </Suspense>
            </group>

            {/* 3D Button 2: MAIN MENU */}
            <group
              position={[0.44, -0.28, 0.035]}
              onClick={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                closeGame()
              }}
              onPointerDown={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                closeGame()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setHoveredMainMenu(true)
              }}
              onPointerOut={() => setHoveredMainMenu(false)}
            >
              <mesh>
                <boxGeometry args={[0.66, 0.16, 0.035]} />
                <meshStandardMaterial
                  color={hoveredMainMenu ? '#3f3f46' : '#27272a'}
                  emissive="#71717a"
                  emissiveIntensity={hoveredMainMenu ? 0.5 : 0.18}
                  roughness={0.4}
                  metalness={0.5}
                />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0, 0.025]}
                  fontSize={0.046}
                  color="#e2e8f0"
                  anchorX="center"
                  anchorY="middle"
                  letterSpacing={0.05}
                >
                  MAIN MENU
                </Text>
              </Suspense>
            </group>
          </group>
        )}

        {isVictory && (
          <group>
            {/* Invisible raycast blocking plane to prevent interaction with objects behind victory screen */}
            <mesh
              position={[0, 0, -0.01]}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <planeGeometry args={[3.2, 2.4]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Victorian Antique Gold Outer Frame */}
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[1.94, 1.32, 0.02]} />
              <meshStandardMaterial color="#c59b27" metalness={0.85} roughness={0.28} />
            </mesh>

            {/* Rich Dark Mahogany / Charcoal Inner Slab */}
            <mesh position={[0, 0, 0.012]}>
              <boxGeometry args={[1.88, 1.26, 0.025]} />
              <meshStandardMaterial color="#120c09" roughness={0.65} metalness={0.25} />
            </mesh>

            {/* Antique Brass Filigree Divider Line */}
            <mesh position={[0, 0.22, 0.026]}>
              <boxGeometry args={[1.4, 0.006, 0.005]} />
              <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.2} />
            </mesh>

            <Suspense fallback={null}>
              {/* Title: VICTORY */}
              <Text
                position={[0, 0.42, 0.03]}
                fontSize={0.11}
                color="#fbbf24"
                anchorX="center"
                anchorY="middle"
                letterSpacing={0.14}
              >
                VICTORY
              </Text>

              {/* Supporting Text: THE HOUSE HAS BEEN CONQUERED */}
              <Text
                position={[0, 0.29, 0.03]}
                fontSize={0.046}
                color="#e2e8f0"
                anchorX="center"
                anchorY="middle"
                letterSpacing={0.08}
              >
                THE HOUSE HAS BEEN CONQUERED
              </Text>

              {/* Completion Message */}
              <Text
                position={[0, 0.12, 0.03]}
                fontSize={0.036}
                color="#cbd5e1"
                anchorX="center"
                anchorY="middle"
                maxWidth={1.65}
                textAlign="center"
                lineHeight={1.4}
              >
                You have solved all five probability challenges and uncovered the secret of Probability House.
              </Text>

              {/* Telemetry / Summary */}
              <Text
                position={[0, -0.01, 0.03]}
                fontSize={0.032}
                color="#94a3b8"
                anchorX="center"
                anchorY="middle"
                letterSpacing={0.05}
              >
                {`Escape Time: ${mins}m ${secs < 10 ? `0${secs}` : secs}s • Chambers Cleared: 5 / 5`}
              </Text>

              {/* Thematic Final Mystery Line */}
              <Text
                position={[0, -0.11, 0.03]}
                fontSize={0.038}
                color="#fef08a"
                anchorX="center"
                anchorY="middle"
                fontStyle="italic"
              >
                Every mystery has an answer.
              </Text>
            </Suspense>

            {/* 3D Button 1: PLAY AGAIN */}
            <group
              position={[-0.44, -0.32, 0.035]}
              onClick={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                restartGame()
              }}
              onPointerDown={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                restartGame()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setHoveredPlayAgain(true)
              }}
              onPointerOut={() => setHoveredPlayAgain(false)}
            >
              <mesh>
                <boxGeometry args={[0.66, 0.16, 0.035]} />
                <meshStandardMaterial
                  color={hoveredPlayAgain ? '#d97706' : '#926a1b'}
                  emissive="#fbbf24"
                  emissiveIntensity={hoveredPlayAgain ? 0.6 : 0.22}
                  roughness={0.3}
                  metalness={0.7}
                />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0, 0.025]}
                  fontSize={0.046}
                  color="#ffffff"
                  anchorX="center"
                  anchorY="middle"
                  letterSpacing={0.05}
                >
                  PLAY AGAIN
                </Text>
              </Suspense>
            </group>

            {/* 3D Button 2: CLOSE GAME */}
            <group
              position={[0.44, -0.32, 0.035]}
              onClick={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                closeGame()
              }}
              onPointerDown={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                closeGame()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setHoveredCloseGame(true)
              }}
              onPointerOut={() => setHoveredCloseGame(false)}
            >
              <mesh>
                <boxGeometry args={[0.66, 0.16, 0.035]} />
                <meshStandardMaterial
                  color={hoveredCloseGame ? '#3f3f46' : '#27272a'}
                  emissive="#71717a"
                  emissiveIntensity={hoveredCloseGame ? 0.5 : 0.18}
                  roughness={0.4}
                  metalness={0.5}
                />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0, 0.025]}
                  fontSize={0.046}
                  color="#e2e8f0"
                  anchorX="center"
                  anchorY="middle"
                  letterSpacing={0.05}
                >
                  CLOSE GAME
                </Text>
              </Suspense>
            </group>
          </group>
        )}
      </group>
    </>
  )
}
