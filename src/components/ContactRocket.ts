import { CONTACT_ROCKET, smooth, span } from './SceneGeometry'
import { rocketEase } from '../lib/ease'

/** Nozzle to nose, in widths of the nozzle's exit. */
const LENGTH = 5.75
const HOVER_FROM = 0.82
const MAX_THRUST = 2.5
const DEPARTURE_SECONDS = 0.95
const REPLACEMENT_SECONDS = 1.25

type RocketPhase = 'hovering' | 'departing' | 'away' | 'arriving'

/** The nozzle's position and thrust, for the title's heat shimmer. */
export interface Exhaust {
  x: number
  y: number
  /** Width of the nozzle's exit. */
  bell: number
  /** 0 with the engine off, 1 at hover, up to 2.5 at full climb. */
  thrust: number
}

const gray = (value: number, alpha = 1): string => {
  const v = Math.round(value * 255)
  return `rgba(${v},${v},${v},${alpha})`
}

/**
 * The rocket climbs in front of the planet once the camera has settled for Contact, then hovers
 * above the title on a low flame. Its nozzle is wherever `.contact-rocket` sits in the layout: that
 * box's width is the nozzle's exit and its top edge is the exit plane. Drawn in gray before the
 * quantization, like the rest of the scene.
 */
export class ContactRocket {
  readonly exhaust: Exhaust = { x: 0, y: 0, bell: 0, thrust: 0 }
  private visible = false
  private time = 0
  private phase: RocketPhase = 'hovering'
  private flightStarted = 0
  private pendingFlights = 0
  private sent = false

  constructor(private readonly anchor: HTMLElement) {}

  setSent(sent: boolean): void {
    if (sent === this.sent) return
    // Confirmation and the next draft alternate: finish each flight before playing the next.
    this.sent = sent
    this.pendingFlights++
  }

  update(contact: number, clock: number, height: number, still: boolean): void {
    const entrance = span(contact, CONTACT_ROCKET)
    if (still || contact === 0) {
      this.phase = this.sent ? 'away' : 'hovering'
      this.pendingFlights = 0
    } else this.advanceFlights(clock, entrance === 1)

    const elapsed = clock - this.flightStarted
    const p = this.phase === 'arriving' ? Math.min(entrance, elapsed / REPLACEMENT_SECONDS) : entrance
    this.visible = p > 0 && this.phase !== 'away'
    const time = this.time = still ? 0 : clock
    if (!this.visible) {
      this.exhaust.thrust = 0
      return
    }
    const climb = this.phase === 'departing' ? 1 : p
    const rest = this.anchor.getBoundingClientRect()
    const bell = rest.width
    // Start with the nose below the viewport; the whole hull passes in front of the limb.
    const start = height + LENGTH * bell
    const hover = smooth((climb - HOVER_FROM) / (1 - HOVER_FROM))
    const bob = hover * bell * (0.022 * Math.sin(time * 1.1) + 0.011 * Math.sin(time * 2.3 + 1))
    const boost = smooth(climb / 0.12) * (1 - smooth((climb - 0.5) / 0.4))
    const exhaust = this.exhaust
    exhaust.x = rest.left + bell / 2
    exhaust.y = start + (rest.top - start) * rocketEase(climb) + bob
    exhaust.bell = bell
    exhaust.thrust = smooth(climb / 0.05) * (1 + (MAX_THRUST - 1) * boost)
    if (this.phase === 'departing') {
      const departure = elapsed / DEPARTURE_SECONDS
      exhaust.thrust += (MAX_THRUST - exhaust.thrust) * smooth(departure / 0.2)
      // Accelerate upward from the current hover until even the longest plume clears the frame.
      exhaust.y += Math.min(0, -4 * bell - exhaust.y) * departure ** 2
    }
  }

  private advanceFlights(clock: number, framed: boolean): void {
    const elapsed = clock - this.flightStarted
    if (this.phase === 'departing') {
      if (elapsed < DEPARTURE_SECONDS) return
      this.phase = 'away'
    } else if (this.phase === 'arriving') {
      if (elapsed < REPLACEMENT_SECONDS) return
      this.phase = 'hovering'
    }
    if (!framed || this.pendingFlights === 0) return
    this.pendingFlights--
    this.phase = this.phase === 'away' ? 'arriving' : 'departing'
    this.flightStarted = clock
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (!this.visible) return
    const { x, y, bell } = this.exhaust
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(bell, bell)
    this.drawFlame(ctx)
    this.drawHull(ctx)
    ctx.restore()
  }

  /** In units of the nozzle's exit, with the exit at the origin and the plume toward +y. */
  private drawFlame(ctx: CanvasRenderingContext2D): void {
    const { thrust } = this.exhaust
    if (thrust === 0) return
    const t = this.time
    const flicker = 1 + 0.07 * Math.sin(t * 31) + 0.05 * Math.sin(t * 47 + 1.3) + 0.04 * Math.sin(t * 17 + 0.4)
    const length = (0.15 + 0.9 * thrust + 0.55 * Math.max(0, thrust - 1)) * flicker
    const half = 0.34 * (1 + 0.1 * Math.max(0, thrust - 1))
    const sway = 0.035 * Math.sin(t * 9.3) + 0.02 * Math.sin(t * 15.1)
    ctx.globalCompositeOperation = 'lighter'

    // A soft bloom lights the lip of the nozzle and the space around the plume.
    const bloom = ctx.createRadialGradient(0, 0.2, 0, 0, 0.2, 0.95 + 0.25 * thrust)
    bloom.addColorStop(0, gray(1, 0.26 * Math.min(1, thrust)))
    bloom.addColorStop(1, gray(1, 0))
    ctx.fillStyle = bloom
    ctx.fillRect(-1.5, -1, 3, 3 + 0.25 * thrust)

    this.plume(ctx, half, length, sway, [[0, 0.92], [0.3, 0.62], [0.7, 0.22], [1, 0]])
    this.plume(ctx, half * 0.5, length * 0.52, sway * 0.5, [[0, 1], [0.45, 0.9], [1, 0]])
    ctx.globalCompositeOperation = 'source-over'
  }

