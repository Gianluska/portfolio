import { BoxGeometry, CylinderGeometry, Euler, ExtrudeGeometry, LatheGeometry, Matrix4, Shape, TorusGeometry, Vector2, Vector3, type BufferGeometry } from 'three'
import { THRESHOLDS, TILE } from './CanvasPalette'
import type { AboutTracker } from './AboutTracker'

const WIDTH = 224
const HEIGHT = 107
const FOCAL = 252
const CAMERA = 12
const PROJECTOR = new Vector3(0, -1.46, 0.57)
const REST = new Euler(0.32, -0.43, -0.15, 'ZYX')
const STRIDE = 14 // three positions, the face normal, diffuse tone, emissive flag

function buildModel(): Float32Array {
  const faces: number[] = []
  const add = (shape: BufferGeometry, tone: number, emissive = 0) => {
    const geometry = shape.index ? shape.toNonIndexed() : shape
    const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal')
    for (let i = 0; i < p.count; i += 3) {
      for (let j = i; j < i + 3; j++) faces.push(p.getX(j), p.getY(j), p.getZ(j))
      faces.push((n.getX(i) + n.getX(i + 1) + n.getX(i + 2)) / 3,
        (n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3,
        (n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)) / 3, tone, emissive)
    }
  }
  const box = (width: number, height: number, depth: number, x: number, y: number, z: number, tone: number) => {
    add(new BoxGeometry(width, height, depth).translate(x, y, z), tone)
  }

  // Chamfered bus, radiator fins, foil seams, and an optical bench on the face.
  const bus = new Shape().moveTo(-0.84, -0.76).lineTo(0.84, -0.76).lineTo(1.04, -0.56)
    .lineTo(1.04, 0.56).lineTo(0.84, 0.76).lineTo(-0.84, 0.76).lineTo(-1.04, 0.56).lineTo(-1.04, -0.56)
  add(new ExtrudeGeometry(bus, { depth: 1.38, bevelThickness: 0.055, bevelSize: 0.055, bevelSegments: 1 })
    .translate(0, 0, -0.69), 0.81)
  for (const y of [-0.49, 0.51]) {
    box(1.9, 0.11, 0.045, 0, y, 0.76, 1.04)
    box(0.045, 0.11, 1.39, 1.11, y, 0, 1.04)
  }
  box(1.31, 0.62, 0.04, -0.12, 0, 0.759, 0.17)
  for (let i = 0; i < 9; i++) box(0.039, 0.52, 0.076, -0.72 + i * 0.15, 0, 0.8, i % 3 === 0 ? 1 : 0.7)
  box(0.055, 0.64, 0.9, 1.107, 0, 0, 0.25)
  for (let i = 0; i < 4; i++) box(0.105, 0.045, 0.85, 1.13, -0.21 + i * 0.14, 0, 0.96)
  box(0.28, 0.22, 0.11, 0.72, 0.09, 0.81, 0.92)
  box(0.18, 0.12, 0.034, 0.72, 0.09, 0.883, 0.22)

  // The two articulated arrays use raised rails and recessed solar cells, not textures.
  for (const side of [-1, 1]) {
    add(new CylinderGeometry(0.12, 0.12, 0.9, 10).rotateZ(Math.PI / 2).translate(side * 1.33, 0, 0), 0.86)
    add(new CylinderGeometry(0.185, 0.185, 0.24, 12).rotateZ(Math.PI / 2).translate(side * 1.54, 0, 0), 1.13)
    const wing = (w: number, h: number, d: number, x: number, y: number, z: number, tone: number) => {
      add(new BoxGeometry(w, h, d).translate(x, y, z).rotateX(-0.22).translate(side * 3, 0, 0), tone)
    }
    wing(2.75, 1.13, 0.105, 0, 0, 0, 0.79)
    wing(2.63, 1, 0.055, 0, 0, 0.068, 0.16)
    for (let col = 0; col < 6; col++) {
      const x = (col - 2.5) * 0.43
      for (let row = 0; row < 3; row++) {
        const y = (row - 1) * 0.317
        wing(0.38, 0.249, 0.025, x, y, 0.104, (col + row) % 3 === 0 ? 0.44 : 0.28)
        wing(0.028, 0.23, 0.014, x - 0.13, y, 0.125, 0.82)
      }
    }
    for (const y of [-0.55, 0.55]) wing(2.79, 0.076, 0.16, 0, y, 0.036, 1.13)
    for (const x of [-1.37, 0, 1.37]) wing(0.07, 1.12, 0.16, x, 0, 0.036, 1.13)
  }

  // Concave reflector, feed horn, and a whip antenna silhouetted above the foil.
  add(new CylinderGeometry(0.235, 0.29, 0.17, 16).translate(0.14, 0.86, 0), 0.84)
  add(new CylinderGeometry(0.073, 0.093, 0.47, 12).translate(0.14, 1.06, 0), 0.92)
  const dish = (geometry: BufferGeometry, tone: number) => {
    add(geometry.rotateX(0.67).rotateZ(-0.24).translate(0.14, 1.25, 0), tone)
  }
  dish(new LatheGeometry([
    [0, 0], [0.21, 0.015], [0.4, 0.054], [0.58, 0.13], [0.72, 0.235],
    [0.72, 0.29], [0.58, 0.18], [0.4, 0.10], [0.21, 0.061], [0, 0.045],
  ].map(([r, y]) => new Vector2(r, y)), 28), 0.59)
  dish(new TorusGeometry(0.716, 0.038, 6, 28).rotateX(Math.PI / 2).translate(0, 0.27, 0), 1.21)
  dish(new CylinderGeometry(0.031, 0.041, 0.45, 8).translate(0, 0.26, 0), 1.11)
  dish(new CylinderGeometry(0.112, 0.041, 0.1, 10).translate(0, 0.48, 0), 0.97)
  add(new CylinderGeometry(0.02, 0.039, 0.93, 7).rotateZ(0.32).translate(-0.79, 1.17, 0.4), 1.16)

  // Stacked collars surround a single recessed emitter near the underside.
  const optic = (top: number, base: number, height: number, y: number, tone: number, lit = 0) => {
    add(new CylinderGeometry(top, base, height, 24).translate(0, y - PROJECTOR.y, 0)
      .rotateX(-0.72).translate(PROJECTOR.x, PROJECTOR.y, PROJECTOR.z), tone, lit)
  }
  optic(0.39, 0.31, 0.28, -0.89, 0.82)
  optic(0.31, 0.29, 0.2, -1.13, 0.68)
  optic(0.36, 0.34, 0.12, -1.28, 1.14)
  optic(0.34, 0.3, 0.075, -1.378, 0.31)
  optic(0.22, 0.22, 0.045, PROJECTOR.y + 0.0225, 0.31, 1)
  return new Float32Array(faces)
}

