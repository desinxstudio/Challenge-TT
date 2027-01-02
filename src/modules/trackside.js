// Trackside props: fences, tyre walls, bales, poles, lamps, rocks, sheep, name boards and mile posts.
import { fieldAt } from './trackAssembler.js';

const MILE = 1609.34;
export function buildTrackside(b) {
  const { track, kit, add, edge, free, ground, rnd, board, inside } = b, { sign } = kit;
  for (let s = b.s0; s < b.s1; s += 10) {
    const i = b.index(s), type = track.type[i], built = type === 'town' || type === 'village' || type === 'suburb';
    for (const side of [-1, 1]) {
      const e = edge(i);
      if (type === 'mountain') {
        const at = d => track.pos(s + rnd() * 6, side * (e + d));
          const p = at(.3); add('post', p.x, p.y - .2, p.z, -p.h, .14, 1.3, .14);
          for (const y of [.55, .95]) { const m = track.pos(s + 5, side * (e + .3)); add('wire', m.x, m.y + y, m.z, -m.h, .03, .03, 10.1); }
          if (rnd() < .45) { const q = at(3 + rnd() * 30), size = .3 + rnd() * 1.1; add('rock', q.x, ground(q.x, q.z), q.z, rnd() * 6, size, size * .6, size); }
          if (rnd() < .07) { const q = at(6 + rnd() * 30); if (free(q.x, q.z, 2)) add('sheep', q.x, ground(q.x, q.z), q.z, rnd() * 6); }
      }
        // wooden post-and-rail fence beside the wheat
        if (type === 'country' && fieldAt(s, side) === 'wheat') for (let o = 0; o < 10; o += 2.5) {
          const p = track.pos(s + o, side * (e + .15)); add('post', p.x, p.y - .2, p.z, -p.h, .13, 1.25, .13);
        }
        // tyre walls: outside of bends, and long runs through the towns
        const bend = Math.abs(track.K[i]) > .006 && Math.sign(track.K[i]) !== side;
        if (type !== 'mountain' && (bend || (built && side > 0 && Math.floor(s / 130) % 3 === 0))) for (let o = 0; o < 10; o += .82) {
          const p = track.pos(s + o, side * (edge(i) - .38)); add('tyres', p.x, p.y - .04, p.z, 0, 1, 1, 1);
        }
    }
      // bales on the outside of tight corners
      if (Math.abs(track.K[i]) > .012) { const side = -Math.sign(track.K[i]); for (let n = 0; n < 6; n++) { const q = s + n * 1.6, p = track.pos(q, side * (edge(i) - .85)); add('bale', p.x, p.y, p.z, -p.h, .5, 1, 1, n % 4 < 2 ? 0xd8322c : 0xf2f2f2); } }
      if (s % 40 === 0 && type !== 'mountain') {
        const p = track.pos(s, -(edge(i) + .9)); if (free(p.x, p.z, .3)) {
          if (type === 'town' || type === 'suburb') { add('metal', p.x, p.y, p.z, -p.h, .16, 7.5, .16); add('lamp', p.x, p.y + 7.6, p.z, 0); }
          else { add('pole', p.x, p.y - .2, p.z, -p.h, 1, 8, 1); const m = track.pos(s + 20, -(edge(i) + .9)); for (const y of [7.4, 7.0]) add('wire', m.x, (p.y + m.y) / 2 + y, m.z, -m.h, .025, .025, 40); }
        }
      }
    }
    for (const m of track.marks) if (inside(m.s) && m.s > 1) board(m.s, -1, sign(m.name.toUpperCase(), 3.4, .8, '#ffffff', '#111111'), 3.4, .8, 2.1);
    for (let n = 1; n <= 37; n++) if (inside(n * MILE)) board(n * MILE, 1, sign(`${n}`, .9, .9, '#10324a', '#ffd23f'), .9, .9, 1.9);
}
