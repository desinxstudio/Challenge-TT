// Single-track motorcycle model. The bike is free in the world: the road is only a surface
// it can ride on or leave. Lean is an inverted pendulum; the virtual rider steers to create it,
// so the handlebar moves AGAINST the turn first (counter-steering).
import { G, clamp, wrapAngle } from './track.js';
import { CLASSES, TYRES, WEATHER, DEFAULT_SETUP } from './bikes.js';

const WB = 1.42, B = .70, HCG = .62, RHO = 1.2, RW = .31, IDLE = 1800, RIDER = 72;
const SUSP = { soft: { f: 1.8, z: .55, agility: .93 }, standard: { f: 2.3, z: .7, agility: 1 }, stiff: { f: 3.0, z: .75, agility: 1.06 } };
export const GEARING = { short: 1.08, standard: 1, long: .93 };

export function torqueAt(c, frac) {
  const t = c.curve;
  for (let i = 1; i < t.length; i++) if (frac <= t[i][0])
    return c.peakTorque * (t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (frac - t[i - 1][0]) / (t[i][0] - t[i - 1][0]));
  return c.peakTorque * t[t.length - 1][1];
}
export function gripFor(c, tyre, water) {
  const t = TYRES[tyre];
  return c.mu * (t.dry + (t.wet - t.dry) * clamp(water / .7, 0, 1)) * (1 - .06 * Math.max(0, water - .7) / .3);
}

export function createBike(track, cls, setup = {}, s = 0, d = 0) {
  const c = CLASSES[cls], p = track.pos(s, d);
  return { c, setup: { ...DEFAULT_SETUP, ...setup }, x: p.x, z: p.z, y: p.y, h: p.h, i: Math.round(s / track.ds) % track.N, s, d,
    v: 0, vy: 0, phi: 0, phid: 0, delta: 0, gear: 1, rpm: IDLE, cut: 0, thr: 0, bf: 0, br: 0, pitch: 0, pitchV: 0,
    susF: 0, susFv: 0, susR: 0, susRv: 0, slip: 0, air: 0, ax: 0, alat: 0, lock: 0, over: 0, damage: 0, fuel: c.tank,
    temp: 60, tyreTemp: .6, wear: 0, crash: null, dist: 0, maxPhi: 0, target: 0, event: null, tcActive: false, absActive: false };
}

