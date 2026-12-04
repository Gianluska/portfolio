import { THRESHOLDS, TILE } from './CanvasPalette'
import { RINGS, RING_LIFE, type AboutTracker } from './AboutTracker'

/** CSS pixels per dot, the same pitch as the landscape's blue-noise thresholds. */
const CELL = 2

const vertex = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const fragment = /* glsl */ `#version 300 es
precision highp float;
out vec4 outputColor;
uniform vec2 resolution, size;
uniform vec3 ink, charcoal;
uniform vec4 portrait;
uniform vec2 cursor;
uniform float scan, power, time, hover, lens;
// The tracker: shaft entry x, focus, lock hold, idle dim, reticle half-size, row tear, ring clock.
uniform float entry, focus, hold, dwell, reticle, tear, clock;
uniform vec4 rings[${RINGS}];
uniform sampler2D photo, ranks;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float band(float distance, float width) {
  return 1.0 - smoothstep(0.0, width, abs(distance));
}

void main() {
  // One fragment is one 2 px cell of the scene's blue-noise dither: an opaque dot or nothing, never a glow.
  vec2 cell = floor(vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y));
  vec2 uv = (cell + 0.5) / resolution;
  vec2 p = uv * size;
  float rank = texture(ranks, (cell + 0.5) / ${TILE}.0).r;
  // Idle dots draw a fresh rank a few times a second, so they twinkle in place instead of fading.
  float tick = floor(time * 7.0);
  float twinkle = texture(ranks, (cell + vec2(tick * 23.0, tick * 41.0) + 0.5) / ${TILE}.0).r;
  float order = texture(ranks, (cell + vec2(31.0, 17.0) + 0.5) / ${TILE}.0).r;

  float live = smoothstep(0.0, 0.065, scan);
  float lock = smoothstep(0.82, 1.0, scan);
  float opening = power * (1.0 - lock);
  float lead = p.y - scan * size.y;
  float roll = fract(time * 0.145) * (size.y + 180.0) - 90.0;
  float carrier = band(p.y - roll, 26.0);
  float aperture = smoothstep(0.0, 0.042, uv.x) * smoothstep(0.0, 0.042, 1.0 - uv.x);
  float grain = hash(cell + vec2(tick, 0.0));
  // Every fourth cell on both axes: the lattice that the rings and rays light up.
  float lattice = step(3.0, mod(cell.x, 4.0)) * step(3.0, mod(cell.y, 4.0));

  float energy = 0.0;
  if (opening > 0.0) {
    lead -= opening * (sin(uv.x * 9.0 - scan * 9.0) * 9.0
      + (hash(vec2(floor(p.x / 24.0), floor(scan * 17.0))) - 0.5) * 12.0);
    // Phase rings and sparse packets travel ahead of the part that's already readable.
    float phase = length(vec2((uv.x - 0.5) * 0.94, uv.y)) - scan * 1.27;
    float rings = band(phase + 0.10, 0.015) * 0.42 + band(phase - 0.05, 0.008) * 0.7;
    float ray = pow(1.0 - abs(sin(19.0 * atan(uv.x - 0.5, uv.y + 0.06))), 13.0);
    float debris = step(0.93, grain) * exp(-abs(lead - 18.0) / 27.0) * step(-10.0, lead);
    float packet = step(0.87, hash(vec2(floor(p.x / 39.0), floor(p.y / 8.0) + floor(scan * 26.0))))
      * band(lead - 19.0, 54.0) * step(3.0, mod(cell.y, 4.0));
    float head = band(lead, 2.6) + band(lead, 14.0) * 0.32;
    float charge = opening * (1.0 - live) * band(p.y - 4.0, 9.0) * band(uv.x - 0.5, 0.45) * 0.7;
    energy = aperture * (charge + (1.0 - lock) * live * (head + rings * (0.4 + lattice * 0.6)
      + debris + packet * 0.6 + lattice * ray * band(lead, 110.0) * 0.6));
  }

  // Fast moves rip the rows around the cursor sideways; the copy and its hit targets never move.
  float rip = 0.0;
  if (tear > 0.01) {
    // Only a few rows tear, and only a little: a flicker, not a smear across the copy.
    float row = hash(vec2(floor(p.y / 6.0), floor(time * 24.0)));
    rip = 2.0 * floor(step(0.8, row) * (row - 0.9) * 10.0 * tear * exp(-pow((p.y - cursor.y) / 40.0, 2.0)) * 12.0 / 2.0);
  }
  vec2 q = p - vec2(rip, 0.0);

  // Probe the signal around the mouse without moving the article or its hit targets.
  vec2 delta = q - cursor;
  float probe = 0.0;
  float rows = 0.0;
  if (hover > 0.01) {
    vec2 falloff = delta / vec2(107.0, 33.0);
    // The tracker's reticle takes over from the probe; it only lingers outside the panel's focus.
    probe = hover * (1.0 - 0.75 * focus) * exp(-dot(falloff, falloff));
    rows = band(delta.y + 8.0, 2.2) * 0.2 + band(delta.y - 1.0, 2.8) * 0.28 + band(delta.y - 10.0, 2.0) * 0.15;
  }
  float ambient = lock * aperture * (carrier * (0.03 + step(0.9, grain) * 0.09) + probe * (0.04 + rows));
  vec4 color = energy > rank || ambient > twinkle ? vec4(ink, 1.0) : vec4(0.0);
  float checker = mod(cell.x + cell.y, 2.0);

  // The wake: every ring spreads from where the cursor passed; a lock ping is faster and stronger.
  float wake = 0.0, crest = 0.0;
  for (int i = 0; i < ${RINGS}; i++) {
    vec4 ring = rings[i];
    float age = clock - ring.z;
    if (age < 0.0 || age > ${RING_LIFE.toFixed(2)}) continue;
    float d = length(q - ring.xy) - (4.0 + age * (ring.w > 1.0 ? 380.0 : 240.0));
    float fade = min(ring.w, 1.0) * exp(-age * 2.3) * (1.0 - age / ${RING_LIFE.toFixed(2)});
    wake = max(wake, fade * 0.5 * band(d, 2.0));
    crest = max(crest, fade * band(d + 4.0, 8.0));
  }

  // The shaft carries the satellite's bundle from the frame's top edge down to the cursor, narrowing
  // to a point; on lock it retracts top-down into the reticle.
  float shaft = 0.0;
  if (focus > 0.01 && cursor.y > 0.0 && p.y <= cursor.y) {
    float s = p.y / cursor.y;
    float width = mix(4.0, 1.0, pow(s, 0.85));
    float across = abs(p.x - mix(entry, cursor.x, s));
    float shown = focus * step(hold, s);
    float edges = band(across - width, 1.2) * checker * 0.5;
    float run = band(fract(s * 2.2 - time * 3.1) - 0.5, 0.08) * step(across, 1.0) * 0.6;
    shaft = shown * max(edges, run);
  }

  // The reticle: corner brackets that open with speed and snap shut, overshooting, when the cursor holds.
  float sight = 0.0;
  if (focus > 0.01) {
    // Snap to the dot grid so one-cell rules stay unbroken wherever the cursor lands.
    vec2 aim = (floor(cursor / 2.0) + 0.5) * 2.0;
    vec2 d = abs(p - aim);
    float r = max(reticle, 4.0), arm = max(7.0, r * 0.5);
    float vertical = step(abs(d.x - r), 1.0) * step(r - arm, d.y) * step(d.y, r + 1.0);
    float horizontal = step(abs(d.y - r), 1.0) * step(r - arm, d.x) * step(d.x, r + 1.0);
    // Dotted brackets, a touch denser once it holds; long holds fade them back so reading stays calm.
    float bracket = max(vertical, horizontal) * checker * (0.55 + 0.35 * hold);
    // Short ticks on the four axes while it still searches.
    float ticks = max(step(d.x, 1.0) * step(r + 5.0, d.y) * step(d.y, r + 9.0),
      step(d.y, 1.0) * step(r + 5.0, d.x) * step(d.x, r + 9.0)) * checker * 0.6 * (1.0 - hold);
    float pip = step(length(p - aim), 2.0) * (1.0 - hold) * 0.7;
    sight = focus * (1.0 - 0.85 * dwell) * max(max(bracket, ticks), pip);
  }
  // Every overlay is a sparse checker of dots, so the copy and the photo always read through it.
  bool overlay = wake * checker > rank || shaft > rank || sight > rank;
  if (overlay) color = vec4(ink, 1.0);

  vec2 tex = (p - portrait.xy) / max(portrait.zw, vec2(1.0));
  if (portrait.z > 0.0 && all(greaterThanEqual(tex, vec2(0.0))) && all(lessThan(tex, vec2(1.0)))) {
    // The photo follows the straight clip line, so the wobbling front can't uncover it early.
    float behind = scan * size.y - p.y;
    float settle = max(smoothstep(7.0, 81.0, behind), lock);
    float tearing = (hash(vec2(floor(p.y / 4.0), tick * 2.0)) - 0.5) * (1.0 - settle) * 29.0;
    vec2 shifted = (q - portrait.xy) / max(portrait.zw, vec2(1.0));
    vec2 sampleUV = clamp(shifted + vec2(2.0 * floor(tearing / 2.0) / portrait.z, 0.0), vec2(0.0), vec2(1.0));
    vec3 lightness = vec3(0.2126, 0.7152, 0.0722);
    vec3 source = texture(photo, sampleUV).rgb;
    float luminance = dot(source, lightness);
    float neighbor = dot(texture(photo, sampleUV + vec2(2.5) / portrait.zw).rgb, lightness);
    float relief = smoothstep(0.02, 0.16, abs(luminance - neighbor));
    // A contrast curve keeps the face readable in two inks: mid-tones lean dark so skin keeps its shading.
    bool lit = pow(smoothstep(0.1, 0.92, luminance), 1.4) * 0.96 + relief * 0.16 >= rank;
    if (behind <= 0.0) {
      // Ahead of the front, only scattered phosphor arrives over empty ground.
      if (lit && live * smoothstep(-24.0, 32.0, behind) * 0.72 > twinkle) color = vec4(ink, 1.0);
    } else {
      // The dots open the photo first; the real color drifts down a little behind them and covers
      // them cell by cell. As the signal locks, the color front catches up with the bottom edge.
      float colorFront = mix(scan * size.y - 96.0, size.y + 44.0, lock);
      float reveal = clamp((colorFront - p.y) / 44.0, 0.0, 1.0);
      // At rest, a lens under the pointer brings the dots back, dissolving cell by cell at its rim.
      float radius = 66.0;
      float reach = length(delta);
      reveal *= 1.0 - lock * lens * (1.0 - smoothstep(radius - 26.0, radius, reach));
      // Each passing crest of the wake turns the color back into dots for a moment.
      reveal *= 1.0 - lock * min(1.0, crest * 0.7);
      outputColor = reveal > order ? vec4(0.0) : vec4(lit ? ink : charcoal, 1.0);
      // Ripped rows carry the real color sideways; whatever slides off the photo leaves bare ground.
      if (rip != 0.0 && reveal > order) {
        bool off = any(lessThan(shifted, vec2(0.0))) || any(greaterThanEqual(shifted, vec2(1.0)));
        outputColor = vec4(off ? charcoal : source, 1.0);
      }
      // The lens rim is a dotted ring on a checker of cells, like the frame's rules.
      float rim = lock * lens * band(reach - radius - 4.0, 1.8) * checker;
      if (rim > rank * 0.8 || overlay) outputColor = vec4(ink, 1.0);
      return;
    }
  }
  outputColor = color;
}`

