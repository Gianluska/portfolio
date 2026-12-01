import { CONTACT_TITLE_START, smooth, span } from './SceneGeometry'
import { riseEase } from '../lib/ease'

/** Share of the zoom out at which the first text starts to rise; each next one follows STAGGER later. */
const TEXT_START = 0.4
const TEXT_STAGGER = 0.06
const TEXT_SPAN = 0.3
const TEXT_RISE = 28
/** The dithered portrait sweeps in from the right; the photo follows it the same way. */
const DITHER_WIPE = [0.48, 0.8] as const
const PHOTO_WIPE = [0.72, 1] as const
/** The dither wipe advances in steps of its own pixels, 256 across the image. */
const DITHER_COLUMNS = 256
/**
 * On to Contact, the About texts keep rising as they fade, in the order they came in; the photo
 * and then the dither are wiped on toward the left.
 */
const LEAVE_STAGGER = 0.028
const LEAVE_SPAN = 0.16
const PHOTO_LEAVE = [0.02, 0.17] as const
const DITHER_LEAVE = [0.08, 0.25] as const
/** The title rises once the rocket has climbed past it, then the form and the way back. */
const CONTACT_TEXT_STAGGER = 0.04
const CONTACT_TEXT_SPAN = 0.16
/** Wheel events closer together than this belong to one gesture, including its inertia. */
const WHEEL_GESTURE_GAP = 160

/** Slow to start and quick to finish: the rise played backward. */
const leaveEase = (p: number): number => 1 - riseEase(1 - p)

const ASCEND_AT = 0.65
const DESCEND_AT = 0.35

function stripMask(top: number, firstEnd: number, secondStart: number, secondEnd: number, thirdStart: number): string {
  return `polygon(0 ${top}%, 100% ${top}%, 100% ${firstEnd}%, 0 ${firstEnd}%,
    0 ${secondStart}%, 100% ${secondStart}%, 100% ${secondEnd}%, 0 ${secondEnd}%,
    0 ${thirdStart}%, 100% ${thirdStart}%, 100% 100%, 0 100%)`
}

// Identical polygon topology at every keyframe: the gaps open smoothly instead of blinking.
const LAUNCH_GLITCH: Keyframe[] = [
  { offset: 0, transform: 'translate(0, 0)', clipPath: stripMask(0, 32, 32, 65, 65), opacity: 1 },
  { offset: 0.21, transform: 'translate(-4px, 7px)', clipPath: stripMask(0, 30, 36, 63, 71), opacity: 1 },
  { offset: 0.42, transform: 'translate(5px, 17px)', clipPath: stripMask(8, 28, 40, 58, 77), opacity: 0.88 },
  { offset: 0.62, transform: 'translate(-3px, 28px)', clipPath: stripMask(24, 28, 45, 56, 84), opacity: 0.56 },
  { offset: 0.90, transform: 'translate(0, 42px)', clipPath: stripMask(28, 28, 53, 53, 100), opacity: 0 },
  { offset: 1, transform: 'translate(0, 42px)', clipPath: stripMask(28, 28, 53, 53, 100), opacity: 0 },
]

/** Native scroll supplies direction and intent, never the camera's playhead. */
export class SceneScroll {
  private inSpace = false
  private overviewPhase: 'closed' | 'open' | 'returning' = 'closed'
  private contactPhase: 'closed' | 'open' | 'returning' = 'closed'
  private moveFocus = false
  private readonly ascend: HTMLButtonElement
  private readonly descend: HTMLButtonElement
  private readonly aboutLink: HTMLButtonElement
  private readonly backToOrbit: HTMLButtonElement
  private readonly contactLink: HTMLButtonElement
  private readonly backToAbout: HTMLButtonElement
  /** Title, form and return button, in the order they rise. */
  private readonly contactTexts: HTMLElement[]
  private contactShown = false
  private contactReveals: number[] = []
  /** Whether the current wheel gesture began against the edge it pushes past. */
  private wheelGesture = { last: -Infinity, fromEdge: false, up: false }
  /** Return button, title and paragraphs, in the order they rise. */
  private readonly aboutTexts: HTMLElement[]
  private readonly aboutDither: HTMLImageElement
  private readonly portraitTrail: HTMLCanvasElement
  private readonly aboutOriginal: HTMLImageElement
  private readonly heroLines: NodeListOf<HTMLElement>
  private readonly glitch: Animation[] = []
  private meadowOpacity = 1
  private spaceOpacity = 0
  private aboutShown = false
  private textReveals: string[] = []
  private ditherClip = ''
  private photoClip = ''
  private overview = 0
  private touchOrigin: { id: number, x: number, y: number, view: HTMLElement, top: boolean, end: boolean } | null = null
  private launchProgress = 0

