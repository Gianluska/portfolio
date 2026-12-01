import { aboutReveal, smooth } from './SceneGeometry'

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
  private moveFocus = false
  private readonly ascend: HTMLButtonElement
  private readonly descend: HTMLButtonElement
  private readonly aboutLink: HTMLButtonElement
  private readonly backToOrbit: HTMLButtonElement
  private readonly aboutCopy: HTMLElement
  private readonly aboutPortrait: HTMLElement
  private readonly aboutOriginal: HTMLImageElement
  private readonly heroLines: NodeListOf<HTMLElement>
  private readonly glitch: Animation[] = []
  private meadowOpacity = 1
  private spaceOpacity = 0
  private aboutOpacity = 0
  private portraitReveal = 0
  private portraitColor = 0
  private touchOrigin: { id: number, x: number, y: number } | null = null
  private launchProgress = 0

  constructor(
    private readonly meadow: HTMLElement,
    private readonly space: HTMLElement,
    private readonly about: HTMLElement,
    private readonly onDestination: (inSpace: boolean) => void,
    private readonly onOverview: (zoomedOut: boolean) => void,
    private readonly onMeadowVisible: (visible: boolean) => void,
  ) {
    this.ascend = meadow.querySelector<HTMLButtonElement>('.scene-button')!
    this.descend = space.querySelector<HTMLButtonElement>('.back-to-meadow')!
    this.aboutLink = space.querySelector<HTMLButtonElement>('.to-about')!
    this.backToOrbit = about.querySelector<HTMLButtonElement>('.about-return')!
    this.aboutCopy = about.querySelector<HTMLElement>('.about-copy')!
    this.aboutPortrait = about.querySelector<HTMLElement>('.about-portrait')!
    this.aboutOriginal = this.aboutPortrait.querySelector<HTMLImageElement>('.about-portrait__original')!
    this.heroLines = meadow.querySelectorAll<HTMLElement>('.hero__line')
    this.ascend.addEventListener('click', this.goUp)
    this.descend.addEventListener('click', this.toMeadow)
    this.aboutLink.addEventListener('click', this.toAbout)
    this.backToOrbit.addEventListener('click', this.toOrbit)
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
    if (this.overviewPhase !== 'open') return
    this.overviewPhase = 'returning'
    this.touchOrigin = null
    this.moveFocus = true
    this.about.inert = true
    this.onOverview(false)
  }

  private overviewWheel = (event: WheelEvent): void => {
    if (this.overviewPhase === 'closed' || event.ctrlKey || this.about.scrollTop > 0) return
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.about.clientHeight : 1
    if (event.deltaY >= 0 || -event.deltaY < Math.abs(event.deltaX) || -event.deltaY * unit < 4) return
    event.preventDefault()
    this.toOrbit()
  }

  private overviewTouchStart = (event: TouchEvent): void => {
    this.touchOrigin = null
    if (this.overviewPhase !== 'open' || this.about.scrollTop > 0 || event.touches.length !== 1) return
    const touch = event.touches[0]
    this.touchOrigin = { id: touch.identifier, x: touch.clientX, y: touch.clientY }
  }

  private overviewTouchEnd = (event: TouchEvent): void => {
    const origin = this.touchOrigin
    if (!origin) return
    this.touchOrigin = null
    const touch = Array.from(event.changedTouches).find(({ identifier }) => identifier === origin.id)
    if (!touch || this.about.scrollTop > 0) return
    const dy = touch.clientY - origin.y
    if (dy >= 48 && dy > Math.abs(touch.clientX - origin.x)) this.toOrbit()
  }

  private overviewKey = (event: KeyboardEvent): void => {
    if (this.overviewPhase !== 'open' || event.defaultPrevented) return
    if (event.key !== 'Escape' && (event.key !== 'PageUp' || this.about.scrollTop > 0)) return
    event.preventDefault()
    this.toOrbit()
  }

  paint(altitude: number, settled: boolean, launch: number, overview: number): void {
    if (this.overviewPhase === 'returning' && settled && overview === 0) this.overviewPhase = 'closed'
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
    this.paintAbout(overview)
    const aboutActive = this.overviewPhase === 'open' && overview >= 0.9
    this.setInert(this.about, !aboutActive)
    this.about.toggleAttribute('data-pin-visible', this.overviewPhase === 'open' && overview >= 0.77)
    if (this.moveFocus && (settled || aboutActive)) {
      this.moveFocus = false
      const view = altitude === 0 ? this.meadow : aboutActive ? this.about : this.space
      view.focus({ preventScroll: true })
    }
  }

  private paintAbout(overview: number): void {
    const opacity = aboutReveal(overview)
    const portrait = smooth((overview - 0.37) / 0.55)
    const color = smooth((overview - 0.72) / 0.28)
    if (this.aboutOpacity !== opacity) {
      this.aboutOpacity = opacity
      this.about.style.opacity = `${opacity}`
      this.aboutCopy.style.transform = opacity === 1 ? '' : `translateY(${(1 - opacity) * 18}px)`
    }
    if (this.portraitReveal !== portrait) {
      this.portraitReveal = portrait
      this.aboutPortrait.style.opacity = portrait === 1 ? '' : `${portrait}`
      this.aboutPortrait.style.transform = portrait === 1 ? '' : `translateY(${(1 - portrait) * 30}px)`
    }
    if (this.portraitColor !== color) {
      this.portraitColor = color
      this.aboutOriginal.style.setProperty('--portrait-color', `${color}`)
    }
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
    window.removeEventListener('scroll', this.readScroll)
    window.removeEventListener('resize', this.readScroll)
    window.removeEventListener('wheel', this.overviewWheel)
    window.removeEventListener('touchstart', this.overviewTouchStart)
    window.removeEventListener('touchend', this.overviewTouchEnd)
    window.removeEventListener('keydown', this.overviewKey)
  }
}
