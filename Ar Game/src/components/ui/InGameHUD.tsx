import { Compass, Flashlight as FlashlightIcon, Pause, Volume2, VolumeX, AlertTriangle, Info, Skull } from 'lucide-react'
import { ROOM_BOUNDS, useGameStore } from '../../stores/gameStore'
import { soundManager } from '../../audio/soundManager'
import { VictoryScreen } from './VictoryScreen'
import { GameOverScreen } from './GameOverScreen'

export function InGameHUD() {
  const gameStarted = useGameStore((state) => state.gameStarted)
  const isPaused = useGameStore((state) => state.isPaused)
  const isInVR = useGameStore((state) => state.isInVR)
  const activeRoom = useGameStore((state) => state.activeRoom)
  const interactionPrompt = useGameStore((state) => state.interactionPrompt)
  const notification = useGameStore((state) => state.notification)
  const flashlightOn = useGameStore((state) => state.flashlightOn)
  const toggleFlashlight = useGameStore((state) => state.toggleFlashlight)
  const togglePause = useGameStore((state) => state.togglePause)
  const audioMuted = useGameStore((state) => state.audioMuted)
  const toggleAudioMute = useGameStore((state) => state.toggleAudioMute)
  const gamePhase = useGameStore((state) => state.gamePhase)

  if (!gameStarted) return null

  // Hide HUD during the cinematic death sequence
  if (gamePhase === 'DEATH_SEQUENCE') return null

  // GAME OVER screen overlay
  if (gamePhase === 'DEATH') {
    return <GameOverScreen />
  }

  // VICTORY screen overlay
  if (gamePhase === 'VICTORY') {
    return <VictoryScreen />
  }

  if (isPaused) return null

  const roomName = ROOM_BOUNDS[activeRoom]?.name || 'Probability House'

  const handleFlashlightClick = () => {
    soundManager.playFlashlightClick()
    toggleFlashlight()
  }

  return (
    <div className="in-game-hud">
      {/* Center Reticle (only in desktop mode) */}
      {!isInVR && (
        <div className={`reticle ${interactionPrompt ? 'reticle-active' : ''}`}>
          <div className="reticle-dot" />
        </div>
      )}

      {/* Top Left: Active Room Badge */}
      <div className="hud-room-badge">
        <Compass size={16} className="text-cyan" />
        <span className="room-name">{roomName}</span>
      </div>

      {/* Top Center: Notification Toast */}
      {notification && (
        <div className={`hud-toast hud-toast-${notification.type}`}>
          {notification.type === 'warning' && <AlertTriangle size={18} />}
          {notification.type === 'horror' && <Skull size={18} />}
          {notification.type === 'info' && <Info size={18} />}
          <span>{notification.text}</span>
        </div>
      )}

      {/* Top Right: Status Controls */}
      <div className="hud-controls-top">
        <button
          className={`hud-icon-btn ${flashlightOn ? 'hud-icon-active' : ''}`}
          onClick={handleFlashlightClick}
          title="Toggle Flashlight (F)"
        >
          <FlashlightIcon size={18} />
        </button>

        <button
          className="hud-icon-btn"
          onClick={toggleAudioMute}
          title={audioMuted ? 'Unmute Audio' : 'Mute Audio'}
        >
          {audioMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>

        <button
          id="pause-hud-btn"
          className="hud-icon-btn"
          onClick={() => togglePause(true)}
          title="Pause Menu (ESC)"
        >
          <Pause size={18} />
        </button>
      </div>

      {/* Bottom Center: Interaction Prompt */}
      {interactionPrompt && (
        <div className="hud-interaction-prompt">
          <span className="key-hint">{isInVR ? 'TRIGGER' : 'CLICK / E'}</span>
          <span className="prompt-text">{interactionPrompt}</span>
        </div>
      )}

      {/* Bottom Left: Controls reminder */}
      {!isInVR && (
        <div className="hud-controls-reminder">
          WASD Move | Mouse Look | F Flashlight | ESC Pause
        </div>
      )}
    </div>
  )
}
