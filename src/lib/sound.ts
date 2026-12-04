import { definePatch, ensureReady } from '@web-kits/audio'
import { soundPatch } from '../data/sound-patch'

export type Cue = keyof typeof soundPatch.sounds

const STORAGE_KEY = 'lvsk:sound'
/** D major pentatonic in cents over the turn's D5: each company rings its own note. */
const PENTATONIC = [0, 200, 400, 700, 900]

const patch = definePatch(soundPatch)

function readPreference(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}

/**
 * Sound only answers actions: changing scene, turning the orbit, sending a message. It is off until
 * the visitor turns it on, and the choice is remembered. The voices are synthesized by
 * @web-kits/audio from `soundPatch`, which also sets every level; there are no audio files to load.
 */
class SoundDesign {
  enabled = readPreference()
  private ready = false
  private readonly listeners = new Set<(enabled: boolean) => void>()

  constructor() {
    // Browsers only start audio inside a click or a key press; a returning visitor's first one wakes it.
    window.addEventListener('pointerdown', this.unlock, true)
    window.addEventListener('keydown', this.unlock, true)
  }

  subscribe(listener: (enabled: boolean) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Call from a click or key handler, so the audio context may start. */
  setEnabled(enabled: boolean): void {
    if (enabled === this.enabled) return
    // The switch sounds in both directions, so it plays before going quiet.
    if (!enabled) this.play('toggle-off')
    this.enabled = enabled
    try {
      localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off')
    } catch {
      // Storage can be blocked; the choice then lasts for this visit.
    }
    for (const listener of this.listeners) listener(enabled)
    if (enabled) void this.wake().then(() => this.play('toggle-on'))
  }

  private unlock = (): void => {
    if (!this.enabled) return
    void this.wake()
    window.removeEventListener('pointerdown', this.unlock, true)
    window.removeEventListener('keydown', this.unlock, true)
  }

  private async wake(): Promise<void> {
    if (this.ready) return
    await ensureReady()
    this.ready = true
  }

  play(cue: Cue, detune = 0): void {
    if (this.enabled && this.ready) patch.play(cue, { detune })
  }

  /** The orbit's bell, pitched to the company now under the sun. */
  turn(index: number): void {
    this.play('turn', PENTATONIC[index % PENTATONIC.length] + 1200 * Math.floor(index / PENTATONIC.length))
  }
}

export const sound = new SoundDesign()
