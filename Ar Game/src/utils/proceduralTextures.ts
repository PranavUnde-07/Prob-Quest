import * as THREE from 'three'

// Generates procedural canvas textures for rich horror visuals without external image dependencies
// Textures are cached in memory and cloned so rooms can set independent repeat values without duplicating GPU memory.

const woodCache = new Map<boolean, THREE.CanvasTexture>()
const wallpaperCache = new Map<string, THREE.CanvasTexture>()
let rugCache: THREE.CanvasTexture | null = null
const proportionalRugCache = new Map<string, THREE.CanvasTexture>()
const portraitCache = new Map<string, THREE.CanvasTexture>()
let cardBackCache: THREE.CanvasTexture | null = null
let greenBaizeCache: THREE.CanvasTexture | null = null

export function createWoodPlankTexture(isDark = false): THREE.CanvasTexture {
  const cached = woodCache.get(isDark)
  if (cached) {
    const cloned = cached.clone()
    cloned.needsUpdate = true
    return cloned
  }

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!

  // Rich base wood tone (golden oak / warm mahogany)
  ctx.fillStyle = isDark ? '#382619' : '#543b27'
  ctx.fillRect(0, 0, 512, 512)

  // Plank lines
  const plankCount = 8
  const plankHeight = 512 / plankCount

  for (let i = 0; i < plankCount; i++) {
    const y = i * plankHeight

    // Color variation per plank
    const tint = Math.sin(i * 1.7) * 12
    const r = (isDark ? 58 : 88) + tint
    const g = (isDark ? 40 : 62) + tint * 0.7
    const b = (isDark ? 28 : 42) + tint * 0.5
    ctx.fillStyle = `rgb(${Math.floor(r)}, ${Math.floor(g)}, ${Math.floor(b)})`
    ctx.fillRect(0, y, 512, plankHeight - 2)

    // Wood grain lines
    ctx.strokeStyle = `rgba(30, 18, 10, 0.35)`
    ctx.lineWidth = 1.2
    for (let gIdx = 0; gIdx < 12; gIdx++) {
      ctx.beginPath()
      const grainY = y + (gIdx * plankHeight) / 12 + Math.random() * 2
      ctx.moveTo(0, grainY)
      for (let x = 0; x <= 512; x += 32) {
        ctx.lineTo(x, grainY + Math.sin(x * 0.05 + i) * 2)
      }
      ctx.stroke()
    }

    // Plank divider shadow
    ctx.fillStyle = 'rgba(15, 10, 5, 0.75)'
    ctx.fillRect(0, y + plankHeight - 3, 512, 3)

    // Golden nails at ends
    ctx.fillStyle = '#1c140d'
    ctx.beginPath()
    ctx.arc(24, y + plankHeight / 2, 2.5, 0, Math.PI * 2)
    ctx.arc(488, y + plankHeight / 2, 2.5, 0, Math.PI * 2)
    ctx.fill()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  woodCache.set(isDark, texture)
  return texture.clone()
}

export function createWallpaperTexture(type: 'vintage' | 'crimson' | 'decayed' = 'vintage'): THREE.CanvasTexture {
  const cached = wallpaperCache.get(type)
  if (cached) {
    const cloned = cached.clone()
    cloned.needsUpdate = true
    return cloned
  }

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!

  const baseColors = {
    vintage: '#5a5043', // Elegant antique bronze-parchment
    crimson: '#5c2229', // Rich Victorian burgundy
    decayed: '#3d4d44', // Atmospheric alchemical moss/sage
  }

  const patternColors = {
    vintage: 'rgba(235, 215, 180, 0.32)',
    crimson: 'rgba(240, 100, 110, 0.30)',
    decayed: 'rgba(150, 195, 170, 0.30)',
  }

  ctx.fillStyle = baseColors[type]
  ctx.fillRect(0, 0, 512, 512)

  // Victorian damask floral grid
  ctx.fillStyle = patternColors[type]
  const step = 64
  for (let x = 0; x < 512; x += step) {
    for (let y = 0; y < 512; y += step) {
      // Diamond
      ctx.beginPath()
      ctx.moveTo(x + step / 2, y + 8)
      ctx.lineTo(x + step - 8, y + step / 2)
      ctx.lineTo(x + step / 2, y + step - 8)
      ctx.lineTo(x + 8, y + step / 2)
      ctx.closePath()
      ctx.fill()

      // Fleur center dot
      ctx.beginPath()
      ctx.arc(x + step / 2, y + step / 2, 5, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Soft atmospheric vignette
  const gradient = ctx.createRadialGradient(256, 256, 120, 256, 256, 320)
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)')
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0.28)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 512, 512)

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  wallpaperCache.set(type, texture)
  return texture.clone()
}

export function createRugTexture(): THREE.CanvasTexture {
  if (rugCache) {
    const cloned = rugCache.clone()
    cloned.needsUpdate = true
    return cloned
  }

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#6b1d24' // Vibrant Persian red
  ctx.fillRect(0, 0, 512, 512)

  // Golden Border
  ctx.strokeStyle = '#cda452'
  ctx.lineWidth = 14
  ctx.strokeRect(16, 16, 480, 480)

  ctx.strokeStyle = '#2b0d10'
  ctx.lineWidth = 6
  ctx.strokeRect(32, 32, 448, 448)

  // Center medallion
  ctx.fillStyle = '#3a1215'
  ctx.beginPath()
  ctx.arc(256, 256, 120, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#e5c158'
  ctx.lineWidth = 4
  ctx.stroke()

  // Inner star points
  ctx.fillStyle = '#8f2932'
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4
    const x = 256 + Math.cos(angle) * 70
    const y = 256 + Math.sin(angle) * 70
    ctx.beginPath()
    ctx.arc(x, y, 16, 0, Math.PI * 2)
    ctx.fill()
  }

  const texture = new THREE.CanvasTexture(canvas)
  rugCache = texture
  return texture.clone()
}

/**
 * Generates an aspect-matched, world-space-isotropic Victorian burgundy-and-gold carpet texture
 * so borders have identical physical thickness on all 4 sides and every circular pip / oval emblem
 * renders with zero UV stretching on rectangular carpets and long hallway runners.
 */
export function createVictorianRugTexture(
  variant: 'foyer' | 'corridor',
  widthMeters: number,
  lengthMeters: number
): THREE.CanvasTexture {
  const cacheKey = `${variant}:${widthMeters.toFixed(2)}x${lengthMeters.toFixed(2)}`
  const cached = proportionalRugCache.get(cacheKey)
  if (cached) {
    const cloned = cached.clone()
    cloned.needsUpdate = true
    return cloned
  }

  // Exact isotropic pixels-per-meter (identical scale in X and Y, max dimension <= 2048px)
  const maxDimPx = variant === 'corridor' ? 2025 : 960
  const ppm = maxDimPx / Math.max(widthMeters, lengthMeters)
  const wPx = Math.round(widthMeters * ppm)
  const hPx = Math.round(lengthMeters * ppm)

  const canvas = document.createElement('canvas')
  canvas.width = wPx
  canvas.height = hPx
  const ctx = canvas.getContext('2d')!

  // Helper to convert physical meters -> exact isotropic canvas pixels
  const m = (meters: number) => meters * ppm
  const cx = wPx / 2
  const cy = hPx / 2

  // 1. Rich Victorian Persian Burgundy Base Field
  ctx.fillStyle = '#6b1d24'
  ctx.fillRect(0, 0, wPx, hPx)

  // Subtle woven carpet texture grain (lightweight deterministic micro-weave)
  ctx.fillStyle = 'rgba(20, 4, 6, 0.055)'
  const weaveStep = Math.max(3, Math.round(m(0.025)))
  for (let y = 0; y < hPx; y += weaveStep * 2) {
    ctx.fillRect(0, y, wPx, 1)
  }
  ctx.fillStyle = 'rgba(245, 220, 165, 0.025)'
  for (let x = 0; x < wPx; x += weaveStep * 2) {
    ctx.fillRect(x, 0, 1, hPx)
  }

  // 2. Uniform Physical-Thickness Multi-Band Victorian Gold Border (parallel on all 4 edges)
  const isCorridor = variant === 'corridor'
  const outerMargin = isCorridor ? 0.065 : 0.08
  const goldWidth = isCorridor ? 0.055 : 0.068
  const darkInset = outerMargin + goldWidth * 0.5 + 0.036
  const innerGoldInset = darkInset + 0.044

  // Primary antique gold border
  const gInsetPx = m(outerMargin + goldWidth / 2)
  ctx.strokeStyle = '#cda452'
  ctx.lineWidth = m(goldWidth)
  ctx.strokeRect(gInsetPx, gInsetPx, wPx - gInsetPx * 2, hPx - gInsetPx * 2)

  // Deep burgundy framing channel inside gold border
  const dInsetPx = m(darkInset)
  ctx.strokeStyle = '#2b0d10'
  ctx.lineWidth = m(0.026)
  ctx.strokeRect(dInsetPx, dInsetPx, wPx - dInsetPx * 2, hPx - dInsetPx * 2)

  // Fine inner antique gold pinline
  const iInsetPx = m(innerGoldInset)
  ctx.strokeStyle = '#e5c158'
  ctx.lineWidth = m(0.014)
  ctx.strokeRect(iInsetPx, iInsetPx, wPx - iInsetPx * 2, hPx - iInsetPx * 2)

  // Crisp Victorian corner squares + circular brass corner dots at all 4 inner corners
  const cornerSize = m(isCorridor ? 0.08 : 0.1)
  const cornerCenters: [number, number][] = [
    [iInsetPx + cornerSize / 2, iInsetPx + cornerSize / 2],
    [wPx - iInsetPx - cornerSize / 2, iInsetPx + cornerSize / 2],
    [iInsetPx + cornerSize / 2, hPx - iInsetPx - cornerSize / 2],
    [wPx - iInsetPx - cornerSize / 2, hPx - iInsetPx - cornerSize / 2],
  ]
  for (const [qx, qy] of cornerCenters) {
    ctx.fillStyle = '#3a1215'
    ctx.fillRect(qx - cornerSize / 2, qy - cornerSize / 2, cornerSize, cornerSize)
    ctx.strokeStyle = '#e5c158'
    ctx.lineWidth = m(0.012)
    ctx.strokeRect(qx - cornerSize / 2, qy - cornerSize / 2, cornerSize, cornerSize)
    ctx.fillStyle = '#cda452'
    ctx.beginPath()
    ctx.arc(qx, qy, m(0.018), 0, Math.PI * 2)
    ctx.fill()
  }

  // Helper: Draw a proportional Victorian oval medallion with perfectly circular red pips
  const drawVictorianMedallion = (
    centerY: number,
    rxM: number,
    ryM: number,
    pipCount: number,
    pipRadiusM: number,
    ringRxM: number,
    ringRyM: number,
    centerBossM: number
  ) => {
    const rx = m(rxM)
    const ry = m(ryM)

    // Subtle dark outer halo shadow
    ctx.fillStyle = '#2b0d10'
    ctx.beginPath()
    ctx.ellipse(cx, centerY, rx + m(0.022), ry + m(0.022), 0, 0, Math.PI * 2)
    ctx.fill()

    // Deep burgundy oval emblem field
    ctx.fillStyle = '#3a1215'
    ctx.beginPath()
    ctx.ellipse(cx, centerY, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()

    // Outer gold oval rim
    ctx.strokeStyle = '#e5c158'
    ctx.lineWidth = m(0.026)
    ctx.stroke()

    // Inner delicate gold oval pinline
    ctx.strokeStyle = '#cda452'
    ctx.lineWidth = m(0.011)
    ctx.beginPath()
    ctx.ellipse(cx, centerY, rx - m(0.052), ry - m(0.052), 0, 0, Math.PI * 2)
    ctx.stroke()

    // North & South gold diamond finials at apexes of the oval
    const finialSize = m(0.042)
    for (const dir of [-1, 1]) {
      const fy = centerY + dir * (ry + m(0.068))
      ctx.fillStyle = '#cda452'
      ctx.beginPath()
      ctx.moveTo(cx, fy - finialSize)
      ctx.lineTo(cx + finialSize * 0.72, fy)
      ctx.lineTo(cx, fy + finialSize)
      ctx.lineTo(cx - finialSize * 0.72, fy)
      ctx.closePath()
      ctx.fill()
    }

    // Evenly spaced, strictly CIRCULAR red dice pips (drawn with isotropic ctx.arc)
    const pipR = m(pipRadiusM)
    for (let i = 0; i < pipCount; i++) {
      const angle = (i * Math.PI * 2) / pipCount - Math.PI / 2
      const px = cx + Math.cos(angle) * m(ringRxM)
      const py = centerY + Math.sin(angle) * m(ringRyM)

      ctx.fillStyle = '#8f2932'
      ctx.beginPath()
      ctx.arc(px, py, pipR, 0, Math.PI * 2)
      ctx.fill()

      // Fine gold bezel ring around each circular pip for crisp readability
      ctx.strokeStyle = '#cda452'
      ctx.lineWidth = m(0.008)
      ctx.stroke()
    }

    // Center circular burgundy & gold medallion boss
    ctx.fillStyle = '#6b1d24'
    ctx.beginPath()
    ctx.arc(cx, centerY, m(centerBossM), 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#e5c158'
    ctx.lineWidth = m(0.014)
    ctx.stroke()

    ctx.fillStyle = '#e5c158'
    ctx.beginPath()
    ctx.arc(cx, centerY, m(centerBossM * 0.34), 0, Math.PI * 2)
    ctx.fill()
  }

  if (variant === 'foyer') {
    // Entrance Foyer Carpet (2.8m × 6.0m):
    // Centered, golden-ratio Victorian oval emblem (1.56m wide × 2.48m tall) with 8 circular pips
    drawVictorianMedallion(cy, 0.78, 1.24, 8, 0.088, 0.48, 0.8, 0.135)
  } else {
    // Central Grand Corridor Runner (1.8m × 13.5m):
    // Subtle gold center spine connecting the central emblem and symmetrical secondary medallions
    const spineStart = iInsetPx + m(0.65)
    const spineEnd = hPx - iInsetPx - m(0.65)
    ctx.strokeStyle = 'rgba(205, 164, 82, 0.48)'
    ctx.lineWidth = m(0.012)
    ctx.beginPath()
    ctx.moveTo(cx, spineStart)
    ctx.lineTo(cx, spineEnd)
    ctx.stroke()

    // Small circular diamond studs midway between medallions along the corridor runner
    for (const offsetM of [-5.25, -2.05, 2.05, 5.25]) {
      const sy = cy + m(offsetM)
      const d = m(0.07)
      ctx.fillStyle = '#3a1215'
      ctx.beginPath()
      ctx.moveTo(cx, sy - d)
      ctx.lineTo(cx + d * 0.75, sy)
      ctx.lineTo(cx, sy + d)
      ctx.lineTo(cx - d * 0.75, sy)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = '#cda452'
      ctx.lineWidth = m(0.012)
      ctx.stroke()
    }

    // Two smaller matching Victorian hallway medallions symmetrically flanking the centerpiece
    for (const offsetM of [-3.75, 3.75]) {
      drawVictorianMedallion(cy + m(offsetM), 0.36, 0.56, 4, 0.052, 0.2, 0.34, 0.068)
    }

    // Primary Central Oval Emblem (0.98m wide × 1.64m tall — proportional to Foyer emblem, 8 circular pips)
    drawVictorianMedallion(cy, 0.49, 0.82, 8, 0.058, 0.3, 0.53, 0.088)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 4
  texture.needsUpdate = true
  proportionalRugCache.set(cacheKey, texture)
  return texture.clone()
}

export function createPortraitTexture(type: 'ancestor' | 'watcher' | 'sigil'): THREE.CanvasTexture {
  const cached = portraitCache.get(type)
  if (cached) {
    const cloned = cached.clone()
    cloned.needsUpdate = true
    return cloned
  }
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 384
  const ctx = canvas.getContext('2d')!

  // Antique golden frame border
  ctx.fillStyle = '#110d0a'
  ctx.fillRect(0, 0, 256, 384)

  ctx.fillStyle = '#221912'
  ctx.fillRect(16, 16, 224, 352)

  if (type === 'sigil') {
    // Alchemical occult circle
    ctx.strokeStyle = '#c29738'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(128, 192, 70, 0, Math.PI * 2)
    ctx.stroke()

    // Inner pentagram / probability node
    ctx.beginPath()
    for (let i = 0; i < 5; i++) {
      const a = (i * 4 * Math.PI) / 5 - Math.PI / 2
      const x = 128 + Math.cos(a) * 65
      const y = 192 + Math.sin(a) * 65
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.stroke()

    ctx.fillStyle = '#ffd166'
    ctx.font = '14px serif'
    ctx.textAlign = 'center'
    ctx.fillText('P(E) = \u03A8 \u2297 \u03A9', 128, 310)
  } else if (type === 'watcher') {
    // Creepy antique portrait silhouette with glowing faint eyes
    ctx.fillStyle = '#0a0808'
    // Head shape
    ctx.beginPath()
    ctx.ellipse(128, 160, 48, 64, 0, 0, Math.PI * 2)
    ctx.fill()
    // Shoulders
    ctx.beginPath()
    ctx.ellipse(128, 270, 85, 60, 0, 0, Math.PI * 2)
    ctx.fill()

    // Eerie glowing eyes
    ctx.fillStyle = '#ffeedd'
    ctx.shadowColor = '#e11d48'
    ctx.shadowBlur = 12
    ctx.beginPath()
    ctx.arc(112, 150, 4, 0, Math.PI * 2)
    ctx.arc(144, 150, 4, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
  } else {
    // Sepia antique gentleman portrait
    ctx.fillStyle = '#1c1510'
    ctx.beginPath()
    ctx.ellipse(128, 165, 45, 60, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(128, 280, 80, 60, 0, 0, Math.PI * 2)
    ctx.fill()

    // Sepia glaze
    ctx.fillStyle = 'rgba(160, 110, 60, 0.15)'
    ctx.fillRect(16, 16, 224, 352)
  }

  // Vignette
  const vig = ctx.createRadialGradient(128, 192, 60, 128, 192, 160)
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(1, 'rgba(0,0,0,0.65)')
  ctx.fillStyle = vig
  ctx.fillRect(16, 16, 224, 352)

  const texture = new THREE.CanvasTexture(canvas)
  portraitCache.set(type, texture)
  return texture.clone()
}

export function createOccultCardBackTexture(): THREE.CanvasTexture {
  if (cardBackCache) {
    const cloned = cardBackCache.clone()
    cloned.needsUpdate = true
    return cloned
  }
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 728
  const ctx = canvas.getContext('2d')!

  // Deep blood-crimson Victorian velvet base
  const bgGrad = ctx.createRadialGradient(256, 364, 40, 256, 364, 380)
  bgGrad.addColorStop(0, '#3b0811')
  bgGrad.addColorStop(0.7, '#1f0307')
  bgGrad.addColorStop(1, '#0c0103')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, 512, 728)

  // Subtle repeating occult diamond lattice pattern
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.08)'
  ctx.lineWidth = 1
  const step = 28
  for (let x = -728; x <= 512 + 728; x += step) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + 728, 728)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(x, 728)
    ctx.lineTo(x + 728, 0)
    ctx.stroke()
  }

  // Antique Gold outer border
  ctx.strokeStyle = '#c59b27'
  ctx.lineWidth = 6
  ctx.strokeRect(18, 18, 476, 692)

  // Inner distressed brass border
  ctx.strokeStyle = '#85642a'
  ctx.lineWidth = 2
  ctx.strokeRect(28, 28, 456, 672)

  // Secondary thin gold frame
  ctx.strokeStyle = '#e6c86e'
  ctx.lineWidth = 1.5
  ctx.strokeRect(34, 34, 444, 660)

  // Victorian corner flourishes
  const drawCorner = (cx: number, cy: number, flipX: number, flipY: number) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(flipX, flipY)
    ctx.strokeStyle = '#d4af37'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(40, 40, 24, Math.PI, 1.5 * Math.PI)
    ctx.arc(40, 40, 16, Math.PI, 1.5 * Math.PI)
    ctx.moveTo(16, 40)
    ctx.lineTo(50, 40)
    ctx.moveTo(40, 16)
    ctx.lineTo(40, 50)
    ctx.stroke()

    ctx.fillStyle = '#fef08a'
    ctx.beginPath()
    ctx.arc(32, 32, 3.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  drawCorner(34, 34, 1, 1)
  drawCorner(478, 34, -1, 1)
  drawCorner(34, 694, 1, -1)
  drawCorner(478, 694, -1, -1)

  // Central Occult Medallion (All-Seeing Eye & Sacred Geometry)
  const cx = 256
  const cy = 364

  // Outer rays (Radiant Sunburst)
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)'
  ctx.lineWidth = 1.5
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 16) {
    const r1 = 110
    const r2 = 145 + (a % (Math.PI / 8) === 0 ? 15 : 0)
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2)
    ctx.stroke()
  }

  // Concentric gothic rings
  ctx.strokeStyle = '#c59b27'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, cy, 108, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = '#85642a'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(cx, cy, 98, 0, Math.PI * 2)
  ctx.stroke()

  // 8-Pointed Mystical Star
  ctx.strokeStyle = '#e6c86e'
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const aOuter = (i * Math.PI) / 4
    const aInner = aOuter + Math.PI / 8
    const xOuter = cx + Math.cos(aOuter) * 94
    const yOuter = cy + Math.sin(aOuter) * 94
    const xInner = cx + Math.cos(aInner) * 58
    const yInner = cy + Math.sin(aInner) * 58
    if (i === 0) ctx.moveTo(xOuter, yOuter)
    else ctx.lineTo(xOuter, yOuter)
    ctx.lineTo(xInner, yInner)
  }
  ctx.closePath()
  ctx.stroke()

  // Occult All-Seeing Eye Centerpiece
  // Eye Almond Outline
  ctx.strokeStyle = '#fbbf24'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cx - 44, cy)
  ctx.quadraticCurveTo(cx, cy - 30, cx + 44, cy)
  ctx.quadraticCurveTo(cx, cy + 30, cx - 44, cy)
  ctx.stroke()

  // Iris
  ctx.fillStyle = '#b91c1c'
  ctx.beginPath()
  ctx.arc(cx, cy, 16, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#f59e0b'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Pupil
  ctx.fillStyle = '#050203'
  ctx.beginPath()
  ctx.arc(cx, cy, 7.5, 0, Math.PI * 2)
  ctx.fill()

  // Catchlight
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(cx - 3, cy - 3, 2.5, 0, Math.PI * 2)
  ctx.fill()

  const texture = new THREE.CanvasTexture(canvas)
  cardBackCache = texture
  return texture.clone()
}

export function createGreenBaizeTexture(): THREE.CanvasTexture {
  if (greenBaizeCache) {
    const cloned = greenBaizeCache.clone()
    cloned.needsUpdate = true
    return cloned
  }

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!

  // Deep forest green-black felt
  ctx.fillStyle = '#06261b'
  ctx.fillRect(0, 0, 512, 512)

  // Cloth fiber noise
  const imgData = ctx.getImageData(0, 0, 512, 512)
  const d = imgData.data
  for (let i = 0; i < d.length; i += 4) {
    const noise = (Math.random() - 0.5) * 14
    d[i] = Math.max(0, Math.min(255, 6 + noise * 0.4))
    d[i + 1] = Math.max(0, Math.min(255, 38 + noise))
    d[i + 2] = Math.max(0, Math.min(255, 27 + noise * 0.7))
  }
  ctx.putImageData(imgData, 0, 0)

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  greenBaizeCache = texture
  return texture.clone()
}
