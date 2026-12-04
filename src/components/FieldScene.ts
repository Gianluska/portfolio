import { DawnLandscape } from './DawnLandscape'
import { CanvasPalette } from './CanvasPalette'
import { WindMeadow } from './WindMeadow'
import { EarthGlobe } from './EarthGlobe'
import { TiltInput } from './TiltInput'
import { ReadingClearing } from './ReadingClearing'
import { ContactRocket, type Exhaust } from './ContactRocket'
import { aboutReveal, cameraTravel, CONTACT_GLOBE, CONTACT_TITLE_START, HORIZON, PARALLAX_GAIN, smooth, span, SUN_AT_REST, sunRadius, sunX } from './SceneGeometry'
import { flightEase, overviewRotationEase } from '../lib/ease'
import { sound } from '../lib/sound'

const SUNRISE = 3.04
const FRAME_TIME = 1000 / 60
const ORBIT_FRAME_TIME = 1000 / 30
const STEER_CENTER_GAIN = 0.5 / PARALLAX_GAIN
const ASCENT_SECONDS = 3.5
const DESCENT_SECONDS = 2.4
const TO_ABOUT_SECONDS = 3.6
const TO_ORBIT_SECONDS = 1.9
const TO_CONTACT_SECONDS = 4.6
const TO_ABOUT_SECONDS_FROM_CONTACT = 2.6
const ROTATION_CUE = 0.04
const MAX_EARTH_TURN = Math.PI / 90
const GROUND_TRAVEL = 2.65
const SOLAR_PULSE_SECONDS = 1.8
/** Share of the launch after which the camera lifts off, while the wave and the title glitch play on. */
const LIFTOFF_AT = 0.5
const LAUNCH_RECOVERY_SECONDS = 0.58

const solarGlowAt = (cue: number): number => smooth((cue - 0.04) / 0.40) * (1 - smooth((cue - 0.44) / 0.49))

type FieldState = 'waiting' | 'sunrise' | 'daylight' | 'still' | 'launch' | 'flight' | 'space' | 'about' | 'contact'

