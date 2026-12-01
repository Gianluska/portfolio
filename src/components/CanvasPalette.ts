// Seamless 64×64 blue-noise thresholds (void-and-cluster, scripts/build-dither.ts), one byte per 2 CSS pixels.
// A small tile leaves whole rows without low thresholds, which show as empty lines across sparse gradients.
export const TILE = 64
export const THRESHOLDS = Uint8Array.from(atob(
  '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',
), (c) => Math.ceil(c.charCodeAt(0) / 1.25))

/** Quantize the composed grayscale frame in-place, before it reaches the CSS compositor. */
export class CanvasPalette {
  private readonly colors: Uint32Array
  private thresholds = new Uint8Array(0)
  private rows = new Uint32Array(0)
  private readonly background: string
  readonly context: CanvasRenderingContext2D

  constructor(output: HTMLCanvasElement) {
    // Keep the canvas CPU-backed so the read never synchronizes with the GPU.
    const context = output.getContext('2d', { alpha: false, willReadFrequently: true })
    if (!context) throw new Error('The 1-bit scene requires a 2D canvas context')
    this.context = context
    const style = getComputedStyle(output)
    const rgb = (name: string) => style.getPropertyValue(name).trim().split(/\s+/).map(Number)
    const scene = rgb('--scene-rgb')
    this.background = `rgb(${scene.join(' ')})`
    this.colors = new Uint32Array(new Uint8Array([
      ...scene, 255, ...rgb('--scene-ink-rgb'), 255,
    ]).buffer)
  }

  static scale(width: number, height: number): number {
    // The artwork uses 2 CSS pixel dots; avoid paying for a device-resolution raster.
    return Math.min(1, window.devicePixelRatio || 1, Math.sqrt(900_000 / (width * height)))
  }

  resize(width: number, height: number, dpr: number): void {
    const w = Math.max(1, Math.round(width * dpr)), h = Math.max(1, Math.round(height * dpr))
    this.context.canvas.width = w
    this.context.canvas.height = h
    this.thresholds = new Uint8Array(TILE * w)
    this.rows = new Uint32Array(h)
    const pixel = 2 * dpr
    for (let x = 0; x < w; x++) {
      const col = Math.floor((x + 0.5) / pixel) % TILE
      for (let row = 0; row < TILE; row++) this.thresholds[row * w + x] = THRESHOLDS[row * TILE + col]
    }
    for (let y = 0; y < h; y++) this.rows[y] = Math.floor((y + 0.5) / pixel) % TILE * w
  }

  present(bottom: number): void {
    const { width } = this.context.canvas
    const image = this.context.getImageData(0, 0, width, bottom)
    const bytes = image.data, words = new Uint32Array(bytes.buffer)
    const thresholds = this.thresholds
    const colors = this.colors
    for (let y = 0, i = 0; y < bottom; y++) {
      const end = i + width
      for (let rank = this.rows[y]; i < end; i++, rank++) {
        words[i] = colors[+(bytes[i * 4] >= thresholds[rank])]
      }
    }
    this.context.putImageData(image, 0, 0)
  }

  /** Paints background over whole canvas pixels of the quantized frame, removing every dot. */
  clear(left: number, top: number, right: number, bottom: number): void {
    if (right <= left || bottom <= top) return
    const ctx = this.context
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = this.background
    ctx.fillRect(left, top, right - left, bottom - top)
    ctx.restore()
  }
}
