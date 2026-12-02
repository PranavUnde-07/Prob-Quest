import { GameScene } from './components/GameScene'
import { StartScreen } from './components/ui/StartScreen'
import { PauseMenu } from './components/ui/PauseMenu'
import { InGameHUD } from './components/ui/InGameHUD'
import { useGameStore } from './stores/gameStore'
import './index.css'

if (typeof window !== 'undefined') {
  (window as unknown as { __GAME_STORE__: typeof useGameStore }).__GAME_STORE__ = useGameStore
}

export default function App() {
  const gameStarted = useGameStore((state) => state.gameStarted)

  return (
    <div className="game-container">
      <GameScene />
      {!gameStarted && <StartScreen />}
      <PauseMenu />
      {gameStarted && <InGameHUD />}
    </div>
  )
}
