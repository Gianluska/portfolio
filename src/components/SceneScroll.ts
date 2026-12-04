import { CONTACT_TITLE_START, smooth, span } from './SceneGeometry'
import { AboutBeam, AboutSatellite } from './AboutSatellite'
import { AboutSignal } from './AboutSignal'
import { AboutTracker } from './AboutTracker'
import { AboutDecode, AboutTelemetry } from './AboutReadout'
import { overviewCameraEase, riseEase } from '../lib/ease'
import { sound } from '../lib/sound'

/** The satellite arrives, powers its emitter, then scans in the About content. */
const SATELLITE_ARRIVE = [0.02, 0.48] as const
const BEAM_START = [SATELLITE_ARRIVE[1], 0.57] as const
const HOLOGRAM_REVEAL = [0.60, 0.96] as const
const TEXT_RISE = 28
/** The title rises once the rocket has climbed past it, then the form and the way back. */
const CONTACT_TEXT_STAGGER = 0.04
const CONTACT_TEXT_SPAN = 0.16
/** Wheel events closer together than this belong to one gesture, including its inertia. */
const WHEEL_GESTURE_GAP = 160

const WHEEL_STEP = 24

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

/** Navigation gestures choose the scene; they never move the document or scrub the camera. */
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
  /** Track one wheel gesture across scenes; its momentum must not advance twice. */
  private wheelGesture = { last: -Infinity, delta: 0, fromEdge: false, up: false }
  private readonly satellite: HTMLCanvasElement
  private readonly satelliteModel: AboutSatellite
  private readonly beam: AboutBeam
  private readonly projection: HTMLElement
  private readonly signal: AboutSignal
  private readonly tracker: AboutTracker
  private readonly decode: AboutDecode
  private readonly telemetry: AboutTelemetry
  private readonly projectorVisibility = new IntersectionObserver(([entry]) => {
    entry.target.toggleAttribute('data-on-screen', entry.isIntersecting)
  })
  private readonly scanLine: HTMLElement
  private readonly portraitColor: HTMLImageElement
  private readonly heroLines: NodeListOf<HTMLElement>
  private readonly glitch: Animation[] = []
  private meadowOpacity = 1
  private spaceOpacity = 0
  private aboutShown = false
  private paintedOverview = -1
  private paintedPresence = -1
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
    this.satellite = about.querySelector<HTMLCanvasElement>('.about-satellite')!
    this.satelliteModel = new AboutSatellite(this.satellite)
    const hologram = about.querySelector<HTMLElement>('.about-hologram')!
    const beam = about.querySelector<HTMLCanvasElement>('.about-beam')!
    this.projection = hologram.querySelector<HTMLElement>('.about-projection-content')!
    this.portraitColor = hologram.querySelector<HTMLImageElement>('.about-portrait__original')!
    this.tracker = new AboutTracker(hologram, beam, this.portraitColor)
    this.beam = new AboutBeam(beam, this.satellite, this.satelliteModel, this.tracker)
    this.signal = new AboutSignal(hologram.querySelector<HTMLCanvasElement>('.about-signal')!, hologram, this.portraitColor, this.tracker)
    this.decode = new AboutDecode(this.projection)
    this.telemetry = new AboutTelemetry(hologram)
    this.tracker.onTracking = (tracking) => this.telemetry.track(tracking)
    this.projectorVisibility.observe(this.satellite.parentElement!)
    document.addEventListener('visibilitychange', this.syncSignalVisibility)
    this.syncSignalVisibility()
    this.scanLine = about.querySelector<HTMLElement>('.about-scan')!
    this.contactTexts = [
      contact.querySelector<HTMLElement>('.contact-title')!,
      contact.querySelector<HTMLElement>('.contact-form')!,
      this.backToAbout,
    ]
    this.heroLines = meadow.querySelectorAll<HTMLElement>('.hero__line')
    this.ascend.addEventListener('click', this.goUp)
    this.descend.addEventListener('click', this.toMeadow)
    this.aboutLink.addEventListener('click', this.toAbout)
    this.backToOrbit.addEventListener('click', this.toOrbit)
    this.contactLink.addEventListener('click', this.toContact)
    this.backToAbout.addEventListener('click', this.toAboutFromContact)
    window.addEventListener('wheel', this.sceneWheel, { passive: false })
    window.addEventListener('touchstart', this.sceneTouchStart, { passive: true })
    window.addEventListener('touchend', this.sceneTouchEnd, { passive: true })
    window.addEventListener('keydown', this.sceneKey)
  }

  private setDestination(inSpace: boolean): void {
    if (inSpace === this.inSpace) return
    this.inSpace = inSpace
    this.moveFocus = true
    sound.play(inSpace ? 'forward' : 'back')
    this.onDestination(inSpace)
  }

  private goUp = (): void => { this.setDestination(true) }
  /** Returns to the meadow from anywhere in orbit, as the button does. */
  toMeadow = (): void => { this.setDestination(false) }

  toAbout = (): void => {
    if (!this.inSpace || this.overviewPhase !== 'closed') return
    this.overviewPhase = 'open'
    this.moveFocus = true
    this.about.scrollTop = 0
    this.space.inert = true
    sound.play('forward')
    this.onOverview(true)
  }

  private toOrbit = (): void => {
    if (this.overviewPhase !== 'open' || this.contactPhase !== 'closed') return
    this.touchOrigin = null
    this.moveFocus = true
    this.about.inert = true
    const pending = this.overview === 0
    this.overviewPhase = pending ? 'closed' : 'returning'
    sound.play('back')
    this.onOverview(false)
    // Turned back while the work was still setting: the camera never left, so nothing will repaint.
    if (pending) {
      this.setInert(this.space, this.spaceOpacity === 0)
      this.space.focus({ preventScroll: true })
      this.moveFocus = false
    }
  }

  /** Moves on from the About scene. */
  toContact = (): void => {
    if (this.overviewPhase !== 'open' || this.contactPhase !== 'closed' || this.about.inert) return
    this.contactPhase = 'open'
    this.touchOrigin = null
    this.moveFocus = true
    this.contact.scrollTop = 0
    this.about.inert = true
    sound.play('forward')
    this.onContact(true)
  }

  private toAboutFromContact = (): void => {
    if (this.contactPhase !== 'open') return
    this.touchOrigin = null
    this.moveFocus = true
    this.contact.inert = true
    this.contactPhase = 'returning'
    sound.play('back')
    this.onContact(false)
  }

  /** Orbit owns its carousel gestures; between scenes only the meadow flight can reverse. */
  private get gestureView(): HTMLElement | null {
    if (this.overviewPhase === 'closed' && !this.space.classList.contains('is-orbiting')) return this.meadow
    if (this.overviewPhase !== 'open') return null
    return this.contactPhase === 'open' && !this.contact.inert ? this.contact
      : this.contactPhase === 'closed' && !this.about.inert ? this.about : null
  }

  private atEnd(view: HTMLElement): boolean {
    return view.scrollTop + view.clientHeight >= view.scrollHeight - 2
  }

  private sceneWheel = (event: WheelEvent): void => {
    if (event.defaultPrevented || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
    const view = this.gestureView
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1
    const up = event.deltaY < 0
    const delta = Math.abs(event.deltaY) * unit
    if (event.target instanceof HTMLTextAreaElement && (up ? event.target.scrollTop > 0 : !this.atEnd(event.target))) return
    const gesture = this.wheelGesture
    if (event.timeStamp - gesture.last > WHEEL_GESTURE_GAP || gesture.up !== up) {
      gesture.fromEdge = !!view && (view === this.meadow || (up ? view.scrollTop <= 0 : this.atEnd(view)))
      gesture.up = up
      gesture.delta = 0
    }
    gesture.last = event.timeStamp
    if (!view || !gesture.fromEdge) return
    gesture.delta += delta
    if (gesture.delta < WHEEL_STEP) return
    gesture.fromEdge = false
    event.preventDefault()
    this.turnPage(view, up)
  }

  private sceneTouchStart = (event: TouchEvent): void => {
    this.touchOrigin = null
    const view = this.gestureView
    if (!view || event.touches.length !== 1 || event.target instanceof HTMLTextAreaElement) return
    const touch = event.touches[0]
    this.touchOrigin = {
      id: touch.identifier, x: touch.clientX, y: touch.clientY, view, top: view.scrollTop <= 0, end: this.atEnd(view),
    }
  }

  private sceneTouchEnd = (event: TouchEvent): void => {
    const origin = this.touchOrigin
    if (!origin) return
    this.touchOrigin = null
    const touch = Array.from(event.changedTouches).find(({ identifier }) => identifier === origin.id)
    if (!touch || origin.view !== this.gestureView) return
    const dy = touch.clientY - origin.y
    if (Math.abs(dy) < 48 || Math.abs(dy) <= Math.abs(touch.clientX - origin.x)) return
    const { view } = origin
    const up = dy > 0
    if (up ? origin.top && view.scrollTop <= 0 : origin.end && this.atEnd(view)) this.turnPage(view, up)
  }

  private sceneKey = (event: KeyboardEvent): void => {
    const view = this.gestureView
    if (!view || event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]')) return
    const up = (event.key === 'Escape' && view !== this.meadow)
      || ((event.key === 'PageUp' || event.key === 'ArrowUp') && view.scrollTop <= 0)
    const down = (event.key === 'PageDown' || event.key === 'ArrowDown') && view !== this.contact && this.atEnd(view)
    if (!up && !down) return
    event.preventDefault()
    this.turnPage(view, up)
  }

  private turnPage(view: HTMLElement, up: boolean): void {
    if (view === this.meadow) this.setDestination(!up)
    else if (view === this.about) {
      if (up) this.toOrbit()
      else this.toContact()
    } else if (up) this.toAboutFromContact()
  }

  /** `presence` plays the About arrival on one clock, whether the globe comes back from orbit or from Contact. */
  paint(altitude: number, settled: boolean, launch: number, overview: number, contact: number, presence: number): void {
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
    this.paintAbout(overview, presence)
    this.paintContact(contact)
    const aboutActive = this.overviewPhase === 'open' && presence >= HOLOGRAM_REVEAL[1] && this.contactPhase === 'closed'
    const contactActive = this.contactPhase === 'open' && contact >= 0.9
    this.setInert(this.about, !aboutActive)
    this.setInert(this.contact, !contactActive)
    this.about.toggleAttribute('data-pin-visible', aboutActive && contact === 0)
    if (this.moveFocus && (settled || aboutActive || contactActive)) {
      this.moveFocus = false
      const view = altitude === 0 ? this.meadow : contactActive ? this.contact : aboutActive ? this.about : this.space
      view.focus({ preventScroll: true })
    }
  }

  /** Tied to the globe's clock; reversing the trip rewinds the same projection. */
  private paintAbout(overview: number, presence: number): void {
    if (overview === this.paintedOverview && presence === this.paintedPresence) return
    this.paintedOverview = overview
    this.paintedPresence = presence
    const shown = overview > 0
    if (shown !== this.aboutShown) {
      this.aboutShown = shown
      this.about.style.opacity = shown ? '1' : '0'
    }
    // Keep the flight and the idle drift continuous; inert only gates the About controls.
    this.about.toggleAttribute('data-satellite-active', presence > 0)

    const drift = 1 - overviewCameraEase(span(presence, SATELLITE_ARRIVE))
    this.satellite.style.transform = drift
      ? `translate(${-102 * drift}vw, ${-14 * drift}dvh) rotate(${-12 * drift}deg) scale(${1 - 0.27 * drift})`
      : ''

    const light = smooth(span(presence, BEAM_START))
    if (shown) this.satelliteModel.draw(drift, light)
    this.beam.draw(light)

    const scan = span(presence, HOLOGRAM_REVEAL)
    this.projection.style.clipPath = scan === 1 ? '' : `inset(0 0 ${(1 - scan) * 100}%)`
    this.signal.paint(scan, light)
    this.tracker.setLive(light > 0, scan === 1)
    this.decode.paint(scan)
    this.telemetry.paint(light, scan)
    // Without the dot pass, the color photo fades in over its dither once the scan has passed it.
    this.portraitColor.toggleAttribute('data-resolved', scan >= 0.86)
    this.scanLine.toggleAttribute('hidden', scan === 0 || scan === 1)
    this.scanLine.style.transform = `translateY(calc(${scan * 100}% - 2px))`

    this.backToOrbit.style.opacity = `${smooth(span(presence, [0.28, 0.52]))}`
    this.contactLink.style.opacity = `${smooth(span(scan, [0.8, 1]))}`
  }

  private syncSignalVisibility = (): void => {
    this.about.toggleAttribute('data-signal-paused', document.hidden)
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
    this.projectorVisibility.disconnect()
    this.signal.destroy()
    this.tracker.destroy()
    this.decode.destroy()
    this.telemetry.destroy()
    this.beam.destroy()
    document.removeEventListener('visibilitychange', this.syncSignalVisibility)
    this.ascend.removeEventListener('click', this.goUp)
    this.descend.removeEventListener('click', this.toMeadow)
    this.aboutLink.removeEventListener('click', this.toAbout)
    this.backToOrbit.removeEventListener('click', this.toOrbit)
    this.contactLink.removeEventListener('click', this.toContact)
    this.backToAbout.removeEventListener('click', this.toAboutFromContact)
    window.removeEventListener('wheel', this.sceneWheel)
    window.removeEventListener('touchstart', this.sceneTouchStart)
    window.removeEventListener('touchend', this.sceneTouchEnd)
    window.removeEventListener('keydown', this.sceneKey)
  }
}

