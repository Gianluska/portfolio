import { smooth } from './SceneGeometry'

interface Area {
  element: HTMLElement
  pad: number
  feather: number
}

/** Canvas-pixel bounds of a fully dark core: left, top, right, bottom. */
export type Core = [number, number, number, number]

const EDGE_STOPS = [0, 0.2, 0.4, 0.6, 0.8, 1]

/**
 * Text opts in with `data-scene-clearing`; CSS sets `--scene-clearing-pad` and
 * `--scene-clearing-feather` around it, or leaves them at 0 to stay off. The frame is darkened
 * before quantization, so the scene's own blue-noise dots thin out toward the text and leave
 * plain background beneath it, with no panel edge of its own.
 *
 * Markers pinned to the scene (`data-scene-marker`) get `data-covered` while scrolled text lies
 * over them, since its clearing has erased the ground they point at. A marker whose label
 * (`data-marker-label`) would run under an obstacle (`data-scene-obstacle`) gets `data-flip` and
 * opens to the other side of its point instead.
 */
export class ReadingClearing {
  private readonly elements: HTMLElement[]
  private readonly markers: HTMLElement[]
  private readonly obstacles: HTMLElement[]
  private areas: Area[] = []

  constructor(private readonly view: HTMLElement, private readonly onMove: () => void) {
    this.elements = [...view.querySelectorAll<HTMLElement>('[data-scene-clearing]')]
    this.markers = [...view.querySelectorAll<HTMLElement>('[data-scene-marker]')]
    this.obstacles = [...view.querySelectorAll<HTMLElement>('[data-scene-obstacle]')]
    view.addEventListener('scroll', onMove, { passive: true })
  }

  /** Reads the CSS sizes again; they change only with the media queries. */
  measure(): void {
    this.areas = []
    for (const element of this.elements) {
      const style = getComputedStyle(element)
      const feather = parseFloat(style.getPropertyValue('--scene-clearing-feather')) || 0
      if (feather <= 0) continue
      const pad = parseFloat(style.getPropertyValue('--scene-clearing-pad')) || 0
      this.areas.push({ element, pad, feather })
    }
    if (!this.active) for (const marker of this.markers) marker.removeAttribute('data-covered')
  }

  get active(): boolean {
    return this.areas.length > 0
  }

  /** Darkens the composed frame around each text block and returns the cores to clean up after quantization. */
  darken(ctx: CanvasRenderingContext2D, scale: number, strength: number): Core[] {
    const { width, height } = ctx.canvas
    const cores: Core[] = []
    const covers: DOMRect[] = []
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = strength
    for (const { element, pad, feather } of this.areas) {
      const rect = element.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) continue
      covers.push(rect)
      // Whole canvas pixels, so the edge gradients and the core meet without a seam.
      const l = Math.floor((rect.left - pad) * scale), t = Math.floor((rect.top - pad) * scale)
      const r = Math.ceil((rect.right + pad) * scale), b = Math.ceil((rect.bottom + pad) * scale)
      const f = Math.max(1, Math.round(feather * scale))
      if (r + f <= 0 || b + f <= 0 || l - f >= width || t - f >= height) continue
      ctx.fillStyle = '#000'
      ctx.fillRect(l, t, r - l, b - t)
      ctx.fillStyle = edge(ctx.createLinearGradient(0, t, 0, t - f))
      ctx.fillRect(l, t - f, r - l, f)
      ctx.fillStyle = edge(ctx.createLinearGradient(0, b, 0, b + f))
      ctx.fillRect(l, b, r - l, f)
      ctx.fillStyle = edge(ctx.createLinearGradient(l, 0, l - f, 0))
      ctx.fillRect(l - f, t, f, b - t)
      ctx.fillStyle = edge(ctx.createLinearGradient(r, 0, r + f, 0))
      ctx.fillRect(r, t, f, b - t)
      // Round corners: the falloff follows the distance to the core, not the box.
      for (const [x, y] of [[l, t], [r, t], [l, b], [r, b]]) {
        ctx.fillStyle = edge(ctx.createRadialGradient(x, y, 0, x, y, f))
        ctx.fillRect(x === l ? x - f : x, y === t ? y - f : y, f, f)
      }
      cores.push([Math.max(0, l), Math.max(0, t), Math.min(width, r), Math.min(height, b)])
    }
    ctx.restore()
    const obstacles = this.obstacles.map((element) => element.getBoundingClientRect())
    for (const marker of this.markers) {
      const label = marker.querySelector<HTMLElement>('[data-marker-label]')
      if (label && obstacles.length) {
        const origin = marker.getBoundingClientRect().left, box = label.getBoundingClientRect()
        // The label's box on its default side, mirrored back across the point if it is flipped now.
        const left = marker.hasAttribute('data-flip') ? 2 * origin - box.right : box.left
        const right = left + box.width
        marker.toggleAttribute('data-flip', obstacles.some((o) =>
          right > o.left && left < o.right && box.bottom > o.top && box.top < o.bottom))
      }
      const covered = [...marker.children].some((part) => {
        const box = part.getBoundingClientRect()
        return covers.some((c) => box.right > c.left && box.left < c.right && box.bottom > c.top && box.top < c.bottom)
      })
      marker.toggleAttribute('data-covered', covered)
    }
    return cores
  }

  destroy(): void {
    this.view.removeEventListener('scroll', this.onMove)
  }
}

function edge(gradient: CanvasGradient): CanvasGradient {
  for (const stop of EDGE_STOPS) gradient.addColorStop(stop, `rgba(0,0,0,${1 - smooth(stop)})`)
  return gradient
}
