// node tests/sim.test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { buildTrack, wrapAngle, clamp } from '../src/track.js';
import { createBike, stepBike } from '../src/physics.js';
import { Field, speedProfile } from '../src/race.js';

const t = buildTrack(JSON.parse(readFileSync(new URL('../data/course.json', import.meta.url))));
const fmt = s => `${s / 60 | 0}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const ok = (m) => console.log('ok  ', m);
assert.ok(Math.abs(t.length - 60718) < 300); ok(`course length ${(t.length / 1000).toFixed(2)} km`);

// counter-steering: to lean right the bars first go left
let b = createBike(t, 'superbike', {}, 200); b.v = 40; b.gear = 4;
stepBike(t, b, { throttle: .3, brake: 0, steer: 1, assist: false }, 'clear', 1 / 120);
assert.ok(b.delta < 0, `delta ${b.delta}`); ok('counter-steer: first handlebar movement opposes the turn');

// straight-line performance on Sulby Straight
b = createBike(t, 'superbike', {}, t.mark('Sulby Straight').s - 60);
let top = 0, t100 = null;
for (let i = 0; i < 120 * 30 && !b.crash && b.s < t.mark('Sulby Straight').s + 600; i++) {
  stepBike(t, b, { throttle: 1, brake: 0, steer: 0, assist: true, tuck: true }, 'clear', 1 / 120);
  top = Math.max(top, b.v); if (!t100 && b.v > 27.8) t100 = i / 120;
}
assert.ok(!b.crash, b.crash?.why);
ok(`superbike 0-100 km/h ${t100.toFixed(1)} s, ${(top * 3.6).toFixed(0)} km/h by the end of Sulby Straight`);
assert.ok(t100 > 2 && t100 < 5 && top * 3.6 > 235);

const stopping = weather => {
  const k = createBike(t, 'superbike', {}, t.mark('Sulby Straight').s); k.v = 50; k.gear = 5;
  let n = 0; while (k.v > 10 && n < 2000 && !k.crash) { stepBike(t, k, { throttle: 0, brake: 1, steer: 0, assist: true }, weather, 1 / 120); n++; }
  return k.dist;
};
const dry = stopping('clear'), wet = stopping('rain');
assert.ok(wet > dry * 1.2); ok(`braking 180→36 km/h: dry ${dry.toFixed(0)} m, heavy rain ${wet.toFixed(0)} m`);

// no brakes into the Ramsey Hairpin must end badly
b = createBike(t, 'superbike', {}, t.mark('Ramsey Hairpin').s - 250); b.v = 55; b.gear = 5;
for (let i = 0; i < 120 * 12 && !b.crash; i++) stepBike(t, b, { throttle: .6, brake: 0, steer: 0, assist: true }, 'clear', 1 / 120);
assert.ok(b.crash); ok(`overspeed at Ramsey Hairpin: ${b.crash.why}`);

// a scripted rider must be able to complete the whole course on each class
for (const cls of ['superbike', 'supersport', 'sportbike']) {
  const vmax = speedProfile(t, cls, "clear", 0, .66, .68);
  const k = createBike(t, cls); let time = 0, prog = 0, last = 0, crashes = [];
  while (prog < t.length && time < 2400) {
    let target = 999;
    for (let a = 0; a < 12; a++) target = Math.min(target, vmax[(k.i + Math.round((k.v * .25 + a) / t.ds)) % t.N]);
    const err = target - k.v;
    stepBike(t, k, { throttle: clamp(err * .5 + .25, 0, 1), brake: clamp(-err * .22, 0, 1), steer: 0, assist: true, tuck: err > 3 }, 'clear', 1 / 120);
    time += 1 / 120;
    let d = k.s - last; if (d < -t.length / 2) d += t.length; if (d > 0 && d < 50) prog += d; last = k.s;
    if (k.crash) {
      crashes.push(`${t.whereAt(k.s)} @${k.s.toFixed(0)} ${k.crash.why} v=${k.v.toFixed(0)}`);
      const p = t.pos(k.s + 5); Object.assign(k, { crash: null, x: p.x, z: p.z, h: p.h, y: p.y, v: 8, phi: 0, phid: 0, slip: 0, lock: 0, pitch: 0, vy: 0, damage: 0, gear: 1 });
      if (crashes.length > 25) break;
    }
  }
  console.log(`     ${cls}: lap ${fmt(time)}, ${(t.length / time * 3.6).toFixed(0)} km/h average, ${crashes.length} crashes`);
  crashes.slice(0, 12).forEach(c => console.log('       ', c));
  assert.equal(crashes.length, 0, `${cls} crashed`);
  assert.ok(time > 960 && time < 1500);
}
ok('full laps completed');

// timed-start race
const f = new Field(t, { cls: 'superbike', weather: 'clear', water: 0, count: 12, playerNumber: 5, laps: 1 });
assert.ok(f.riders.filter(r => r.s > 0).length === 4); ok('only the four earlier starters are on the road at your start');
while (f.riders.some(r => !r.done) && f.clock < 3000) f.step(.05, null);
const times = f.riders.map(r => r.total);
assert.ok(f.riders.every(r => r.done && r.splits.length === 6));
ok(`AI lap times ${fmt(Math.min(...times))} to ${fmt(Math.max(...times))}`);
assert.ok(Math.min(...times) > 930 && Math.max(...times) < 1500);