/** A tiny depth-buffered canvas, quantized with the same dot pattern and inks as the landscape. */
export class AboutSatellite {
  private readonly context: CanvasRenderingContext2D
  private readonly image: ImageData
  private readonly pixels: Uint32Array
  private readonly depth = new Float32Array(WIDTH * HEIGHT)
  private readonly colors: Uint32Array
  private readonly model = buildModel()
  private readonly rotation = new Matrix4()
  private readonly pose = REST.clone()
  private readonly centerX: number
  private readonly centerY: number
  private readonly lens = new Vector3()
  private drift = 0
  private light = 0
  private aimRoll = 0
  private aimYaw = 0
  private aimPitch = 0
  private painted = ''

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = WIDTH
    canvas.height = HEIGHT
    this.context = canvas.getContext('2d')!
    this.image = this.context.createImageData(WIDTH, HEIGHT)
    this.pixels = new Uint32Array(this.image.data.buffer)
    const style = getComputedStyle(canvas)
    const rgb = (name: string) => style.getPropertyValue(name).trim().split(/\s+/).map(Number)
    this.colors = new Uint32Array(new Uint8Array([...rgb('--scene-rgb'), 255, ...rgb('--scene-ink-rgb'), 255]).buffer)
    const lens = PROJECTOR.clone().applyEuler(REST)
    const zoom = FOCAL / (CAMERA - lens.z)
    this.centerX = WIDTH / 2 - lens.x * zoom
    this.centerY = HEIGHT - 9 + lens.y * zoom
  }

  draw(drift: number, light: number): void {
    this.drift = drift
    this.light = light
    this.render()
  }

  /** Turns the model toward the mouse around its emitter, so the beam's apex never leaves the lens. */
  aim(roll: number, yaw: number, pitch: number): void {
    this.aimRoll = roll
    this.aimYaw = yaw
    this.aimPitch = pitch
    this.render()
  }

  private project(pose: Euler): [number, number] {
    const lens = this.lens.copy(PROJECTOR).applyEuler(pose)
    const zoom = FOCAL / (CAMERA - lens.z)
    return [lens.x * zoom, lens.y * zoom]
  }

  private render(): void {
    const { drift, light, aimRoll, aimYaw, aimPitch } = this
    // Quantized: sub-pixel springs past the dither's resolution would only repaint the same dots.
    const key = `${drift},${light},${aimRoll.toFixed(4)},${aimYaw.toFixed(4)},${aimPitch.toFixed(4)}`
    if (key === this.painted) return
    this.painted = key
    this.pixels.fill(0)
    this.depth.fill(0)
    this.pose.set(REST.x + 0.24 * drift, REST.y - 0.92 * drift, REST.z + 0.29 * drift)
    const [restX, restY] = this.project(this.pose)
    this.pose.set(this.pose.x + aimPitch, this.pose.y + aimYaw, this.pose.z + aimRoll)
    const [aimX, aimY] = this.project(this.pose)
    const centerX = this.centerX + restX - aimX, centerY = this.centerY - restY + aimY
    const m = this.rotation.makeRotationFromEuler(this.pose).elements
    const a = this.model
    for (let i = 0; i < a.length; i += STRIDE) {
      const nx = a[i + 9], ny = a[i + 10], nz = a[i + 11]
      const illumination = Math.max(0, -0.38 * (m[0] * nx + m[4] * ny + m[8] * nz)
        + 0.68 * (m[1] * nx + m[5] * ny + m[9] * nz) + 0.62 * (m[2] * nx + m[6] * ny + m[10] * nz))
      const tone = 255 * Math.max(a[i + 12] * (0.12 + 0.84 * illumination), a[i + 13] * light)
      const x0 = a[i], y0 = a[i + 1], z0 = a[i + 2]
      const x1 = a[i + 3], y1 = a[i + 4], z1 = a[i + 5]
      const x2 = a[i + 6], y2 = a[i + 7], z2 = a[i + 8]
      const d0 = 1 / (CAMERA - m[2] * x0 - m[6] * y0 - m[10] * z0)
      const d1 = 1 / (CAMERA - m[2] * x1 - m[6] * y1 - m[10] * z1)
      const d2 = 1 / (CAMERA - m[2] * x2 - m[6] * y2 - m[10] * z2)
      this.rasterize(centerX + FOCAL * d0 * (m[0] * x0 + m[4] * y0 + m[8] * z0),
        centerY - FOCAL * d0 * (m[1] * x0 + m[5] * y0 + m[9] * z0), d0,
        centerX + FOCAL * d1 * (m[0] * x1 + m[4] * y1 + m[8] * z1),
        centerY - FOCAL * d1 * (m[1] * x1 + m[5] * y1 + m[9] * z1), d1,
        centerX + FOCAL * d2 * (m[0] * x2 + m[4] * y2 + m[8] * z2),
        centerY - FOCAL * d2 * (m[1] * x2 + m[5] * y2 + m[9] * z2), d2, tone)
    }
    this.context.putImageData(this.image, 0, 0)
  }

  private rasterize(ax: number, ay: number, az: number, bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number, tone: number): void {
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (area >= 0) return // Backfaces wind clockwise in the y-down canvas.
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(WIDTH - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(HEIGHT - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
    for (let y = y0; y <= y1; y++) {
      const row = (y % TILE) * TILE
      for (let x = x0; x <= x1; x++) {
        const w = ((cx - bx) * (y + 0.5 - by) - (cy - by) * (x + 0.5 - bx)) / area
        const v = ((ax - cx) * (y + 0.5 - cy) - (ay - cy) * (x + 0.5 - cx)) / area
        const u = 1 - w - v
        if (w < 0 || v < 0 || u < 0) continue
        const depth = w * az + v * bz + u * cz, pixel = y * WIDTH + x
        if (depth <= this.depth[pixel]) continue
        this.depth[pixel] = depth
        this.pixels[pixel] = this.colors[+(tone >= THRESHOLDS[row + x % TILE])]
      }
    }
  }
}

/** Rays from the lens to the hologram's corners and the packets that run down them, in cells. */
const RAYS = 9
const PACKET_LENGTH = 0.2
/** The tracking bundle's half-width where it enters the frame, in CSS pixels; the hologram's shaft starts as wide. */
const BUNDLE = 6
const BEAM_FRAME_TIME = 1000 / 30
/** Aiming and tracking need the display's own rate; the idle stream stays at 30 fps. */
const TRACK_FRAME_TIME = 1000 / 60

/**
 * The emitter's light pyramid, dithered on the satellite's own raster: its base is the hologram's top
 * edge, so the outer rays always land on the frame's corners. Power adds dots and reach, never opacity.
 * While powered, packets stream down the rays and the satellite turns toward the mouse around its lens.
 * Over the hologram, the pyramid pours its energy into a narrow bundle aimed at the cursor; the
 * hologram carries that bundle on from the frame's top edge.
 */
export class AboutBeam {
  private readonly context: CanvasRenderingContext2D
  private readonly ink: number
  private readonly observer = new ResizeObserver(() => this.resize())
  private readonly visibility = new IntersectionObserver(([entry]) => {
    this.visible = entry.isIntersecting
    this.sync()
  })
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)')
  private image: ImageData | null = null
  private light = 0
  private visible = false
  private frame = 0
  private last = 0
  private time = 0

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly satellite: HTMLElement,
    private readonly model: AboutSatellite,
    private readonly tracker: AboutTracker,
  ) {
    this.context = canvas.getContext('2d')!
    const rgb = getComputedStyle(canvas).getPropertyValue('--scene-ink-rgb').trim().split(/\s+/).map(Number)
    this.ink = new Uint32Array(new Uint8Array([...rgb, 255]).buffer)[0]
    this.observer.observe(canvas)
    this.visibility.observe(canvas)
    this.motion.addEventListener('change', this.sync)
    document.addEventListener('visibilitychange', this.sync)
  }

  draw(light: number): void {
    if (light === this.light) return
    this.light = light
    this.sync()
    if (!this.frame) this.paint()
  }

  private get animated(): boolean {
    return this.light > 0 && this.visible && !document.hidden && !this.motion.matches
  }

  private sync = (): void => {
    if (this.animated) {
      this.frame ||= requestAnimationFrame(this.tick)
      return
    }
    cancelAnimationFrame(this.frame)
    this.frame = this.last = 0
    this.tracker.reset()
    this.model.aim(0, 0, 0)
    this.satellite.style.removeProperty('--steer-x')
    this.paint()
  }

  private tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick)
    const elapsed = this.last ? now - this.last : BEAM_FRAME_TIME
    const tracker = this.tracker
    tracker.update(now)
    if (elapsed < (tracker.busy ? TRACK_FRAME_TIME : BEAM_FRAME_TIME) - 1) return
    this.last = now
    const dt = Math.min(0.1, elapsed / 1000)
    this.time = (this.time + dt) % 600
    this.model.aim(tracker.roll.x, tracker.yaw.x, tracker.pitch.x)
    // Relative offset: the flight transform and the float keyframes keep their own properties.
    this.satellite.style.setProperty('--steer-x', `${tracker.steer.x.toFixed(2)}px`)
    this.paint()
  }

  private resize(): void {
    // Layout sizes ignore the flight transform, so the cells always match the model's.
    const cell = Math.max(1, this.satellite.offsetWidth / WIDTH)
    const w = Math.max(1, Math.round(this.canvas.offsetWidth / cell))
    const h = Math.max(1, Math.round(this.canvas.offsetHeight / cell))
    if (this.image?.width === w && this.image.height === h) return
    this.canvas.width = w
    this.canvas.height = h
    this.image = this.context.createImageData(w, h)
    this.paint()
  }

  private paint(): void {
    const { image, light, tracker } = this
    if (!image) return
    const pixels = new Uint32Array(image.data.buffer)
    const { width: w, height: h } = image
    pixels.fill(0)
    const cell = Math.max(1, this.satellite.offsetWidth / WIDTH)
    const streaming = this.frame !== 0
    const apex = w / 2 + (streaming ? tracker.steer.x : 0) / cell
    // The bundle hands over to the hologram's shaft, which retracts into the reticle on lock.
    const focus = streaming ? tracker.focus * (1 - Math.min(1, tracker.lock / 0.6)) : 0
    const box = this.canvas.getBoundingClientRect()
    const entry = box.width ? ((tracker.entry - box.left) / box.width) * w : apex
    const spread = BUNDLE / cell
    const bundleLeft = Math.hypot(1, (entry - spread - apex) / h), bundleRight = Math.hypot(1, (entry + spread - apex) / h)
    // The pyramid grows down from the lens; its front and its outer rays stay denser than the fill.
    const reach = h * (0.25 + 0.75 * light)
    for (let y = 0; light > 0 && y < Math.min(h, Math.ceil(reach)); y++) {
      const t = (y + 0.5) / h
      const left = apex - apex * t, right = apex + (w - apex) * t
      // Horizontal offsets turn into distances across each ray, so the flat outer rays stay unbroken.
      const leftWidth = Math.hypot(1, apex / h), rightWidth = Math.hypot(1, (w - apex) / h)
      // Focusing drains the fill and the idle packets into the bundle; the outer rays hold the frame.
      const fill = (0.1 - 0.07 * t) * (1 - 0.4 * focus)
      const front = Math.max(0, 1 - (reach - y - 0.5) / 3)
      const row = (y % TILE) * TILE
      // Each packet is a short dash on its ray; the rays fan evenly across the base.
      const packets: number[] = []
      for (let i = 0; streaming && i < RAYS; i++) {
        const head = (this.time * (0.62 + 0.11 * ((i * 5) % RAYS) / RAYS) + i * 0.381) % 1
        const along = head - t
        const target = ((i + 0.5) / RAYS) * w
        if (along >= 0 && along < PACKET_LENGTH) {
          packets.push(apex + (target - apex) * t, 0.8 * Math.hypot(1, (target - apex) / h), (1 - along / PACKET_LENGTH) * (1 - 0.6 * focus))
        }
      }
      // The bundle: two hard edges, a dense core and fast packets, all converging on the lens.
      const bLeft = apex + (entry - spread - apex) * t, bRight = apex + (entry + spread - apex) * t
      let burst = 0
      for (let i = 0; focus > 0 && i < 3; i++) {
        const along = (this.time * 2.6 + i / 3) % 1 - t
        if (along >= 0 && along < 0.22) burst = Math.max(burst, 1 - along / 0.22)
      }
      for (let x = Math.max(0, Math.floor(left)); x < Math.min(w, Math.ceil(right)); x++) {
        const center = x + 0.5
        if (center < left || center > right) continue
        const edge = (center - left) / leftWidth < 0.9 || (right - center) / rightWidth < 0.9 ? 0.92 : 0
        let packet = 0
        for (let k = 0; k < packets.length; k += 3) {
          if (Math.abs(center - packets[k]) < packets[k + 1]) packet = Math.max(packet, packets[k + 2])
        }
        let bundle = 0
        if (focus > 0 && center >= bLeft - 1 && center <= bRight + 1) {
          const rim = Math.min(Math.abs(center - bLeft) / bundleLeft, Math.abs(bRight - center) / bundleRight)
          const inside = center >= bLeft && center <= bRight
          bundle = focus * Math.max(rim < 0.75 ? 0.7 : 0, inside ? 0.08 + 0.12 * t + burst * 0.45 : 0)
        }
        const tone = 255 * light * Math.max(fill, edge, front * 0.86, packet * 0.9, bundle)
        if (tone > THRESHOLDS[row + x % TILE]) pixels[y * w + x] = this.ink
      }
    }
    this.context.putImageData(image, 0, 0)
  }

  destroy(): void {
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.visibility.disconnect()
    this.motion.removeEventListener('change', this.sync)
    document.removeEventListener('visibilitychange', this.sync)
  }
}
