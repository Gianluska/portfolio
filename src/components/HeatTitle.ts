import { Camera, CanvasTexture, Mesh, NoBlending, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderer } from 'three'
import type { Exhaust } from './ContactRocket'

const vertexShader = /* glsl */ `
  varying vec2 glyphUV;
  void main() {
    glyphUV = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D glyphs;
  uniform vec2 size;
  uniform vec2 nozzle;
  uniform float bell;
  uniform float thrust;
  uniform float time;
  varying vec2 glyphUV;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    vec2 jet = (vec2(glyphUV.x, 1.0 - glyphUV.y) * size - nozzle) / bell;
    // The warm wake spreads well beyond the visible flame. Keep the letter edges readable.
    float width = 0.38 + 0.85 * max(0.0, jet.y);
    float reach = 3.15 + 0.50 * thrust;
    float heat = smoothstep(0.0, 0.5, jet.y) * (1.0 - smoothstep(1.45, reach, jet.y))
      * (1.0 - smoothstep(width * 0.28, width, abs(jet.x)));
    vec2 cell = jet * vec2(2.7, 5.7) - vec2(0.0, time * 7.0);
    vec2 shift = (vec2(noise(cell), noise(cell + 13.7)) - 0.5) * vec2(1.0, 0.3)
      * heat * min(8.0, bell * 0.09) * min(1.3, thrust);
    vec4 ink = texture2D(glyphs, glyphUV + vec2(shift.x, -shift.y) / size);
    gl_FragColor = vec4(ink.rgb * ink.a, ink.a);
  }
`

/** A title-sized compositing pass, driven by the same clock and nozzle pose as the rocket. */
export class HeatTitle {
  static async create(heading: HTMLElement): Promise<HeatTitle | null> {
    const text = heading.querySelector<HTMLElement>('.contact-title__text')!
    const glyphs = text.textContent!
    const style = getComputedStyle(heading)
    await document.fonts.load(`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`, glyphs)
    if (!heading.isConnected) return null
    const output = heading.querySelector<HTMLCanvasElement>('.contact-title__heat')!
    const context = output.getContext('webgl2', { alpha: true, depth: false, antialias: false })
    if (!context) return null
    return new HeatTitle(heading, output, context, glyphs)
  }

  private readonly renderer: WebGLRenderer
  private readonly atlas = document.createElement('canvas')
  private readonly ink = this.atlas.getContext('2d')!
  private readonly texture = new CanvasTexture(this.atlas)
  private readonly uniforms = {
    glyphs: { value: this.texture },
    size: { value: new Vector2() },
    nozzle: { value: new Vector2() },
    bell: { value: 1 },
    thrust: { value: 0 },
    time: { value: 0 },
  }
  private readonly material = new ShaderMaterial({
    uniforms: this.uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, blending: NoBlending,
  })
  private readonly plane = new PlaneGeometry(2, 2)
  private readonly scene = new Scene()
  private readonly camera = new Camera()
  private density = 0
  private failed = false

  private constructor(
    private readonly heading: HTMLElement,
    private readonly output: HTMLCanvasElement,
    context: WebGL2RenderingContext,
    private readonly glyphs: string,
  ) {
    this.renderer = new WebGLRenderer({ canvas: output, context, alpha: true })
    this.renderer.debug.onShaderError = () => { this.failed = true }
    this.texture.generateMipmaps = false
    const quad = new Mesh(this.plane, this.material)
    quad.frustumCulled = false
    this.scene.add(quad)
    output.addEventListener('webglcontextlost', this.hide)
  }

  paint(exhaust: Exhaust, time: number): void {
    if (exhaust.thrust === 0) return this.hide()
    if (this.failed || this.renderer.getContext().isContextLost()) return
    const { left, top, width, height } = this.output.getBoundingClientRect()
    // The canvas is padded past the ink; if the whole layer scrolls off screen, skip the GPU pass.
    if (!width || !height || top + height <= 0 || top >= window.innerHeight) return
    const u = this.uniforms
    const density = Math.min(2, window.devicePixelRatio)
    if (u.size.value.x !== width || u.size.value.y !== height || this.density !== density) {
      this.rasterize(width, height, density)
    }
    u.nozzle.value.set(exhaust.x - left, exhaust.y - top)
    u.bell.value = exhaust.bell
    u.thrust.value = exhaust.thrust
    u.time.value = time
    this.renderer.render(this.scene, this.camera)
    this.heading.toggleAttribute('data-gl', !this.failed)
  }

  private rasterize(width: number, height: number, density: number): void {
    this.density = density
    this.uniforms.size.value.set(width, height)
    this.renderer.setPixelRatio(density)
    this.renderer.setSize(width, height, false)
    this.atlas.width = this.output.width
    this.atlas.height = this.output.height
    const style = getComputedStyle(this.heading)
    const ink = this.ink
    ink.scale(this.atlas.width / width, this.atlas.height / height)
    ink.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    ink.textAlign = 'center'
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ink.measureText(this.glyphs)
    const fontSize = parseFloat(style.fontSize)
    const baseline = 0.45 * fontSize + (parseFloat(style.lineHeight) + ascent - descent) / 2
    ink.lineWidth = Math.max(2, Math.min(4, fontSize * 0.2))
    ink.lineJoin = 'round'
    ink.strokeStyle = `rgb(${style.getPropertyValue('--scene-rgb')})`
    ink.fillStyle = `rgb(${style.getPropertyValue('--scene-ink-rgb')})`
    ink.strokeText(this.glyphs, width / 2, baseline)
    ink.fillText(this.glyphs, width / 2, baseline)
    this.texture.needsUpdate = true
  }

  private hide = (): void => { this.heading.removeAttribute('data-gl') }

  destroy(): void {
    this.hide()
    this.output.removeEventListener('webglcontextlost', this.hide)
    this.plane.dispose()
    this.material.dispose()
    this.texture.dispose()
    this.renderer.dispose()
  }
}
