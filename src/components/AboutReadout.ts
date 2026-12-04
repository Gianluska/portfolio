import { revealDither } from './DitherReveal'

interface Block {
  text: HTMLElement
  overlay: HTMLElement
  /** Share of the projection's height where the block starts; the scan front reaches it there. */
  at: number
  shown: boolean
  stop: (() => void) | null
}

/** Masks the dither block to the text's own line boxes, so the copy decodes line by line instead of as a slab. */
function shapeToLines(text: HTMLElement, overlay: HTMLElement): void {
  const range = document.createRange()
  range.selectNodeContents(text)
  const origin = text.getBoundingClientRect()
  const lines = [...range.getClientRects()].filter(({ width, height }) => width > 1 && height > 1)
  range.detach()
  if (!lines.length) {
    overlay.style.removeProperty('mask')
    return
  }
  const px = (n: number) => `${Math.round(n)}px`
  overlay.style.maskImage = lines.map(() => 'linear-gradient(#000 0 0)').join(', ')
  overlay.style.maskRepeat = 'no-repeat'
  overlay.style.maskPosition = lines.map((r) => `${px(r.left - origin.left)} ${px(r.top - origin.top)}`).join(', ')
  overlay.style.maskSize = lines.map((r) => `${px(r.width)} ${px(r.height)}`).join(', ')
}

/** Each block of the bio decodes through the Hero's dither as the scan front reaches it. */
export class AboutDecode {
  private readonly blocks: Block[]
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)')
  private measured = false
  private readonly resize = new ResizeObserver(() => { this.measured = false })

  constructor(private readonly content: HTMLElement) {
    this.blocks = [...content.querySelectorAll<HTMLElement>('.about-decode')].map((block) => ({
      text: block.querySelector<HTMLElement>('.about-decode__text')!,
      overlay: block.querySelector<HTMLElement>('.dither-skeleton')!,
      at: 0,
      shown: false,
      stop: null,
    }))
    this.resize.observe(content)
  }

  paint(scan: number): void {
    if (!this.measured) this.measure()
    this.blocks.forEach((block, i) => {
      const reached = scan > block.at
      if (reached === block.shown) return
      block.shown = reached
      block.stop?.()
      block.stop = null
      // A jump straight to the end (reduced motion, a hidden tab) shows the copy without the sweep.
      if (reached && scan < 1 && !this.motion.matches && !document.hidden) {
        shapeToLines(block.text, block.overlay)
        block.stop = revealDither(block.text, block.overlay, 41 + i * 7)
      }
    })
  }

  private measure(): void {
    const height = this.content.offsetHeight
    if (!height) return
    const top = this.content.getBoundingClientRect().top
    for (const block of this.blocks) {
      block.at = Math.max(0, (block.text.getBoundingClientRect().top - top) / height)
    }
    this.measured = true
  }

  destroy(): void {
    this.resize.disconnect()
    for (const block of this.blocks) block.stop?.()
  }
}

const STATE = { standby: 'Standby', acquiring: 'Acquiring', locked: 'Locked', tracking: 'Tracking' }

/** The readout on the hologram's bottom rule: link state, signal bars, and the local time in Santa Catarina. */
export class AboutTelemetry {
  private readonly state: HTMLElement
  private readonly bars: HTMLElement[]
  private readonly clock: HTMLTimeElement
  private readonly time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  })
  private timer = 0
  private paintedState = ''
  private paintedBars = -1
  private tracking = false
  private light = 0
  private scan = 0

  constructor(private readonly hologram: HTMLElement) {
    this.state = hologram.querySelector<HTMLElement>('.about-telemetry__state')!
    this.bars = [...hologram.querySelectorAll<HTMLElement>('.about-telemetry__bars > i')]
    this.clock = hologram.querySelector<HTMLTimeElement>('.about-telemetry__clock')!
  }

  paint(light: number, scan: number): void {
    this.light = light
    this.scan = scan
    this.hologram.style.setProperty('--telemetry', `${light}`)
    this.hologram.dataset.frame = scan === 0 ? 'off' : scan < 1 ? 'top' : 'full'
    const state = light === 0 ? STATE.standby
      : scan === 0 ? STATE.acquiring
        : scan < 1 ? `${STATE.acquiring} ${String(Math.floor(scan * 100)).padStart(2, '0')}%`
          : this.tracking ? STATE.tracking : STATE.locked
    if (state !== this.paintedState) {
      this.paintedState = state
      this.state.textContent = state
    }
    const bars = scan === 1 ? this.bars.length : Math.floor(scan * this.bars.length)
    if (bars !== this.paintedBars) {
      this.paintedBars = bars
      this.bars.forEach((bar, i) => bar.toggleAttribute('data-on', i < bars))
    }
    if (light > 0 && !this.timer) {
      this.tick()
      this.timer = window.setInterval(this.tick, 15_000)
    } else if (light === 0 && this.timer) {
      window.clearInterval(this.timer)
      this.timer = 0
    }
  }

  /** The satellite follows the mouse over the hologram; holding still locks on again. */
  track(tracking: boolean): void {
    this.tracking = tracking
    this.paint(this.light, this.scan)
  }

  private tick = (): void => {
    const now = new Date()
    const text = this.time.format(now)
    if (this.clock.textContent !== text) this.clock.textContent = text
    this.clock.dateTime = now.toISOString()
  }

  destroy(): void {
    window.clearInterval(this.timer)
  }
}
