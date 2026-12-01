import { gsap } from './lib/ease'
import { createTextEffect, effectNames, type TextEffect } from 'tte.js'
import { env, wait } from './lib/env'
import { FieldScene } from './components/FieldScene'
import { AsciiHero } from './components/AsciiHero'
import { SceneScroll } from './components/SceneScroll'
import { OrbitIndex } from './components/OrbitIndex'
import { PortraitTrail } from './components/PortraitTrail'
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
  tiltButton: HTMLButtonElement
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
  private portrait: PortraitTrail

  constructor(refs: DirectorRefs) {
    this.refs = refs
    this.hero = new AsciiHero(refs.hero)
    this.field = new FieldScene(
      refs.field,
      () => { void this.hero.start() },
      (altitude, settled, launch, overview) => {
        this.navigation.paint(altitude, settled, launch, overview)
        this.orbit.paint(altitude, settled && overview === 0)
      },
      refs.about.querySelector<HTMLElement>('.earth-anchor')!,
      refs.tiltButton,
      refs.about,
    )
    this.navigation = new SceneScroll(
      refs.meadow,
      refs.space,
      refs.about,
      (inSpace) => this.field.setDestination(inSpace),
      // The orbit's work sets first; only then does the camera pull back to the globe.
      (zoomedOut) => {
        if (zoomedOut) return this.orbit.setAside(() => this.field.setOverview(true))
        this.orbit.bringBack()
        this.field.setOverview(false)
      },
      (visible) => this.hero.setActive(visible),
    )
    this.orbit = new OrbitIndex(refs.space, work, {
      turn: (radians) => this.field.setOrbitTurn(radians),
      descend: () => this.navigation.toMeadow(),
      zoomOut: () => this.navigation.toAbout(),
    })
    this.portrait = new PortraitTrail(refs.about.querySelector<HTMLElement>('.about-portrait__media')!)
  }

  private setPhase(phase: Phase): void {
    document.documentElement.dataset.phase = phase
  }

  async run(): Promise<void> {
    await Promise.race([document.fonts.load('400 16px "Geist Mono"'), wait(900)])
    if (this.destroyed) return
    if (env.skipIntro) return this.showField()

    if (env.reducedMotion) {
      this.refs.loader.classList.add('is-on')
      await wait(1400)
    } else {
      const effects = effectNames()
      this.intro = createTextEffect(this.refs.loaderLogo, {
        effect: effects[Math.floor(Math.random() * effects.length)],
        // Keep the animation plus the final 250 ms hold within a 3 s cycle.
        duration: 1000 + Math.floor(Math.random() * 1751),
        colors: ['#a3a3a3', '#ffffff'],
        fontScale: 1 / 1.1,
        fps: 60,
        loop: false,
        autoplay: false,
        respectReducedMotion: true,
      })
      this.setPhase('animating')
      this.refs.loader.classList.add('is-on')
      await this.intro.play()
      if (this.destroyed) return
      await wait(250)
    }
    if (this.destroyed) return
    this.reveal()
  }

  private showField(): void {
    this.refs.loader.hidden = true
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
        this.field.start()
      })
  }

  destroy(): void {
    this.destroyed = true
    this.transition?.kill()
    this.intro?.destroy()
    this.orbit.destroy()
    this.portrait.destroy()
    this.navigation.destroy()
    this.field.destroy()
    this.hero.destroy()
  }
}
