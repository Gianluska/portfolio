import { drawEarthLimb } from './EarthLimb'
import { CONTACT_GLOBE, smooth, span } from './SceneGeometry'
import { overviewCameraEase } from '../lib/ease'

const GLOBE_RASTER = 400
const ORBIT_RELIEF_INK = 0.42
const RELIEF_FILL_END = 0.5
const OVERVIEW_START = 0.04
const FRAMING_END = 0.81
const FOCUS_START = 0.70
const CAMERA_DISTANCE = 3
const VIEW_SLOPE = 1 / Math.sqrt(CAMERA_DISTANCE ** 2 - 1)
const TAU = 2 * Math.PI
const degrees = (angle: number): number => angle * Math.PI / 180
const VIEW_LATITUDE = degrees(-5)
const ABOUT_LONGITUDE = degrees(-36)
// Approximate geographic center of the state, not a personal address.
const SANTA_CATARINA_LATITUDE = degrees(-27.25)
const SANTA_CATARINA_LONGITUDE = degrees(-50.5)
const ORBIT_LONGITUDE = SANTA_CATARINA_LONGITUDE + Math.PI
/** For Contact the globe turns on past Brazil as it sinks below the form. */
const CONTACT_TURN = degrees(-64)
/** Below the form the relief steps back toward the orbit's quieter density. */
const CONTACT_RELIEF_INK = 0.62
const viewSin = Math.sin(VIEW_LATITUDE), viewCos = Math.cos(VIEW_LATITUDE)

/** Raycast a unit sphere once; subsequent frames change only which meridian each ray samples. */
class ReliefSphere {
  readonly canvas = document.createElement('canvas')
  private readonly ctx = this.canvas.getContext('2d')!
  private readonly pixels: ImageData
  private readonly meridians = new Float32Array(GLOBE_RASTER ** 2)
  private readonly rows = new Uint32Array(GLOBE_RASTER ** 2)
  private readonly fractions = new Float32Array(GLOBE_RASTER ** 2)
  private readonly light = new Float32Array(GLOBE_RASTER ** 2)
  private paintedLongitude = Number.NaN

  constructor(private readonly atlas: ImageData) {
    const size = this.canvas.width = this.canvas.height = GLOBE_RASTER
    const { width, height } = atlas
    const pixels = this.pixels = this.ctx.createImageData(size, size)
    for (let j = 0, i = 0; j < size; j++) {
      const v = 1 - 2 * (j + 0.5) / size
      for (let k = 0; k < size; k++, i++) {
        const u = 2 * (k + 0.5) / size - 1
        const r2 = u * u + v * v
        if (r2 >= 1) continue
        const distance = (CAMERA_DISTANCE - Math.sqrt(1 - r2)) / (1 + r2 * VIEW_SLOPE ** 2)
        const x = u * VIEW_SLOPE * distance, y = v * VIEW_SLOPE * distance, z = CAMERA_DISTANCE - distance
        const lon = Math.atan2(x, z * viewCos - y * viewSin)
        const lat = Math.asin(Math.min(1, Math.max(-1, y * viewCos + z * viewSin)))
        const row = Math.min(height - 1, Math.max(0, (0.5 - lat / Math.PI) * height - 0.5))
        this.meridians[i] = (0.5 + lon / TAU) * width - 0.5
        this.rows[i] = Math.floor(row) * width
        this.fractions[i] = row % 1
        this.light[i] = 0.43 + 0.57 * smooth((0.14 - 0.62 * x + 0.44 * y + 0.65 * z) / 0.91)
        pixels.data[4 * i + 3] = Math.min(255, (1 - Math.sqrt(r2)) * size * 127.5)
      }
    }
  }

  turn(longitude: number): void {
    if (this.paintedLongitude === longitude) return
    this.paintedLongitude = longitude
    const { data: atlas, width, height } = this.atlas
    const { pixels, meridians, rows, fractions, light } = this
    const offset = longitude / TAU * width
    for (let i = 0, p = 0; i < light.length; i++, p += 4) {
      if (!light[i]) continue
      let u = meridians[i] + offset
      if (u < 0) u += width
      else if (u >= width) u -= width
      const x0 = Math.floor(u), x1 = x0 === width - 1 ? 0 : x0 + 1
      const t = u - x0
      const top = rows[i]
      const bottom = Math.min(top + width, (height - 1) * width)
      const a = atlas[(top + x0) * 4] * (1 - t) + atlas[(top + x1) * 4] * t
      const b = atlas[(bottom + x0) * 4] * (1 - t) + atlas[(bottom + x1) * 4] * t
      const ink = (a + (b - a) * fractions[i]) * light[i]
      pixels.data[p] = pixels.data[p + 1] = pixels.data[p + 2] = ink
    }
    this.ctx.putImageData(pixels, 0, 0)
  }
}

const same = (a: DOMRect, b: DOMRect): boolean => a.x === b.x && a.y === b.y && a.width === b.width

/** One globe supplies the horizon, the turning relief, and the view from farther out. */
export class EarthGlobe {
  private readonly relief = new Image()
  private sphere: ReliefSphere | null = null
  private readonly observer: ResizeObserver
  private readonly pin: HTMLElement
  private pinX = Number.NaN
  private pinY = Number.NaN
  private bounds: DOMRect
  private contactBounds: DOMRect

