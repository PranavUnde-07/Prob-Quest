import { Canvas, useThree, useFrame } from '@react-three/fiber'
import { useEffect } from 'react'
import { XR } from '@react-three/xr'
import { Physics } from '@react-three/rapier'
import { xrStore } from '../stores/xrStore'
import { useGameStore } from '../stores/gameStore'
import { XROptimizer } from './xr/XROptimizer'
import { Lighting } from './environment/Lighting'
import { Atmosphere } from './environment/Atmosphere'
import { House } from './environment/House'
import { PlayerRig } from './player/PlayerRig'
import { GhostDeathSequence } from './environment/GhostDeathSequence'

function GlobalTimerCoordinator() {
  useFrame((_, delta) => {
    useGameStore.getState().tickTimer(delta)
  })
  return null
}

function SceneBridge() {
  const { scene, camera, gl } = useThree()
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __SCENE__: typeof scene; __CAMERA__: typeof camera; __GL__: typeof gl }).__SCENE__ = scene
      ;(window as unknown as { __SCENE__: typeof scene; __CAMERA__: typeof camera; __GL__: typeof gl }).__CAMERA__ = camera
      ;(window as unknown as { __SCENE__: typeof scene; __CAMERA__: typeof camera; __GL__: typeof gl }).__GL__ = gl
    }
  }, [scene, camera, gl])
  return null
}

export function GameScene() {
  return (
    <Canvas
      camera={{ position: [0, 1.85, 11], fov: 75, near: 0.18, far: 80 }}
      dpr={[1, 1.5]}
      gl={{
        antialias: true,
        alpha: false,
        stencil: false,
        depth: true,
        powerPreference: 'high-performance',
      }}
      style={{ width: '100vw', height: '100vh', background: '#050508' }}
    >
      <SceneBridge />
      <GlobalTimerCoordinator />
      <XR store={xrStore}>
        <XROptimizer />
        <Physics gravity={[0, -9.81, 0]}>
          <Lighting />
          <Atmosphere />
          <House />
          <PlayerRig />
          <GhostDeathSequence />
        </Physics>
      </XR>
    </Canvas>
  )
}
