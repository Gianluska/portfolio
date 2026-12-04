import { gsap, riseEase, setEase } from '../lib/ease'
import { EARTH_BEARING, earthLimbRadius, earthViewSpan, limbAt, limbDrop, smooth, SUN_AT_REST, sunRadius } from './SceneGeometry'
import { revealDither } from './DitherReveal'
import type { WorkItem } from '../data/work'
import { sound } from '../lib/sound'

const TURN_SECONDS = 0.95
const ENTER_AT = 0.94
const LEAVE_AT = 0.9
const SET_SECONDS = 0.34
const RISE_SECONDS = 1.05
/** A title is fully behind the limb halfway to the adjacent marker. */
const TITLE_ARC = 0.5
const TITLE_FULL_ARC = 0.1
const BELOW_HORIZON = 135
/** Matches the -24px in the title's CSS: the title rests higher but still sets from the same depth. */
const TITLE_LIFT = 24
/** The title rests up to 50% of its own height above its base position. */
const TITLE_RAISE = 0.5
const WHEEL_STEP = 24
const SWIPE = 48
/** The title stands on the top of the bright rim rather than its center line. */
const HORIZON_INSET = 0.034
const SVG = 'http://www.w3.org/2000/svg'
/** Gap between a star and the first letter of its note. */
const NOTE_GAP = 18
/** How far the lanes spread from the sun's column, as a share of the frame width. */
const LANE_SPREAD = 0.26

export interface OrbitHandlers {
  turn(radians: number): void
  descend(): void
  zoomOut(): void
}

interface Drag {
  id: number
  x: number
  y: number
  start: number
  horizontal: boolean | null
  lastPosition: number
  lastTime: number
  velocity: number
}

const rubber = (overflow: number): number => 0.3 * overflow / (1 + overflow)

/**
 * Work items orbit along the Earth's limb. Turning the planet brings one under the sun; its title
 * rises from behind the horizon and its details are charted in the sky like labelled stars.
 */
export class OrbitIndex {
  private readonly items: HTMLElement[]
  private readonly buttons: HTMLButtonElement[]
  private readonly labels: HTMLElement[]
  private readonly notes: HTMLElement[]
  private readonly values: HTMLElement[]
  private readonly highlights: { text: HTMLElement, overlay: HTMLElement }[] = []
  private readonly highlightStops: (() => void)[] = []
  private readonly link: HTMLAnchorElement
  private readonly chart: SVGSVGElement
  private readonly titleFrame: HTMLElement
  private readonly heading: HTMLElement
  private readonly title: HTMLElement
  private readonly details: HTMLElement
  private readonly status: HTMLElement
  /** The arc of companies and the scene buttons, which leave with the title for the overview. */
  private readonly controls: HTMLElement[]
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly observer = new ResizeObserver(() => this.resize())
  private width = 0
  private height = 0
  private viewSpan = 1
  /** Pixels the shown title rests above its CSS position, measured with its chart. */
  private titleRaise = 0
  /** The title's rise on arrival from the meadow, separate from its bearing on the planet. */
  private lift = 0
  private altitude = 0
  private interactive = false
  private entered = false
  /** Set aside for the overview: the work is hidden and input waits until the camera returns. */
  private aside = false
  private risePending = false
  private settled = false
  private index = 0
  /** Fractional item currently under the sun. */
  private position = 0
  /** Item whose title and notes are on screen, or -1. */
  private shown = -1
  private turnTween: gsap.core.Animation | null = null
  private story: gsap.core.Timeline | null = null
  private chartStory: gsap.core.Timeline | null = null
  private wheelDelta = 0
  private lastWheel = 0
  private wheelQuietUntil = 0
  private drag: Drag | null = null
  private dragged = false