  constructor(
    private readonly anchor: HTMLElement,
    private readonly contactAnchor: HTMLElement,
    private readonly invalidate: () => void,
  ) {
    this.bounds = anchor.getBoundingClientRect()
    this.contactBounds = contactAnchor.getBoundingClientRect()
    this.pin = anchor.querySelector<HTMLElement>('.earth-pin')!
    this.pin.hidden = true
    this.observer = new ResizeObserver(this.measure)
    this.observer.observe(anchor)
    this.observer.observe(contactAnchor)
    this.relief.onload = () => {
      const atlas = document.createElement('canvas')
      atlas.width = this.relief.naturalWidth
      atlas.height = this.relief.naturalHeight
      const ctx = atlas.getContext('2d')!
      ctx.drawImage(this.relief, 0, 0)
      this.sphere = new ReliefSphere(ctx.getImageData(0, 0, atlas.width, atlas.height))
      this.invalidate()
    }
    this.relief.src = '/art/earth-relief.webp'
  }

  measure = (): void => {
    const next = this.anchor.getBoundingClientRect()
    const contact = this.contactAnchor.getBoundingClientRect()
    if (same(next, this.bounds) && same(contact, this.contactBounds)) return
    this.bounds = next
    this.contactBounds = contact
    this.invalidate()
  }

  draw(
    ctx: CanvasRenderingContext2D, width: number, height: number, rim: number, depth: number,
    closeRadius: number, opacity: number, progress: number, rotation: number, orbitTurn: number, pointerTurn: number,
    contact: number, contactRotation: number,
  ): void {
    const target = this.bounds
    const farRadius = target.width / 2
    const travel = farRadius > 0 ? Math.max(0, progress - OVERVIEW_START) : 0
    const phase = travel / (FRAMING_END - OVERVIEW_START)
    const framing = phase === 0 ? 0 : phase >= 1 ? 1 : overviewCameraEase(phase)
    const start = ORBIT_LONGITUDE + orbitTurn
    const longitude = start + (ABOUT_LONGITUDE - start) * rotation + CONTACT_TURN * contactRotation + pointerTurn
    let radius = framing === 0 ? closeRadius : closeRadius * (farRadius / closeRadius) ** framing
    let x = width / 2 + (target.left + farRadius - width / 2) * framing
    let y = rim + (target.top - rim) * framing + radius
    // From the About framing the camera swings the globe under the frame, its limb a little below the form.
    const lower = this.contactBounds.width > 0 ? overviewCameraEase(span(contact, CONTACT_GLOBE)) : 0
    if (lower > 0) {
      const below = this.contactBounds
      const nearRadius = below.width / 2
      const cx = x, top = y - radius
      radius *= (nearRadius / radius) ** lower
      x = cx + (below.left + nearRadius - cx) * lower
      y = top + (below.top - top) * lower + radius
    }
    if (travel > 0 && progress >= FOCUS_START) {
      const meridian = SANTA_CATARINA_LONGITUDE - longitude
      const north = Math.sin(SANTA_CATARINA_LATITUDE)
      const latitudeCos = Math.cos(SANTA_CATARINA_LATITUDE)
      const forward = latitudeCos * Math.cos(meridian)
      const z = north * viewSin + forward * viewCos
      const scale = radius / ((CAMERA_DISTANCE - z) * VIEW_SLOPE)
      const dx = latitudeCos * Math.sin(meridian) * scale
      const dy = (forward * viewSin - north * viewCos) * scale
      this.pin.toggleAttribute('hidden', !this.sphere || z <= 1 / CAMERA_DISTANCE)
      if (!this.pin.hidden) this.placePin(x + dx - target.left, y + dy - target.top)
    } else if (!this.pin.hidden) this.pin.hidden = true
    const atmosphereDepth = depth + (radius * 0.31 - depth) * smooth(phase)
    const air = radius + 0.29 * atmosphereDepth
    if (y + air < 0 || y - air > height) return

    ctx.globalAlpha = opacity
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
    ctx.fill()
    if (this.sphere) {
      this.sphere.turn(longitude)
      // Fill the relief early so the final rotation never changes the dither's density.
      const fill = smooth(progress / RELIEF_FILL_END) * (1 - (1 - CONTACT_RELIEF_INK) * lower)
      ctx.globalAlpha = opacity * (ORBIT_RELIEF_INK + (1 - ORBIT_RELIEF_INK) * fill)
      ctx.drawImage(this.sphere.canvas, x - radius, y - radius, 2 * radius, 2 * radius)
      ctx.globalAlpha = opacity
    }
    drawEarthLimb(ctx, x, y, radius, atmosphereDepth)
    ctx.globalAlpha = 1
  }

  private placePin(x: number, y: number): void {
    if (this.pinX === x && this.pinY === y) return
    this.pinX = x
    this.pinY = y
    this.pin.style.translate = `${x}px ${y}px`
  }

  destroy(): void {
    this.observer.disconnect()
    this.relief.onload = null
  }
}
