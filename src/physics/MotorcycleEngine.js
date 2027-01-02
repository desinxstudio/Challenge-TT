import { CONFIG as C } from './PhysicsConfig.js';
import { clamp } from '../track.js';

export function torqueAt(c, frac) {
  const t = c.curve;
  for (let i = 1; i < t.length; i++) if (frac <= t[i][0])
    return c.peakTorque * (t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (frac - t[i - 1][0]) / (t[i][0] - t[i - 1][0]));
  return c.peakTorque * t[t.length - 1][1];
}
/** Throttle lag, crank rpm (clutch slips below launch rpm) and crank torque, negative when closed. */
export function engineStep(b, c, want, dt) {
  const e = C.engine;
  b.thr += (want - b.thr) * Math.min(1, dt * (want > b.thr ? e.throttleRise : e.throttleFall));
  const launch = c.redline * e.launchFrac;
  const free = b.gear === 1 ? e.idle + (launch - e.idle) * b.thr : e.idle;
  b.clutch = Math.min(free, (b.clutch ?? e.idle) + 8000 * dt);
  const geared = b.dyn.wr * b.dyn.overall * 9.5493;
  b.rpm = Math.max(geared, b.clutch);
  const slipping = b.clutch > geared + 1;
  if (b.rpm >= c.redline * e.limiter || b.fuel <= 0 || b.cut > 0) return { torque: 0, slipping };
  const frac = b.rpm / c.redline;
  const closed = slipping ? 0 : (1 - b.thr) * e.brakingFraction * c.peakTorque * frac;
  return { torque: b.thr * torqueAt(c, clamp(frac, 0, 1)) * (1 - .25 * b.damage) - closed, slipping };
}