  constructor(
    private readonly meadow: HTMLElement,
    private readonly space: HTMLElement,
    private readonly about: HTMLElement,
    private readonly contact: HTMLElement,
    private readonly onDestination: (inSpace: boolean) => void,
    private readonly onOverview: (zoomedOut: boolean) => void,
    private readonly onMeadowVisible: (visible: boolean) => void,
    private readonly onContact: (open: boolean) => void,
  ) {
    this.ascend = meadow.querySelector<HTMLButtonElement>('.scene-button')!
    this.descend = space.querySelector<HTMLButtonElement>('.back-to-meadow')!
    this.aboutLink = space.querySelector<HTMLButtonElement>('.to-about')!
    this.backToOrbit = about.querySelector<HTMLButtonElement>('.about-return')!
    this.contactLink = about.querySelector<HTMLButtonElement>('.about-next')!
    this.backToAbout = contact.querySelector<HTMLButtonElement>('.contact-return')!
    this.aboutTexts = [this.backToOrbit, ...about.querySelector<HTMLElement>('.about-copy')!.children as HTMLCollectionOf<HTMLElement>,
      this.contactLink]
    this.contactTexts = [
      contact.querySelector<HTMLElement>('.contact-title')!,
      contact.querySelector<HTMLElement>('.contact-form')!,
      this.backToAbout,
    ]
    this.aboutDither = about.querySelector<HTMLImageElement>('.about-portrait__dither')!
    this.aboutOriginal = about.querySelector<HTMLImageElement>('.about-portrait__original')!
    this.portraitTrail = about.querySelector<HTMLCanvasElement>('.about-portrait__trail')!
    this.heroLines = meadow.querySelectorAll<HTMLElement>('.hero__line')
    this.ascend.addEventListener('click', this.goUp)
    this.descend.addEventListener('click', this.toMeadow)
    this.aboutLink.addEventListener('click', this.toAbout)
    this.backToOrbit.addEventListener('click', this.toOrbit)
    this.contactLink.addEventListener('click', this.toContact)
    this.backToAbout.addEventListener('click', this.toAboutFromContact)
    window.addEventListener('scroll', this.readScroll, { passive: true })
    window.addEventListener('resize', this.readScroll, { passive: true })
    window.addEventListener('wheel', this.overviewWheel, { passive: false })
    window.addEventListener('touchstart', this.overviewTouchStart, { passive: true })
    window.addEventListener('touchend', this.overviewTouchEnd, { passive: true })
    window.addEventListener('keydown', this.overviewKey)
    this.readScroll()
  }

  private scrollRange(): number {
    const root = document.documentElement
    return root.scrollHeight - root.clientHeight
  }

  private readScroll = (): void => {
    const range = this.scrollRange()
    if (range <= 0) return
    const position = window.scrollY / range
    if (this.overviewPhase !== 'closed') {
      if (position <= DESCEND_AT) {
        this.jump(range)
        this.toOrbit()
      }
      return
    }
    const destination = this.inSpace ? position > DESCEND_AT : position >= ASCEND_AT
    if (destination === this.inSpace) return
    this.inSpace = destination
    this.onDestination(destination)
  }

  private jump(top: number): void {
    this.moveFocus = true
    window.scrollTo({ top, behavior: 'instant' })
    this.readScroll()
  }

