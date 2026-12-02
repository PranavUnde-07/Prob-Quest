import { useEffect } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { useXR } from '@react-three/xr'
import { useGameStore } from '../../stores/gameStore'

/**
 * XROptimizer: Meta Quest WebXR performance tuning & spatial alignment
 *
 * 1. Enforces 'local-floor' WebXR reference space for physical 1:1 floor alignment.
 * 2. Enables Fixed Foveated Rendering (FFR = 1.0) on Meta Quest Browser.
 * 3. Sets framebufferScaleFactor to 0.95 for optimal fill rate and crisp text.
 * 4. Requests native 72Hz frame rate on Quest session start for tear-free head tracking.
 * 5. Exposes runtime diagnostics via window.__XR_DIAGNOSTICS__.
 */
export function XROptimizer() {
  const { gl, camera, scene } = useThree()
  const session = useXR((state) => state.session)

  useEffect(() => {
    if (!gl || !gl.xr) return

    // Explicitly configure 'local-floor' reference space before session begins
    try {
      if (typeof gl.xr.setReferenceSpaceType === 'function') {
        gl.xr.setReferenceSpaceType('local-floor')
      }
      if (typeof gl.xr.setFoveation === 'function') {
        gl.xr.setFoveation(1.0)
      }
      if (typeof gl.xr.setFramebufferScaleFactor === 'function') {
        // 0.88 scale factor provides optimal fill-rate on Meta Quest Adreno GPU while preserving crisp SDF text
        gl.xr.setFramebufferScaleFactor(0.88)
      }
      // Pre-warm WebGL shader pipeline on startup to eliminate runtime shader compilation hitching
      if (typeof gl.compile === 'function' && scene && camera) {
        gl.compile(scene, camera)
      }
    } catch (e) {
      console.warn('XROptimizer: Pre-session config warning:', e)
    }

    const onSessionStart = () => {
      const activeSession = gl.xr.getSession()
      if (!activeSession) return

      try {
        // Assert maximum foveation on Quest Browser
        if (typeof gl.xr.setFoveation === 'function') {
          gl.xr.setFoveation(1.0)
        }

        // Request 72Hz native target frame rate if supported (best stability for Quest 2/3)
        const sessionWithRate = activeSession as unknown as {
          supportedFrameRates?: number[]
          updateTargetFrameRate?: (rate: number) => Promise<void>
        }

        if (
          sessionWithRate.supportedFrameRates &&
          typeof sessionWithRate.updateTargetFrameRate === 'function'
        ) {
          if (sessionWithRate.supportedFrameRates.includes(72)) {
            sessionWithRate.updateTargetFrameRate(72).catch(() => {})
          } else if (sessionWithRate.supportedFrameRates.includes(90)) {
            sessionWithRate.updateTargetFrameRate(90).catch(() => {})
          }
        }
      } catch (err) {
        console.warn('XROptimizer: Session start configuration error:', err)
      }
    }

    gl.xr.addEventListener('sessionstart', onSessionStart)

    // If session is already active
    if (session) {
      onSessionStart()
    }

    // Expose diagnostics for Quest / desktop inspection
    if (typeof window !== 'undefined') {
      const tempPos = new THREE.Vector3()
      ;(window as unknown as { __XR_DIAGNOSTICS__: Record<string, unknown> }).__XR_DIAGNOSTICS__ = {
        get isPresenting() {
          return gl.xr.isPresenting
        },
        get referenceSpaceType() {
          const xrWithRef = gl.xr as unknown as { getReferenceSpaceType?: () => string }
          return typeof xrWithRef.getReferenceSpaceType === 'function'
            ? xrWithRef.getReferenceSpaceType()
            : 'local-floor'
        },
        get cameraWorldPosition() {
          camera.getWorldPosition(tempPos)
          return [tempPos.x, tempPos.y, tempPos.z]
        },
        get vrFloorOffset() {
          return useGameStore.getState().vrFloorOffset
        },
        get isSeatedMode() {
          return useGameStore.getState().isSeatedMode
        },
      }
    }

    return () => {
      gl.xr.removeEventListener('sessionstart', onSessionStart)
    }
  }, [gl, camera, session])

  return null
}