  constructor(
    private readonly space: HTMLElement,
    private readonly work: WorkItem[],
    private readonly handlers: OrbitHandlers,
  ) {
    this.items = [...space.querySelectorAll<HTMLElement>('.orbit-item')]
    this.buttons = this.items.map((item) => item.querySelector('button')!)
    this.labels = this.items.map((item) => item.querySelector<HTMLElement>('.orbit-item__label')!)
    this.notes = [...space.querySelectorAll<HTMLElement>('.orbit-note')]
    this.values = this.notes.map((note) => note.querySelector('dd')!)
    this.link = space.querySelector<HTMLAnchorElement>('.orbit-note a')!
    this.chart = space.querySelector<SVGSVGElement>('.orbit-chart')!
    this.titleFrame = space.querySelector<HTMLElement>('.orbit-title')!
    this.heading = this.titleFrame.querySelector('h3')!
    this.title = space.querySelector<HTMLElement>('.orbit-title__text')!
    this.details = space.querySelector<HTMLElement>('.orbit-details')!
    this.status = space.querySelector<HTMLElement>('.orbit-status')!
    this.controls = [space.querySelector<HTMLElement>('.orbit-list')!, space.querySelector<HTMLElement>('nav')!]
    gsap.set([...this.notes, this.chart], { autoAlpha: 0 })

    this.buttons.forEach((button, i) => button.addEventListener('click', () => this.select(i, true)))
    space.addEventListener('click', this.swallowClick, true)
    space.addEventListener('pointerdown', this.pointerDown)
    space.addEventListener('pointermove', this.pointerMove)
    space.addEventListener('pointerup', this.pointerUp)
    space.addEventListener('pointercancel', this.pointerCancel)
    window.addEventListener('wheel', this.wheel, { passive: false })
    window.addEventListener('keydown', this.keydown)
    this.motion.addEventListener('change', this.stopHighlights)
    document.addEventListener('visibilitychange', this.stopHighlights)
    this.observer.observe(space)
  }

  /** Follows the camera: the arc rides the limb in, and the work is told once the camera brakes. */
  paint(altitude: number, settled: boolean): void {
    const changed = this.altitude !== altitude
    this.altitude = altitude
    this.settled = settled
    this.updateInteractive()
    if (!this.entered && altitude >= ENTER_AT && !this.aside) this.enter()
    else if (this.entered && altitude < LEAVE_AT) this.leave()
    if (changed) this.layoutArc()
  }

  private updateInteractive(): void {
    const interactive = this.settled && this.altitude === 1 && !this.aside
    if (interactive === this.interactive) return
    this.interactive = interactive
    this.space.classList.toggle('is-orbiting', interactive)
    if (!interactive) this.endDrag()
    // Back from the overview: the title rises again, as on arrival from the meadow.
    if (interactive && this.risePending) {
      this.risePending = false
      this.enter()
    }
  }

  /**
   * Before the camera pulls back to the globe, the title sets and the notes fade exactly as on a
   * change of company; the arc and the buttons fade with them. `done` starts the overview.
   */
  setAside(done: () => void): void {
    if (this.aside) return
    this.aside = true
    this.risePending = false
    this.updateInteractive()
    this.story?.kill()
    this.chartStory?.kill()
    this.stopHighlights()
    const leaving = [...this.notes, this.chart, ...this.controls]
    if (this.motion.matches) {
      this.lift = 0
      this.layoutTitle()
      gsap.set(leaving, { autoAlpha: 0 })
      return done()
    }
    this.story = gsap.timeline({ onComplete: done })
      .to(this, { lift: 0, duration: SET_SECONDS, ease: setEase, onUpdate: this.layoutTitle }, 0)
      .to(leaving, { autoAlpha: 0, duration: 0.2, ease: setEase }, 0)
  }

  /** The arc and buttons return with the scene; the title waits for the camera to settle in orbit. */
  bringBack(): void {
    if (!this.aside) return
    // Cancels a pending overview if the visitor turns back while the title is still setting.
    this.story?.kill()
    gsap.set(this.controls, { autoAlpha: 1 })
    this.aside = false
    this.risePending = true
    this.updateInteractive()
  }

  private get gap(): number {
    // Wide frames show two neighbours on each side; narrow ones keep only the nearest pair.
    return this.width >= 760 ? 0.42 : Math.min(0.62, 1 - 170 / this.width)
  }

