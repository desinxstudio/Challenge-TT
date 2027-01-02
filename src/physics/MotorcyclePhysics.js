import { CONFIG as C, PRESETS } from './PhysicsConfig.js';
import { G, clamp, wrapAngle } from '../track.js';
import { TYRES, WEATHER } from '../bikes.js';
import { engineStep } from './MotorcycleEngine.js';
import { transmissionStep } from './MotorcycleTransmission.js';
import { gripFor, loadGrip, longitudinal, ellipse, slipAngle } from './MotorcycleTires.js';
import { brakeStep } from './MotorcycleBrakes.js';
import { dragForce } from './MotorcycleAerodynamics.js';
import { suspensionStep } from './MotorcycleSuspension.js';
import { steeringStep } from './MotorcycleSteering.js';
import { crash, collideRoadside } from './MotorcycleCollision.js';

export function aids(setup) {
  const name = setup.preset || (setup.real ? 'simulation' : C.defaultPreset), p = PRESETS[name];
  return { ...p, name, abs: p.abs && setup.abs !== false, tc: Math.min(p.tc, setup.tc ?? p.tc) };
}
export const freshDynamics = v => ({ vy: 0, r: 0, q: 0, qd: 0, th: 0, thd: 0, wf: v / C.wheel.radius, wr: v / C.wheel.radius,
  Fyf: 0, Fyr: 0, Fx: 0, ay: 0, slide: 0, absF: 1, absR: 1, tcCut: 1, lock: 0, overall: 10, lastV: v, Nf: 0, Nr: 0, kf: 0, kr: 0, af: 0, ar: 0, mu: 1 });

/** Lean demand. Assist: player moves the chosen line; otherwise the stick asks for lean directly. */
function leanTarget(track, b, inp, aid, mu, half, psi) {
  const limit = Math.atan(mu * aid.leanMargin);
  if (!inp.assist) return inp.steer * limit;
  const ahead = b.s + b.v * .4;
  const want = clamp(track.lerpAt(track.line, ahead) + inp.steer * 2.6, -(half - .85), half - .85);
  const rate = (track.lerpAt(track.line, ahead + 4) - track.lerpAt(track.line, ahead - 4)) / 8;
  let k = 0;
  for (const o of [-8, 0, 8]) k += track.lerpAt(track.lineK, ahead + o) / 3;
  const acc = b.v * b.v * k + clamp(-.7 * (b.d - want) - 1.5 * b.v * (Math.sin(psi) - rate * Math.cos(psi)), -4, 4);
  const soft = limit * clamp((b.v - 3) / 6, 0, 1);
  return clamp(Math.atan(acc / G), -soft, soft);
}

