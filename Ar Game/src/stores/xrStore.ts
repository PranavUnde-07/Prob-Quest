import { createXRStore } from '@react-three/xr'

export const xrStore = createXRStore({
  controller: {
    model: false,
    rayPointer: true,
    teleportPointer: true,
  },
  hand: {
    rayPointer: true,
    teleportPointer: true,
  },
})