  private resize(): void {
    const { width, height } = this.space.getBoundingClientRect()
    if (!width || !height || (width === this.width && height === this.height)) return
    this.width = width
    this.height = height
    this.viewSpan = earthViewSpan(width, height)
    this.layoutArc()
    if (this.shown >= 0) {
      this.layoutNotes()
      this.layoutTitle()
    }
  }

  private layoutArc = (): void => {
    const w = this.width, h = this.height
    if (!w) return
    const { rim, depth } = limbAt(this.altitude, h)
    const radius = earthLimbRadius(h, depth)
    const gap = this.gap
    const offset = Math.min(64, Math.max(38, h * 0.06))
    for (let i = 0; i < this.items.length; i++) {
      const away = i - this.position
      const u = away * gap
      const fade = 1 - smooth((Math.abs(u) - 0.84) / 0.18)
      const item = this.items[i]
      item.style.visibility = fade > 0 ? 'visible' : 'hidden'
      if (fade <= 0) continue
      // Each label leans with the tangent of the limb at its point.
      const x = u * w / 2
      const angle = Math.asin(Math.max(-1, Math.min(1, x / radius)))
      item.style.transform = `translate(${w / 2 + x}px, ${rim + limbDrop(x, radius) + offset}px) rotate(${angle}rad)`
      item.style.opacity = `${fade}`
      this.labels[i].style.opacity = `${smooth((Math.abs(away) - 0.2) / 0.45)}`
    }
    // Keep the carousel centered on the opposite side of Brazil, even on ultrawide screens.
    const centered = this.position - (this.items.length - 1) / 2
    this.handlers.turn(centered * gap * Math.min(1, this.viewSpan) * EARTH_BEARING)

    // The title stands on the horizon; everything below the glowing rim is hidden by the planet.
    const horizon = rim - depth * HORIZON_INSET
    this.titleFrame.style.height = `${horizon}px`
    let clip = `polygon(0 ${-h}px, ${w}px ${-h}px`
    for (let step = 0; step <= 24; step++) {
      const u = 1 - step / 12
      // Follow the limb only loosely so descenders never spill onto the glow at the ends.
      clip += `, ${(u + 1) * w / 2}px ${horizon + 0.35 * limbDrop(u * w / 2, radius)}px`
    }
    this.titleFrame.style.clipPath = `${clip})`

    if (this.entered && this.shown !== this.index && (this.motion.matches
      || (Math.abs(this.shown - this.position) >= TITLE_ARC && Math.abs(this.index - this.position) < TITLE_ARC))) {
      this.show(this.index)
    }
    this.layoutTitle()
  }

  private layoutTitle = (): void => {
    if (this.shown < 0) return
    const away = this.motion.matches ? 0 : this.shown - this.position
    const arc = Math.min(1, Math.max(0, (Math.abs(away) - TITLE_FULL_ARC) / (TITLE_ARC - TITLE_FULL_ARC)))
    const reveal = riseEase(1 - arc)
    const lift = this.lift * reveal
    const x = away * this.gap * this.width / 2
    const y = TITLE_LIFT - lift * (TITLE_LIFT + this.titleRaise)
    this.title.style.transform = `translate(${x}px, ${y}px) translateY(${(1 - lift) * BELOW_HORIZON}%)`
    this.title.style.opacity = `${lift}`
    this.title.style.visibility = lift > 0 ? 'visible' : 'hidden'
    this.details.style.opacity = `${reveal}`
    this.details.style.visibility = reveal > 0 ? 'visible' : 'hidden'
  }

