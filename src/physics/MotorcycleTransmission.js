import { CONFIG as C } from './PhysicsConfig.js';

export const GEARING = { short: 1.08, standard: 1, long: .93 };
// Class data stores ratio*final; split it into primary x gear x final.
export const overallRatio = (c, gear, gearing) => C.gearbox.primary * c.ratios[gear - 1] * (c.final / C.gearbox.primary) / GEARING[gearing];

export function transmissionStep(b, c, inp, dt) {
  const g = C.gearbox, gearing = b.setup.gearing;
  const rpmIn = n => b.dyn.wr * overallRatio(c, n, gearing) * 9.5493;
  b.cut -= dt; b.shiftWait -= dt; b.blip = Math.max(0, b.blip - dt);
  const change = (n, cut) => { b.gear = n; b.cut = cut; b.shiftWait = .18; b.event = 'shift'; };
  if (inp.manual) {
    if (inp.shift > 0 && b.gear < c.ratios.length) change(b.gear + 1, g.shiftCut);
    if (inp.shift < 0 && b.gear > 1 && rpmIn(b.gear - 1) < c.redline * 1.03) { change(b.gear - 1, g.shiftCut); b.blip = .14; }
  } else if (b.shiftWait <= 0) {
    if (b.rpm > c.redline * g.upAt && b.gear < c.ratios.length) change(b.gear + 1, g.shiftCut);
    else if (b.gear > 1 && rpmIn(b.gear - 1) < c.redline * (b.thr > .5 ? g.downAt : .84)) { change(b.gear - 1, .08); b.blip = .14; }
  }
  b.dyn.overall = overallRatio(c, b.gear, gearing);
}
