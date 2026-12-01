import { createTextEffect, type TextEffect } from 'tte.js'
import { glyphs } from '../data/glyphs'
import { wait } from './env'

export const introLogo = glyphs.official.join('\n')
export const INTRO_HOLD_MS = 250

export async function waitForIntroFont(): Promise<void> {
  await Promise.race([document.fonts.load('400 16px "Geist Mono"'), wait(900)])
}

export function createIntroEffect(logo: HTMLElement, effect: string, duration: number): TextEffect {
  const stage = logo.parentElement!
  const canvas = document.createElement('canvas')
  canvas.className = 'intro-effect'
  canvas.setAttribute('aria-hidden', 'true')

  const font = logo.getBoundingClientRect()
  const box = stage.getBoundingClientRect()
  const cellWidth = font.width / glyphs.cols, cellHeight = font.height / glyphs.rows
  // TTE uses the text grid for particle origins and paths. Extend it symmetrically so the
  // original glyphs keep their size and position while the effect gets the entire frame.
  const padX = Math.max(0, Math.ceil((box.width - font.width) / (2 * cellWidth)))
  const padY = Math.max(0, Math.ceil((box.height - font.height) / (2 * cellHeight)))
  const columns = glyphs.cols + 2 * padX, rows = glyphs.rows + 2 * padY
  canvas.style.width = `${columns * cellWidth}px`
  canvas.style.height = `${rows * cellHeight}px`
  stage.append(canvas)

  const side = ' '.repeat(padX)
  const lines = Array<string>(rows).fill(' '.repeat(columns))
  for (let i = 0; i < glyphs.rows; i++) lines[padY + i] = side + glyphs.official[i] + side
  const animation = createTextEffect(canvas, {
    text: lines.join('\n'),
    fontFamily: getComputedStyle(logo).fontFamily,
    effect,
    duration,
    colors: ['#a3a3a3', '#ffffff'],
    fontScale: 1 / 1.1,
    fps: 60,
    loop: false,
    autoplay: false,
    respectReducedMotion: true,
  })
  logo.style.opacity = '0'

  return {
    play: () => animation.play(),
    destroy() {
      animation.destroy()
      canvas.remove()
      logo.style.removeProperty('opacity')
    },
  }
}