  private goUp = (): void => { this.jump(this.scrollRange()) }
  /** Returns to the meadow from anywhere in orbit, as the button does. */
  toMeadow = (): void => { this.jump(0) }

  toAbout = (): void => {
    if (!this.inSpace || this.overviewPhase !== 'closed') return
    this.overviewPhase = 'open'
    this.moveFocus = true
    this.about.scrollTop = 0
    this.space.inert = true
    this.onOverview(true)
  }

  private toOrbit = (): void => {
    if (this.overviewPhase !== 'open' || this.contactPhase !== 'closed') return
    this.touchOrigin = null
    this.moveFocus = true
    this.about.inert = true
    const pending = this.overview === 0
    this.overviewPhase = pending ? 'closed' : 'returning'
    this.onOverview(false)
    // Turned back while the work was still setting: the camera never left, so nothing will repaint.
    if (pending) {
      this.setInert(this.space, this.spaceOpacity === 0)
      this.space.focus({ preventScroll: true })
      this.moveFocus = false
    }
  }

  /** Moves on from About once its text is read to the end. */
  toContact = (): void => {
    if (this.overviewPhase !== 'open' || this.contactPhase !== 'closed' || this.about.inert) return
    this.contactPhase = 'open'
    this.touchOrigin = null
    this.moveFocus = true
    this.contact.scrollTop = 0
    this.about.inert = true
    this.onContact(true)
  }

  private toAboutFromContact = (): void => {
    if (this.contactPhase !== 'open') return
    this.touchOrigin = null
    this.moveFocus = true
    this.contact.inert = true
    this.contactPhase = 'returning'
    this.onContact(false)
  }

  /** The view that takes the overview's gestures: About, Contact, or none while either is moving. */
  private get readingView(): HTMLElement | null {
    if (this.overviewPhase !== 'open') return null
    return this.contactPhase === 'open' ? this.contact : this.contactPhase === 'closed' ? this.about : null
  }

  private atEnd(view: HTMLElement): boolean {
    return view.scrollTop + view.clientHeight >= view.scrollHeight - 2
  }

  private overviewWheel = (event: WheelEvent): void => {
    const view = this.readingView
    if (!view || event.ctrlKey) return
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.clientHeight : 1
    const up = event.deltaY < 0
    if (Math.abs(event.deltaY) < Math.abs(event.deltaX) || Math.abs(event.deltaY) * unit < 4) return
    if (up && event.target instanceof HTMLTextAreaElement && event.target.scrollTop > 0) return
    // Inertia that carries a scroll into the edge never turns the page; a new push against it does.
    const now = event.timeStamp
    if (now - this.wheelGesture.last > WHEEL_GESTURE_GAP || this.wheelGesture.up !== up) {
      this.wheelGesture.fromEdge = up ? view.scrollTop <= 0 : this.atEnd(view)
      this.wheelGesture.up = up
    }
    this.wheelGesture.last = now
    if (up && view.scrollTop <= 0) {
      if (view === this.about) {
        event.preventDefault()
        this.toOrbit()
      } else if (this.wheelGesture.fromEdge) {
        event.preventDefault()
        this.toAboutFromContact()
      }
    } else if (!up && view === this.about && this.wheelGesture.fromEdge && this.atEnd(view) && !view.inert) {
      event.preventDefault()
      this.toContact()
    }
  }

  private overviewTouchStart = (event: TouchEvent): void => {
    this.touchOrigin = null
    const view = this.readingView
    if (!view || event.touches.length !== 1) return
    const touch = event.touches[0]
    this.touchOrigin = {
      id: touch.identifier, x: touch.clientX, y: touch.clientY, view, top: view.scrollTop <= 0, end: this.atEnd(view),
    }
  }

