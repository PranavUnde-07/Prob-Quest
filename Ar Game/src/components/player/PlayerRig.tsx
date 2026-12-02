import { useXR } from '@react-three/xr'
import { useGameStore } from '../../stores/gameStore'
import { DesktopControls } from './DesktopControls'
import { VRPlayer } from './VRPlayer'
import { Flashlight } from './Flashlight'
import { ScreenFade } from './ScreenFade'

export function PlayerRig() {
  const isInVR = useGameStore((state) => state.isInVR)
  const xrSession = useXR((state) => state.session)
  const isVRActive = Boolean(xrSession) || isInVR

  return (
    <>
      {/* Always keep VRPlayer (<XROrigin>) mounted so the XR camera is pre-parented
          inside THE PROBABILITY WORKSHOP (Foyer [0, 0, 11]) before any WebXR session starts. */}
      <VRPlayer />
      {!isVRActive && <DesktopControls />}
      <Flashlight />
      <ScreenFade />
    </>
  )
}

