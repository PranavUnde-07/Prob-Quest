import { useEffect, useState } from 'react'
import { Headset, Monitor, Volume2, VolumeX, ShieldAlert } from 'lucide-react'
import { useGameStore } from '../../stores/gameStore'
import { xrStore } from '../../stores/xrStore'
import { soundManager } from '../../audio/soundManager'

export function StartScreen() {
  const gameStarted = useGameStore((state) => state.gameStarted)
  const isVRSupported = useGameStore((state) => state.isVRSupported)
  const setVRSupported = useGameStore((state) => state.setVRSupported)
  const startGame = useGameStore((state) => state.startGame)
  const audioMuted = useGameStore((state) => state.audioMuted)
  const toggleAudioMute = useGameStore((state) => state.toggleAudioMute)

  const [checkingVR, setCheckingVR] = useState(true)
  const isSecure = typeof window !== 'undefined' && (window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

  useEffect(() => {
    // Feature detect WebXR immersive-vr support
    if (typeof navigator !== 'undefined' && 'xr' in navigator && navigator.xr?.isSessionSupported) {
      navigator.xr
        .isSessionSupported('immersive-vr')
        .then((supported) => {
          setVRSupported(supported)
          setCheckingVR(false)
        })
        .catch(() => {
          setVRSupported(false)
          setCheckingVR(false)
        })
    } else {
      setVRSupported(false)
      setCheckingVR(false)
    }
  }, [setVRSupported])

  if (gameStarted) return null

  const handleStartDesktop = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    try {
      soundManager.init()
      soundManager.setTutorialMode(true)
      soundManager.setRoomAmbience('foyer')
      soundManager.stopMansionAmbience()
    } catch (err) {
      console.warn('Could not init audio:', err)
    }
    startGame(false)
  }

  const handleStartVR = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    try {
      soundManager.init()
      soundManager.setTutorialMode(true)
      soundManager.setRoomAmbience('foyer')
      soundManager.stopMansionAmbience()
    } catch (err) {
      console.warn('Could not init audio:', err)
    }
    try {
      await xrStore.enterVR()
      if (!useGameStore.getState().gameStarted) {
        startGame(true)
      }
    } catch (err) {
      console.warn('Could not launch WebXR session, falling back to desktop:', err)
      startGame(false)
    }
  }

  return (
    <div className="start-screen-overlay">
      <div className="start-screen-content">
        {/* Title Header */}
        <div className="title-group">
          <div className="warning-badge">
            <ShieldAlert size={16} />
            <span>PSYCHOLOGICAL HORROR ESCAPE ROOM</span>
          </div>
          <h1 className="game-title">PROBABILITY HOUSE</h1>
          <p className="game-subtitle">
            An abandoned Victorian estate sealed by quantum paradoxes. Every door alters the probability of your escape.
          </p>
        </div>

        {/* WebXR Hardware Detection Badge */}
        <div className="vr-status-card">
          <div className="vr-status-header">
            <Headset className={isVRSupported ? 'text-emerald' : 'text-amber'} size={24} />
            <div>
              <div className="vr-status-title">
                {checkingVR
                  ? 'Detecting WebXR Hardware...'
                  : isVRSupported
                  ? 'Meta Quest VR Detected & Ready'
                  : !isSecure
                  ? 'HTTPS Required for Quest VR'
                  : 'Desktop Fallback Mode Active'}
              </div>
              <div className="vr-status-desc">
                {isVRSupported
                  ? 'Full immersive 6DoF stereoscopic tracking, Quest controller pointing, snap turning, wrist control panel, and floor teleport enabled.'
                  : !isSecure
                  ? 'Meta Quest Browser restricts WebXR to secure contexts. Switch to https://... in your Quest browser bar to activate VR.'
                  : 'WebXR immersive-vr session not detected on this browser. Playable with mouse + WASD or open in Meta Quest Browser.'}
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="actions-group">
          <button
            id="play-desktop-btn"
            className={`btn ${isVRSupported ? 'btn-secondary' : 'btn-primary'}`}
            onClick={handleStartDesktop}
          >
            <Monitor size={20} />
            <span>PLAY ON DESKTOP (WASD + MOUSE)</span>
          </button>

          <button
            id="enter-vr-btn"
            className={`btn ${isVRSupported ? 'btn-primary' : 'btn-secondary btn-dim'}`}
            onClick={handleStartVR}
          >
            <Headset size={20} />
            <span>ENTER IN VR (META QUEST)</span>
          </button>
        </div>

        {/* Controls Reference Card */}
        <div className="controls-guide-grid">
          <div className="control-col">
            <div className="control-header">
              <Monitor size={16} />
              <span>DESKTOP CONTROLS</span>
            </div>
            <ul>
              <li><strong>WASD / Arrows:</strong> Walk through house</li>
              <li><strong>Mouse:</strong> First-person look (click to lock)</li>
              <li><strong>Shift:</strong> Sprint</li>
              <li><strong>Click / E:</strong> Open doors / Interact</li>
              <li><strong>F:</strong> Flashlight on/off</li>
              <li><strong>ESC:</strong> Pause menu</li>
            </ul>
          </div>

          <div className="control-col">
            <div className="control-header">
              <Headset size={16} />
              <span>META QUEST VR CONTROLS</span>
            </div>
            <ul>
              <li><strong>Left Stick / Arc:</strong> Point to floor to teleport</li>
              <li><strong>Right Stick:</strong> 45° Snap turning</li>
              <li><strong>Controller Ray:</strong> Point & squeeze Trigger</li>
              <li><strong>Grip / Trigger:</strong> Open doors & investigate</li>
              <li><strong>Menu Button:</strong> Pause / Safety return</li>
            </ul>
          </div>
        </div>

        {/* Audio Toggle & Footer */}
        <div className="start-footer">
          <button
            className="audio-toggle-btn"
            onClick={() => {
              soundManager.init()
              toggleAudioMute()
            }}
          >
            {audioMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            <span>{audioMuted ? 'Audio Muted' : '3D Horror Synthesizer Active'}</span>
          </button>
          <span className="footer-credits">Built with Three.js, R3F, WebXR & Rapier</span>
        </div>
      </div>
    </div>
  )
}