  private overviewTouchEnd = (event: TouchEvent): void => {
    const origin = this.touchOrigin
    if (!origin) return
    this.touchOrigin = null
    const touch = Array.from(event.changedTouches).find(({ identifier }) => identifier === origin.id)
    if (!touch || origin.view !== this.readingView) return
    const dy = touch.clientY - origin.y
    if (Math.abs(dy) < 48 || Math.abs(dy) <= Math.abs(touch.clientX - origin.x)) return
    const { view } = origin
    if (dy > 0 && origin.top && view.scrollTop <= 0) {
      if (view === this.about) this.toOrbit()
      else this.toAboutFromContact()
    } else if (dy < 0 && view === this.about && origin.end && this.atEnd(view)) this.toContact()
  }

  private overviewKey = (event: KeyboardEvent): void => {
    const view = this.readingView
    if (!view || event.defaultPrevented) return
    // Keys typed into the form stay in the form.
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]')) return
    const back = event.key === 'Escape' || (event.key === 'PageUp' && view.scrollTop <= 0)
    const next = view === this.about && (event.key === 'PageDown' || event.key === 'ArrowDown') && this.atEnd(view)
    if (!back && !next) return
    event.preventDefault()
    if (next) this.toContact()
    else if (view === this.about) this.toOrbit()
    else this.toAboutFromContact()
  }

  paint(altitude: number, settled: boolean, launch: number, overview: number, contact: number): void {
    this.overview = overview
    if (this.overviewPhase === 'returning' && settled && overview === 0) this.overviewPhase = 'closed'
    if (this.contactPhase === 'returning' && settled && contact === 0) this.contactPhase = 'closed'
    const meadowOpacity = (1 - smooth((altitude - 0.025) / 0.23)) * (1 - smooth((launch - 0.48) / 0.48))
    const spaceOpacity = smooth((altitude - 0.72) / 0.24) * (1 - smooth((overview - 0.03) / 0.53))
    if (this.meadowOpacity !== meadowOpacity) {
      this.meadowOpacity = meadowOpacity
      this.meadow.style.opacity = `${meadowOpacity}`
    }
    const meadowActive = meadowOpacity > 0 && launch === 0
    if (this.setInert(this.meadow, !meadowActive)) this.onMeadowVisible(meadowActive)
    this.paintGlitch(launch)
    if (this.spaceOpacity !== spaceOpacity) {
      this.spaceOpacity = spaceOpacity
      this.space.style.opacity = `${spaceOpacity}`
    }
    this.setInert(this.space, spaceOpacity === 0 || this.overviewPhase !== 'closed')
    this.paintAbout(overview, contact)
    this.paintContact(contact)
    const aboutActive = this.overviewPhase === 'open' && overview >= 0.9 && this.contactPhase === 'closed'
    const contactActive = this.contactPhase === 'open' && contact >= 0.9
    this.setInert(this.about, !aboutActive)
    this.setInert(this.contact, !contactActive)
    this.about.toggleAttribute('data-pin-visible', aboutActive && overview >= 0.77 && contact === 0)
    if (this.moveFocus && (settled || aboutActive || contactActive)) {
      this.moveFocus = false
      const view = altitude === 0 ? this.meadow : contactActive ? this.contact : aboutActive ? this.about : this.space
      view.focus({ preventScroll: true })
    }
  }

  /**
   * Tied to the zoom's progress, so the return plays it backward: the texts rise one after another
   * and the portrait is revealed from right to left, first in dither, then as the photo.
   */
  private paintAbout(overview: number, contact: number): void {
    const shown = overview > 0
    if (shown !== this.aboutShown) {
      this.aboutShown = shown
      this.about.style.opacity = shown ? '1' : '0'
    }
    this.aboutTexts.forEach((text, i) => {
      const reveal = riseEase(span(overview, [TEXT_START + i * TEXT_STAGGER, TEXT_START + i * TEXT_STAGGER + TEXT_SPAN]))
      const leave = leaveEase(span(contact, [i * LEAVE_STAGGER, i * LEAVE_STAGGER + LEAVE_SPAN]))
      const key = `${reveal} ${leave}`
      if (this.textReveals[i] === key) return
      this.textReveals[i] = key
      const settled = reveal === 1 && leave === 0
      text.style.opacity = settled ? '' : `${reveal * (1 - leave)}`
      text.style.transform = settled ? '' : `translateY(${((1 - reveal) - leave) * TEXT_RISE}px)`
    })
    const dither = Math.round(smooth(span(overview, DITHER_WIPE)) * DITHER_COLUMNS) / DITHER_COLUMNS
    const ditherGone = Math.round(smooth(span(contact, DITHER_LEAVE)) * DITHER_COLUMNS) / DITHER_COLUMNS
    const ditherClip = wipe(dither, ditherGone)
    if (this.ditherClip !== ditherClip) {
      this.ditherClip = ditherClip
      this.aboutDither.style.clipPath = ditherClip
      this.portraitTrail.style.clipPath = ditherClip
    }
    const photoClip = wipe(smooth(span(overview, PHOTO_WIPE)), smooth(span(contact, PHOTO_LEAVE)))
    if (this.photoClip !== photoClip) {
      this.photoClip = photoClip
      this.aboutOriginal.style.clipPath = photoClip
    }
  }

  /** The Contact texts rise as the About ones did, once the rocket has passed; the return plays it backward. */
  private paintContact(contact: number): void {
    const shown = contact > 0
    if (shown !== this.contactShown) {
      this.contactShown = shown
      this.contact.style.opacity = shown ? '1' : '0'
    }
    this.contactTexts.forEach((text, i) => {
      const from = CONTACT_TITLE_START + i * CONTACT_TEXT_STAGGER
      const reveal = riseEase(span(contact, [from, from + CONTACT_TEXT_SPAN]))
      if (this.contactReveals[i] === reveal) return
      this.contactReveals[i] = reveal
      text.style.opacity = reveal === 1 ? '' : `${reveal}`
      text.style.transform = reveal === 1 ? '' : `translateY(${(1 - reveal) * TEXT_RISE}px)`
    })
  }

  private paintGlitch(progress: number): void {
    if (progress === this.launchProgress) return
    this.launchProgress = progress
    if (progress === 0) {
      for (const animation of this.glitch) animation.cancel()
      this.glitch.length = 0
      return
    }

    // The Canvas clock scrubs this effect so an interrupted launch restores the same text.
    if (!this.glitch.length) {
      for (const line of this.heroLines) {
        const animation = line.animate(LAUNCH_GLITCH, { duration: 1000, fill: 'both' })
        animation.pause()
        this.glitch.push(animation)
      }
    }
    for (let i = 0; i < this.glitch.length; i++) {
      this.glitch[i].currentTime = Math.max(0, progress - 0.04 * i) * 1000
    }
  }

  private setInert(view: HTMLElement, inert: boolean): boolean {
    if (view.inert === inert) return false
    if (inert && view.contains(document.activeElement)) this.moveFocus = true
    view.inert = inert
    return true
  }

  destroy(): void {
    this.paintGlitch(0)
    this.ascend.removeEventListener('click', this.goUp)
    this.descend.removeEventListener('click', this.toMeadow)
    this.aboutLink.removeEventListener('click', this.toAbout)
    this.backToOrbit.removeEventListener('click', this.toOrbit)
    this.contactLink.removeEventListener('click', this.toContact)
    this.backToAbout.removeEventListener('click', this.toAboutFromContact)
    window.removeEventListener('scroll', this.readScroll)
    window.removeEventListener('resize', this.readScroll)
    window.removeEventListener('wheel', this.overviewWheel)
    window.removeEventListener('touchstart', this.overviewTouchStart)
    window.removeEventListener('touchend', this.overviewTouchEnd)
    window.removeEventListener('keydown', this.overviewKey)
  }
}

/** Revealed from the right edge by `reveal`, then hidden from the right edge by `gone`. */
function wipe(reveal: number, gone: number): string {
  if (reveal === 1 && gone === 0) return ''
  return `inset(0 ${gone * 100}% 0 ${(1 - reveal) * 100}%)`
}
