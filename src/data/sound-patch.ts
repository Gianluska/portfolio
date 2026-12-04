import type { SoundPatch } from '@web-kits/audio'

/**
 * Soft bells and breaths of air in D major pentatonic. Bell voices follow the organic pack from the @web-kits/audio registry (MIT, Raphael Salaja).
 * Rising and falling breaths of air carry the scene changes; each company on the orbit rings its own note.
 */
export const soundPatch = {
  name: 'lvsk',
  sounds: {
    forward: {
      layers: [
        {
          source: { type: 'noise', color: 'pink' },
          filter: {
            type: 'bandpass',
            frequency: 320,
            resonance: 0.7,
            envelope: { attack: 0.45, peak: 1900, decay: 0.5 },
          },
          envelope: { attack: 0.28, decay: 0.45, sustain: 0, release: 0.2 },
          gain: 0.12,
        },
        {
          source: { type: 'sine', frequency: 587.33, fm: { ratio: 3, depth: 160 } },
          envelope: { attack: 0.004, decay: 0.9, sustain: 0, release: 0.3 },
          delay: 0.24,
          gain: 0.07,
        },
        {
          source: { type: 'sine', frequency: 880, fm: { ratio: 3, depth: 180 } },
          envelope: { attack: 0.004, decay: 1, sustain: 0, release: 0.35 },
          delay: 0.34,
          gain: 0.055,
        },
      ],
      effects: [{ type: 'reverb', decay: 1.6, damping: 0.5, mix: 0.3 }],
    },
    back: {
      layers: [
        {
          source: { type: 'noise', color: 'pink' },
          filter: {
            type: 'bandpass',
            frequency: 340,
            resonance: 0.7,
            envelope: { attack: 0.03, peak: 1700, decay: 0.55 },
          },
          envelope: { attack: 0.07, decay: 0.5, sustain: 0, release: 0.2 },
          gain: 0.11,
        },
        {
          source: { type: 'sine', frequency: 440, fm: { ratio: 3, depth: 140 } },
          envelope: { attack: 0.004, decay: 0.8, sustain: 0, release: 0.3 },
          delay: 0.1,
          gain: 0.07,
        },
        {
          source: { type: 'sine', frequency: 293.66, fm: { ratio: 3, depth: 110 } },
          envelope: { attack: 0.004, decay: 1, sustain: 0, release: 0.35 },
          delay: 0.2,
          gain: 0.07,
        },
      ],
      effects: [{ type: 'reverb', decay: 1.6, damping: 0.5, mix: 0.3 }],
    },
    turn: {
      layers: [
        {
          source: { type: 'noise', color: 'pink' },
          filter: {
            type: 'bandpass',
            frequency: 700,
            resonance: 0.8,
            envelope: { attack: 0.05, peak: 1600, decay: 0.12 },
          },
          envelope: { attack: 0.03, decay: 0.14, sustain: 0, release: 0.06 },
          gain: 0.03,
        },
        {
          source: { type: 'sine', frequency: 587.33, fm: { ratio: 3, depth: 170 } },
          envelope: { attack: 0.003, decay: 0.6, sustain: 0, release: 0.25 },
          delay: 0.04,
          gain: 0.07,
        },
      ],
      effects: [{ type: 'reverb', decay: 1.1, damping: 0.5, mix: 0.24 }],
    },
    edge: {
      source: { type: 'sine', frequency: { start: 196, end: 147 } },
      filter: { type: 'lowpass', frequency: 700, resonance: 0.5 },
      envelope: { attack: 0.004, decay: 0.2, sustain: 0, release: 0.08 },
      effects: [{ type: 'reverb', decay: 0.5, damping: 0.7, mix: 0.12 }],
      gain: 0.08,
    },
    glow: {
      layers: [
        {
          source: { type: 'sine', frequency: 293.66, fm: { ratio: 2, depth: 40 } },
          envelope: { attack: 0.12, decay: 1.4, sustain: 0, release: 0.4 },
          gain: 0.06,
        },
        {
          source: { type: 'sine', frequency: 440, fm: { ratio: 2, depth: 50 } },
          envelope: { attack: 0.16, decay: 1.4, sustain: 0, release: 0.4 },
          delay: 0.04,
          gain: 0.045,
        },
        {
          source: { type: 'sine', frequency: 739.99, fm: { ratio: 3, depth: 120 } },
          envelope: { attack: 0.2, decay: 1.3, sustain: 0, release: 0.4 },
          delay: 0.08,
          gain: 0.03,
        },
      ],
      effects: [{ type: 'reverb', decay: 2.2, damping: 0.45, mix: 0.4 }],
    },
    'toggle-on': {
      layers: [
        {
          source: { type: 'sine', frequency: 587.33, fm: { ratio: 3, depth: 200 } },
          envelope: { attack: 0, decay: 0.3, sustain: 0, release: 0.12 },
          gain: 0.08,
        },
        {
          source: { type: 'sine', frequency: 880, fm: { ratio: 3, depth: 180 } },
          envelope: { attack: 0, decay: 0.28, sustain: 0, release: 0.1 },
          delay: 0.06,
          gain: 0.065,
        },
      ],
      effects: [{ type: 'reverb', decay: 0.5, damping: 0.5, mix: 0.1 }],
    },
    'toggle-off': {
      layers: [
        {
          source: { type: 'sine', frequency: 880, fm: { ratio: 3, depth: 200 } },
          envelope: { attack: 0, decay: 0.3, sustain: 0, release: 0.12 },
          gain: 0.08,
        },
        {
          source: { type: 'sine', frequency: 587.33, fm: { ratio: 3, depth: 180 } },
          envelope: { attack: 0, decay: 0.28, sustain: 0, release: 0.1 },
          delay: 0.06,
          gain: 0.065,
        },
      ],
      effects: [{ type: 'reverb', decay: 0.5, damping: 0.5, mix: 0.1 }],
    },
    sent: {
      layers: [
        {
          source: { type: 'sine', frequency: 587.33, fm: { ratio: 3, depth: 220 } },
          envelope: { attack: 0, decay: 0.5, sustain: 0.03, release: 0.2 },
          gain: 0.1,
        },
        {
          source: { type: 'sine', frequency: 739.99, fm: { ratio: 3, depth: 200 } },
          envelope: { attack: 0, decay: 0.45, sustain: 0.02, release: 0.18 },
          delay: 0.1,
          gain: 0.085,
        },
        {
          source: { type: 'sine', frequency: 880, fm: { ratio: 3, depth: 180 } },
          envelope: { attack: 0, decay: 0.5, sustain: 0.02, release: 0.2 },
          delay: 0.2,
          gain: 0.075,
        },
        {
          source: { type: 'sine', frequency: 1174.66, fm: { ratio: 3, depth: 150 } },
          envelope: { attack: 0, decay: 0.9, sustain: 0, release: 0.3 },
          delay: 0.3,
          gain: 0.05,
        },
      ],
      effects: [{ type: 'reverb', decay: 1.2, damping: 0.45, mix: 0.22 }],
    },
    error: {
      layers: [
        {
          source: { type: 'sine', frequency: 493.88, fm: { ratio: 3, depth: 160 } },
          envelope: { attack: 0, decay: 0.35, sustain: 0, release: 0.12 },
          gain: 0.08,
        },
        {
          source: { type: 'sine', frequency: 369.99, fm: { ratio: 3, depth: 130 } },
          envelope: { attack: 0, decay: 0.5, sustain: 0, release: 0.18 },
          delay: 0.12,
          gain: 0.08,
        },
      ],
      effects: [{ type: 'reverb', decay: 0.8, damping: 0.5, mix: 0.15 }],
    },
  },
} satisfies SoundPatch
