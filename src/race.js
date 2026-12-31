// Time-trial racing: riders leave one at a time, the clock is each rider's own.
import { G, clamp } from './track.js';
import { CLASSES } from './bikes.js';
import { torqueAt, gripFor, GEARING } from './physics.js';

export const INTERVAL = 10; // seconds between riders (configurable)
export const PIT = 40;      // seconds stationary to refuel
export const POINTS = ['Glen Helen', 'Ballaugh Bridge', 'Parliament Square', 'Bungalow', 'Cronk-ny-Mona'];
export const timingStations = track => [...POINTS.map(n => ({ name: n === 'Parliament Square' ? 'Ramsey' : n === 'Ballaugh Bridge' ? 'Ballaugh' : n, s: track.mark(n).s })), { name: 'Grandstand', s: track.length }];

// Fictional riders: no real competitors are depicted.
export const NAMES = ['A. Kermode', 'J. Quilliam', 'R. Corlett', 'S. Qualtrough', 'D. Kneale', 'M. Cubbon', 'P. Kinrade', 'L. Faragher', 'T. Gelling', 'C. Moughtin', 'B. Shimmin', 'K. Teare', 'N. Cregeen', 'E. Watterson', 'F. Kelly', 'G. Christian', 'H. Costain', 'I. Radcliffe', 'O. Crellin'];

