import { animateSkeleton, asciiSkeletonHTML } from 'ascii-reveal/core'

export const DITHER_REVEAL_MS = 900
// ascii-reveal 0.3.0 caps block textures at 96 glyph columns.
const SKELETON_COLUMNS = 96
let metrics: CanvasRenderingContext2D | undefined

/** Fills an overlay with a shimmering dither block that tracks its line's size. */
export function mountDither(overlay: HTMLElement, seed: number): () => void {
  const line = overlay.parentElement!
  const style = getComputedStyle(overlay)
  const baseFontSize = parseFloat(style.fontSize)
  metrics ??= document.createElement('canvas').getContext('2d')!
  metrics.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  const advance = metrics.measureText('M').width
  let width = -1
  let height = -1
  let stopShimmer: (() => void) | undefined
  const render = () => {
    const bounds = line.getBoundingClientRect()
    if (bounds.width === width && bounds.height === height) return
    width = bounds.width
    height = bounds.height
    stopShimmer?.()
    // Leave one column spare so rounding cannot expose an untextured right edge.
    const fontSize = Math.max(baseFontSize,
      Math.ceil(width * baseFontSize / ((SKELETON_COLUMNS - 1) * advance)))
    const rows = Math.max(1, Math.ceil(height / fontSize))
    overlay.style.fontSize = `${fontSize}px`
    overlay.innerHTML = asciiSkeletonHTML({ variant: 'dither', rows, seed, css: false })
    stopShimmer = animateSkeleton(overlay.firstElementChild as HTMLElement)
  }
  overlay.hidden = false
  render()
  const resize = new ResizeObserver(render)
  resize.observe(line)
  return () => {
    resize.disconnect()
    stopShimmer?.()
    overlay.replaceChildren()
    overlay.style.removeProperty('font-size')
    overlay.hidden = true
  }
}

/** Sweeps dither in for half the animation, then uncovers the text in its place. */
export function revealDither(text: HTMLElement, overlay: HTMLElement, seed: number, delay = 0): () => void {
  const unmount = mountDither(overlay, seed)
  const timing: KeyframeAnimationOptions = { duration: DITHER_REVEAL_MS, delay, easing: 'linear', fill: 'both' }
  const pattern = overlay.animate([
    { clipPath: 'inset(0 100% 0 0)', offset: 0 },
    { clipPath: 'inset(0)', offset: 0.5 },
    { clipPath: 'inset(0 0 0 100%)', offset: 1 },
  ], timing)
  const copy = text.animate([
    { clipPath: 'inset(0 100% 0 0)', offset: 0 },
    { clipPath: 'inset(0 100% 0 0)', offset: 0.5 },
    { clipPath: 'inset(0)', offset: 1 },
  ], timing)
  let active = true
  const stop = () => {
    if (!active) return
    active = false
    unmount()
    pattern.cancel()
    copy.cancel()
  }
  void copy.finished.then(stop, stop)
  return stop
}