  /** Charts the selected item's details as stars in the sky between the sun and its title. */
  private layoutNotes(): void {
    const w = this.width, h = this.height
    const item = this.work[this.shown]
    const { rim, depth } = limbAt(1, h)
    const radius = sunRadius(w, h)
    const sunBottom = h * SUN_AT_REST + radius
    const heading = this.heading.getBoundingClientRect()
    // Measure the CSS offset on the heading, independently of the animated title inside it.
    const resting = rim - depth * HORIZON_INSET + heading.top - this.titleFrame.getBoundingClientRect().bottom
    const margin = Math.min(40, Math.max(18, w * 0.024))
    const narrow = w < 760
    const xs = this.notes.map((note, i) => {
      const lane = item.chart[i]
      // Wide frames hang the stars beneath the sun and write outward; narrow ones keep a gutter.
      const outward = !narrow && lane < 0.5
      const x = narrow
        ? margin + 6 + lane * 0.12 * w
        : w * (lane < 0.5 ? 0.45 - (0.5 - lane) * LANE_SPREAD : 0.55 + (lane - 0.5) * LANE_SPREAD)
      // 'auto' rather than '' so the stylesheet's left-0 cannot pin a right-aligned note.
      note.style.left = outward ? 'auto' : `${x + NOTE_GAP}px`
      note.style.right = outward ? `${w - x + NOTE_GAP}px` : 'auto'
      note.style.maxWidth = `${Math.max(120, outward ? x - NOTE_GAP - margin : w - x - NOTE_GAP - margin)}px`
      note.style.textAlign = outward ? 'right' : 'left'
      note.dataset.side = outward ? 'left' : 'right'
      return x
    })
    // Rows share the sky by the height of their notes, so a wrapped summary gets the room it needs.
    const heights = this.notes.map((note) => note.offsetHeight)
    const total = heights.reduce((sum, height) => sum + height, 0)
    // Short frames first close the gap between chart and title, then give up part of the title's raise.
    const minGap = 8
    const crowded = sunBottom + 16 + total + minGap * this.notes.length
    this.titleRaise = Math.max(0, Math.min(heading.height * TITLE_RAISE, resting - minGap - crowded))
    const titleTop = resting - this.titleRaise
    const bottom = titleTop - Math.max(minGap, Math.min(Math.max(20, h * 0.04), titleTop - crowded))
    // Short frames lift the chart toward the sun before the rows close up on the title.
    const top = Math.max(sunBottom + 16, Math.min(sunBottom + radius * 0.6, bottom - total - 16 * this.notes.length))
    const gap = Math.max(minGap, (bottom - top - total) / this.notes.length)
    let cursor = top + gap / 2
    const stars: [number, number][] = []
    this.notes.forEach((note, i) => {
      // The star sits level with the middle of the note's first line.
      const line = parseFloat(getComputedStyle(this.values[i]).lineHeight) || 18
      note.style.top = `${cursor}px`
      stars.push([xs[i], cursor + line / 2])
      cursor += heights[i] + gap
    })

    this.chart.replaceChildren()
    const d = stars.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
    // A solid copy of the route draws the dotted line in through a mask.
    const mask = document.createElementNS(SVG, 'mask')
    mask.id = 'orbit-chart-mask'
    mask.setAttribute('maskUnits', 'userSpaceOnUse')
    const reveal = document.createElementNS(SVG, 'path')
    reveal.setAttribute('d', d)
    reveal.setAttribute('fill', 'none')
    reveal.setAttribute('stroke', '#fff')
    reveal.setAttribute('stroke-width', '4')
    reveal.classList.add('orbit-chart__reveal')
    mask.append(reveal)
    const path = document.createElementNS(SVG, 'path')
    path.setAttribute('d', d)
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', 'currentColor')
    path.setAttribute('stroke-opacity', '0.5')
    path.setAttribute('stroke-dasharray', '2 4')
    path.setAttribute('mask', 'url(#orbit-chart-mask)')
    this.chart.append(mask, path)
    for (const [x, y] of stars) {
      // A faint halo and a longer cross set the chart apart from the scattered background stars.
      const star = document.createElementNS(SVG, 'g')
      star.classList.add('orbit-chart__star')
      const halo = document.createElementNS(SVG, 'circle')
      halo.setAttribute('cx', `${x}`)
      halo.setAttribute('cy', `${y}`)
      halo.setAttribute('r', '8')
      halo.setAttribute('fill', 'currentColor')
      halo.setAttribute('fill-opacity', '0.14')
      const cross = document.createElementNS(SVG, 'path')
      cross.setAttribute('d', `M${x - 5} ${y}H${x + 5}M${x} ${y - 5}V${y + 5}`)
      cross.setAttribute('stroke', 'currentColor')
      star.append(halo, cross)
      this.chart.append(star)
    }
  }

