import { sound } from '../lib/sound'

/** The sound switch in the corner; it appears once the intro has finished. */
export class SoundControls {
  private readonly unsubscribe: () => void

  constructor(private readonly button: HTMLButtonElement) {
    this.sync(sound.enabled)
    this.unsubscribe = sound.subscribe(this.sync)
    button.addEventListener('click', this.toggle)
  }

  show(): void {
    this.button.hidden = false
  }

  private sync = (enabled: boolean): void => {
    this.button.setAttribute('aria-pressed', `${enabled}`)
  }

  private toggle = (): void => {
    sound.setEnabled(!sound.enabled)
  }

  destroy(): void {
    this.unsubscribe()
    this.button.removeEventListener('click', this.toggle)
  }
}