export function random(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

/** Corner-speed limit then a backward braking pass. */
export function speedProfile(track, cls, weather, water, corner = 1, brake = 1, tyre = water > .3 ? 'wet' : 'medium') {
  const c = CLASSES[cls], mu = gripFor(c, tyre, water);
  const vmax = new Float32Array(track.N), acc = mu * G * .9 * corner;
  for (let i = 0; i < track.N; i++) {
    let k = 0;
    for (let o = -4; o <= 4; o++) k += track.lineK[track.wrapI(i + o * 3)];
    let tight = 0;
    for (let o = -3; o <= 3; o++) tight += track.lineK[track.wrapI(i + o)];
    vmax[i] = Math.min(92, Math.sqrt(acc / Math.max(Math.abs(k) / 9, Math.abs(tight) / 7 * .8, 1e-5)));
  }
  for (let i = 0; corner < .7 && i < track.N; i++) { // flicking from one side to the other takes time
    const dk = Math.abs(track.lineK[track.wrapI(i + 10)] - track.lineK[track.wrapI(i - 10)]);
    if (dk > 1e-5) vmax[i] = Math.min(vmax[i], Math.max(8, Math.cbrt(1.0 * G * 40 / dk)));
  }
  if (corner < .7) { // the learner's guide takes the Governor's Bridge dip at walking-race pace
    const g = track.mark("Governor's Bridge").s;
    for (let s = g - 150; s < g + 150; s += track.ds) { const i = track.wrapI(Math.round(s / track.ds)); if (Math.abs(track.lineK[i]) > .02) for (let o = -8; o <= 8; o++) { const j = track.wrapI(i + o); vmax[j] = Math.min(vmax[j], 11); } }
  }
  const dec = Math.min(mu * G * .85, 10.2) * brake * c.brake;
  for (let n = 0; n < 2; n++) for (let i = track.N - 1; i >= 0; i--) {
    const nx = vmax[(i + 1) % track.N];
    vmax[i] = Math.min(vmax[i], Math.sqrt(nx * nx + 2 * Math.max(3, dec + G * track.slopeAt(i * track.ds)) * track.ds));
  }
  return vmax;
}

/** Longitudinal acceleration from the same engine, gearing and drag as the player's bike. */
export function accelAt(c, v, slope, mu, gearing = 'standard') {
  let best = 0;
  for (const r of c.ratios) {
    const overall = r * c.final / GEARING[gearing], rpm = Math.max(c.redline * .5, v / .31 * overall * 9.549);
    if (rpm <= c.redline) best = Math.max(best, torqueAt(c, rpm / c.redline) * overall * .9 / .31);
  }
  const m = c.mass + 85;
  const force = Math.min(best, m * G * Math.min(mu * .72, 1.05));
  return (force - .5 * 1.2 * c.cdA * .9 * v * v - m * G * .014) / m - G * slope;
}

export class Field {
  constructor(track, { cls, weather, water, count, playerNumber, laps, seed = 11, solo = false, pace = 1 }) {
    this.track = track; this.pace = pace; this.cls = cls; this.laps = laps; this.water = water;
    this.points = timingStations(track); this.rnd = random(seed);
    this.mu = gripFor(CLASSES[cls], water > .3 ? 'wet' : 'medium', water);
    this.player = { number: playerNumber, name: 'You', start: (playerNumber - 1) * INTERVAL, splits: [], me: true, s: 0, d: 0, v: 0, total: 0, done: false };
    this.clock = Math.min(0, this.player.start - 5); this.riders = [];
    const profiles = new Map();
    for (let n = 1, k = 0; n <= count && !solo; n++) {
      if (n === playerNumber) continue;
      const skill = .80 + this.rnd() * .2, style = this.rnd();
      const corner = skill * (1.02 + .06 * style), brake = skill * (1.08 - .12 * style);
      const tag = `${Math.round(corner * 25)}:${Math.round(brake * 25)}`;
      if (!profiles.has(tag)) profiles.set(tag, speedProfile(track, cls, weather, water, Math.round(corner * 25) / 25, Math.round(brake * 25) / 25));
      this.riders.push({ number: n, name: NAMES[k++ % NAMES.length], skill, style, vmax: profiles.get(tag), start: (n - 1) * INTERVAL,
        s: 0, d: 0, v: 0, lean: 0, pit: 0, splits: [], done: false, total: 0, mistake: 0, form: 1, nextRoll: 0, retired: false });
    }
    // riders who left before you are already out on the course
    while (this.clock < this.player.start - 5) this.step(.1, null);
  }
  step(dt, playerState) {
    this.clock += dt;
    const t = this.track, total = t.length * this.laps;
    const all = [...this.riders];
    if (playerState) all.push(this.player);
    for (const r of this.riders) {
      if (r.done || this.clock < r.start) continue;
      const i = Math.floor((r.s % t.length) / t.ds) % t.N;
      if (r.pit > 0) { r.pit -= dt; r.v = 0; r.lean = 0; continue; }
      if (this.clock >= r.nextRoll) {
        r.nextRoll = this.clock + 8 + this.rnd() * 10;
        r.form = 1 + (this.rnd() - .5) * .045;
        if (this.rnd() < (1 - r.skill) * .12 + .002) r.mistake = 3 + this.rnd() * 3;
      }
      r.mistake = Math.max(0, r.mistake - dt);
      let target = r.vmax[(i + Math.ceil(r.v * .12 / t.ds)) % t.N] * r.form * this.pace; // fixed for the session: no rubber-banding
      if (r.mistake > 0) target *= .86; // ran wide, gathering it up
      const a = accelAt(CLASSES[this.cls], r.v, t.slopeAt(r.s), this.mu) * (.9 + .1 * r.skill);
      r.v = Math.max(3, r.v < target ? Math.min(target, r.v + a * dt) : Math.max(target, r.v - 11 * dt));
      // racing line, moving aside to pass whoever is in the way
      let want = t.line[i] + (r.mistake > 0 ? Math.sign(-t.lineK[i] || 1) * 1.6 : 0), blocked = null;
      for (const o of all) {
        if (o === r || o.done || this.clock < o.start) continue;
        const gap = o.s - r.s, rel = ((gap % t.length) + t.length * 1.5) % t.length - t.length / 2;
        if (rel > 0 && rel < 14 + (r.v - o.v) * 1.5 && Math.abs(o.d - want) < 1.5) blocked = o;
      }
      const half = t.W[i] / 2 - .8;
      if (blocked) {
        const side = blocked.d > 0 ? -1 : 1;
        want = clamp(blocked.d + side * 1.9, -half, half);
        if (Math.abs(want - blocked.d) < 1.2 || Math.abs(t.lineK[i]) > .02) r.v = Math.min(r.v, Math.max(blocked.v, r.v - 6 * dt));
      }
      r.d += clamp(clamp(want, -half, half) - r.d, -2.8 * dt, 2.8 * dt);
      r.lean = clamp(Math.atan(r.v * r.v * t.lineK[i] / G), -.93, .93);
      r.s += r.v * dt;
      this.time(r, r.s - r.v * dt, r.s);
      const lapNow = Math.floor(r.s / t.length); // refuel after laps 2 and 4
      if (lapNow > Math.floor((r.s - r.v * dt) / t.length) && lapNow % 2 === 0 && lapNow < this.laps) r.pit = PIT;
      if (r.s >= total) { r.done = true; r.total = r.splits[r.splits.length - 1]; r.s = total; }
    }
  }
  /** Record split times crossed between two race distances. */
  time(r, from, to) {
    const n = this.points.length, lap = Math.floor(r.splits.length / n);
    if (lap >= this.laps) return null;
    const p = this.points[r.splits.length % n], mark = lap * this.track.length + p.s;
    if (to < mark) return null;
    r.splits.push(this.clock - r.start);
    return { index: r.splits.length - 1, name: p.name, time: r.splits[r.splits.length - 1], lap };
  }
  /** Order at a timing point: only riders who have reached it have a time. */
  board(index) {
    const rows = [this.player, ...this.riders].map(r => ({ r, t: index < 0 ? null : r.splits[index] ?? null }));
    rows.sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9) || a.r.number - b.r.number);
    return rows;
  }
}