  private show(i: number): void {
    this.chartStory?.kill()
    this.stopHighlights()
    const item = this.work[i]
    this.shown = i
    // The title face has no accented letters, so it shows the bare forms ("Boticario").
    this.title.textContent = item.name.normalize('NFD').replace(/\p{M}/gu, '')
    const [period, role, summary, stack] = this.values
    period.textContent = item.period
    role.textContent = item.role
    this.highlights.length = 0
    summary.replaceChildren(...item.summary.map((part) => {
      if (typeof part === 'string') return part
      const highlight = document.createElement('strong')
      highlight.className = 'orbit-impact'
      const text = document.createElement('span')
      text.className = 'block'
      text.textContent = part.highlight
      const overlay = document.createElement('span')
      overlay.className = 'dither-skeleton'
      overlay.setAttribute('aria-hidden', 'true')
      overlay.hidden = true
      highlight.append(text, overlay)
      this.highlights.push({ text, overlay })
      return highlight
    }))
    stack.textContent = item.stack.join(' · ')
    this.link.href = item.link.href
    // A no-break space keeps ↗ on the same line as the last word.
    const arrow = document.createElement('span')
    arrow.className = 'scene-link__arrow'
    arrow.setAttribute('aria-hidden', 'true')
    arrow.textContent = '↗'
    this.link.replaceChildren(`${item.link.label}\u00a0`, arrow)
    this.layoutNotes()
    if (this.motion.matches) {
      gsap.set([...this.notes, this.chart], { autoAlpha: 1, x: 0 })
    } else {
      gsap.set([...this.notes, this.chart], { autoAlpha: 0 })
      this.drawChart()
    }
  }

  private enter(): void {
    this.entered = true
    this.turnTween?.kill()
    this.position = this.index
    this.story?.kill()
    this.lift = this.motion.matches ? 1 : 0
    this.show(this.index)
    if (!this.motion.matches) {
      this.story = gsap.timeline().to(this, { lift: 1, duration: RISE_SECONDS, ease: riseEase, onUpdate: this.layoutTitle })
    }
  }

  private leave(): void {
    this.entered = false
    this.story?.kill()
    this.chartStory?.kill()
    this.stopHighlights()
    this.turnTween?.kill()
    if (this.motion.matches) {
      this.lift = 0
      gsap.set([...this.notes, this.chart], { autoAlpha: 0 })
      return
    }
    this.story = gsap.timeline()
      .to(this, { lift: 0, duration: SET_SECONDS, ease: setEase, onUpdate: this.layoutTitle }, 0)
      .to([...this.notes, this.chart], { autoAlpha: 0, duration: 0.2, ease: setEase }, 0)
  }

  private select(next: number, fromPointer = false): void {
    next = Math.max(0, Math.min(this.work.length - 1, next))
    const changed = next !== this.index
    const keepFocus = this.space.querySelector('.orbit-list')!.contains(document.activeElement)
    this.index = next
    this.buttons.forEach((button, i) => {
      button.tabIndex = i === next ? 0 : -1
      button.setAttribute('aria-current', `${i === next}`)
    })
    if (keepFocus && !fromPointer) this.buttons[next].focus({ preventScroll: true })
    this.spin(next)
    if (!changed) return
    sound.turn(next)
    this.status.textContent = `${next + 1} of ${this.work.length}: ${this.work[next].name}`
  }

  private step(direction: number): void {
    const next = this.index + direction
    if (next < 0 || next >= this.work.length) this.bump(direction)
    else this.select(next)
  }

