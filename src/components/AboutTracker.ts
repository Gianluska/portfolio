/**
 * The satellite's fire control: one shared reading of the mouse for the satellite, its beam and the
 * hologram. It aims the emitter with an underdamped spring, finds where the line from the lens to the
 * cursor crosses the frame, and leaves a wake of phase rings behind fast moves. Holding still locks on.
 */

/** Wake rings alive at once; the shader loops over all of them. */
export const RINGS = 10
/** Seconds a ring keeps spreading before it has faded out. */
export const RING_LIFE = 1.5
/** The lean in CSS pixels, and the emitter's widest swing in radians. */
const STEER = 22
const ROLL = 0.3
const YAW = 0.42
const PITCH = 0.13
/** Cursor travel, in CSS pixels, between two wake rings. */
const RING_SPACING = 90
/** Stillness that counts as a lock, in seconds. */
const DWELL = 0.42

interface Spring { x: number, v: number, target: number }

const spring = (): Spring => ({ x: 0, v: 0, target: 0 })

/** Semi-implicit spring: about 1.5 Hz with a visible overshoot, matching the scene's other springs. */
function stepSpring(s: Spring, dt: number, omega: number, zeta: number): void {
  s.v += (omega * omega * (s.target - s.x) - 2 * zeta * omega * s.v) * dt
  s.x += s.v * dt
}

const settled = (s: Spring) => Math.abs(s.target - s.x) < 1e-3 && Math.abs(s.v) < 1e-3

export class AboutTracker {
  /** Panel-relative cursor, in CSS pixels. */
  x = 0
  y = 0
  /** Where the lens-to-cursor line crosses the frame's top edge, in client pixels. */
  entry = 0
  /** Smoothed cursor speed in CSS pixels per second. */
  speed = 0
  /** 1 while the cursor is over the live panel. */
  focus = 0
  /** 0 while tracking a moving cursor, 1 once it has held still and the reticle has snapped shut. */
  lock = 0
  /** 0 to 1 as a lock is held for seconds: the reticle steps back so reading stays calm. */
  dwell = 0
  /** Row tearing from fast moves. */
  tear = 0
  /** Reticle half-size in CSS pixels, sprung so it overshoots as it closes. */
  readonly reticle = spring()
  readonly steer = spring()
  readonly roll = spring()
  readonly yaw = spring()
  readonly pitch = spring()
  /** x, y (panel-relative), birth time, strength per ring. */
  readonly rings = new Float32Array(RINGS * 4)
  /** Seconds since the tracker started: the shared clock for rings. */
  clock = 0
  onTracking: (tracking: boolean) => void = () => {}

  private readonly finePointer = matchMedia('(hover: hover) and (pointer: fine)')
  private readonly epoch = performance.now()
  private pointer: { x: number, y: number } | null = null
  private lastMove = -Infinity
  private lastRing: { x: number, y: number } | null = null
  private ringHead = 0
  private updated = 0
  private live = false
  private overPanel = false
  private overPhoto = false
  private locked = false
  private tracking = false

  constructor(private readonly panel: HTMLElement, private readonly beam: HTMLElement, private readonly photo: HTMLElement) {
    this.rings.fill(-1e3)
    window.addEventListener('pointermove', this.move, { passive: true })
    document.documentElement.addEventListener('pointerleave', this.release)
  }

  /** Aim only once the satellite is powered; lock onto the panel only once its signal has locked. */
  setLive(powered: boolean, locked: boolean): void {
    this.live = locked
    if (!powered) this.reset()
  }

  /** True while anything is still moving, so the hologram keeps its full frame rate. */
  get busy(): boolean {
    // The newest ring sits just behind the write head; its birth time says whether the wake is still spreading.
    const newestRing = this.rings[((this.ringHead + RINGS - 1) % RINGS) * 4 + 2]
    return this.focus > 0.002 || this.tear > 0.002 || this.clock - newestRing < RING_LIFE
      || !settled(this.reticle) || !settled(this.roll) || !settled(this.steer)
  }

