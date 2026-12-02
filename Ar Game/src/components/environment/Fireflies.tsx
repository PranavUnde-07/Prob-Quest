import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three'
import { useFrame } from '@react-three/fiber'
import { useGameStore } from '../../stores/gameStore'

interface FireflyZone {
  id: 'foyer' | 'corridor'
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
}

interface FireflyAgent {
  zone: FireflyZone
  pos: Vector3
  vel: Vector3
  target: Vector3
  headingYaw: number
  headingPitch: number
  mode: 'drift' | 'hover'
  modeTimer: number
  cruiseSpeed: number
  wanderSeed: number
  pulsePhase: number
  pulseRate: number
  baseBrightness: number
  wingFreq: number
  wingPhase: number
  scale: number
  currentGlow: number
}

const FOYER_ZONE: FireflyZone = {
  id: 'foyer',
  minX: -4.1,
  maxX: 4.1,
  minY: 1.05,
  maxY: 3.05,
  minZ: 7.2,
  maxZ: 13.7,
}

const CORRIDOR_ZONE: FireflyZone = {
  id: 'corridor',
  minX: -1.3,
  maxX: 1.3,
  minY: 0.95,
  maxY: 2.65,
  minZ: -7.0,
  maxZ: 5.0,
}

const FOYER_COUNT = 12
const CORRIDOR_COUNT = 9
const TOTAL_FIREFLIES = FOYER_COUNT + CORRIDOR_COUNT

/** Deterministic PRNG (Mulberry32) so initial sparse distribution is natural & reproducible */
function createSeededRandom(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Merge several non-indexed BufferGeometries into one lightweight single-draw-call mesh */
function mergeSimpleGeometries(parts: BufferGeometry[]): BufferGeometry {
  let totalVerts = 0
  const nonIndexedParts = parts.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g
    totalVerts += ni.attributes.position.count
    return ni
  })

  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  let offset = 0

  for (const part of nonIndexedParts) {
    const posArr = part.attributes.position.array as Float32Array
    const normArr = part.attributes.normal.array as Float32Array
    positions.set(posArr, offset * 3)
    normals.set(normArr, offset * 3)
    offset += part.attributes.position.count
    part.dispose()
  }

  const merged = new BufferGeometry()
  merged.setAttribute('position', new Float32BufferAttribute(positions, 3))
  merged.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  return merged
}

/** Build a tiny recognizable firefly body silhouette: head + thorax + curved pronotum + antennae */
function createFireflyBodyGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = []

  // Thorax (elongated dark beetle mid-body)
  const thorax = new SphereGeometry(0.0062, 8, 6)
  thorax.scale(0.88, 0.72, 1.55)
  thorax.translate(0, 0.0005, 0.004)
  parts.push(thorax)

  // Head (smaller rounded insect head at front +Z)
  const head = new SphereGeometry(0.0044, 7, 5)
  head.scale(0.95, 0.85, 0.9)
  head.translate(0, -0.0006, 0.014)
  parts.push(head)

  // Upper dark wing-shell (elytra cap covering rear upper back)
  const elytra = new SphereGeometry(0.0058, 8, 6)
  elytra.scale(0.96, 0.45, 1.35)
  elytra.translate(0, 0.0038, -0.0045)
  parts.push(elytra)

  // Two tiny delicate antennae angling forward-outward from head
  for (const side of [-1, 1]) {
    const antenna = new SphereGeometry(0.0012, 4, 4)
    antenna.scale(0.7, 0.7, 4.6)
    antenna.rotateY(side * 0.34)
    antenna.rotateX(-0.22)
    antenna.translate(side * 0.0032, 0.0018, 0.0195)
    parts.push(antenna)
  }

  return mergeSimpleGeometries(parts)
}

/** Build a delicate swept insect wing pivoted at x = 0 so Z-rotation flaps cleanly from thorax */
function createFireflyWingGeometry(side: -1 | 1): BufferGeometry {
  const wing = new SphereGeometry(0.011, 7, 5)
  wing.scale(1.15, 0.06, 0.44)
  // Shift wing outward from pivot (0, 0, 0) and sweep slightly backward (-Z)
  wing.rotateY(side * -0.28)
  wing.translate(side * 0.0125, 0, -0.0025)
  return wing
}

