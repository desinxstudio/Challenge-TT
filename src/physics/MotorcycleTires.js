import { CONFIG as C } from './PhysicsConfig.js';
import { clamp } from '../track.js';
import { TYRES } from '../bikes.js';

export function gripFor(c, tyre, water) {
  const t = TYRES[tyre];
  return c.mu * (t.dry + (t.wet - t.dry) * clamp(water / .7, 0, 1)) * (1 - .06 * Math.max(0, water - .7) / .3);
}
export const loadGrip = (mu, N, nominal) => mu * clamp(1 - C.tyre.loadSens * (N / nominal - 1), .85, 1.06);
const magic = (x, B, K) => Math.sin(K * Math.atan(B * x));
export const longitudinal = (kappa, mu, N) => mu * N * magic(kappa, C.tyre.Bx, C.tyre.Cx);
/** Friction ellipse: lateral force left over after the longitudinal force. */
export const ellipse = (mu, N, Fx) => Math.sqrt(Math.max(0, (mu * N) ** 2 - Fx * Fx));
/** Slip angle needed for a lateral force after camber thrust (inverse of the magic-formula curve). */
export function slipAngle(Fy, camber, mu, N) {
  if (N <= 0) return 0;
  const rest = (Math.abs(Fy) - N * C.tyre.camber * Math.tan(Math.min(1.1, Math.abs(camber)))) / (mu * N);
  return Math.tan(Math.asin(clamp(rest, -1, 1)) / C.tyre.Cy) / C.tyre.By;
}