/** in: {throttle 0..1, brake 0..1, rear 0..1, steer -1..1, tuck bool, assist bool, shift -1|0|1, manual bool} */
export function stepBike(track, b, inp, weather, dt) {
  if (b.crash) return;
  const c = b.c, set = b.setup, sus = SUSP[set.suspension], wx = WEATHER[weather], m = c.mass + RIDER + b.fuel * .75;
  b.event = null;
  const loc = track.locate(b.x, b.z, b.i); b.i = loc.i; b.s = loc.s; b.d = loc.d;
  const half = track.W[b.i] / 2, edge = half + track.V[b.i], offRoad = Math.abs(b.d) > half + .25;
  const roadH = track.headingAt(b.s), psi = wrapAngle(b.h - roadH), slope = track.slopeAt(b.s) * Math.cos(psi);

  // the wrist opens more gently the further the bike is leaned, and snaps shut quickly
  b.thr += (inp.throttle - b.thr) * Math.min(1, dt * (inp.throttle > b.thr ? 8 - 4 * Math.min(1, Math.abs(b.phi)) : 11));
  // lever pressure builds progressively as the fork loads, and is let off faster
  b.bf += (inp.brake - b.bf) * Math.min(1, dt * (inp.brake > b.bf ? 5.5 : 11));
  b.br += ((inp.rear || 0) - b.br) * Math.min(1, dt * 8);

  // grip
  b.tyreTemp += ((b.v > 20 ? 1 - .25 * wx.water : .7) - b.tyreTemp) * dt * .008;
  let mu = gripFor(c, set.tyre, wx.water) * (.9 + .1 * b.tyreTemp) * (1 - .12 * b.wear) * (1 - .15 * b.damage);
  mu *= 1 - Math.min(.12, (Math.abs(b.susFv) + Math.abs(b.susRv)) * (set.suspension === 'stiff' ? .12 : .06));
  if (offRoad) mu *= .55;
  const grounded = b.air <= 0;
  const muNow = grounded ? mu : 0;

  // ---- powertrain
  const overall = c.ratios[b.gear - 1] * c.final / GEARING[set.gearing];
  const wheelRpm = b.v / RW * overall * 60 / (2 * Math.PI);
  const launch = c.redline * .62;
  // clutch slip off the line: the crank has inertia, so revs build instead of jumping to launch speed
  const free = b.gear === 1 ? IDLE + (launch - IDLE) * b.thr : IDLE;
  b.clutch = Math.min(free, (b.clutch ?? IDLE) + 8000 * dt);
  b.rpm = Math.max(wheelRpm, b.clutch);
  if (inp.manual) {
    if (inp.shift > 0 && b.gear < 6) { b.gear++; b.cut = .06; b.event = 'shift'; }
    if (inp.shift < 0 && b.gear > 1 && wheelRpm * c.ratios[b.gear - 2] / c.ratios[b.gear - 1] < c.redline * 1.03) { b.gear--; b.event = 'shift'; }
  } else if (b.cut <= 0) {
    if (b.rpm > c.redline * .96 && b.gear < 6) { b.gear++; b.cut = .06; b.event = 'shift'; }
    else if (b.gear > 1 && (b.shiftWait || 0) <= 0 && wheelRpm * c.ratios[b.gear - 2] / c.ratios[b.gear - 1] < c.redline * (b.thr > .5 ? .72 : .84)) { b.gear--; b.cut = .08; b.event = 'shift'; b.shiftWait = .18; b.blip = .14; }
  }
  b.cut -= dt; b.shiftWait = (b.shiftWait || 0) - dt; b.blip = Math.max(0, (b.blip || 0) - dt);
  // clutch feed: the lever comes out over about half a second from a standstill
  b.bite = b.v < .5 && b.thr < .1 ? 0 : Math.min(1, (b.bite || 0) + dt * 2);
  let drive = 0;
  if (b.cut <= 0 && b.rpm < c.redline * 1.01 && b.fuel > 0)
    drive = b.thr * torqueAt(c, b.rpm / c.redline) * overall * .9 / RW * (1 - .25 * b.damage);
  if (b.gear === 1 && wheelRpm < launch) drive *= .45 + .55 * b.bite;
  const engineBrake = b.v > 2 ? (1 - b.thr) * .16 * c.peakTorque * (b.rpm / c.redline) * overall / RW : 0;

  // ---- loads (weight transfer uses last step's acceleration)
  const N0 = m * G * Math.cos(Math.atan(slope));
  const Nf = clamp(N0 * B / WB - m * b.ax * HCG / WB, 0, N0), Nr = N0 - Nf;
  const cphi = Math.max(.35, Math.cos(b.phi));
  const latUse = clamp(Math.abs(b.alat) / Math.max(.1, muNow * G), 0, 1);
  const longRoom = Math.sqrt(1 - latUse * latUse); // friction ellipse

  // traction control and anti-wheelie
  b.tcActive = false;
  const rearCap = muNow * Math.max(Nr, m * G * .5) * longRoom;
  const wheelieCap = m * G * B / HCG;
  if (set.tc > 0) {
    const cap = Math.min(rearCap * (1.16 - .05 * set.tc), wheelieCap * (1.06 - .035 * set.tc));
    if (drive > cap && grounded) { drive = cap; b.tcActive = true; }
    if (b.pitch > .04) { drive *= Math.max(.25, 1 - (b.pitch - .04) * (3 + set.tc * 3)); b.tcActive = true; }
  }
  // wheelspin and rear slide
  const spin = grounded ? drive - rearCap : 0;
  if (spin > 0 && b.v > 4) b.slip += spin / (m * G) * (.3 + Math.abs(Math.sin(b.phi)) * 3.2) * dt;
  else b.slip = Math.max(0, b.slip - dt * (b.thr < .3 && b.slip > .3 ? 2.6 : .7));
  if (b.slip > .34 && b.thr < .25 && b.v > 15) return crash(b, 'highside', 'Highside: throttle snapped shut during a rear slide');
  if (b.slip > .62) return crash(b, 'lowside', 'Lowside: too much throttle while leaned over');
  drive = Math.min(drive, Math.max(0, rearCap) * 1.02);
  // lean-sensitive traction control: keep enough front grip to hold the line
  if (!set.real && set.tc > 0 && grounded && b.v > 6) {
    const need = Math.min(.97, (Math.tan(Math.min(1, Math.abs(b.phi))) + .25) / Math.max(.1, muNow));
    const axMax = muNow * G * Math.sqrt(Math.max(0, 1 - need * need) / .8);
    const most = m * Math.max(2.5, axMax) + .5 * RHO * c.cdA * b.v * b.v;
    if (drive > most) { drive = most; b.tcActive = true; }
  }

  // brakes
  const maxBrake = c.brake * set.brakeForce * m * G * 1.25;
  let fFront = b.bf * maxBrake * set.brakeBias, fRear = (b.bf * (1 - set.brakeBias) + b.br * .35) * maxBrake;
  const capF = muNow * Nf * longRoom, capR = muNow * Nr * longRoom;
  b.absActive = false;
  if (b.v > 3 && grounded) {
    if (fFront > capF) {
      if (set.abs) { fFront = capF; b.absActive = true; }
      else { fFront = capF * .75; b.lock += dt; }
    } else b.lock = Math.max(0, b.lock - dt * 2);
    if (fRear > capR) { if (set.abs) { fRear = capR; b.absActive = true; } else { fRear = capR * .8; b.slip = Math.min(.3, b.slip + dt * .25); } }
  } else b.lock = 0;
  if (b.lock > (Math.abs(b.phi) > .2 ? .12 : .45)) return crash(b, 'lowside', 'Front wheel locked');
  // cornering ABS: ease the brakes to leave the tyres enough to hold the lean
  if (!set.real && set.abs && grounded && b.v > 8) {
    const lean = Math.max(Math.abs(b.phi), inp.assist ? Math.abs(b.target || 0) : 0);
    const need = Math.min(.95, (Math.tan(Math.min(1, lean)) + .35) / Math.max(.1, muNow));
    const most = m * Math.max(3, muNow * G * Math.sqrt((1 - need * need) / .8));
    const have = fFront + fRear;
    if (have > most) { fFront *= most / have; fRear *= most / have; b.absActive = true; }
  }
  if (!grounded) { fFront = 0; fRear = 0; drive *= .2; }

  // sitting up on the brakes is an air brake; full tuck on a flat-out straight cuts drag
  const flatOut = inp.tuck || (b.thr > .85 && Math.abs(b.phi) < .12 && b.v > 45);
  const drag = .5 * RHO * c.cdA * (b.bf > .3 ? 1.28 : flatOut ? .9 : 1.12) * (1 + .1 * b.damage) * b.v * b.v;
  const roll = b.v > .3 ? m * G * (.014 + (offRoad ? .25 : 0)) : 0;
  const retard = fFront + fRear + (grounded ? engineBrake : 0) + drag + roll;
  let ax = (drive - retard) / m - G * slope;
  if (b.v <= .1 && ax < 0) ax = 0;
  b.ax += (ax - b.ax) * Math.min(1, dt * 12);
  b.v = Math.max(0, b.v + ax * dt);

  // ---- wheelie
  const lift = grounded ? (drive - retard) / m - G * B / HCG : 0;
  if (lift > 0 || b.pitch > 0) {
    b.pitchV += (lift > 0 ? lift * .8 : (ax - G * B / HCG) * .9) * dt;
    b.pitchV *= 1 - dt * 1.5;
    b.pitch += b.pitchV * dt;
    if (b.pitch <= 0) { b.pitch = 0; if (b.pitchV < -.8) b.susFv -= .8; b.pitchV = 0; }
    if (b.pitch > .75) return crash(b, 'loop', 'Looped it: wheelie past the point of balance');
  }

  // ---- steering and lean
  // body position: once the rider's weight is inside, the bike rolls in faster
  b.hang = (b.hang || 0) + ((inp.assist ? clamp((b.target || 0) * 1.6, -1, 1) : inp.steer) - (b.hang || 0)) * Math.min(1, dt * 4);
  const weight = .95 + .12 * Math.min(1, Math.abs(b.hang));
  // trail braking loads the front and sharpens turn-in; a hard grab makes the bike stand up and resist
  const trail = 1 + .14 * clamp(Math.min(b.bf, .9 - b.bf) / .3, 0, 1) - .2 * clamp((b.bf - .65) / .35, 0, 1);
  const agility = c.roll * sus.agility * weight * trail * (1 - .2 * b.damage) / (1 + b.v / 140);
  const gripAcc = muNow * G * Math.sqrt(Math.max(.05, 1 - (Math.min(Math.abs(ax), muNow * G) / Math.max(.1, muNow * G)) ** 2 * .8));
  const limit = Math.atan(set.real ? mu * 1.12 : Math.min(mu * .76, Math.max(.2, gripAcc / G * .82)));
  let target;
  if (inp.assist) {
    // assist: player moves the chosen line, the rider works out the lean to hold it
    const ahead = b.s + b.v * .26; // roll takes time, so look a little down the road
    const want = clamp(track.lerpAt(track.line, ahead) + inp.steer * 2.6, -(half - .85), half - .85);
    const lineRate = (track.lerpAt(track.line, ahead + 4) - track.lerpAt(track.line, ahead - 4)) / 8;
    const err = b.d - want, errRate = b.v * (Math.sin(psi) - lineRate * Math.cos(psi));
    let k = 0;
    for (const o of [-8, 0, 8]) k += track.lerpAt(track.lineK, ahead + o) / 3;
    const acc = b.v * b.v * k + clamp(-1.3 * err - 2.3 * errRate, -4, 4);
    const soft = limit * clamp((b.v - 3) / 6, 0, 1); // no big lean at walking pace
    target = clamp(Math.atan(acc / G), -soft, soft);
  } else target = inp.steer * Math.min(.96, Math.atan(mu * (set.real ? 1.06 : 1.01))); // full lock is the very edge of the tyres
  if (b.pitch > .2) target *= .5;
  b.target = target;

  // Below about 55 km/h a bike is steered more than it is leaned: the lean follows the turn.
  if (b.v < 15) {
    let wantAcc = 0;
    if (inp.assist) {
      const look = clamp(b.v * .8, 5, 14), ts = b.s + look;
      const tp = track.pos(ts, clamp(track.lerpAt(track.line, ts) + inp.steer * 2, -(half - .5), half - .5));
      const dx = tp.x - b.x, dz = tp.z - b.z;
      wantAcc = 2 * b.v * b.v * Math.sin(wrapAngle(Math.atan2(dx, -dz) - b.h)) / (Math.hypot(dx, dz) || 1);
    } else wantAcc = b.v * b.v * Math.tan(inp.steer * (.62 - b.v * .022)) / WB;
    const most = Math.min(gripAcc, b.v * b.v / 3.2); // steering lock
    b.alat += (clamp(wantAcc, -most, most) - b.alat) * Math.min(1, dt * 12);
    b.delta = Math.atan(b.alat * WB / Math.max(1, b.v * b.v));
    const lean = Math.atan(b.alat / G);
    b.phid = (lean - b.phi) * 6; b.phi += b.phid * dt;
    if (b.v > .3) b.h += b.alat / b.v * dt;
  } else if (grounded) {
    const rate = agility * (inp.assist ? 1.7 : 1);
    // a rider never rolls faster than the front tyre can stop again
    const spare = Math.max(2.5, (gripAcc * Math.cos(target) - G * Math.sin(Math.abs(target))) / HCG);
    const arrest = Math.sqrt(2 * spare * Math.abs(target - b.phi)) * .85;
    const wantRate = clamp((target - b.phi) * 6, -Math.min(rate, arrest), Math.min(rate, arrest));
    const wantAcc = clamp((wantRate - b.phid) * 10, -13, 13);
    const demand = (G * Math.sin(b.phi) - HCG * wantAcc) / cphi;
    b.alat = clamp(demand, -gripAcc, gripAcc);
    b.delta = Math.atan(demand * WB / (b.v * b.v));
    const acc = (G * Math.sin(b.phi) - b.alat * Math.cos(b.phi)) / HCG;
    b.phid = clamp(b.phid + acc * dt, -4, 4);
    b.phi += b.phid * dt;
    b.over = Math.abs(demand) > gripAcc + 1.2 ? b.over + dt : Math.max(0, b.over - dt);
    // the path is that of the centre of mass: tyre force plus the roll motion above it
    const cg = clamp(b.alat + HCG * acc * cphi, -gripAcc, gripAcc);
    b.h += (cg / b.v + Math.sign(b.phi) * b.slip * .25) * dt;
    if (Math.abs(b.phi) > 1.1) return crash(b, 'lowside', 'Lowside: more lean than the tyres could hold');
  }
  // real crashes: braking and cornering share one front tyre
  if (set.real && grounded && b.v > 12) {
    const lean = Math.abs(b.phi), use = Math.hypot(Math.tan(Math.min(1.2, lean)) / mu, lean > .25 ? b.bf * 1.12 * set.brakeForce / mu : 0);
    b.strain = use > 1.08 ? (b.strain || 0) + dt : Math.max(0, (b.strain || 0) - dt * 2);
    if (b.strain > .22) return crash(b, b.bf > .5 ? 'lowside' : 'highside', b.bf > .5 ? 'Front folded: too much brake for that lean' : 'Tyres let go: too fast for the corner');
  }
  b.maxPhi = Math.max(b.maxPhi, Math.abs(b.phi));

  // ---- move, then ride over crests
  b.x += Math.sin(b.h) * b.v * dt; b.z -= Math.cos(b.h) * b.v * dt; b.dist += b.v * dt;
  const after = track.locate(b.x, b.z, b.i);
  const ground = track.lerpAt(track.Y, after.s), groundVy = (ground - track.lerpAt(track.Y, b.s)) / dt;
  const freeVy = b.vy - G * dt, freeY = b.y + freeVy * dt;
  if (b.v > 20 && freeY > ground + .04) { b.air += dt; b.vy = freeVy; b.y = freeY; }
  else {
    if (b.air > .08) {
      const impact = Math.max(0, groundVy - b.vy);
      b.susFv -= impact * .25; b.susRv -= impact * .3; b.event = 'land';
      if (impact > 7 || (Math.abs(b.phi) > .7 && b.air > .4)) return crash(b, 'highside', 'Heavy landing');
    }
    b.air = 0; b.vy = clamp(groundVy, -25, 25); b.y = ground;
  }
  b.i = after.i; b.s = after.s; b.d = after.d;

  // suspension: spring-damper excited by load transfer and road texture
  const w = 2 * Math.PI * sus.f;
  const bump = Math.sin(b.dist * 1.7) * .6 + Math.sin(b.dist * .53 + 1.3) * .4;
  for (const [x, v, load, rest] of [['susF', 'susFv', Nf, N0 * B / WB], ['susR', 'susRv', Nr, N0 * (1 - B / WB)]]) {
    const goal = -(load - rest) / (m * G) * .12 * (2.3 / sus.f) ** 2;
    b[v] += (w * w * (goal - b[x]) - 2 * sus.z * w * b[v] + bump * Math.min(b.v / 40, 1.4) * 1.6) * dt;
    b[x] = clamp(b[x] + b[v] * dt, -.09, .09);
  }

  // ---- walls, hedges, fences
  const e2 = track.W[b.i] / 2 + track.V[b.i] - .35;
  if (Math.abs(b.d) > e2) {
    const side = Math.sign(b.d), rh = track.headingAt(b.s), rel = wrapAngle(b.h - rh);
    const into = b.v * Math.sin(rel) * side;
    if (into > 5.5 || (Math.abs(rel) > 1.2 && b.v > 8)) return crash(b, 'collision', 'Hit the roadside');
    b.damage = Math.min(1, b.damage + Math.max(0, into) * .03 + b.v * .0004);
    const back = track.pos(b.s, side * (e2 - .05));
    b.x = back.x; b.z = back.z; b.h = rh - side * Math.min(.08, Math.abs(rel)); b.v *= .93; b.event = 'scrape';
    if (b.damage >= 1) return crash(b, 'damage', 'Too much damage to continue');
  }

  // ---- consumables: about 12 litres a lap for a 1000
  b.fuel = Math.max(0, b.fuel - dt * (.0016 + .0125 * b.thr * b.rpm / c.redline) * c.mpg);
  const tw = TYRES[set.tyre];
  b.wear = Math.min(1, b.wear + b.v * dt / 400000 * tw.wear * (wx.water < .3 && tw.dryWear ? tw.dryWear : 1) * (1 + latUse));
  b.temp += (68 + 28 * b.thr * (b.rpm / c.redline) - b.v * .14 - b.temp) * dt * .03;
}

function crash(b, type, why) { b.crash = { type, why, v: b.v, phi: b.phi }; b.event = 'crash'; }
