import { CONFIG as C } from './PhysicsConfig.js';

/** Lever pressure, distribution and ABS. Returns wheel torques; lock-up comes from wheel dynamics. */
export function brakeStep(b, c, inp, aid, slip, mu, dt) {
  const k = C.brakes, ramp = (now, want) => now + (want - now) * Math.min(1, dt * (want > now ? k.rise : k.fall));
  b.bf = ramp(b.bf, inp.brake || 0); b.br = ramp(b.br, inp.rear || 0);
  const scale = c.brake * b.setup.brakeForce, bias = b.setup.brakeBias / .72;
  let front = b.bf * k.frontTorque * scale * bias;
  let rear = (b.br + b.bf * (1 - b.setup.brakeBias)) * k.rearTorque * scale;
  b.absActive = false;
  if (aid.cornerBrake) { // leave the tyres enough to hold the lean
    const room = Math.max(.15, 1 - (Math.tan(Math.min(1, Math.abs(b.phi))) / mu) ** 2) ** .5;
    front *= room; rear *= room;
  }
  const d = b.dyn;
  for (const [key, kappa] of [['absF', slip.f], ['absR', slip.r]]) {
    const over = aid.abs && b.v > 3 && kappa < -k.absSlip;
    d[key] = Math.max(.15, Math.min(1, d[key] + dt * (over ? -14 : 5)));
    if (d[key] < .98) b.absActive = true;
  }
  return { front: front * d.absF, rear: rear * d.absR };
}
