import { useState, useRef, Suspense } from 'react'
import { Group, Vector3, Quaternion } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { useXRInputSourceState } from '@react-three/xr'
import { useGameStore, ROOM_BOUNDS, PUZZLES } from '../../stores/gameStore'
import { soundManager } from '../../audio/soundManager'
import type { RoomId } from '../../types/game'

const SAFE_SPAWNS: Record<RoomId, [number, number, number]> = {
  foyer: [0, 1.85, 11],
  corridor: [0, 1.85, 0],
  study: [-7.5, 1.85, 3.0],
  parlor: [7.5, 1.85, 3.0],
  dining: [-7.5, 1.85, -4.5],
  lab: [7.5, 1.85, -4.5],
  bedroom: [0, 1.85, -12.5],
}

type TabType = 'OBJECTIVES' | 'TORCH' | 'AUDIO' | 'MAP' | 'SYSTEM'

export function WristMenu() {
  const wristRef = useRef<Group>(null)
  const { camera } = useThree()

  const isInVR = useGameStore((state) => state.isInVR)
  const gameStarted = useGameStore((state) => state.gameStarted)
  const gamePhase = useGameStore((state) => state.gamePhase)
  const activeRoom = useGameStore((state) => state.activeRoom)
  const currentPuzzleIndex = useGameStore((state) => state.currentPuzzleIndex)
  const puzzlesSolved = useGameStore((state) => state.puzzlesSolved)
  const doors = useGameStore((state) => state.doors)
  const totalEscapeTime = useGameStore((state) => state.totalEscapeTime)

  const flashlightOn = useGameStore((state) => state.flashlightOn)
  const toggleFlashlight = useGameStore((state) => state.toggleFlashlight)
  const flashlightIntensity = useGameStore((state) => state.flashlightIntensity)
  const setFlashlightIntensity = useGameStore((state) => state.setFlashlightIntensity)

  const audioMuted = useGameStore((state) => state.audioMuted)
  const toggleAudioMute = useGameStore((state) => state.toggleAudioMute)
  const audioVolume = useGameStore((state) => state.audioVolume)
  const setAudioVolume = useGameStore((state) => state.setAudioVolume)

  const teleportWithFade = useGameStore((state) => state.teleportWithFade)
  const restartGame = useGameStore((state) => state.restartGame)
  const activeHint = useGameStore((state) => state.activeHint)
  const showHint = useGameStore((state) => state.showHint)

  const wristMenuOpen = useGameStore((state) => state.wristMenuOpen)
  const wristTab = useGameStore((state) => state.wristTab)
  const setWristTab = useGameStore((state) => state.setWristTab)

  const isSeatedMode = useGameStore((state) => state.isSeatedMode)
  const toggleVrSeatedMode = useGameStore((state) => state.toggleVrSeatedMode)

  const [hoveredBtn, setHoveredBtn] = useState<string | null>(null)
  const tempVec = useRef(new Vector3())
  const tempQuat = useRef(new Quaternion())

  // Track left controller or left hand in WebXR
  const leftController = useXRInputSourceState('controller', 'left')
  const leftHand = useXRInputSourceState('hand', 'left')

  // Smooth follow logic: attach to left controller in VR, or view-aligned on desktop
  useFrame(() => {
    if (!wristRef.current || !gameStarted) return

    if (isInVR) {
      const leftObj = leftController?.object || leftHand?.object
      if (leftObj) {
        leftObj.getWorldPosition(tempVec.current)
        leftObj.getWorldQuaternion(tempQuat.current)
        wristRef.current.position.copy(tempVec.current)
        wristRef.current.quaternion.copy(tempQuat.current)
        // Offset along forearm just below wrist, angled 35 deg toward player
        wristRef.current.translateX(0.04)
        wristRef.current.translateY(0.06)
        wristRef.current.translateZ(0.08)
        wristRef.current.rotateX(-0.55)
        wristRef.current.rotateZ(0.2)
        wristRef.current.visible = true
      } else {
        // If left controller is temporarily unpositioned, float comfortably in VR rig
        wristRef.current.visible = wristMenuOpen
      }
    } else {
      // Desktop mode: position near bottom-left of screen, facing camera
      if (!wristMenuOpen) {
        wristRef.current.visible = false
        return
      }
      wristRef.current.visible = true
      camera.getWorldPosition(tempVec.current)
      camera.getWorldQuaternion(tempQuat.current)
      wristRef.current.position.copy(tempVec.current)
      wristRef.current.quaternion.copy(tempQuat.current)
      wristRef.current.translateX(-0.32)
      wristRef.current.translateY(-0.18)
      wristRef.current.translateZ(-0.65)
      wristRef.current.rotateX(0.15)
      wristRef.current.rotateY(0.25)
    }
  })

  // WristMenu is strictly for WebXR VR controller attachment; on desktop HUD is used
  if (!gameStarted || !isInVR) return null

  const currentPuzzle = PUZZLES[currentPuzzleIndex]

  const handleTabSelect = (tab: TabType) => {
    soundManager.playButtonClick()
    setWristTab(tab)
  }

  const handleTeleportRoom = (roomId: RoomId) => {
    // Check if room is accessible
    if (roomId === activeRoom) return
    if (roomId === 'foyer' || roomId === 'corridor') {
      teleportWithFade(SAFE_SPAWNS[roomId], roomId)
      return
    }
    // Room doors check
    const door = Object.values(doors).find((d) => d.toRoom === roomId || d.fromRoom === roomId)
    if (door && door.isLocked) {
      soundManager.playLockedThud()
      return
    }
    teleportWithFade(SAFE_SPAWNS[roomId], roomId)
  }

  const tabs: TabType[] = ['OBJECTIVES', 'TORCH', 'AUDIO', 'MAP', 'SYSTEM']

  return (
    <group ref={wristRef} scale={[0.85, 0.85, 0.85]}>
      {/* Heavy Steampunk Brass Wrist Chassis */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.34, 0.035, 0.44]} />
        <meshStandardMaterial color="#2c2217" metalness={0.8} roughness={0.35} />
      </mesh>

      {/* Outer Bezel Trim with Brass Screws */}
      <mesh position={[0, 0.02, 0]} castShadow>
        <boxGeometry args={[0.32, 0.015, 0.42]} />
        <meshStandardMaterial color="#b89345" metalness={0.85} roughness={0.25} />
      </mesh>

      {/* Dark CRT Screen Plate */}
      <mesh position={[0, 0.03, -0.015]} receiveShadow>
        <planeGeometry args={[0.29, 0.35]} />
        <meshStandardMaterial
          color="#040810"
          emissive={gamePhase === 'DEATH' ? '#450a0a' : gamePhase === 'VICTORY' ? '#064e3b' : '#0284c7'}
          emissiveIntensity={0.12}
          roughness={0.2}
        />
      </mesh>

      {/* Screen Header Bar: Battery, Status LEDs, Mini Timer */}
      <group position={[0, 0.035, -0.16]}>
        {/* Flashlight Indicator LED */}
        <mesh position={[-0.12, 0, 0]}>
          <sphereGeometry args={[0.007, 12, 12]} />
          <meshBasicMaterial color={flashlightOn ? '#facc15' : '#4b5563'} />
        </mesh>
        <Suspense fallback={null}>
          <Text position={[-0.095, 0, 0]} fontSize={0.012} color="#94a3b8" anchorX="left" anchorY="middle">
            {flashlightOn ? 'LIGHT: ON' : 'LIGHT: OFF'}
          </Text>
        </Suspense>

        {/* Stage Status Display */}
        <Suspense fallback={null}>
          <Text
            position={[0.04, 0, 0]}
            fontSize={0.014}
            color="#38bdf8"
            anchorX="center"
            anchorY="middle"
          >
            {`P${currentPuzzleIndex + 1}/5`}
          </Text>
        </Suspense>

        {/* Audio Mute LED */}
        <mesh position={[0.12, 0, 0]}>
          <sphereGeometry args={[0.007, 12, 12]} />
          <meshBasicMaterial color={audioMuted ? '#ef4444' : '#10b981'} />
        </mesh>
      </group>

      {/* Navigation Tab Bar (5 Tabs) */}
      <group position={[0, 0.035, -0.125]}>
        {tabs.map((tab, idx) => {
          const tabX = (idx - 2) * 0.056
          const isSelected = wristTab === tab
          const isHovered = hoveredBtn === `tab-${tab}`

          return (
            <group
              key={tab}
              position={[tabX, 0, 0]}
              onClick={(e) => {
                e.stopPropagation()
                handleTabSelect(tab)
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setHoveredBtn(`tab-${tab}`)
              }}
              onPointerOut={() => setHoveredBtn(null)}
            >
              <mesh>
                <boxGeometry args={[0.052, 0.008, 0.02]} />
                <meshStandardMaterial
                  color={isSelected ? '#0284c7' : isHovered ? '#1e293b' : '#0f172a'}
                  emissive={isSelected ? '#38bdf8' : '#000000'}
                  emissiveIntensity={isSelected ? 0.35 : 0}
                  roughness={0.4}
                />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0.005, 0]}
                  rotation={[-Math.PI / 2, 0, 0]}
                  fontSize={0.0075}
                  color={isSelected ? '#ffffff' : '#94a3b8'}
                  anchorX="center"
                  anchorY="middle"
                >
                  {tab.slice(0, 4)}
                </Text>
              </Suspense>
            </group>
          )
        })}
      </group>

      {/* Tab 1: OBJECTIVES & PUZZLE STATUS */}
      {wristTab === 'OBJECTIVES' && (
        <group position={[0, 0.036, 0.015]}>
          <Suspense fallback={null}>
            <Text position={[0, 0, -0.09]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.012} color="#38bdf8" anchorX="center">
              {`STAGE ${currentPuzzleIndex + 1}/5: ${ROOM_BOUNDS[currentPuzzle?.roomId || 'study'].name.toUpperCase()}`}
            </Text>

            <Text position={[0, 0, -0.06]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.016} color="#34d399" anchorX="center">
              CHAMBER ACTIVE
            </Text>

            <Text position={[0, 0, -0.025]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.010} color="#cbd5e1" anchorX="center" maxWidth={0.25} textAlign="center">
              {gamePhase === 'VICTORY'
                ? 'ALL SEALS BROKEN! Exit through the Grand Foyer Double Door!'
                : gamePhase === 'DEATH'
                ? 'TIMELINE COLLAPSE. Reset run from System tab.'
                : currentPuzzle?.question.slice(0, 75) + '...'}
            </Text>

            {/* Hint Display */}
            {activeHint && (
              <Text position={[0, 0, 0.035]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.0085} color="#fbbf24" maxWidth={0.25} textAlign="center" anchorX="center">
                {activeHint}
              </Text>
            )}
          </Suspense>

          {/* Interactive Hint Request Button */}
          {!activeHint && gamePhase === 'PLAYING' && (
            <group
              position={[0, 0, 0.05]}
              onClick={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                showHint()
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                setHoveredBtn('hint-btn')
              }}
              onPointerOut={() => setHoveredBtn(null)}
            >
              <mesh>
                <boxGeometry args={[0.18, 0.008, 0.024]} />
                <meshStandardMaterial color={hoveredBtn === 'hint-btn' ? '#78350f' : '#451a03'} roughness={0.5} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.009} color="#fef08a" anchorX="center" anchorY="middle">
                  REQUEST PROBABILITY HINT
                </Text>
              </Suspense>
            </group>
          )}
        </group>
      )}

      {/* Tab 2: TORCH CONTROLS */}
      {wristTab === 'TORCH' && (
        <group position={[0, 0.036, 0.01]}>
          <Suspense fallback={null}>
            <Text position={[0, 0, -0.09]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.013} color="#f8fafc" anchorX="center">
              TACTICAL TORCH SYSTEM
            </Text>
            <Text position={[0, 0, -0.06]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.011} color={flashlightOn ? '#4ade80' : '#94a3b8'} anchorX="center">
              {flashlightOn ? 'STATUS: HIGH VOLTAGE ACTIVE' : 'STATUS: DORMANT / OFF'}
            </Text>
          </Suspense>

          {/* Toggle Power Button */}
          <group
            position={[0, 0, -0.01]}
            onClick={(e) => {
              e.stopPropagation()
              soundManager.playFlashlightClick()
              toggleFlashlight()
            }}
            onPointerOver={(e) => {
              e.stopPropagation()
              setHoveredBtn('torch-toggle')
            }}
            onPointerOut={() => setHoveredBtn(null)}
          >
            <mesh>
              <boxGeometry args={[0.22, 0.01, 0.036]} />
              <meshStandardMaterial
                color={flashlightOn ? '#065f46' : '#1e293b'}
                emissive={flashlightOn ? '#10b981' : '#000000'}
                emissiveIntensity={0.25}
                roughness={0.4}
              />
            </mesh>
            <Suspense fallback={null}>
              <Text position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.011} color="#ffffff" anchorX="center" anchorY="middle">
                {flashlightOn ? 'POWER: [DEACTIVATE]' : 'POWER: [ACTIVATE TORCH]'}
              </Text>
            </Suspense>
          </group>

          {/* Intensity Toggle (Normal / High Boost) */}
          <group position={[0, 0, 0.05]}>
            <group
              position={[-0.06, 0, 0]}
              onClick={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                setFlashlightIntensity('normal')
              }}
            >
              <mesh>
                <boxGeometry args={[0.1, 0.008, 0.026]} />
                <meshStandardMaterial color={flashlightIntensity === 'normal' ? '#0284c7' : '#0f172a'} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.0085} color="#ffffff" anchorX="center" anchorY="middle">
                  NORMAL BEAM
                </Text>
              </Suspense>
            </group>

            <group
              position={[0.06, 0, 0]}
              onClick={(e) => {
                e.stopPropagation()
                soundManager.playButtonClick()
                setFlashlightIntensity('high')
              }}
            >
              <mesh>
                <boxGeometry args={[0.1, 0.008, 0.026]} />
                <meshStandardMaterial color={flashlightIntensity === 'high' ? '#d97706' : '#0f172a'} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.0085} color="#ffffff" anchorX="center" anchorY="middle">
                  HIGH BEAM (50M)
                </Text>
              </Suspense>
            </group>
          </group>
        </group>
      )}

      {/* Tab 3: AUDIO CONTROLS */}
      {wristTab === 'AUDIO' && (
        <group position={[0, 0.036, 0.01]}>
          <Suspense fallback={null}>
            <Text position={[0, 0, -0.09]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.013} color="#f8fafc" anchorX="center">
              SYNTHETIC HORROR AUDIO
            </Text>
            <Text position={[0, 0, -0.06]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.011} color={audioMuted ? '#f87171' : '#4ade80'} anchorX="center">
              {audioMuted ? 'AUDIO: MUTED (TIMERS RUNNING)' : `VOLUME: ${Math.round(audioVolume * 100)}%`}
            </Text>
          </Suspense>

          {/* Mute Toggle */}
          <group
            position={[0, 0, -0.015]}
            onClick={(e) => {
              e.stopPropagation()
              soundManager.init()
              toggleAudioMute()
            }}
          >
            <mesh>
              <boxGeometry args={[0.22, 0.01, 0.032]} />
              <meshStandardMaterial color={audioMuted ? '#991b1b' : '#065f46'} roughness={0.4} />
            </mesh>
            <Suspense fallback={null}>
              <Text position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.010} color="#ffffff" anchorX="center" anchorY="middle">
                {audioMuted ? 'UNMUTE AUDIO' : 'MUTE MASTER AUDIO'}
              </Text>
            </Suspense>
          </group>

          {/* Volume Step Buttons */}
          <group position={[0, 0, 0.045]}>
            <group
              position={[-0.065, 0, 0]}
              onClick={(e) => {
                e.stopPropagation()
                soundManager.init()
                soundManager.playButtonClick()
                setAudioVolume(Math.max(0.1, audioVolume - 0.15))
              }}
            >
              <mesh>
                <boxGeometry args={[0.08, 0.008, 0.024]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.011} color="#38bdf8" anchorX="center" anchorY="middle">
                  - LOWER
                </Text>
              </Suspense>
            </group>

            <group
              position={[0.065, 0, 0]}
              onClick={(e) => {
                e.stopPropagation()
                soundManager.init()
                soundManager.playButtonClick()
                setAudioVolume(Math.min(1.0, audioVolume + 0.15))
              }}
            >
              <mesh>
                <boxGeometry args={[0.08, 0.008, 0.024]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.011} color="#38bdf8" anchorX="center" anchorY="middle">
                  + HIGHER
                </Text>
              </Suspense>
            </group>
          </group>
        </group>
      )}

      {/* Tab 4: MAP & TELEPORT */}
      {wristTab === 'MAP' && (
        <group position={[0, 0.036, 0.01]}>
          <Suspense fallback={null}>
            <Text position={[0, 0, -0.095]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.011} color="#38bdf8" anchorX="center">
              MANSION SCHEMATIC & TELEPORT
            </Text>
          </Suspense>

          {/* 6 Destination Buttons Grid */}
          <group position={[0, 0, 0.015]}>
            {[
              { id: 'foyer' as RoomId, name: 'Entrance Foyer', unlocked: true },
              { id: 'corridor' as RoomId, name: 'Grand Corridor', unlocked: true },
              { id: 'study' as RoomId, name: 'Room 1: Study', unlocked: true },
              { id: 'parlor' as RoomId, name: 'Room 2: Parlor', unlocked: puzzlesSolved[0] },
              { id: 'dining' as RoomId, name: 'Room 3: Dining', unlocked: puzzlesSolved[1] },
              { id: 'lab' as RoomId, name: 'Room 4: Lab', unlocked: puzzlesSolved[2] },
              { id: 'bedroom' as RoomId, name: 'Room 5: Bedroom', unlocked: puzzlesSolved[3] },
            ].slice(0, 6).map((dest, i) => {
              const row = Math.floor(i / 2)
              const col = i % 2
              const posX = col === 0 ? -0.065 : 0.065
              const posZ = (row - 1) * 0.042
              const isCurrent = activeRoom === dest.id
              const isHovered = hoveredBtn === `dest-${dest.id}`

              return (
                <group
                  key={dest.id}
                  position={[posX, 0, posZ]}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (dest.unlocked) handleTeleportRoom(dest.id)
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation()
                    setHoveredBtn(`dest-${dest.id}`)
                  }}
                  onPointerOut={() => setHoveredBtn(null)}
                >
                  <mesh>
                    <boxGeometry args={[0.118, 0.007, 0.034]} />
                    <meshStandardMaterial
                      color={
                        isCurrent
                          ? '#0284c7'
                          : !dest.unlocked
                          ? '#1e2022'
                          : isHovered
                          ? '#1e293b'
                          : '#0f172a'
                      }
                      emissive={isCurrent ? '#38bdf8' : '#000000'}
                      emissiveIntensity={isCurrent ? 0.4 : 0}
                      roughness={0.5}
                    />
                  </mesh>
                  <Suspense fallback={null}>
                    <Text
                      position={[0, 0.005, 0]}
                      rotation={[-Math.PI / 2, 0, 0]}
                      fontSize={0.0075}
                      color={isCurrent ? '#ffffff' : dest.unlocked ? '#e2e8f0' : '#64748b'}
                      anchorX="center"
                      anchorY="middle"
                    >
                      {dest.name}
                    </Text>
                  </Suspense>
                </group>
              )
            })}
          </group>
        </group>
      )}

      {/* Tab 5: SYSTEM & RESET */}
      {wristTab === 'SYSTEM' && (
        <group position={[0, 0.036, 0.01]}>
          <Suspense fallback={null}>
            <Text position={[0, 0, -0.09]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.013} color="#f8fafc" anchorX="center">
              TEMPORAL ANCHOR SYSTEM
            </Text>
            <Text position={[0, 0, -0.06]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.010} color="#94a3b8" anchorX="center">
              {`RUN ESCAPE TIME: ${Math.floor(totalEscapeTime / 60)}m ${Math.floor(totalEscapeTime % 60)}s`}
            </Text>
          </Suspense>

          {/* VR Posture / Seated Mode Accessibility Toggle */}
          <group
            position={[0, 0, -0.03]}
            onClick={(e) => {
              e.stopPropagation()
              soundManager.playButtonClick()
              toggleVrSeatedMode()
            }}
            onPointerOver={(e) => {
              e.stopPropagation()
              setHoveredBtn('seated-btn')
            }}
            onPointerOut={() => setHoveredBtn(null)}
          >
            <mesh>
              <boxGeometry args={[0.22, 0.01, 0.026]} />
              <meshStandardMaterial
                color={hoveredBtn === 'seated-btn' ? '#0284c7' : isSeatedMode ? '#0369a1' : '#334155'}
                emissive={isSeatedMode ? '#38bdf8' : '#000000'}
                emissiveIntensity={isSeatedMode ? 0.3 : 0}
                roughness={0.4}
              />
            </mesh>
            <Suspense fallback={null}>
              <Text position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.009} color="#ffffff" anchorX="center" anchorY="middle">
                {isSeatedMode ? 'POSTURE: SEATED (+45CM)' : 'POSTURE: STANDING (1:1 FLOOR)'}
              </Text>
            </Suspense>
          </group>

          {/* Reset Run Button */}
          <group
            position={[0, 0, 0.012]}
            onClick={(e) => {
              e.stopPropagation()
              restartGame()
            }}
            onPointerOver={(e) => {
              e.stopPropagation()
              setHoveredBtn('restart-btn')
            }}
            onPointerOut={() => setHoveredBtn(null)}
          >
            <mesh>
              <boxGeometry args={[0.22, 0.01, 0.036]} />
              <meshStandardMaterial
                color={hoveredBtn === 'restart-btn' ? '#dc2626' : '#991b1b'}
                emissive="#ef4444"
                emissiveIntensity={0.2}
                roughness={0.4}
              />
            </mesh>
            <Suspense fallback={null}>
              <Text position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.010} color="#ffffff" anchorX="center" anchorY="middle">
                RESTART ESCAPE RUN
              </Text>
            </Suspense>
          </group>

          {/* Credits / Engine Info */}
          <Suspense fallback={null}>
            <Text position={[0, 0, 0.05]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.0075} color="#475569" anchorX="center">
              Probability House v2.0 • WebXR 6DoF Engine
            </Text>
          </Suspense>
        </group>
      )}
    </group>
  )
}