  private forward(): void {
    if (this.index === this.work.length - 1) this.handlers.zoomOut()
    else this.step(1)
  }

  private spin(target: number): void {
    this.turnTween?.kill()
    const distance = Math.abs(target - this.position)
    if (this.motion.matches || distance < 0.001) {
      this.position = target
      this.layoutArc()
      return
    }
    this.turnTween = gsap.to(this, {
      position: target,
      duration: TURN_SECONDS * Math.min(1.7, Math.max(0.5, Math.sqrt(distance))),
      ease: 'orbit',
      onUpdate: this.layoutArc,
    })
  }

  /** At either end the planet leans toward the missing item and springs back. */
  private bump(direction: number): void {
    sound.play('edge')
    if (this.motion.matches) return
    this.turnTween?.kill()
    this.turnTween = gsap.timeline({ onUpdate: this.layoutArc })
      .to(this, { position: this.index + 0.1 * direction, duration: 0.16, ease: riseEase })
      .to(this, { position: this.index, duration: 0.5, ease: 'orbit' })
  }

  private drawChart(): void {
    const reveal = this.chart.querySelector<SVGPathElement>('.orbit-chart__reveal')!
    const stars = this.chart.querySelectorAll('.orbit-chart__star')
    const length = reveal.getTotalLength()
    const chart = this.chartStory = gsap.timeline({ delay: 0.2 })
    chart.set(this.chart, { autoAlpha: 1 }, 0)
    chart.fromTo(stars, { scale: 0, transformOrigin: '50% 50%' },
      { scale: 1, duration: 0.5, ease: 'orbit', stagger: 0.09 }, 0)
    chart.fromTo(reveal, { strokeDasharray: length, strokeDashoffset: length },
      { strokeDashoffset: 0, duration: 0.95, ease: riseEase }, 0)
    this.notes.forEach((note, i) => {
      const lean = note.dataset.side === 'left' ? 6 : -6
      const at = 0.1 + 0.09 * i
      chart.fromTo(note, { autoAlpha: 0, x: lean }, { autoAlpha: 1, x: 0, duration: 0.6, ease: riseEase }, at)
      if (note.dataset.note === 'summary') {
        chart.call(() => {
          if (this.motion.matches || document.hidden) return
          this.highlights.forEach(({ text, overlay }, index) => {
            this.highlightStops.push(revealDither(text, overlay, 17 + this.shown * 7 + index))
          })
        }, [], at)
      }
    })
  }

  private stopHighlights = (): void => {
    for (const stop of this.highlightStops) stop()
    this.highlightStops.length = 0
  }

  private wheel = (event: WheelEvent): void => {
    if (!this.interactive || event.defaultPrevented || event.ctrlKey) return
    const now = performance.now()
    const vertical = Math.abs(event.deltaY) >= Math.abs(event.deltaX)
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.height : 1
    const delta = (vertical ? event.deltaY : event.deltaX) * unit
    // One step per gesture: trackpad momentum keeps the wheel quiet until it fades out.
    if (now < this.wheelQuietUntil) {
      event.preventDefault()
      this.wheelQuietUntil = Math.max(this.wheelQuietUntil, now + 180)
      return
    }
    if (now - this.lastWheel > 240) this.wheelDelta = 0
    this.lastWheel = now
    event.preventDefault()
    this.wheelDelta += delta
    if (Math.abs(this.wheelDelta) < WHEEL_STEP) return
    if (vertical && this.wheelDelta > 0) this.forward()
    else if (vertical && this.index === 0) this.handlers.descend()
    else this.step(Math.sign(this.wheelDelta))
    this.wheelDelta = 0
    this.wheelQuietUntil = now + 520
  }