/** One clock for the sunrise, wind and camera travel. */
export class FieldScene {
  private readonly palette: CanvasPalette
  private readonly globe: EarthGlobe
  private readonly sky: DawnLandscape
  private readonly tilt: TiltInput
  private readonly meadow = new WindMeadow()
  private readonly clearing: ReadingClearing
  private readonly rocket: ContactRocket
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly observer = new ResizeObserver(() => this.resize())
  private width = 0
  private height = 0
  private scale = 0
  private dynamicBottom = 0
  private sceneryPainted = false
  private started = false
  private destroyed = false
  private heroStarted = false
  private state: FieldState = 'waiting'
  private clock = 0
  private frameId = 0
  private previousFrame: number | null = null
  private nextPaint = 0
  private stillFrame = 0
  private camera = 0
  private mousePosition: number | null = null
  private earthSteer = 0
  private destination = 0
  private altitude = 0
  private paintedAltitude = -1
  private paintedSettled = false
  private paintedLaunch = 0
  private overview = 0
  private overviewTarget = 0
  private overviewOrigin = 0
  private overviewRotation = 0
  private rotationOrigin = 0
  private paintedOverview = -1
  private launchArmed = false
  private launchProgress = 0
  private launchGlow = 0
  private orbitPulseStart: number | null = null
  private flightOrigin = 0
  private flightTime = 0
  private flightDuration = 0
  private flightVelocity = 0
  private carryVelocity = 0
  private orbitTurn = 0
  private paintedTurn = 0
  private contact = 0
  private contactTarget = 0
  private contactOrigin = 0
  private contactRotation = 0
  private contactRotationOrigin = 0
  private paintedContact = -1
  /** How far the About transmission stands beside Contact: it powers down on the way out and replays its arrival on the way back. */
  private transmission = 1
  private paintedPresence = -1

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onHeroReady: () => void,
    private readonly onView: (altitude: number, settled: boolean, launch: number, overview: number, contact: number, presence: number) => void,
    globeAnchor: HTMLElement,
    private readonly sunButton: HTMLButtonElement,
    tiltButton: HTMLButtonElement,
    readingView: HTMLElement,
    private readonly contactView: HTMLElement,
    private readonly onContactFrame: (exhaust: Exhaust, time: number) => void,
  ) {
    this.palette = new CanvasPalette(canvas)
    const contactGround = contactView.querySelector<HTMLElement>('.contact-earth-anchor')!
    this.globe = new EarthGlobe(globeAnchor, contactGround, () => {
      if (this.started && this.altitude === 1 && this.motion.matches) this.draw()
    })
    this.rocket = new ContactRocket(contactView.querySelector<HTMLElement>('.contact-rocket')!)
    this.sky = new DawnLandscape(this.globe, this.rocket)
    this.tilt = new TiltInput(tiltButton)
    this.clearing = new ReadingClearing(readingView, this.readingMoved)
    this.sunButton.addEventListener('click', this.pulseSun)
    // The rocket hovers over the title, so it follows the Contact text when that scrolls.
    contactView.addEventListener('scroll', this.contactMoved, { passive: true })
    this.motion.addEventListener('change', this.motionChange)
    document.addEventListener('visibilitychange', this.visibilityChange)
    window.addEventListener('pointermove', this.pointerMove, { passive: true })
    window.addEventListener('blur', this.clearMouse)
    document.documentElement.addEventListener('pointerleave', this.pointerLeave)
  }

  start(immediate = false): void {
    if (this.started || this.destroyed) return
    this.started = true
    if (immediate || this.motion.matches) this.clock = SUNRISE
    if (this.motion.matches) this.skipFlight()
    this.resize()
    this.observer.observe(this.canvas)
    this.syncTilt()
    this.resume()
  }

  setDestination(inSpace: boolean): void {
    const destination = inSpace ? 1 : 0
    if (destination === this.destination) return
    this.launchArmed = inSpace && this.altitude === 0 && this.flightTime >= this.flightDuration
    this.destination = destination
    this.orbitPulseStart = null
    this.flightOrigin = this.altitude
    this.carryVelocity = this.flightVelocity
    this.flightTime = 0
    const travelTime = inSpace ? ASCENT_SECONDS : DESCENT_SECONDS
    this.flightDuration = Math.max(0.3, Math.abs(destination - this.altitude) * travelTime)
    this.nextPaint = 0
    if (this.motion.matches) this.skipFlight()
    else if (this.altitude === destination && this.flightVelocity === 0) this.finishFlight()
    if (!this.started) return
    if (this.motion.matches) this.draw()
    else this.resume()
  }

  setOverview(zoomedOut: boolean): void {
    if (this.overviewTarget === +zoomedOut) return
    this.overviewOrigin = this.overview
    this.rotationOrigin = this.overviewRotation
    this.overviewTarget = +zoomedOut
    this.orbitPulseStart = null
    this.paintedOverview = -1
    this.nextPaint = 0
    if (this.motion.matches) {
      this.overviewRotation = this.overview = this.overviewTarget
      this.draw()
    } else this.resume()
  }

  /** Moves on from About: the globe sinks below the frame and the rocket climbs above the form. */
  setContact(open: boolean): void {
    if (this.contactTarget === +open) return
    this.contactOrigin = this.contact
    this.contactRotationOrigin = this.contactRotation
    this.contactTarget = +open
    this.paintedContact = -1
    this.nextPaint = 0
    if (this.motion.matches) {
      this.contactRotation = this.contact = this.contactTarget
      this.transmission = 1 - this.contactTarget
      this.draw()
    } else this.resume()
  }

  /** A confirmed message sends the rocket off; a fresh draft queues the next ascent. */
  setContactSent(sent: boolean): void {
    this.rocket.setSent(sent)
    if (this.contact === 0) return
    if (this.motion.matches) this.draw()
    else this.nextPaint = 0
  }

  /** Radians the planet has turned to bring the selected orbit item under the sun. */
  setOrbitTurn(turn: number): void {
    if (turn === this.orbitTurn) return
    this.orbitTurn = turn
    if (!this.started) return
    if (this.motion.matches) this.draw()
    else this.resume()
  }

  private pulseSun = (): void => {
    // Let the wave finish instead of snapping it back on rapid clicks.
    if (this.motion.matches || this.orbitPulseStart !== null) return
    this.orbitPulseStart = this.clock
    this.nextPaint = 0
    sound.play('glow')
  }

  private finishFlight(): void {
    this.altitude = this.destination
    this.flightTime = this.flightDuration
    this.flightVelocity = 0
  }

  private skipFlight(): void {
    this.launchArmed = false
    this.launchProgress = this.launchGlow = 0
    this.orbitPulseStart = null
    this.finishFlight()
  }

  private advanceLaunch(dt: number): number {
    if (this.launchArmed) {
      const remaining = Math.max(0, (LIFTOFF_AT - this.launchProgress) * SOLAR_PULSE_SECONDS)
      this.launchProgress += Math.min(dt, remaining) / SOLAR_PULSE_SECONDS
      this.launchGlow = solarGlowAt(this.launchProgress)
      if (dt < remaining) return 0
      this.launchArmed = false
      return dt - remaining
    }

    if (this.launchProgress > 0) {
      if (this.altitude >= 0.26) this.launchProgress = 0
      else if (this.destination === 0) this.launchProgress = Math.max(0, this.launchProgress - dt / LAUNCH_RECOVERY_SECONDS)
      else this.launchProgress = Math.min(1, this.launchProgress + dt / SOLAR_PULSE_SECONDS)
    }
    // The wave finishes its own curve during the climb; an interrupted launch lets it fade instead.
    if (this.destination === 1 && this.launchProgress > 0) {
      this.launchGlow = solarGlowAt(this.launchProgress)
    } else if (this.launchGlow > 0) {
      this.launchGlow *= Math.exp(-dt / 0.12)
      if (this.launchGlow < 0.004) this.launchGlow = 0
    }
    return dt
  }

  private advanceFlight(dt: number): void {
    this.flightTime += dt
    if (this.flightTime >= this.flightDuration) return this.finishFlight()
    const travel = (this.destination - this.flightOrigin) * flightEase(this.flightTime / this.flightDuration)
    // Carry the previous shot's momentum into the turn and taper it away before continuing.
    const taper = Math.max(0, 1 - this.flightTime / Math.min(0.22, this.flightDuration * 0.5))
    const altitude = this.flightOrigin + travel + this.carryVelocity * this.flightTime * taper ** 3
    this.flightVelocity = (altitude - this.altitude) / dt
    this.altitude = altitude
  }

  private resize(): void {
    if (!this.started || this.destroyed) return
    const bounds = this.canvas.getBoundingClientRect()
    const w = Math.max(1, bounds.width), h = Math.max(1, bounds.height)
    const scale = CanvasPalette.scale(w, h)
    const viewportChanged = w !== this.width || h !== this.height || scale !== this.scale
    if (!viewportChanged) return
    this.width = w
    this.height = h
    this.scale = scale
    this.sunButton.style.width = this.sunButton.style.height = `${2 * sunRadius(w, h)}px`
    this.sunButton.style.top = `${h * SUN_AT_REST}px`
    this.sunButton.style.left = `${sunX(w, this.camera)}px`
    this.palette.resize(w, h, scale)
    this.setTransform()
    this.sky.resize(w, h)
    this.dynamicBottom = this.meadow.resize(w, h, this.canvas.width, this.canvas.height)
    this.sceneryPainted = false
    this.globe.measure()
    this.clearing.measure()
    this.draw()
  }

  private setTransform(): void {
    const ctx = this.palette.context
    ctx.setTransform(ctx.canvas.width / this.width, 0, 0, ctx.canvas.height / this.height, 0, 0)
  }

  private draw(): void {
    const still = this.motion.matches
    const progress = still ? 1 : Math.min(1, this.clock / SUNRISE)
    // Asymmetric ease: peak speed in the first third, then a long, gentle approach to rest.
    const remaining = 1 - progress
    const rise = 1 - remaining * remaining * remaining * (1 + 3 * progress)
    const ctx = this.palette.context
    const altitude = this.altitude
    const flying = !this.launchArmed && this.clock > SUNRISE && this.flightTime < this.flightDuration
    const grounded = !flying && altitude === 0
    this.setState(this.contact > 0 ? 'contact' : this.overview === 1 ? 'about'
      : this.launchArmed && this.launchProgress > 0 ? 'launch' : flying ? 'flight' : altitude === 1 ? 'space'
        : still ? 'still' : progress < 1 ? 'sunrise' : 'daylight')
    const presence = Math.min(this.overview, this.transmission)
    const settled = !flying && this.flightTime >= this.flightDuration && this.launchProgress === 0
      && this.overview === this.overviewTarget && this.contact === this.contactTarget
      && this.transmission === 1 - this.contactTarget
    if (this.paintedAltitude !== altitude || this.paintedSettled !== settled || this.paintedLaunch !== this.launchProgress
      || this.paintedOverview !== this.overview || this.paintedContact !== this.contact || this.paintedPresence !== presence) {
      this.paintedAltitude = altitude
      this.paintedSettled = settled
      this.paintedLaunch = this.launchProgress
      this.paintedOverview = this.overview
      this.paintedContact = this.contact
      this.paintedPresence = presence
      this.onView(altitude, settled, this.launchProgress, this.overview, this.contact, presence)
    }
    // A moving horizon invalidates the cached foreground in both directions.
    const reuseGround = grounded && this.sceneryPainted
    const bottom = reuseGround ? this.dynamicBottom : this.canvas.height
    if (reuseGround) {
      ctx.save()
      ctx.beginPath()
      const cssScale = this.height / this.canvas.height
      ctx.rect(0, 0, this.width, bottom * cssScale)
      ctx.clip()
    }
    const camera = still ? 0 : this.camera
    const groundOffset = altitude * this.height * GROUND_TRAVEL
    const time = still ? 0 : this.clock
    const steerTurn = still ? 0 : this.earthSteer * MAX_EARTH_TURN
    this.paintedTurn = this.orbitTurn
    this.rocket.update(this.contact, this.clock, this.height, still)
    let solarProgress = this.launchProgress
    let solarGlow = this.launchGlow
    if (this.orbitPulseStart !== null) {
      solarProgress = (time - this.orbitPulseStart) / SOLAR_PULSE_SECONDS
      solarGlow = solarGlowAt(solarProgress)
      if (solarProgress >= 1) this.orbitPulseStart = null
    }
    const elevation = this.sky.draw(ctx, rise, time, camera, altitude, groundOffset,
      solarGlow, solarProgress, this.orbitTurn, this.overview, this.overviewRotation, steerTurn,
      this.contact, this.contactRotation)
    if (groundOffset + this.height * (HORIZON - 0.1) < this.height) {
      if (!grounded) {
        ctx.save()
        ctx.translate(0, groundOffset)
      }
      this.meadow.draw(ctx, still ? SUNRISE : time, elevation, camera)
      if (!grounded) ctx.restore()
    }
    if (reuseGround) ctx.restore()
    const clearing = this.clearing.active ? aboutReveal(Math.min(this.overview, this.transmission)) : 0
    const cores = clearing > 0 ? this.clearing.darken(ctx, this.canvas.width / this.width, clearing) : []
    this.palette.present(bottom)
    // Blue-noise cells with a zero threshold stay lit even on black; settled text gets none of them.
    if (clearing === 1) for (const core of cores) this.palette.clear(...core)
    if (!still && this.contact > CONTACT_TITLE_START) this.onContactFrame(this.rocket.exhaust, time)
    this.sceneryPainted = grounded && progress === 1
    // Reveal the title once the light has reached the foreground.
    if (!this.heroStarted && progress >= 0.8) {
      this.heroStarted = true
      this.onHeroReady()
    }
  }

  private setState(state: FieldState): void {
    if (this.state === state) return
    this.state = state
    if (state === 'space') this.sunButton.style.left = `${sunX(this.width, this.camera)}px`
    this.canvas.dataset.state = state
  }

  private frame = (now: number): void => {
    this.frameId = 0
    if (this.destroyed || document.hidden || this.motion.matches) return
    if (this.previousFrame !== null) {
      const dt = (now - this.previousFrame) / 1000
      this.clock += dt
      if (dt > 0 && this.clock > SUNRISE) {
        const travel = this.advanceLaunch(Math.min(dt, this.clock - SUNRISE))
        if (travel > 0 && this.flightTime < this.flightDuration) this.advanceFlight(travel)
      }
      const landed = this.flightTime >= this.flightDuration
      if (landed && this.altitude === 1 && this.overview !== this.overviewTarget) {
        const remaining = this.overviewTarget - this.overview
        const duration = this.overviewTarget === 1 ? TO_ABOUT_SECONDS : TO_ORBIT_SECONDS
        this.overview += Math.sign(remaining) * Math.min(Math.abs(remaining), dt / duration)
        const elapsed = (this.overview - this.overviewOrigin) / (this.overviewTarget - this.overviewOrigin)
        const phase = Math.max(0, (elapsed - ROTATION_CUE) / (1 - ROTATION_CUE))
        const rotation = this.overviewTarget === 1 ? overviewRotationEase(phase) : smooth(phase)
        this.overviewRotation = this.rotationOrigin + (this.overviewTarget - this.rotationOrigin) * rotation
      }
      if (landed && this.altitude === 1 && this.overview === 1) {
        if (this.contact !== this.contactTarget) this.advanceContact(dt)
        this.advanceTransmission(dt)
      }
      const position = this.mousePosition ?? this.tilt.position
      // Keep small motions near center calmer than the sweep toward the edges.
      const steer = position * (STEER_CENTER_GAIN + (1 - STEER_CENTER_GAIN) * position * position)
      if (landed && this.altitude === 0) {
        const target = steer * cameraTravel(this.width) * 0.5
        const gap = target - this.camera
        this.camera = Math.abs(gap) < 0.03 ? target : this.camera + gap * -Math.expm1(-dt / 0.17)
      }
      // The horizon and the 3D globe share the same eased steering.
      const earthTarget = landed && this.altitude === 1 ? steer : 0
      const earthGap = earthTarget - this.earthSteer
      this.earthSteer = Math.abs(earthGap) < 0.001
        ? earthTarget : this.earthSteer + earthGap * -Math.expm1(-dt / 0.24)
    }
    this.previousFrame = now
    if (now >= this.nextPaint - 0.5) {
      // Turning the planet borrows the full frame rate until it settles.
      const resting = this.paintedTurn === this.orbitTurn && this.paintedOverview === this.overview
        && this.paintedContact === this.contact && this.transmission === 1 - this.contactTarget
      const interval = (this.state === 'space' || this.state === 'about' || this.state === 'contact')
        && this.destination === 1 && resting
        ? ORBIT_FRAME_TIME : FRAME_TIME
      this.nextPaint = this.nextPaint === 0 ? now + interval
        : this.nextPaint + (1 + Math.floor((now - this.nextPaint + 0.5) / interval)) * interval
      this.draw()
    }
    this.resume()
  }

  private advanceContact(dt: number): void {
    const target = this.contactTarget
    const remaining = target - this.contact
    const duration = target === 1 ? TO_CONTACT_SECONDS : TO_ABOUT_SECONDS_FROM_CONTACT
    this.contact += Math.sign(remaining) * Math.min(Math.abs(remaining), dt / duration)
    // The turn has its own share of the progress; a reversal eases on from wherever it stands.
    const window = span(this.contact, CONTACT_GLOBE), from = span(this.contactOrigin, CONTACT_GLOBE)
    const room = target === 1 ? 1 - from : from
    const phase = room <= 0 ? 1 : Math.min(1, Math.abs(window - from) / room)
    const rotation = target === 1 ? overviewRotationEase(phase) : smooth(phase)
    this.contactRotation = this.contactRotationOrigin + (target - this.contactRotationOrigin) * rotation
  }

  /** Leaves as fast as the return to orbit; comes back at the arrival's pace once the rocket has cleared the frame. */
  private advanceTransmission(dt: number): void {
    if (this.contactTarget === 1) this.transmission = Math.max(0, this.transmission - dt / TO_ORBIT_SECONDS)
    else if (this.contact <= CONTACT_GLOBE[1]) this.transmission = Math.min(1, this.transmission + dt / TO_ABOUT_SECONDS)
  }

  private resume(): void {
    if (!this.frameId && this.started && !this.destroyed && !document.hidden && !this.motion.matches) {
      this.frameId = requestAnimationFrame(this.frame)
    }
  }

  private stop(): void {
    cancelAnimationFrame(this.frameId)
    this.frameId = 0
    this.previousFrame = null
    this.nextPaint = 0
  }

  private pointerMove = (event: PointerEvent): void => {
    if (!this.started || this.motion.matches || event.pointerType !== 'mouse') return
    this.mousePosition = Math.max(-1, Math.min(1, (event.clientX / this.width) * 2 - 1))
  }

  private clearMouse = (): void => { this.mousePosition = null }

  /** Scrolling the About text moves its clearing, which cannot wait for the 30 fps resting cadence. */
  private readingMoved = (): void => {
    if (!this.started || this.overview === 0 || !this.clearing.active) return
    if (!this.motion.matches) {
      this.nextPaint = 0
      return this.resume()
    }
    this.stillFrame ||= requestAnimationFrame(() => {
      this.stillFrame = 0
      if (!this.destroyed) this.draw()
    })
  }

  private contactMoved = (): void => {
    if (!this.started || this.contact === 0) return
    if (!this.motion.matches) {
      this.nextPaint = 0
      return this.resume()
    }
    this.stillFrame ||= requestAnimationFrame(() => {
      this.stillFrame = 0
      if (!this.destroyed) this.draw()
    })
  }

  private pointerLeave = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse') this.clearMouse()
  }

  private syncTilt(): void {
    this.tilt.setActive(this.started && !this.motion.matches && !document.hidden)
  }

  private visibilityChange = (): void => {
    this.syncTilt()
    if (document.hidden) {
      this.clearMouse()
      this.stop()
    } else if (this.started && this.motion.matches) this.draw()
    else this.resume()
  }

  private motionChange = (): void => {
    if (!this.started) return
    this.syncTilt()
    this.stop()
    this.clearMouse()
    this.camera = this.earthSteer = 0
    this.clock = Math.max(SUNRISE, this.clock)
    if (this.motion.matches) {
      this.skipFlight()
      this.overviewRotation = this.overview = this.overviewTarget
      this.contactRotation = this.contact = this.contactTarget
    }
    this.draw()
    this.resume()
  }

  destroy(): void {
    this.destroyed = true
    this.stop()
    cancelAnimationFrame(this.stillFrame)
    this.clearing.destroy()
    this.sunButton.removeEventListener('click', this.pulseSun)
    this.contactView.removeEventListener('scroll', this.contactMoved)
    this.observer.disconnect()
    this.globe.destroy()
    this.tilt.destroy()
    this.motion.removeEventListener('change', this.motionChange)
    document.removeEventListener('visibilitychange', this.visibilityChange)
    window.removeEventListener('pointermove', this.pointerMove)
    window.removeEventListener('blur', this.clearMouse)
    document.documentElement.removeEventListener('pointerleave', this.pointerLeave)
    this.setState('waiting')
  }
}