  private plume(ctx: CanvasRenderingContext2D, half: number, length: number, sway: number, stops: [number, number][]): void {
    ctx.save()
    // Scaled so the radial falloff stretches into an ellipse along the plume.
    ctx.scale(half, length)
    const s = sway / half
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    for (const [at, value] of stops) light.addColorStop(at, gray(1, value))
    ctx.fillStyle = light
    ctx.beginPath()
    ctx.moveTo(-1, 0)
    ctx.bezierCurveTo(-1.12, 0.32, -0.42 + s * 0.6, 0.76, s, 1)
    ctx.bezierCurveTo(0.42 + s * 0.6, 0.76, 1.12, 0.32, 1, 0)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  private drawHull(ctx: CanvasRenderingContext2D): void {
    // Lit from the upper left; the far side falls into shadow.
    const cylinder = (left: number, right: number, stops: [number, number][]): CanvasGradient => {
      const g = ctx.createLinearGradient(left, 0, right, 0)
      for (const [at, value] of stops) g.addColorStop(at, gray(value))
      return g
    }
    const skin: [number, number][] = [[0, 0.3], [0.18, 0.86], [0.4, 0.94], [0.72, 0.52], [1, 0.14]]

    // Side fins, behind the body.
    for (const side of [-1, 1]) {
      ctx.fillStyle = gray(side < 0 ? 0.42 : 0.2)
      ctx.beginPath()
      ctx.moveTo(side * 0.3, -1.95)
      ctx.bezierCurveTo(side * 0.52, -1.45, side * 0.82, -0.9, side * 0.86, -0.52)
      ctx.lineTo(side * 0.84, -0.28)
      ctx.lineTo(side * 0.3, -0.84)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = gray(side < 0 ? 0.82 : 0.45)
      ctx.lineWidth = 0.025
      ctx.beginPath()
      ctx.moveTo(side * 0.3, -1.95)
      ctx.bezierCurveTo(side * 0.52, -1.45, side * 0.82, -0.9, side * 0.86, -0.52)
      ctx.stroke()
    }

    // Engine skirt, from the body down to the nozzle's throat.
    ctx.fillStyle = cylinder(-0.33, 0.33, [[0, 0.14], [0.3, 0.48], [1, 0.08]])
    ctx.beginPath()
    ctx.moveTo(-0.33, -0.8)
    ctx.lineTo(0.33, -0.8)
    ctx.lineTo(0.2, -0.54)
    ctx.lineTo(-0.2, -0.54)
    ctx.closePath()
    ctx.fill()

    // The bell flares from the throat to the exit, its lip catching the flame below.
    ctx.fillStyle = cylinder(-0.5, 0.5, [[0, 0.26], [0.28, 0.78], [0.5, 0.6], [1, 0.1]])
    ctx.beginPath()
    ctx.moveTo(-0.19, -0.58)
    ctx.quadraticCurveTo(-0.22, -0.16, -0.5, 0)
    ctx.quadraticCurveTo(0, 0.07, 0.5, 0)
    ctx.quadraticCurveTo(0.22, -0.16, 0.19, -0.58)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = gray(0.95)
    ctx.lineWidth = 0.03
    ctx.beginPath()
    ctx.moveTo(-0.5, 0)
    ctx.quadraticCurveTo(0, 0.07, 0.5, 0)
    ctx.stroke()

    // Body and nose.
    ctx.fillStyle = cylinder(-0.33, 0.33, skin)
    ctx.beginPath()
    ctx.moveTo(-0.33, -0.78)
    ctx.lineTo(-0.33, -4.4)
    ctx.bezierCurveTo(-0.33, -4.95, -0.14, -5.5, 0, -LENGTH)
    ctx.bezierCurveTo(0.14, -5.5, 0.33, -4.95, 0.33, -4.4)
    ctx.lineTo(0.33, -0.78)
    ctx.closePath()
    ctx.fill()

    // A dark roll band, panel seams and a porthole.
    ctx.fillStyle = gray(0, 0.62)
    ctx.fillRect(-0.33, -3.92, 0.66, 0.24)
    ctx.fillRect(-0.33, -0.9, 0.66, 0.1)
    ctx.fillStyle = gray(0, 0.5)
    for (const seam of [-1.98, -2.96]) ctx.fillRect(-0.33, seam, 0.66, 0.025)
    ctx.fillStyle = gray(0.06)
    ctx.beginPath()
    ctx.arc(-0.03, -3.2, 0.12, 0, 2 * Math.PI)
    ctx.fill()
    ctx.strokeStyle = gray(0.9)
    ctx.lineWidth = 0.035
    ctx.stroke()
    ctx.fillStyle = gray(0.85)
    ctx.fillRect(-0.09, -3.27, 0.04, 0.04)

    // The fin facing the viewer, in front of the skirt.
    ctx.fillStyle = cylinder(-0.05, 0.05, [[0, 0.75], [1, 0.32]])
    ctx.beginPath()
    ctx.moveTo(-0.045, -1.75)
    ctx.lineTo(0.045, -1.75)
    ctx.lineTo(0.05, -0.5)
    ctx.lineTo(-0.05, -0.5)
    ctx.closePath()
    ctx.fill()
  }
}
