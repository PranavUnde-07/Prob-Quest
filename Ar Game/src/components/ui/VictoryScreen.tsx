import { useEffect } from 'react'
import { Trophy, RefreshCw, XCircle } from 'lucide-react'
import { useGameStore } from '../../stores/gameStore'

export function VictoryScreen() {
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
      ;(window as unknown as { __VICTORY_SCREEN__: unknown }).__VICTORY_SCREEN__ = {
        isMounted: true,
        playAgain: () => useGameStore.getState().restartGame(),
        closeGame: () => useGameStore.getState().closeGame(),
        getStats: () => ({
          escapeTime: totalEscapeTime,
          solvedCount,
        }),
      }
    }
    return () => {
      if (typeof window !== 'undefined') {
        ;(window as unknown as { __VICTORY_SCREEN__: unknown }).__VICTORY_SCREEN__ = undefined
      }
    }
  }, [totalEscapeTime, solvedCount])

  const handlePlayAgain = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    restartGame()
  }

  const handleCloseGame = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    await closeGame()
  }

  return (
    <div className="victory-screen-overlay" role="dialog" aria-modal="true" aria-labelledby="victory-title">
      <div className="victory-card">
        {/* Antique Victorian Crest / Medallion */}
        <div className="victory-crest-wrap">
          <div className="victory-crest-outer">
            <div className="victory-crest-inner">
              <Trophy className="victory-trophy-icon" size={36} />
            </div>
          </div>
        </div>

        {/* Header Titles */}
        <div className="victory-header-group">
          <h1 id="victory-title" className="victory-title">VICTORY</h1>
          <h2 className="victory-subtitle">THE HOUSE HAS BEEN CONQUERED</h2>
        </div>

        <div className="victory-divider" />

        {/* Narrative Completion Message */}
        <p className="victory-message">
          You have solved all five probability challenges and uncovered the secret of Probability House.
        </p>

        {/* Accomplishment Telemetry Bar */}
        <div className="victory-telemetry-badge">
          <span className="telemetry-item">
            <span className="telemetry-label">CHAMBERS SOLVED:</span>
            <span className="telemetry-value">5 / 5</span>
          </span>
          <span className="telemetry-sep">•</span>
          <span className="telemetry-item">
            <span className="telemetry-label">ESCAPE TIME:</span>
            <span className="telemetry-value">{mins}m {secs < 10 ? `0${secs}` : secs}s</span>
          </span>
        </div>

        {/* Thematic Mystery Motto */}
        <p className="victory-motto">
          Every mystery has an answer.
        </p>

        {/* Interactive Action Buttons */}
        <div className="victory-actions">
          <button
            id="victory-play-again-btn"
            type="button"
            className="btn-victory btn-victory-primary"
            onClick={handlePlayAgain}
          >
            <RefreshCw size={18} className="btn-victory-icon" />
            <span>PLAY AGAIN</span>
          </button>

          <button
            id="victory-close-game-btn"
            type="button"
            className="btn-victory btn-victory-secondary"
            onClick={handleCloseGame}
          >
            <XCircle size={18} className="btn-victory-icon" />
            <span>CLOSE GAME</span>
          </button>
        </div>
      </div>
    </div>
  )
}
