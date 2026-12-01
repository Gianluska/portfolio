const RAD = Math.PI / 180
const DEAD_ZONE = 2 * RAD
const FULL_STEER = 22 * RAD

type OrientationAPI = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<PermissionState>
}

/** Provides the same horizontal input as the mouse, relative to how the phone is held. */
export class TiltInput {
  private readonly coarse = matchMedia('(pointer: coarse)')
  private readonly orientation = window.DeviceOrientationEvent as OrientationAPI | undefined
  private permission: PermissionState = this.orientation?.requestPermission ? 'prompt' : 'granted'
  private active = false
  private listening = false
  private screenAngle = 0
  private center: number | null = null
  private tilt = 0

  constructor(private readonly button: HTMLButtonElement) {
    this.coarse.addEventListener('change', this.sync)
    button.addEventListener('click', this.requestPermission)
  }

  get position(): number { return this.tilt }

  setActive(active: boolean): void {
    this.active = active
    this.sync()
  }

  private sync = (): void => {
    const available = this.active && window.isSecureContext && this.coarse.matches && !!this.orientation
    this.button.hidden = !available || this.permission !== 'prompt'
    const listen = available && this.permission === 'granted'
    if (listen === this.listening) return
    this.listening = listen
    if (listen) window.addEventListener('deviceorientation', this.readOrientation, { passive: true })
    else {
      window.removeEventListener('deviceorientation', this.readOrientation)
      this.center = null
      this.tilt = 0
    }
  }

  private requestPermission = async (): Promise<void> => {
    const api = this.orientation
    if (this.button.hidden || this.button.disabled || !api?.requestPermission) return
    this.button.disabled = true
    try {
      this.permission = await api.requestPermission()
    } catch {
      this.permission = 'denied'
    } finally {
      this.button.disabled = false
      this.sync()
    }
  }

  private readOrientation = ({ beta, gamma }: DeviceOrientationEvent): void => {
    if (beta === null || gamma === null) return
    const angle = screen.orientation?.angle ?? window.orientation ?? 0
    const rotation = angle * RAD
    // Project gravity onto the screen's horizontal axis; raw gamma flips near an upright phone.
    const x = Math.sin(gamma * RAD) * Math.cos(beta * RAD) * Math.cos(rotation)
      + Math.sin(beta * RAD) * Math.sin(rotation)
    const roll = Math.asin(Math.max(-1, Math.min(1, x)))
    if (this.center === null || this.screenAngle !== angle) {
      this.screenAngle = angle
      this.center = roll
    }
    const delta = roll - this.center
    this.tilt = Math.sign(delta) * Math.min(1, Math.max(0, (Math.abs(delta) - DEAD_ZONE) / (FULL_STEER - DEAD_ZONE)))
  }

  destroy(): void {
    this.setActive(false)
    this.coarse.removeEventListener('change', this.sync)
    this.button.removeEventListener('click', this.requestPermission)
  }
}