/** Build the glowing firefly lantern abdomen positioned cleanly at the rear (-Z) of the thorax */
function createFireflyAbdomenGeometry(): BufferGeometry {
  const abdomen = new SphereGeometry(0.0064, 9, 7)
  abdomen.scale(0.86, 0.78, 1.65)
  abdomen.translate(0, -0.001, -0.0105)
  return abdomen
}

/** Cached procedural soft radial halo texture for localized bioluminescent glow */
function createSoftGlowTexture(): CanvasTexture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const half = size / 2

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half)
  grad.addColorStop(0.0, 'rgba(255, 252, 185, 0.95)')
  grad.addColorStop(0.22, 'rgba(232, 236, 98, 0.58)')
  grad.addColorStop(0.55, 'rgba(174, 210, 58, 0.18)')
  grad.addColorStop(1.0, 'rgba(140, 185, 40, 0.0)')

  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function pickOrganicTarget(zone: FireflyZone, rand: () => number, out: Vector3) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const x = zone.minX + rand() * (zone.maxX - zone.minX)
    const y = zone.minY + rand() * (zone.maxY - zone.minY)
    const z = zone.minZ + rand() * (zone.maxZ - zone.minZ)

    // Keep clear of direct spawn eye-level cone in the Foyer so fireflies never block initial sightline
    if (zone.id === 'foyer' && Math.abs(x) < 1.15 && Math.abs(z - 11.0) < 1.25 && y > 1.2 && y < 2.2) {
      continue
    }
    // Keep slightly clear of wall tutorial boards & doorway frames
    if (zone.id === 'foyer' && z < 7.5 && Math.abs(x) > 1.8 && y < 2.35) {
      continue
    }
    out.set(x, y, z)
    return
  }
  out.set(
    (zone.minX + zone.maxX) * 0.5,
    (zone.minY + zone.maxY) * 0.5 + 0.35,
    (zone.minZ + zone.maxZ) * 0.5
  )
}

function createInitialFireflyAgents(): FireflyAgent[] {
  const rand = createSeededRandom(20261118)
  const list: FireflyAgent[] = []

  const spawnInZone = (zone: FireflyZone, count: number) => {
    // Spread initial positions loosely across sub-bands to prevent accidental clumping
    for (let i = 0; i < count; i++) {
      const pos = new Vector3()
      const target = new Vector3()

      // Stratified-jittered Z distribution across the room for natural sparse coverage
      const zBandMin = zone.minZ + (i / count) * (zone.maxZ - zone.minZ)
      const zBandMax = zone.minZ + ((i + 1) / count) * (zone.maxZ - zone.minZ)
      const bandZone: FireflyZone = {
        ...zone,
        minZ: zBandMin,
        maxZ: zBandMax,
      }
      pickOrganicTarget(bandZone, rand, pos)
      pickOrganicTarget(zone, rand, target)

      const initYaw = Math.atan2(target.x - pos.x, target.z - pos.z)
      const startsHovering = i % 3 === 0

      list.push({
        zone,
        pos,
        vel: new Vector3(
          Math.sin(initYaw) * 0.06,
          (rand() - 0.5) * 0.02,
          Math.cos(initYaw) * 0.06
        ),
        target,
        headingYaw: initYaw,
        headingPitch: 0,
        mode: startsHovering ? 'hover' : 'drift',
        modeTimer: startsHovering ? 1.0 + rand() * 1.8 : 2.5 + rand() * 3.8,
        cruiseSpeed: 0.14 + rand() * 0.13,
        wanderSeed: rand() * 100,
        pulsePhase: rand() * Math.PI * 2,
        pulseRate: 0.65 + rand() * 0.55,
        baseBrightness: 0.72 + rand() * 0.28,
        wingFreq: 19 + rand() * 8,
        wingPhase: rand() * Math.PI * 2,
        scale: 0.92 + rand() * 0.26,
        currentGlow: 0.5,
      })
    }
  }

  spawnInZone(FOYER_ZONE, FOYER_COUNT)
  spawnInZone(CORRIDOR_ZONE, CORRIDOR_COUNT)
  return list
}

