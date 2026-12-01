import { EARTH_BEARING, earthLimbRadius, earthViewSpan, grain, limbAt, limbDrop, smooth } from './SceneGeometry'
import type { EarthGlobe } from './EarthGlobe'
import type { ContactRocket } from './ContactRocket'
import { OrbitalClouds } from './OrbitalClouds'

const LIMB_START = 0.34
/** Strength of the sparse air above the bright rim: haze, outer veil and drifting currents. */
const STRATOSPHERE = 0.48
const TAU = Math.PI * 2

interface Star {
  x: number
  y: number
  size: number
  phase: number
  speed: number
}

// Position, drift per second, width, altitude above the limb and thickness.
const CURRENTS = [
  [0.13, 0.023, 0.32, 0.088, 0.067],
  [0.63, 0.020, 0.40, 0.079, 0.056],
  [0.32, -0.015, 0.22, 0.151, 0.040],
  [0.82, -0.018, 0.28, 0.134, 0.045],
] as const

/** Stars, cloud banks and currents around the same planet used throughout the flight. */
export class UpperAtmosphere {
  private readonly stars: Star[] = []
  private readonly clouds = new OrbitalClouds()
  private width = 0
  private height = 0
  private viewSpan = 1

  constructor(private readonly globe: EarthGlobe, private readonly rocket: ContactRocket) {}

  resize(width: number, height: number): void {
    this.width = width
    this.height = height
    this.stars.length = 0
    const step = 42
    for (let j = 0; j < height / step; j++) {
      for (let i = 0; i < width / step; i++) {
        const size = grain(i + 31, j + 73)
        if (size < 0.45) continue
        const x = (i + grain(i + 45, j)) * step
        const y = (j + grain(i, j + 91)) * step
        if (x >= width || y >= height) continue
        this.stars.push({
          x, y, size,
          phase: TAU * grain(i + 19, j + 63),
          speed: 0.75 + 1.55 * grain(i + 61, j + 24),
        })
      }
    }

    this.viewSpan = earthViewSpan(width, height)
    this.clouds.resize(width, height, this.viewSpan)
  }

  draw(
    ctx: CanvasRenderingContext2D, altitude: number, time: number, orbitTurn: number,
    overview: number, overviewRotation: number, pointerTurn: number, contact: number, contactRotation: number,
  ): void {
    if (altitude <= LIMB_START) return
    const w = this.width, h = this.height
    if (altitude > 0.49) this.drawStars(ctx, h * 0.24 * (altitude - 1), smooth((altitude - 0.49) / 0.43), time)

    const { rim, depth } = limbAt(altitude, h)
    const radius = earthLimbRadius(h, depth)
    const air = smooth((altitude - LIMB_START) / 0.40)
    this.globe.draw(ctx, w, h, rim, depth, radius, air, overview, overviewRotation, orbitTurn, pointerTurn,
      contact, contactRotation)

    // These close-up cloud layers thin out as the field of view opens up.
    const currentLight = air * smooth((altitude - 0.55) / 0.35) * (1 - smooth(overview / 0.25))
    if (currentLight > 0) {
      const turn = orbitTurn + pointerTurn
      ctx.globalAlpha = currentLight
      this.clouds.draw(ctx, w, rim, depth, turn)
      this.drawCurrents(ctx, rim, depth, radius, currentLight, time, turn)
    }
    ctx.globalAlpha = 1
    this.rocket.draw(ctx)
  }

  private drawStars(ctx: CanvasRenderingContext2D, lift: number, opacity: number, time: number): void {
    // Snap each point to the existing raster: brightness changes, position does not jitter.
    const sx = ctx.canvas.width / this.width, sy = ctx.canvas.height / this.height
    ctx.save()
    ctx.resetTransform()
    ctx.fillStyle = '#fff'
    for (const { x, y, size, phase, speed } of this.stars) {
      const px = Math.floor(x * sx), py = Math.floor((y + lift) * sy)
      if (py < 0 || py >= ctx.canvas.height) continue
      const pulse = 0.5 + 0.5 * Math.sin(time * speed + phase)
      if (size > 0.965) {
        ctx.globalAlpha = opacity * (0.16 + 0.54 * pulse * pulse)
        ctx.fillRect(px - 2, py, 5, 1)
        ctx.fillRect(px, py - 2, 1, 5)
      }
      ctx.globalAlpha = opacity * (size > 0.90 ? 0.68 + 0.30 * pulse : 0.32 + 0.58 * pulse)
      ctx.fillRect(px, py, size > 0.93 ? 2 : 1, 1)
    }
    ctx.restore()
  }

  private drawCurrents(ctx: CanvasRenderingContext2D, rim: number, depth: number, radius: number, light: number, time: number, turn: number): void {
    const projectionWidth = this.width / this.viewSpan
    const projectionLeft = (this.width - projectionWidth) * 0.5
    const wrapWidth = Math.max(1, this.viewSpan)
    const wrapLeft = (1 - wrapWidth) * 0.5
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = '#fff'
    for (const [start, speed, span, level, thickness] of CURRENTS) {
      // Wrap outside both the reference frame and the visible viewport.
      const period = wrapWidth + span
      const travel = start + speed * time + span * 0.5 - turn / (2 * EARTH_BEARING) - wrapLeft
      const left = wrapLeft + travel - Math.floor(travel / period) * period - span
      const right = left + span, middle = (left + right) * 0.5
      const lane = rim - level * depth
      const y1 = lane + limbDrop(projectionWidth * (left - 0.5), radius)
      const y2 = lane + limbDrop(projectionWidth * (right - 0.5), radius)
      const center = 2 * (lane + limbDrop(projectionWidth * (middle - 0.5), radius)) - (y1 + y2) * 0.5
      const glow = STRATOSPHERE * light * (0.82 + 0.18 * Math.sin(time * 0.88 + start * TAU))
      for (let band = 0; band < 3; band++) {
        const spread = thickness * depth * (1 - 0.27 * band)
        ctx.globalAlpha = glow * (0.08 + 0.03 * band)
        ctx.beginPath()
        ctx.moveTo(projectionLeft + projectionWidth * left, y1)
        ctx.quadraticCurveTo(projectionLeft + projectionWidth * middle, center - spread, projectionLeft + projectionWidth * right, y2)
        ctx.quadraticCurveTo(projectionLeft + projectionWidth * middle, center + spread * 0.54, projectionLeft + projectionWidth * left, y1)
        ctx.fill()
      }
    }
    ctx.globalCompositeOperation = 'source-over'
  }
}
