import { wrapAngle, clamp } from '../track.js';

export function crash(b, type, why) { b.crash = { type, why, v: b.v, phi: b.phi }; b.event = 'crash'; }
/** Roadside walls and hedges. */
export function collideRoadside(track, b) {
  const edge = track.W[b.i] / 2 + track.V[b.i] - .35;
  if (Math.abs(b.d) <= edge) return;
  const side = Math.sign(b.d), rh = track.headingAt(b.s), rel = wrapAngle(b.h - rh), into = b.v * Math.sin(rel) * side;
  if (into > 5.5 || (Math.abs(rel) > 1.2 && b.v > 8)) return crash(b, 'collision', 'Hit the roadside');
  b.damage = Math.min(1, b.damage + Math.max(0, into) * .03 + b.v * .0004);
  const back = track.pos(b.s, side * (edge - .05));
  b.x = back.x; b.z = back.z; b.h = rh - side * clamp(Math.abs(rel), 0, .08); b.v *= .93; b.dyn.r = 0; b.dyn.vy = 0; b.event = 'scrape';
  if (b.damage >= 1) crash(b, 'damage', 'Too much damage to continue');
}
