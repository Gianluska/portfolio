export const HORIZON = 0.65
export const SUN_DEPTH = 0.09
export const PARALLAX_GAIN = 1.15

export const cameraTravel = (width: number): number => Math.min(64, width * 0.045) * PARALLAX_GAIN

export const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

/** How far the scene clears behind the About text during the zoom out; it leads the texts' rise. */
export const aboutReveal = (overview: number): number => smooth((overview - 0.34) / 0.53)

export const span = (value: number, [from, to]: readonly [number, number]): number =>
  Math.min(1, Math.max(0, (value - from) / (to - from)))

/**
 * Shares of the About → Contact progress. The About texts leave first, the globe settles below the
 * frame, then the rocket climbs in front of it while the title and the form rise.
 */
export const CONTACT_GLOBE = [0.06, 0.58] as const
export const CONTACT_ROCKET = [CONTACT_GLOBE[1], 0.95] as const
export const CONTACT_TITLE_START = 0.76

/** How far the About texts and their clearing have left for Contact. */
export const aboutLeave = (contact: number): number => smooth(contact / 0.3)

export function grain(x: number, y: number): number {
  let bits = Math.imul(x, 374761393) ^ Math.imul(y, 668265263)
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177)
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296
}

export const SUN_AT_REST = 0.15
export const sunX = (width: number, camera: number): number => width * 0.5 - camera * SUN_DEPTH
export const sunRadius = (width: number, height: number): number => Math.min(width * 0.105, height * 0.098)

/** Height of the Earth's limb at the center of the frame once the camera rests in orbit. */
export const ORBIT_LIMB = 0.80
const LIMB_AT_LIFTOFF = 0.3465

export const EARTH_BEARING = 0.57
const EARTH_CURVE = 0.28

/** Visible width in units of the camera's reference 16:9 frame. Narrow viewports crop that frame. */
export const earthViewSpan = (width: number, height: number): number => width / ((16 / 9) * height)

/** Radius of the close-up sphere, matching the reference frame's curvature at the apex. */
export const earthLimbRadius = (height: number, depth: number): number =>
  ((16 / 9) * height) ** 2 / (8 * EARTH_CURVE * depth)

/** Stable form of radius − sqrt(radius² − x²), including points past the visible limb. */
export function limbDrop(x: number, radius: number): number {
  const x2 = x * x
  const r2 = radius * radius
  return x2 < r2 ? x2 / (radius + Math.sqrt(r2 - x2)) : radius
}

/** The limb's center line and the depth of its cached raster at a given altitude. */
export function limbAt(altitude: number, height: number): { rim: number, depth: number } {
  return {
    rim: height * (LIMB_AT_LIFTOFF + (ORBIT_LIMB - LIMB_AT_LIFTOFF) * altitude),
    depth: height * (0.66 - 0.11 * smooth((altitude - 0.45) / 0.55)),
  }
}