const UNIFORMS = ['resolution', 'size', 'ink', 'charcoal', 'portrait', 'cursor', 'scan', 'power', 'time', 'hover', 'lens', 'photo', 'ranks',
  'entry', 'focus', 'hold', 'dwell', 'reticle', 'tear', 'clock', 'rings'] as const

function compile(gl: WebGL2RenderingContext, kind: number, source: string): WebGLShader | null {
  const shader = gl.createShader(kind)!
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
  gl.deleteShader(shader)
  return null
}

interface SignalPass {
  gl: WebGL2RenderingContext
  u: Record<typeof UNIFORMS[number], WebGLUniformLocation | null>
  image: WebGLTexture | null
  noise: WebGLTexture | null
  program: WebGLProgram
}

function createPass(canvas: HTMLCanvasElement): SignalPass | null {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: false })
  if (!gl) return null
  const vs = compile(gl, gl.VERTEX_SHADER, vertex), fs = compile(gl, gl.FRAGMENT_SHADER, fragment)
  const program = gl.createProgram()!
  if (vs && fs) {
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
  }
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }
  gl.useProgram(program)
  const u = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as SignalPass['u']
  const css = getComputedStyle(canvas)
  for (const [name, token] of [['ink', '--scene-ink-rgb'], ['charcoal', '--scene-rgb']] as const) {
    gl.uniform3fv(u[name], css.getPropertyValue(token).trim().split(/\s+/).map((c) => Number(c) / 255))
  }
  const image = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, image)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  gl.uniform1i(u.photo, 0)
  const noise = gl.createTexture()
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, noise)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, TILE, TILE, 0, gl.RED, gl.UNSIGNED_BYTE, THRESHOLDS)
  gl.uniform1i(u.ranks, 1)
  return { gl, u, image, noise, program }
}

