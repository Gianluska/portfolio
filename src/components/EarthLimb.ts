import { smooth } from './SceneGeometry'

const STRATOSPHERE = 0.48
const HEIGHTS = [-0.29, -0.195, -0.16, -0.12, -0.08, -0.052, -0.043, -0.034, -0.026,
  -0.018, -0.009, 0, 0.009, 0.018, 0.026, 0.035, 0.047, 0.065, 0.09, 0.12]
const RIM_STOPS = HEIGHTS.map((height) => {
  const intensity = height < 0
    ? 0.95 * smooth(1 + height / 0.052)
      + STRATOSPHERE * (0.105 * smooth(1 + height / 0.29) + 0.12 * smooth(1 - Math.abs(height + 0.12) / 0.075))
    : 0.92 * smooth(1 - height / 0.047) + 0.08 * smooth(1 - height / 0.12)
  return `rgba(255,255,255,${Math.min(1, intensity)})`
})

/** The same signed-distance light profile follows the planet at every camera scale. */
export function drawEarthLimb(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, depth: number): void {
  const inner = radius - 0.12 * depth, outer = radius + 0.29 * depth
  const light = ctx.createRadialGradient(x, y, inner, x, y, outer)
  for (let i = 0; i < HEIGHTS.length; i++) light.addColorStop(Math.min(1, (0.12 - HEIGHTS[i]) / 0.41), RIM_STOPS[i])
  ctx.fillStyle = light
  ctx.fillRect(x - outer, y - outer, 2 * outer, 2 * outer)
}
