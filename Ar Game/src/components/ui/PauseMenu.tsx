import { RotateCcw, Play, Volume2, VolumeX } from 'lucide-react'
import { useGameStore } from '../../stores/gameStore'

export function PauseMenu() {
  const isPaused = useGameStore((state) => state.isPaused)
  const togglePause = useGameStore((state) => state.togglePause)
  const resetToFoyer = useGameStore((state) => state.resetToFoyer)
  const audioVolume = useGameStore((state) => state.audioVolume)
  const setAudioVolume = useGameStore((state) => state.setAudioVolume)
  const audioMuted = useGameStore((state) => state.audioMuted)
  const toggleAudioMute = useGameStore((state) => state.toggleAudioMute)

  if (!isPaused) return null

  return (
    <div className="pause-menu-overlay">
      <div className="pause-menu-card">
        <h2 className="pause-title">PAUSED</h2>
        <p className="pause-subtitle">Probability House temporal state suspended</p>

        <div className="pause-actions">
          <button id="resume-btn" className="btn btn-primary" onClick={() => togglePause(false)}>
            <Play size={18} />
            <span>RESUME EXPLORATION</span>
          </button>

          <button id="reset-foyer-btn" className="btn btn-secondary" onClick={resetToFoyer}>
            <RotateCcw size={18} />
            <span>RETURN TO FOYER (RESET)</span>
          </button>
        </div>

        {/* Audio Volume Controls */}
        <div className="volume-control-group">
          <button className="mute-btn" onClick={toggleAudioMute}>
            {audioMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={audioMuted ? 0 : audioVolume}
            onChange={(e) => setAudioVolume(parseFloat(e.target.value))}
            className="volume-slider"
          />
          <span className="volume-label">{Math.round((audioMuted ? 0 : audioVolume) * 100)}%</span>
        </div>

        <div className="pause-help-box">
          <div className="help-title">Movement & Interaction:</div>
          <div className="help-text">
            Walk into doorways with open doors. Locked doors require puzzle items or keys.
            Teleporting through closed doors or walls is strictly forbidden by the mansion's physical wards.
          </div>
        </div>
      </div>
    </div>
  )
}