  private keydown = (event: KeyboardEvent): void => {
    if (!this.interactive || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    if ((event.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]')) return
    if (event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === 'ArrowUp' || event.key === 'PageUp') {
      event.preventDefault()
      if (event.repeat) return
      if (event.key === 'ArrowDown' || event.key === 'PageDown') this.forward()
      else if (this.index === 0) this.handlers.descend()
      else this.step(-1)
      return
    }
    if (event.key === 'ArrowRight') this.step(1)
    else if (event.key === 'ArrowLeft') this.step(-1)
    else if (event.key === 'Home') this.select(0)
    else if (event.key === 'End') this.select(this.work.length - 1)
    else return
    event.preventDefault()
  }

  private pointerDown = (event: PointerEvent): void => {
    this.dragged = false
    if (!this.interactive || !event.isPrimary || event.button !== 0) return
    if ((event.target as Element).closest('a, .scene-button')) return
    this.drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY, start: this.position,
      horizontal: null, lastPosition: this.position, lastTime: event.timeStamp, velocity: 0,
    }
  }

  private pointerMove = (event: PointerEvent): void => {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.id) return
    if (drag.horizontal === null) {
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y
      if (Math.hypot(dx, dy) < 8) return
      drag.horizontal = Math.abs(dx) > Math.abs(dy)
      if (!drag.horizontal) return
      this.dragged = true
      this.turnTween?.kill()
      drag.start = drag.lastPosition = this.position
      drag.x = event.clientX
      this.space.setPointerCapture(event.pointerId)
      this.space.classList.add('is-dragging')
    }
    if (!drag.horizontal) return
    const last = this.work.length - 1
    let position = drag.start - (event.clientX - drag.x) / (this.gap * this.width / 2)
    if (position < 0) position = -rubber(-position)
    else if (position > last) position = last + rubber(position - last)
    const dt = (event.timeStamp - drag.lastTime) / 1000
    if (dt > 0) drag.velocity = 0.7 * drag.velocity + 0.3 * (position - drag.lastPosition) / dt
    drag.lastPosition = position
    drag.lastTime = event.timeStamp
    this.position = position
    this.layoutArc()
  }

  private pointerUp = (event: PointerEvent): void => {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.id) return
    this.endDrag()
    if (drag.horizontal) {
      // A flick carries the planet a little further than where the finger let go; a pause does not.
      const flick = event.timeStamp - drag.lastTime < 90 ? drag.velocity * 0.16 : 0
      this.select(Math.round(this.position + Math.max(-1, Math.min(1, flick))), true)
      return
    }
    const dy = event.clientY - drag.y
    if (drag.horizontal === false && event.pointerType !== 'mouse' && Math.abs(dy) >= SWIPE) {
      this.dragged = true
      if (dy < 0) this.forward()
      else if (this.index > 0) this.step(-1)
      else this.handlers.descend()
    }
  }

  private pointerCancel = (event: PointerEvent): void => {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.id) return
    this.endDrag()
    if (drag.horizontal) this.select(Math.round(this.position), true)
  }

  private endDrag(): void {
    if (!this.drag) return
    if (this.space.hasPointerCapture(this.drag.id)) this.space.releasePointerCapture(this.drag.id)
    this.space.classList.remove('is-dragging')
    const horizontal = this.drag.horizontal
    this.drag = null
    if (horizontal && !this.interactive) this.select(Math.round(this.position), true)
  }

  private swallowClick = (event: MouseEvent): void => {
    if (!this.dragged) return
    this.dragged = false
    event.preventDefault()
    event.stopPropagation()
  }

  destroy(): void {
    this.story?.kill()
    this.chartStory?.kill()
    this.turnTween?.kill()
    this.stopHighlights()
    this.observer.disconnect()
    this.space.removeEventListener('click', this.swallowClick, true)
    this.space.removeEventListener('pointerdown', this.pointerDown)
    this.space.removeEventListener('pointermove', this.pointerMove)
    this.space.removeEventListener('pointerup', this.pointerUp)
    this.space.removeEventListener('pointercancel', this.pointerCancel)
    window.removeEventListener('wheel', this.wheel)
    window.removeEventListener('keydown', this.keydown)
    this.motion.removeEventListener('change', this.stopHighlights)
    document.removeEventListener('visibilitychange', this.stopHighlights)
  }
}