/** Transparent signal pass; the real article keeps its image, copy, focus and hit targets. */
export class AboutSignal {
  private pass: SignalPass | null | undefined
  private frame = 0
  private time = 0
  private last = 0
  private scan = 0
  private power = 0
  private visible = false
  private dirty = true
  private imageReady = false
  private x = 0
  private y = 0
  private hover = 0
  private pointing = false
  /** The dot lens: eased in while the mouse is over the photo. */
  private lens = 0
  private overPhoto = false
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly visibility = new IntersectionObserver(([entry]) => {
    this.visible = entry.isIntersecting
    this.sync()
  })
  private readonly resize = new ResizeObserver(() => { this.dirty = true })

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly panel: HTMLElement,
    private readonly photo: HTMLImageElement,
    private readonly tracker: AboutTracker,
  ) {
    this.visibility.observe(panel)
    this.resize.observe(canvas)
    this.resize.observe(photo)
    panel.addEventListener('pointermove', this.move)
    panel.addEventListener('pointerleave', this.leave)
    canvas.addEventListener('webglcontextlost', this.lose)
    canvas.addEventListener('webglcontextrestored', this.restore)
    this.motion.addEventListener('change', this.sync)
    document.addEventListener('visibilitychange', this.sync)
  }

  paint(scan: number, power: number): void {
    this.scan = scan
    this.power = power
    this.sync()
  }

  private sync = (): void => {
    if (!this.power || !this.visible || this.motion.matches || document.hidden || this.pass === null) {
      cancelAnimationFrame(this.frame)
      this.frame = this.last = 0
      this.panel.removeAttribute('data-gl-signal')
      this.panel.removeAttribute('data-gl-photo')
      this.pointing = this.overPhoto = false
      this.hover = this.lens = 0
      return
    }
    if (!this.frame) this.frame = requestAnimationFrame(this.draw)
  }

  private move = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || !this.frame) return
    const rect = this.canvas.getBoundingClientRect()
    this.x = event.clientX - rect.left
    this.y = event.clientY - rect.top
    this.pointing = true
    const photo = this.photo.getBoundingClientRect()
    this.overPhoto = event.clientX >= photo.left - 24 && event.clientX <= photo.right + 24
      && event.clientY >= photo.top - 24 && event.clientY <= photo.bottom + 24
  }

  private leave = (): void => { this.pointing = this.overPhoto = false }

  private draw = (now: number): void => {
    this.frame = 0
    this.pass ??= createPass(this.canvas)
    if (!this.pass) return
    const { gl, u, image } = this.pass
    // Throttle the quiet hold; acquisition and the pointer still get a full refresh rate.
    const elapsed = this.last ? now - this.last : 16
    if (this.last && elapsed < 32 && this.scan === 1 && !this.pointing && this.hover < 0.01 && !this.tracker.busy) {
      this.frame = requestAnimationFrame(this.draw)
      return
    }
    this.time = (this.time + Math.min(50, elapsed) / 1000) % 200
    this.last = now
    if (!this.imageReady && this.photo.complete && this.photo.naturalWidth) {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, image)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.photo)
      this.imageReady = true
      this.dirty = true
    }
    if (this.dirty) {
      const rect = this.canvas.getBoundingClientRect(), photo = this.photo.getBoundingClientRect()
      // One canvas pixel per dither cell; CSS scales it up without smoothing.
      const w = Math.max(1, Math.round(rect.width / CELL)), h = Math.max(1, Math.round(rect.height / CELL))
      if (this.canvas.width !== w) this.canvas.width = w
      if (this.canvas.height !== h) this.canvas.height = h
      gl.viewport(0, 0, w, h)
      gl.uniform2f(u.resolution, w, h)
      gl.uniform2f(u.size, rect.width, rect.height)
      gl.uniform4f(u.portrait, photo.left - rect.left, photo.top - rect.top, this.imageReady ? photo.width : 0, photo.height)
      this.dirty = false
    }
    const ease = (rate: number) => 1 - Math.exp(-elapsed / rate)
    this.hover += ((this.pointing ? 1 : 0) - this.hover) * ease(74)
    this.lens += ((this.overPhoto ? 1 : 0) - this.lens) * ease(110)
    gl.uniform2f(u.cursor, this.x, this.y)
    gl.uniform1f(u.hover, this.hover)
    gl.uniform1f(u.lens, this.lens)
    gl.uniform1f(u.scan, this.scan)
    gl.uniform1f(u.power, this.power)
    gl.uniform1f(u.time, this.time)
    const tracker = this.tracker
    tracker.update(now)
    gl.uniform1f(u.entry, tracker.entry - this.canvas.getBoundingClientRect().left)
    gl.uniform1f(u.focus, tracker.focus)
    gl.uniform1f(u.hold, tracker.lock)
    gl.uniform1f(u.dwell, tracker.dwell)
    gl.uniform1f(u.reticle, tracker.reticle.x)
    gl.uniform1f(u.tear, tracker.tear)
    gl.uniform1f(u.clock, tracker.clock)
    gl.uniform4fv(u.rings, tracker.rings)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.panel.setAttribute('data-gl-signal', '')
    this.panel.toggleAttribute('data-gl-photo', this.imageReady)
    this.frame = requestAnimationFrame(this.draw)
  }

  private lose = (event: Event): void => {
    event.preventDefault()
    this.pass = null
    this.sync()
  }

  private restore = (): void => {
    this.pass = undefined
    this.imageReady = false
    this.dirty = true
    this.sync()
  }

  destroy(): void {
    cancelAnimationFrame(this.frame)
    this.panel.removeAttribute('data-gl-signal')
    this.panel.removeAttribute('data-gl-photo')
    this.visibility.disconnect()
    this.resize.disconnect()
    this.panel.removeEventListener('pointermove', this.move)
    this.panel.removeEventListener('pointerleave', this.leave)
    this.canvas.removeEventListener('webglcontextlost', this.lose)
    this.canvas.removeEventListener('webglcontextrestored', this.restore)
    this.motion.removeEventListener('change', this.sync)
    document.removeEventListener('visibilitychange', this.sync)
    if (this.pass) {
      const { gl, program, image, noise } = this.pass
      gl.deleteProgram(program)
      gl.deleteTexture(image)
      gl.deleteTexture(noise)
    }
  }
}