/**
 * Lightweight instanced 3D Fireflies (Jugnu) for the Entrance Foyer & Central Grand Corridor.
 *
 * - 5 InstancedMeshes total (dark insect body, left/right fluttering wings, glowing lantern
 *   abdomen, soft localized radial glow halo) = 5 draw calls for all 21 fireflies combined.
 * - Zero PointLights, zero React state updates in useFrame, zero shader recompilation.
 * - Each insect wanders independently with organic steering, occasional calm hovering,
 *   head-first orientation, high-frequency wing flutter, and asynchronous golden-green glow pulsing.
 */
export function Fireflies() {
  const bodyMeshRef = useRef<InstancedMesh>(null)
  const leftWingMeshRef = useRef<InstancedMesh>(null)
  const rightWingMeshRef = useRef<InstancedMesh>(null)
  const abdomenMeshRef = useRef<InstancedMesh>(null)
  const haloMeshRef = useRef<InstancedMesh>(null)

  // Shared lightweight geometries
  const geometries = useMemo(
    () => ({
      body: createFireflyBodyGeometry(),
      leftWing: createFireflyWingGeometry(-1),
      rightWing: createFireflyWingGeometry(1),
      abdomen: createFireflyAbdomenGeometry(),
      halo: new PlaneGeometry(0.115, 0.115),
    }),
    []
  )

  const glowTexture = useMemo(() => createSoftGlowTexture(), [])

  // Shared lightweight materials (no dynamic PointLights, no heavy shaders)
  const materials = useMemo(
    () => ({
      body: new MeshStandardMaterial({
        color: '#1b140d',
        roughness: 0.72,
        metalness: 0.12,
      }),
      wing: new MeshBasicMaterial({
        color: '#6b5e42',
        transparent: true,
        opacity: 0.34,
        side: DoubleSide,
        depthWrite: false,
      }),
      // White base multiplied by per-instance golden-green bioluminescence color via setColorAt
      abdomen: new MeshBasicMaterial({
        color: '#ffffff',
      }),
      halo: new MeshBasicMaterial({
        map: glowTexture,
        color: '#ffffff',
        transparent: true,
        opacity: 0.62,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    }),
    [glowTexture]
  )

  // Dispose GPU assets cleanly on unmount
  useEffect(() => {
    return () => {
      geometries.body.dispose()
      geometries.leftWing.dispose()
      geometries.rightWing.dispose()
      geometries.abdomen.dispose()
      geometries.halo.dispose()
      glowTexture.dispose()
      materials.body.dispose()
      materials.wing.dispose()
      materials.abdomen.dispose()
      materials.halo.dispose()
    }
  }, [geometries, glowTexture, materials])

  // Initialize independent firefly agents once (12 Foyer + 9 Central Grand Corridor)
  const initialAgents = useMemo(() => createInitialFireflyAgents(), [])
  const agentsRef = useRef<FireflyAgent[]>(initialAgents)

  // Reusable scratch objects stored in ref (zero per-frame heap allocations, React Compiler clean)
  const scratchRef = useRef({
    mat: new Matrix4(),
    wingMat: new Matrix4(),
    quat: new Quaternion(),
    wingQuat: new Quaternion(),
    euler: new Euler(0, 0, 0, 'YXZ'),
    wingEuler: new Euler(0, 0, 0, 'YXZ'),
    scaleVec: new Vector3(),
    haloPos: new Vector3(),
    tailOffset: new Vector3(),
    desired: new Vector3(),
    steer: new Vector3(),
    abdomenColor: new Color(),
    haloColor: new Color(),
    dimTail: new Color('#363814'),
    brightTail: new Color('#eef054'), // Warm golden-yellow with natural green jugnu tint
    brightHalo: new Color('#cfe346'),
  })

  // Expose lightweight read-only verification snapshot API
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __FIREFLIES__: unknown }).__FIREFLIES__ = {
        getCount: () => agentsRef.current?.length ?? 0,
        getZoneCounts: () => {
          const agents = agentsRef.current ?? []
          return {
            foyer: agents.filter((a) => a.zone.id === 'foyer').length,
            corridor: agents.filter((a) => a.zone.id === 'corridor').length,
            total: agents.length,
          }
        },
        getSnapshot: () =>
          (agentsRef.current ?? []).map((a, idx) => ({
            idx,
            zone: a.zone.id,
            mode: a.mode,
            pos: [
              Number(a.pos.x.toFixed(3)),
              Number(a.pos.y.toFixed(3)),
              Number(a.pos.z.toFixed(3)),
            ],
            glow: Number(a.currentGlow.toFixed(3)),
            yaw: Number(a.headingYaw.toFixed(3)),
          })),
      }
    }
  }, [])

  const activeRoom = useGameStore((state) => state.activeRoom)
  const isCorridorDoubleDoorOpen = useGameStore((state) => state.isCorridorDoubleDoorOpen)
  const isVisible =
    activeRoom === 'foyer' ||
    activeRoom === 'corridor' ||
    isCorridorDoubleDoorOpen

  // Imperative frame update (zero React state changes)
  useFrame(({ clock, camera }, rawDelta) => {
    if (!isVisible) return
    const agents = agentsRef.current
    const scratch = scratchRef.current
    const bodyMesh = bodyMeshRef.current
    const leftWingMesh = leftWingMeshRef.current
    const rightWingMesh = rightWingMeshRef.current
    const abdomenMesh = abdomenMeshRef.current
    const haloMesh = haloMeshRef.current
    if (!agents || !bodyMesh || !leftWingMesh || !rightWingMesh || !abdomenMesh || !haloMesh) return

    const dt = Math.min(rawDelta, 0.05)
    const t = clock.getElapsedTime()

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i]
      a.modeTimer -= dt

      // Transition smoothly between gentle drifting and calm almost-stationary hovering
      if (a.modeTimer <= 0) {
        if (a.mode === 'drift') {
          a.mode = 'hover'
          a.modeTimer = 1.3 + ((Math.sin(t * 1.7 + a.wanderSeed) + 1) * 0.5) * 2.1
        } else {
          a.mode = 'drift'
          a.modeTimer = 3.2 + ((Math.cos(t * 1.3 + a.wanderSeed) + 1) * 0.5) * 3.8
          // Pick a nearby organic next waypoint inside the firefly's room zone
          const rx = (Math.sin(t * 2.1 + a.wanderSeed * 1.3) + 1) * 0.5
          const ry = (Math.cos(t * 1.9 + a.wanderSeed * 2.1) + 1) * 0.5
          const rz = (Math.sin(t * 1.5 + a.wanderSeed * 3.7) + 1) * 0.5
          const z = a.zone
          a.target.set(
            z.minX + rx * (z.maxX - z.minX),
            z.minY + ry * (z.maxY - z.minY),
            z.minZ + rz * (z.maxZ - z.minZ)
          )
          // Avoid direct spawn head zone in Foyer
          if (
            z.id === 'foyer' &&
            Math.abs(a.target.x) < 1.15 &&
            Math.abs(a.target.z - 11.0) < 1.25 &&
            a.target.y > 1.2 &&
            a.target.y < 2.2
          ) {
            a.target.x = a.target.x >= 0 ? 1.85 : -1.85
          }
        }
      }

      if (a.mode === 'drift') {
        scratch.desired.subVectors(a.target, a.pos)
        const dist = scratch.desired.length()
        if (dist < 0.35) {
          a.mode = 'hover'
          a.modeTimer = 1.4 + ((Math.sin(a.wanderSeed + t) + 1) * 0.5) * 1.8
        } else {
          scratch.desired.multiplyScalar(a.cruiseSpeed / dist)
          // Organic gentle multi-frequency curl perturbation so paths never look straight/mechanical
          scratch.desired.x += Math.sin(t * 0.75 + a.wanderSeed) * 0.055
          scratch.desired.y += Math.cos(t * 1.15 + a.wanderSeed * 1.7) * 0.032
          scratch.desired.z += Math.cos(t * 0.68 + a.wanderSeed * 2.3) * 0.055
          scratch.steer.subVectors(scratch.desired, a.vel)
          a.vel.addScaledVector(scratch.steer, Math.min(1, dt * 1.35))
        }
      } else {
        // Calm hover: velocity damps gently toward tiny buoyant micro-bob
        scratch.desired.set(
          Math.sin(t * 0.9 + a.wanderSeed) * 0.015,
          Math.sin(t * 1.8 + a.wanderSeed * 1.4) * 0.022,
          Math.cos(t * 0.85 + a.wanderSeed * 2.0) * 0.015
        )
        scratch.steer.subVectors(scratch.desired, a.vel)
        a.vel.addScaledVector(scratch.steer, Math.min(1, dt * 2.4))
      }

      // Advance position smoothly
      a.pos.addScaledVector(a.vel, dt)

      // Soft boundary reflection (never abruptly teleports)
      const z = a.zone
      if (a.pos.x < z.minX) {
        a.pos.x = z.minX
        a.vel.x = Math.abs(a.vel.x) * 0.5
      } else if (a.pos.x > z.maxX) {
        a.pos.x = z.maxX
        a.vel.x = -Math.abs(a.vel.x) * 0.5
      }
      if (a.pos.y < z.minY) {
        a.pos.y = z.minY
        a.vel.y = Math.abs(a.vel.y) * 0.5
      } else if (a.pos.y > z.maxY) {
        a.pos.y = z.maxY
        a.vel.y = -Math.abs(a.vel.y) * 0.5
      }
      if (a.pos.z < z.minZ) {
        a.pos.z = z.minZ
        a.vel.z = Math.abs(a.vel.z) * 0.5
      } else if (a.pos.z > z.maxZ) {
        a.pos.z = z.maxZ
        a.vel.z = -Math.abs(a.vel.z) * 0.5
      }

      // Smooth insect orientation: fly head-first (+Z) with subtle hover tilt
      const horizSpeed = Math.hypot(a.vel.x, a.vel.z)
      if (horizSpeed > 0.02) {
        const targetYaw = Math.atan2(a.vel.x, a.vel.z)
        let diff = targetYaw - a.headingYaw
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        a.headingYaw += diff * Math.min(1, dt * 3.8)
      }
      const targetPitch = a.mode === 'hover' ? -0.22 : Math.max(-0.35, Math.min(0.35, -a.vel.y * 1.4))
      a.headingPitch += (targetPitch - a.headingPitch) * Math.min(1, dt * 4.0)

      // Compose insect body & abdomen transform matrix
      scratch.euler.set(a.headingPitch, a.headingYaw, 0, 'YXZ')
      scratch.quat.setFromEuler(scratch.euler)
      scratch.scaleVec.setScalar(a.scale)
      scratch.mat.compose(a.pos, scratch.quat, scratch.scaleVec)

      bodyMesh.setMatrixAt(i, scratch.mat)
      abdomenMesh.setMatrixAt(i, scratch.mat)

      // High-frequency organic wing flutter hinged at the insect thorax
      const flapAngle =
        Math.sin(t * a.wingFreq + a.wingPhase) * (a.mode === 'hover' ? 0.62 : 0.48) + 0.18

      scratch.wingEuler.set(0, 0, flapAngle, 'YXZ')
      scratch.wingQuat.setFromEuler(scratch.wingEuler)
      scratch.wingMat.compose(
        scratch.tailOffset.set(0, 0.0028, 0.002),
        scratch.wingQuat,
        scratch.scaleVec.set(1, 1, 1)
      )
      scratch.wingMat.premultiply(scratch.mat)
      leftWingMesh.setMatrixAt(i, scratch.wingMat)

      scratch.wingEuler.set(0, 0, -flapAngle, 'YXZ')
      scratch.wingQuat.setFromEuler(scratch.wingEuler)
      scratch.wingMat.compose(
        scratch.tailOffset.set(0, 0.0028, 0.002),
        scratch.wingQuat,
        scratch.scaleVec.set(1, 1, 1)
      )
      scratch.wingMat.premultiply(scratch.mat)
      rightWingMesh.setMatrixAt(i, scratch.wingMat)

      // Asynchronous natural bioluminescent glow pulse (gentle swell + soft decay, never harsh strobe)
      const wave1 = (Math.sin(t * a.pulseRate + a.pulsePhase) + 1) * 0.5
      const wave2 = (Math.sin(t * a.pulseRate * 0.43 + a.wanderSeed) + 1) * 0.5
      // Smooth non-linear jugnu lantern curve: spends more time softly glowing, peaks warmly
      const pulse = Math.pow(wave1, 1.8) * (0.65 + 0.35 * wave2)
      const glowLevel = (0.18 + 0.82 * pulse) * a.baseBrightness
      a.currentGlow = glowLevel

      // Update glowing lantern abdomen color
      scratch.abdomenColor.copy(scratch.dimTail).lerp(scratch.brightTail, glowLevel)
      abdomenMesh.setColorAt(i, scratch.abdomenColor)

      // Billboarded soft localized glow halo centered on the insect's glowing abdomen (-Z tail)
      scratch.tailOffset.set(0, -0.001, -0.0105 * a.scale).applyQuaternion(scratch.quat)
      scratch.haloPos.copy(a.pos).add(scratch.tailOffset)
      const haloScale = a.scale * (0.72 + 0.58 * glowLevel)
      scratch.scaleVec.setScalar(haloScale)
      scratch.mat.compose(scratch.haloPos, camera.quaternion, scratch.scaleVec)
      haloMesh.setMatrixAt(i, scratch.mat)

      // Soft localized halo luminance (scaled gently so dark Victorian mood is preserved)
      scratch.haloColor.copy(scratch.brightHalo).multiplyScalar(0.14 + 0.52 * glowLevel)
      haloMesh.setColorAt(i, scratch.haloColor)
    }

    bodyMesh.instanceMatrix.needsUpdate = true
    leftWingMesh.instanceMatrix.needsUpdate = true
    rightWingMesh.instanceMatrix.needsUpdate = true
    abdomenMesh.instanceMatrix.needsUpdate = true
    haloMesh.instanceMatrix.needsUpdate = true
    if (abdomenMesh.instanceColor) abdomenMesh.instanceColor.needsUpdate = true
    if (haloMesh.instanceColor) haloMesh.instanceColor.needsUpdate = true
  })

  return (
    <group name="foyer-corridor-fireflies" visible={isVisible}>
      <instancedMesh
        ref={bodyMeshRef}
        args={[geometries.body, materials.body, TOTAL_FIREFLIES]}
        frustumCulled={false}
        raycast={() => null}
      />
      <instancedMesh
        ref={leftWingMeshRef}
        args={[geometries.leftWing, materials.wing, TOTAL_FIREFLIES]}
        frustumCulled={false}
        raycast={() => null}
      />
      <instancedMesh
        ref={rightWingMeshRef}
        args={[geometries.rightWing, materials.wing, TOTAL_FIREFLIES]}
        frustumCulled={false}
        raycast={() => null}
      />
      <instancedMesh
        ref={abdomenMeshRef}
        args={[geometries.abdomen, materials.abdomen, TOTAL_FIREFLIES]}
        frustumCulled={false}
        raycast={() => null}
      />
      <instancedMesh
        ref={haloMeshRef}
        args={[geometries.halo, materials.halo, TOTAL_FIREFLIES]}
        frustumCulled={false}
        raycast={() => null}
      />
    </group>
  )
}
