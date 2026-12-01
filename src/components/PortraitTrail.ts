import { THRESHOLDS, TILE } from './CanvasPalette'
import { smooth } from './SceneGeometry'

/** The dithered portrait's own resolution; the trail works in its pixels. */
const SIZE = 256
/** Brush radius and the soft edge around it, in portrait pixels. */
const RADIUS = 16
const SOFT_EDGE = 22
/** A fresh stroke holds for a moment, then takes FADE_SECONDS to dissolve back into the photo. */
const PEAK = 1.4
const FADE_SECONDS = 1.2
/** Highest blue-noise threshold (see CanvasPalette), so a full stroke shows every dither pixel. */
const THRESHOLD_TOP = 205

/**
 * Where the pointer passes, the photo turns back into its dither. Each portrait pixel flips through
 * the scene's blue-noise thresholds, so the morph itself is dithered rather than a soft fade.
 */
export class PortraitTrail {
  private readonly context: CanvasRenderingContext2D
  private readonly strength = new Float32Array(SIZE * SIZE)
  private readonly frame: ImageData
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)')
  private dither: Uint8ClampedArray | null = null
  private last: [number, number] | null = null
  private frameId = 0
  private previous = 0
  private destroyed = false

  constructor(private readonly media: HTMLElement) {
    const canvas = media.querySelector<HTMLCanvasElement>('.about-portrait__trail')!
    this.context = canvas.getContext('2d')!
    this.frame = this.context.createImageData(SIZE, SIZE)
    const source = media.querySelector<HTMLImageElement>('.about-portrait__dither')!
    source.decode().then(() => {
      if (this.destroyed) return
      const reader = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
      reader.canvas.width = reader.canvas.height = SIZE
      reader.drawImage(source, 0, 0, SIZE, SIZE)
      this.dither = reader.getImageData(0, 0, SIZE, SIZE).data
    }, () => {})
    media.addEventListener('pointermove', this.move)
    media.addEventListener('pointerleave', this.leave)
  }

  private move = (event: PointerEvent): void => {
    if (!this.dither || this.motion.matches) return
    const bounds = this.media.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width * SIZE
    const y = (event.clientY - bounds.top) / bounds.height * SIZE
    // Fill in the path between pointer events so a quick stroke leaves no gaps.
    const [fromX, fromY] = this.last ?? [x, y]
    const steps = Math.max(1, Math.ceil(Math.hypot(x - fromX, y - fromY) / (RADIUS / 2)))
    for (let step = 1; step <= steps; step++) {
      this.stamp(fromX + (x - fromX) * step / steps, fromY + (y - fromY) * step / steps)
    }
    this.last = [x, y]
    if (!this.frameId) {
      this.previous = performance.now()
      this.frameId = requestAnimationFrame(this.tick)
    }
  }

  private leave = (): void => { this.last = null }

  private stamp(cx: number, cy: number): void {
    const reach = RADIUS + SOFT_EDGE
    const top = Math.max(0, Math.floor(cy - reach)), bottom = Math.min(SIZE - 1, Math.ceil(cy + reach))
    const left = Math.max(0, Math.floor(cx - reach)), right = Math.min(SIZE - 1, Math.ceil(cx + reach))
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const distance = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
        if (distance >= reach) continue
        const i = y * SIZE + x
        this.strength[i] = Math.max(this.strength[i], PEAK * (1 - smooth((distance - RADIUS) / SOFT_EDGE)))
      }
    }
  }

  private tick = (now: number): void => {
    const fade = Math.min(0.05, (now - this.previous) / 1000) / FADE_SECONDS
    this.previous = now
    const { strength } = this
    const dither = this.dither!
    const pixels = this.frame.data
    let alive = false
    for (let i = 0; i < strength.length; i++) {
      const value = strength[i] > 0 ? Math.max(0, strength[i] - fade) : 0
      strength[i] = value
      if (value > 0) alive = true
      const x = i % SIZE, y = (i / SIZE) | 0
      const o = i * 4
      if (value * THRESHOLD_TOP > THRESHOLDS[(y % TILE) * TILE + x % TILE]) {
        pixels[o] = dither[o]
        pixels[o + 1] = dither[o + 1]
        pixels[o + 2] = dither[o + 2]
        pixels[o + 3] = 255
      } else pixels[o + 3] = 0
    }
    this.context.putImageData(this.frame, 0, 0)
    this.frameId = alive ? requestAnimationFrame(this.tick) : 0
  }

  destroy(): void {
    this.destroyed = true
    cancelAnimationFrame(this.frameId)
    this.media.removeEventListener('pointermove', this.move)
    this.media.removeEventListener('pointerleave', this.leave)
  }
}