  private move = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || !this.finePointer.matches) return
    const now = (performance.now() - this.epoch) / 1000
    if (this.pointer) {
      const distance = Math.hypot(event.clientX - this.pointer.x, event.clientY - this.pointer.y)
      const dt = Math.max(1 / 240, now - this.lastMove)
      // Peak-hold the speed so a flick reads as fast even if the next frame lands late.
      this.speed = Math.max(this.speed, Math.min(6000, distance / dt))
    }
    this.pointer = { x: event.clientX, y: event.clientY }
    this.lastMove = now
    const panel = this.panel.getBoundingClientRect()
    this.x = event.clientX - panel.left
    this.y = event.clientY - panel.top
    this.overPanel = this.x >= 0 && this.y >= 0 && this.x <= panel.width && this.y <= panel.height
    const photo = this.photo.getBoundingClientRect()
    this.overPhoto = event.clientX >= photo.left - 24 && event.clientX <= photo.right + 24
      && event.clientY >= photo.top - 24 && event.clientY <= photo.bottom + 24
    if (this.locked) {
      // Any real move breaks the lock; tremor under a couple of pixels does not.
      if (this.lastRing && Math.hypot(this.x - this.lastRing.x, this.y - this.lastRing.y) < 3) return
      this.locked = false
    }
    if (!this.live || !this.overPanel) {
      this.lastRing = null
      return
    }
    if (!this.lastRing) this.lastRing = { x: this.x, y: this.y }
    const travel = Math.hypot(this.x - this.lastRing.x, this.y - this.lastRing.y)
    if (travel >= RING_SPACING) {
      this.emit(this.x, this.y, now, Math.min(0.75, 0.2 + this.speed / 4000))
      this.lastRing = { x: this.x, y: this.y }
    }
  }

  private release = (): void => {
    this.pointer = null
    this.overPanel = this.overPhoto = false
    this.lastRing = null
  }

  private emit(x: number, y: number, at: number, strength: number): void {
    this.rings.set([x, y, at, strength], this.ringHead * 4)
    this.ringHead = (this.ringHead + 1) % RINGS
  }

  /** Advance once per animation frame; both canvases call it and the second call is free. */
  update(now: number): void {
    if (now === this.updated) return
    const dt = Math.min(0.05, this.updated ? (now - this.updated) / 1000 : 1 / 60)
    this.updated = now
    this.clock = (now - this.epoch) / 1000
    const ease = (rate: number) => 1 - Math.exp(-dt / rate)

    const lens = this.lens()
    if (this.pointer && lens) {
      const dx = this.pointer.x - lens.x, dy = this.pointer.y - lens.y
      // Below the lens the emitter swings toward the cursor; above it, it can only lean so far.
      const angle = Math.atan2(dx, Math.max(60, dy))
      this.roll.target = Math.max(-ROLL, Math.min(ROLL, angle * 0.62))
      this.yaw.target = Math.max(-YAW, Math.min(YAW, angle * 0.85))
      this.pitch.target = Math.max(-PITCH, Math.min(PITCH, (dy / innerHeight - 0.3) * 0.32))
      this.steer.target = Math.max(-1, Math.min(1, (this.pointer.x / innerWidth - 0.5) * 2)) * STEER
      const panel = this.panel.getBoundingClientRect()
      const drop = Math.max(1, this.pointer.y - lens.y)
      this.entry = lens.x + (this.pointer.x - lens.x) * Math.max(0, panel.top - lens.y) / drop
    } else {
      this.roll.target = this.yaw.target = this.pitch.target = this.steer.target = 0
    }
    for (let left = dt; left > 1e-6; left -= 1 / 240) {
      const step = Math.min(left, 1 / 240)
      stepSpring(this.roll, step, 9.5, 0.42)
      stepSpring(this.yaw, step, 8, 0.38)
      stepSpring(this.pitch, step, 9, 0.5)
      stepSpring(this.steer, step, 7.5, 0.48)
      stepSpring(this.reticle, step, 22, 0.32)
    }

    const targeting = this.live && this.overPanel && this.pointer !== null
    this.focus += ((targeting ? 1 : 0) - this.focus) * ease(targeting ? 0.09 : 0.28)
    const still = this.clock - this.lastMove
    if (targeting && !this.locked && still > DWELL) {
      this.locked = true
      // The lock pings: one strong ring from the reticle, and the brackets snap shut.
      this.emit(this.x, this.y, this.clock, 1.05)
      this.lastRing = { x: this.x, y: this.y }
      this.reticle.v -= 260
    }
    this.lock += ((this.locked ? 1 : 0) - this.lock) * ease(this.locked ? 0.14 : 0.06)
    this.dwell = this.locked ? Math.min(1, Math.max(0, (still - 1) / 0.8)) : 0
    // Moving opens the brackets with speed; the photo's lens gets a wider frame.
    const open = this.overPhoto ? 80 : 34
    this.reticle.target = this.locked ? open * 0.66 : open + Math.min(30, this.speed / 80)
    if (!targeting) this.reticle.target = open * 1.6
    this.tear = Math.max(this.tear * Math.exp(-dt / 0.16), Math.min(1, Math.max(0, (this.speed - 1500) / 2500)) * (targeting ? 1 : 0))
    this.speed *= Math.exp(-dt / 0.09)

    const tracking = targeting && !this.locked
    if (tracking !== this.tracking) {
      this.tracking = tracking
      this.onTracking(tracking)
    }
  }

  /** The lens in client pixels: the top center of the beam, shifted by the lean. */
  private lens(): { x: number, y: number } | null {
    const rect = this.beam.getBoundingClientRect()
    if (!rect.width) return null
    return { x: rect.left + rect.width / 2 + this.steer.x, y: rect.top }
  }

  reset(): void {
    for (const s of [this.roll, this.yaw, this.pitch, this.steer, this.reticle]) s.x = s.v = s.target = 0
    this.focus = this.lock = this.dwell = this.tear = this.speed = 0
    this.locked = false
    this.rings.fill(-1e3)
    if (this.tracking) {
      this.tracking = false
      this.onTracking(false)
    }
  }

  destroy(): void {
    window.removeEventListener('pointermove', this.move)
    document.documentElement.removeEventListener('pointerleave', this.release)
  }
}
