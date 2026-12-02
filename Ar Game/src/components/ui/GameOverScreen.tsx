import { useEffect } from 'react'
import { Skull, RefreshCw, LogOut } from 'lucide-react'
import { useGameStore } from '../../stores/gameStore'

export function GameOverScreen() {
  const restartGame = useGameStore((state) => state.restartGame)
  const closeGame = useGameStore((state) => state.closeGame)
  const totalEscapeTime = useGameStore((state) => state.totalEscapeTime)
  const puzzlesSolved = useGameStore((state) => state.puzzlesSolved)

  const mins = Math.floor(totalEscapeTime / 60)
  const secs = Math.floor(totalEscapeTime % 60)
  const solvedCount = puzzlesSolved.filter(Boolean).length

  // Ensure desktop pointer lock is immediately released so mouse cursor is available
  useEffect(() => {
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      try {
        document.exitPointerLock?.()
      } catch {
        // ignore
      }
    }
  }, [])

  // Expose diagnostic test handle on window
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __GAME_OVER_SCREEN__: unknown }).__GAME_OVER_SCREEN__ = {
        isMounted: true,
        restart: () => useGameStore.getState().restartGame(),
        mainMenu: () => useGameStore.getState().closeGame(),
        getStats: () => ({
          escapeTime: totalEscapeTime,
          solvedCount,
        }),
      }
    }
    return () => {
      if (typeof window !== 'undefined') {
        ;(window as unknown as { __GAME_OVER_SCREEN__: unknown }).__GAME_OVER_SCREEN__ = undefined
      }
    }
  }, [totalEscapeTime, solvedCount])

  const handleRestart = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    restartGame()
  }

  const handleMainMenu = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    await closeGame()
  }

  return (
    <div
      className="game-over-screen-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-over-title"
    >
      <div className="game-over-card">
        {/* Horror Medallion Crest */}
        <div className="game-over-crest-wrap">
          <div className="game-over-crest-outer">
            <div className="game-over-crest-inner">
              <Skull className="game-over-skull-icon" size={38} />
            </div>
          </div>
        </div>

        {/* Header Titles */}
        <div className="game-over-header-group">
          <h1 id="game-over-title" className="game-over-title">
            GAME OVER
          </h1>
          <h2 className="game-over-subtitle">
            THE HOUSE HAS CLAIMED ANOTHER SOUL.
          </h2>
        </div>

        <div className="game-over-divider" />

        {/* Secondary Message */}
        <p className="game-over-message">
          You failed to escape Probability House.
        </p>

        {/* Telemetry / Summary */}
        <div className="game-over-telemetry-badge">
          <span className="telemetry-item">
            <span className="telemetry-label">CHAMBERS RESOLVED:</span>
            <span className="telemetry-value">{solvedCount} / 5</span>
          </span>
          <span className="telemetry-sep">•</span>
          <span className="telemetry-item">
            <span className="telemetry-label">SURVIVED:</span>
            <span className="telemetry-value">
              {mins}m {secs < 10 ? `0${secs}` : secs}s
            </span>
          </span>
        </div>

        {/* Interactive Action Buttons */}
        <div className="game-over-actions">
          <button
            id="game-over-restart-btn"
            type="button"
            className="btn-game-over btn-game-over-restart"
            onClick={handleRestart}
          >
            <RefreshCw size={18} className="btn-game-over-icon" />
            <span>RESTART</span>
          </button>

          <button
            id="game-over-main-menu-btn"
            type="button"
            className="btn-game-over btn-game-over-menu"
            onClick={handleMainMenu}
          >
            <LogOut size={18} className="btn-game-over-icon" />
            <span>MAIN MENU</span>
          </button>
        </div>
      </div>
    </div>
  )
}