export function integrate(track, b, inp, weather, dt) {
  const d = b.dyn, c = b.c, ch = C.chassis, R = C.wheel.radius, a = ch.cgToFront, rb = ch.wheelbase - a;
  if (Math.abs(b.v - d.lastV) > .01) { d.wf = d.wr = b.v / R; d.vy = d.r = d.ay = d.slide = 0; } // externally repositioned
  const aid = aids(b.setup), wx = WEATHER[weather], m = c.mass + ch.riderMass + b.fuel * .75;
  const loc = track.locate(b.x, b.z, b.i); b.i = loc.i; b.s = loc.s; b.d = loc.d;
  const half = track.W[b.i] / 2, offRoad = Math.abs(b.d) > half + .25, psi = wrapAngle(b.h - track.headingAt(b.s));
  const slope = track.slopeAt(b.s) * Math.cos(psi);
  b.tyreTemp += ((b.v > 20 ? 1 - .25 * wx.water : .7) - b.tyreTemp) * dt * .008;
  const mu = gripFor(c, b.setup.tyre, wx.water) * (.9 + .1 * b.tyreTemp) * (1 - .12 * b.wear) * (1 - .15 * b.damage) * (offRoad ? .55 : 1);
  d.mu = mu;

  transmissionStep(b, c, inp, dt);
  let want = inp.throttle * (1 - aid.throttleSoft * Math.min(.8, Math.abs(b.phi)));
  // traction control and anti-wheelie act on the throttle, from measured slip and pitch
  const spinLimit = [1, .16, .11, .07][aid.tc];
  const cutting = (aid.tc > 0 && d.kr > spinLimit) || (aid.antiWheelie && (d.th > .05 || (b.v > 3 && d.Nf < .35 * m * G / 2)));
  d.tcCut = clamp(d.tcCut + dt * (cutting ? -10 : 4), .1, 1); b.tcActive = d.tcCut < .98;
  const eng = engineStep(b, c, want * d.tcCut, dt);
  const brk = brakeStep(b, c, inp, aid, { f: d.kf, r: d.kr }, mu, dt);

  const { Nf, Nr } = suspensionStep(track, b, m, d.Fx, dt);
  d.Nf = Nf; d.Nr = Nr;
  const muF = loadGrip(mu, Nf, m * G / 2), muR = loadGrip(mu, Nr, m * G / 2);
  const target = leanTarget(track, b, inp, aid, mu, half, psi) * (b.pitch > .2 ? .5 : 1);
  b.target += clamp(target - b.target, -1.5 * dt, 1.5 * dt); // a rider does not snap the demand
  const delta = steeringStep(b, b.target, mu * G, dt);

  const u = b.v, ue = Math.max(u, 3);
  // wheels: implicit in the tyre stiffness so the stiff slip dynamics stay stable
  const spinWheel = (w, inertia, drive, brake, mugrip, N) => {
    const kappa = (w * R - u) / ue, Fx = N > 0 ? longitudinal(kappa, mugrip, N) : 0;
    const stiff = N > 0 ? Math.max(0, longitudinal(kappa + .005, mugrip, N) - Fx) / .005 : 0;
    let next = w + dt * (drive - Fx * R) / (inertia + dt * R * R * stiff / ue);
    next = Math.max(0, next - dt * brake / (inertia + dt * R * R * stiff / ue));
    return { w: next, kappa, Fx };
  };
  const front = spinWheel(d.wf, C.wheel.inertiaF, 0, brk.front, muF, Nf);
  const reflected = eng.slipping ? 0 : C.engine.inertia * d.overall * d.overall;
  const rearW = spinWheel(d.wr, C.wheel.inertiaR + reflected, eng.torque * d.overall * C.gearbox.efficiency, brk.rear, muR, Nr);
  d.wf = front.w; d.wr = rearW.w; d.kf = front.kappa; d.kr = rearW.kappa;

  const drag = dragForce(c, b, inp), roll = u > .3 ? m * G * (.014 + (offRoad ? .25 : 0)) : 0;
  const Fx = front.Fx + rearW.Fx;
  d.Fx = Fx;
  let ax = (Fx - drag - roll) / m - G * slope ;
  if (u <= .1 && ax < 0) ax = 0;
  b.ax += (ax - b.ax) * Math.min(1, dt * 12);

  // cornering: the bars set the path curvature demand, each tyre's friction ellipse caps the force, relaxation delays it
  const low = clamp((C.steering.lowSpeed - u) / 2, 0, 1); // blend to kinematic rolling at walking pace
  const capF = ellipse(muF, Nf, front.Fx), capR = ellipse(muR, Nr, rearW.Fx), most = (capF + capR) / m;
  const rKin = u * Math.tan(delta) / ch.wheelbase, demand = u * rKin, use = Math.abs(demand) / Math.max(most, .1);
  const lag = Math.min(1, dt / (C.tyre.relaxation / ue + C.tyre.response));
  d.ay += (clamp(demand, -most, most) - d.ay) * lag;
  const share = d.ay * m;
  d.Fyf = share * rb / ch.wheelbase; d.Fyr = share * a / ch.wheelbase;
  d.af = slipAngle(d.Fyf, b.phi, muF, Nf); d.ar = slipAngle(d.Fyr, b.phi, muR, Nr);
  // a rear tyre spending its grip on drive or braking yaws the bike out progressively, and recovers when demand drops
  const over = Math.abs(d.kr) > .2 && Math.abs(b.phi) > .15 ? (Math.abs(d.kr) - .2) * Math.abs(Math.sin(b.phi)) * 3 : 0;
  d.slide = over > 0 ? d.slide + over * dt : Math.max(0, d.slide - dt * (b.thr < .25 && d.slide > .25 ? 2.5 : .6));
  const ay = d.ay;
  d.r = ay / ue * (1 - low) + rKin * low;
  d.vy = (-u * Math.tan(d.ar) * Math.sign(d.ay || 1) - u * d.slide * .4 * Math.sign(b.phi)) * (1 - low);

  // roll: inverted pendulum about the contact line
  const h = ch.cgHeight, Ix = ch.rollInertia + m * h * h;
  const contact = clamp((Nf + Nr) / (.6 * m * G), 0, 1); // airborne: no ground reaction, no roll moment
  const rollAcc = contact * m * h * (G * Math.sin(b.phi) - ay * Math.cos(b.phi)) / Ix - (1 - contact) * 3 * b.phid;
  b.phid = clamp(b.phid + rollAcc * dt, -3.5, 3.5) * (1 - low) + (Math.atan(u * rKin / G) - b.phi) * 6 * low;
  b.phi += b.phid * dt;
  b.alat = ay * (1 - low) + u * d.r * low;

  b.v = Math.max(0, u + ax * dt); d.lastV = b.v;
  b.h += (d.r + Math.sign(b.phi) * d.slide * .25) * dt;
  const fx = Math.sin(b.h), fz = -Math.cos(b.h);
  b.x += (u * fx - d.vy * fz) * dt; b.z += (u * fz + d.vy * fx) * dt; b.dist += u * dt;

  // vertical: follow the road, or fly off sharp crests
  const after = track.locate(b.x, b.z, b.i), ground = track.lerpAt(track.Y, after.s);
  const vyRoad = (ground - track.lerpAt(track.Y, b.s)) / dt, freeVy = b.vy - G * dt, freeY = b.y + freeVy * dt;
  if (u > 20 && freeY > ground + .04) { b.air += dt; b.vy = freeVy; b.y = freeY; }
  else {
    if (b.air > .08) {
      const impact = Math.max(0, vyRoad - b.vy); d.qd += impact * .2; b.event = 'land';
      if (impact > 7 || (Math.abs(b.phi) > .7 && b.air > .4)) return crash(b, 'highside', 'Heavy landing');
    }
    b.air = 0; b.vy = clamp(vyRoad, -25, 25); b.y = ground;
  }
  b.i = after.i; b.s = after.s; b.d = after.d;

  // loss of control
  b.slip = clamp(d.slide + Math.max(0, use - 1) * .2, 0, 1);
  d.lock = u > 5 && d.kf < -.5 ? d.lock + dt : Math.max(0, d.lock - dt * 2); b.lock = d.lock;
  if (d.lock > (Math.abs(b.phi) > .2 ? .15 : .6)) return crash(b, 'lowside', 'Front wheel locked');
  if (d.slide > .3 && b.thr < .2 && u > 15) return crash(b, 'highside', 'Highside: throttle snapped shut during a rear slide');
  if (d.slide > .62) return crash(b, 'lowside', 'Rear tyre let go');
  if (d.th > .75) return crash(b, 'loop', 'Looped it: wheelie past the point of balance');
  if (Math.abs(b.phi) > 1.12) return crash(b, 'lowside', 'Lowside: more lean than the tyres could hold');
  b.maxPhi = Math.max(b.maxPhi, Math.abs(b.phi));
  collideRoadside(track, b);

  const tw = TYRES[b.setup.tyre];
  b.fuel = Math.max(0, b.fuel - dt * (.0016 + .0125 * b.thr * b.rpm / c.redline) * c.mpg);
  b.wear = Math.min(1, b.wear + u * dt / 400000 * tw.wear * (wx.water < .3 && tw.dryWear ? tw.dryWear : 1) * (1 + Math.min(1, Math.abs(ay) / (mu * G))));
  b.temp += (68 + 28 * b.thr * (b.rpm / c.redline) - u * .14 - b.temp) * dt * .03;
}
