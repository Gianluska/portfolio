import { gsap } from './lib/ease'
import type { TextEffect } from 'tte.js'
import { env, wait } from './lib/env'
import { createIntroEffect, INTRO_HOLD_MS, waitForIntroFont } from './lib/intro'
import { FieldScene } from './components/FieldScene'
import { AsciiHero } from './components/AsciiHero'
import { SceneScroll } from './components/SceneScroll'
import { OrbitIndex } from './components/OrbitIndex'
import { SoundControls } from './components/SoundControls'
import type { HeatTitle } from './components/HeatTitle'
import { approvedIntroEffects } from './data/intro-effects'
import { work } from './data/work'

type Phase = 'boot' | 'animating' | 'reveal' | 'idle'

interface DirectorRefs {
  loader: HTMLElement
  loaderLogo: HTMLElement
  field: HTMLCanvasElement
  hero: HTMLElement
  meadow: HTMLElement
  space: HTMLElement
  about: HTMLElement
  contact: HTMLElement
  tiltButton: HTMLButtonElement
  soundButton: HTMLButtonElement
}

/** Runs the ASCII intro and connects page navigation to the scene. */
export class Director {
  private refs: DirectorRefs
  private destroyed = false
  private transition: gsap.core.Timeline | null = null
  private intro: TextEffect | null = null
  private field: FieldScene
  private hero: AsciiHero
  private navigation: SceneScroll
  private orbit: OrbitIndex
  private soundControls: SoundControls
  private heatTitle: HeatTitle | null = null
  private heatRequested = false

  constructor(refs: DirectorRefs) {
    this.refs = refs
    this.hero = new AsciiHero(refs.hero)
    this.soundControls = new SoundControls(refs.soundButton)
    this.field = new FieldScene(
      refs.field,
      () => { void this.hero.start() },
      (altitude, settled, launch, overview, contact, presence) => {
        this.navigation.paint(altitude, settled, launch, overview, contact, presence)
        this.orbit.paint(altitude, settled && overview === 0)
      },
      refs.about.querySelector<HTMLElement>('.earth-anchor')!,
      refs.space.querySelector<HTMLButtonElement>('.orbit-sun')!,
      refs.tiltButton,
      refs.about,
      refs.contact,
      (exhaust, time) => {
        if (!this.heatRequested && exhaust.thrust > 0) void this.loadHeatTitle()
        this.heatTitle?.paint(exhaust, time)
      },
    )
    this.navigation = new SceneScroll(
      refs.meadow,
      refs.space,
      refs.about,
      refs.contact,
      (inSpace) => this.field.setDestination(inSpace),
      // The orbit's work sets first; only then does the camera pull back to the globe.
      (zoomedOut) => {
        if (zoomedOut) return this.orbit.setAside(() => this.field.setOverview(true))
        this.orbit.bringBack()
        this.field.setOverview(false)
      },
      (visible) => this.hero.setActive(visible),
      (open) => {
        if (open && !matchMedia('(prefers-reduced-motion: reduce)').matches) void this.loadHeatTitle()
        this.field.setContact(open)
      },
    )
    this.orbit = new OrbitIndex(refs.space, work, {
      turn: (radians) => this.field.setOrbitTurn(radians),
      descend: () => this.navigation.toMeadow(),
      zoomOut: () => this.navigation.toAbout(),
    })
  }

  setContactSent(sent: boolean): void {
    this.field.setContactSent(sent)
  }

  private async loadHeatTitle(): Promise<void> {
    if (this.heatRequested) return
    this.heatRequested = true
    try {
      // This optional WebGL2 renderer must stay out of the intro and the reduced-motion path.
      const { HeatTitle } = await import('./components/HeatTitle')
      if (this.destroyed) return
      const heading = this.refs.contact.querySelector<HTMLElement>('.contact-title')!
      const heatTitle = await HeatTitle.create(heading)
      if (this.destroyed) heatTitle?.destroy()
      else this.heatTitle = heatTitle
    } catch {
      // The real heading stays visible if WebGL, the optional chunk, or the title font fails to load.
    }
  }

  private setPhase(phase: Phase): void {
    document.documentElement.dataset.phase = phase
  }

  async run(): Promise<void> {
    await waitForIntroFont()
    if (this.destroyed) return
    if (env.skipIntro) return this.showField()

    if (env.reducedMotion) {
      this.refs.loader.classList.add('is-on')
      await wait(1400)
    } else {
      const effect = approvedIntroEffects[Math.floor(Math.random() * approvedIntroEffects.length)]
      // Keep the animation plus the final hold within a 3 s cycle.
      const duration = 1000 + Math.floor(Math.random() * 1751)
      this.intro = createIntroEffect(this.refs.loaderLogo, effect, duration)
      this.setPhase('animating')
      this.refs.loader.classList.add('is-on')
      await this.intro.play()
      if (this.destroyed) return
      await wait(INTRO_HOLD_MS)
    }
    if (this.destroyed) return
    this.reveal()
  }

  private showField(): void {
    this.refs.loader.hidden = true
    this.soundControls.show()
    this.field.start(true)
    this.setPhase('idle')
  }

  private reveal(): void {
    if (env.reducedMotion) return this.showField()
    const { refs } = this
    this.setPhase('reveal')
    this.transition = gsap.timeline({ onComplete: () => this.setPhase('idle') })
      .to(refs.loader, { opacity: 0, duration: 0.32, ease: 'bloom' })
      .add(() => {
        refs.loader.hidden = true
        this.intro?.destroy()
        this.intro = null
        this.soundControls.show()
        this.field.start()
      })
  }

  destroy(): void {
    this.destroyed = true
    this.transition?.kill()
    this.intro?.destroy()
    this.orbit.destroy()
    this.navigation.destroy()
    this.field.destroy()
    this.heatTitle?.destroy()
    this.hero.destroy()
    this.soundControls.destroy()
  }
}
