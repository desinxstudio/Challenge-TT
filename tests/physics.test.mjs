// node tests/physics.test.mjs : calibration scenarios
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { buildTrack } from '../src/track.js';
import { createBike, stepBike } from '../src/physics.js';
const t = buildTrack(JSON.parse(readFileSync(new URL('../data/course.json', import.meta.url))));
t.W = t.W.map(() => 4000); // open skid pad
const make = (v, gear, setup) => { const b = createBike(t, 'superbike', setup, t.mark('Sulby Straight').s); b.v = v; b.gear = gear; return b; };
const go = (b, inp, sec, fps = 120, each) => { for (let i = 0; i < sec * fps && !b.crash; i++) { stepBike(t, b, { throttle: 0, brake: 0, steer: 0, assist: false, ...inp }, 'clear', 1 / fps); each?.(b); } return b; };

for (const v of [20, 40, 70]) {
  const b = make(v, v > 60 ? 6 : 3); let max = 0;
  go(b, { throttle: .3, steer: .6 }, 3, 120, k => max = Math.max(max, k.phi));
  const lean = b.phi * 57.3; go(b, { throttle: .3 }, 3);
  console.log(`corner ${v} m/s: lean ${lean.toFixed(1)}° (peak ${(max * 57.3).toFixed(1)}°), after release ${(b.phi * 57.3).toFixed(1)}° ${b.crash?.why || ''}`);
  assert.ok(!b.crash && lean > 15 && Math.abs(b.phi) < .08);
}
for (const abs of [true, false]) {
  const b = make(60, 5, { abs, preset: abs ? 'sport' : 'simulation' }); let minF = 1e9, maxComp = 0, maxR = 0, locked = 0;
  go(b, { brake: 1 }, 6, 120, k => { if (k.v > 5) { minF = Math.min(minF, k.dyn.Nr); maxComp = Math.max(maxComp, -k.susF); maxR = Math.max(maxR, k.dyn.Nf); locked = Math.max(locked, k.lock); } });
  console.log(`brake ABS=${abs}: fork ${(maxComp * 1000).toFixed(0)} mm, front load ${maxR.toFixed(0)} N, rear min ${minF.toFixed(0)} N, lock ${locked.toFixed(2)} s ${b.crash?.why || ''}`);
}
const res = [30, 60, 90, 144].map(fps => { const b = go(make(30, 2), { throttle: 1, steer: .2 }, 4, fps); return [fps, b.v, b.x, b.z, b.phi]; });
for (const r of res) console.log(`fps ${r[0]}: v ${r[1].toFixed(3)} x ${r[2].toFixed(2)} z ${r[3].toFixed(2)} lean ${(r[4] * 57.3).toFixed(2)}`);
assert.ok(res.every(r => Math.abs(r[1] - res[0][1]) < .2 && Math.hypot(r[2] - res[0][2], r[3] - res[0][3]) < 1));
const w = go(make(15, 1, { preset: 'simulation' }), { throttle: 1 }, 5);
console.log(`unaided full throttle from 54 km/h: ${w.crash?.why || 'stayed upright, pitch ' + (w.dyn.th * 57.3).toFixed(1) + '°'}`);
console.log('physics scenarios passed');
