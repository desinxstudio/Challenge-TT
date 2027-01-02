// Reusable vegetation clusters. Each cluster is data; each road section (or country field) lists the ones it uses.
import { fieldAt } from './trackAssembler.js';

const BROAD = ['oak', 'ash', 'lime', 'elm', 'beech', 'sycamore'], MIXED = [...BROAD, ...BROAD, 'fir', 'fir', 'spruce', 'spruce'];
const LEAF = [0xffffff, 0xeaf6c8, 0xfff2c4, 0xd6e8c0];
// n: plants per 10 m (below 1 = chance) · d: [min, spread] from boundary · h: [min, spread] height · w: width ratio
const c = (n, kinds, d, h, w = 1, colour = LEAF, drop = -.25, extra) => ({ n, kinds: [].concat(kinds), d, h, w, colour: colour && [].concat(colour), drop, ...extra });
export const CLUSTERS = {
  frontHedge: c(2, ['hedge', 'privet'], [.9, .6], [.8, .7], 1.5, null),
  backTrees: c(.5, BROAD, [16, 30], [11, 7]),
  verge: c(6, 'grass', [.7, 3.5], [.35, .3], 1.6, 0xb8d070, 0, { only: -1 }),
  streetTrees: c(3, BROAD, [2.5, 14], [9, 7]),
  gardens: c(4, ['hedge', 'privet', 'flowers'], [.8, 2], [.9, 1], 1.4, null),
  glenWood: c(5, MIXED, [2, 45], [7, 9], 1, LEAF, -.25, { near: true }),
  undergrowth: c(7, ['hedge', 'privet', 'gorse', 'bracken', 'flowers'], [1.1, 5], [.6, 1.4], 1.4, null, 0),
  wheat: c(34, 'wheat', [.9, 22], [.8, .45], 1.5, 0xfff0c0, 0, { near: true }),
  fieldTrees: c(.22, BROAD, [34, 40], [10, 6], 1.1),
  fieldGorse: c(.5, 'gorse', [.9, 0], [.7, .6], 1.5, 0xffe14a, 0),
  wood: c(5, BROAD, [3, 40], [8, 8], 1.1, LEAF, -.25, { near: true }),
  woodScrub: c(6, ['hedge', 'privet', 'bracken'], [1.2, 3], [1, 1.2], 1.5, null),
  pasture: c(12, 'grass', [.9, 10], [.35, .45], 1.6, 0xc8dc78, 0),
  loneTrees: c(.3, BROAD, [14, 60], [9, 7]),
  pastureScrub: c(.6, ['gorse', 'hedge'], [1.2, 2], [.9, 1], 1.5, null, 0),
  treeLine: c(.35, BROAD, [60, 90], [14, 8], 1.4, 0xbfd0b4),
  moorGrass: c(12, 'wheat', [.6, 18], [.35, .4], 1.7, [0xe8dcb0, 0xb9b888, 0x98a870], 0),
  moorGorse: c(9, 'gorse', [1, 30], [.8, 1.4], 1.5, 0xffffff, 0, { near: true }),
  heather: c(.55, ['flowers', 'bracken'], [1, 10], [.5, .6], 1.6, null, 0),
  bankHedge: c(5, ['hedge', 'privet'], [.8, 0], [1.3, .6], 1.6, LEAF, -.9),
};
const SETS = {
  town: ['frontHedge', 'backTrees', 'verge'], village: ['frontHedge', 'backTrees'], suburb: ['streetTrees', 'gardens'],
  glen: ['glenWood', 'undergrowth', 'bankHedge'], mountain: ['moorGrass', 'moorGorse', 'heather'],
  wheat: ['wheat', 'fieldTrees', 'fieldGorse', 'treeLine'], wood: ['wood', 'woodScrub', 'bankHedge', 'treeLine'],
  pasture: ['pasture', 'loneTrees', 'pastureScrub', 'treeLine'],
};

export function buildVegetation(b) {
  const { track, add, edge, half, free, ground, rnd } = b;
  const pick = list => list[rnd() * list.length | 0];
  const plant = (s, side, cl) => {
    const i = b.index(s), d = cl.d[0] + rnd() * (cl.near ? rnd() : 1) * cl.d[1], p = track.pos(s, side * (edge(i) + d));
    if (!free(p.x, p.z, Math.min(2, d * .8))) return;
    const { drop } = cl, height = cl.h[0] + rnd() * cl.h[1];
    const y = d < 9 ? p.y - (drop < -.5 ? drop + .35 : -drop * Math.min(1, d / 2)) - (d > 2 ? (d - 2) * .11 : 0) : Math.min(p.y - .6, ground(p.x, p.z)) - .2;
    add(pick(cl.kinds), p.x, y, p.z, rnd() * 6.28, height * cl.w, height, height * cl.w, cl.colour ? pick(cl.colour) : undefined);
  };
  for (let s = b.s0; s < b.s1; s += 10) {
    const i = b.index(s), type = track.type[i];
    for (const side of [-1, 1]) {
      for (const name of SETS[type === 'country' ? fieldAt(s, side) : type]) {
        const cl = CLUSTERS[name];
        if (cl.only && cl.only !== side) continue;
        const n = cl.n < 1 ? +(rnd() < cl.n) : cl.n;
        for (let j = 0; j < n; j++) plant(s + rnd() * 10, side, cl);
      }
      // grass along the foot of the walls
      if (type !== 'town') for (let n = 0; n < 16; n++) { const p = track.pos(s + rnd() * 10, side * (half(i) + .25 + rnd() * Math.max(.1, track.V[i] - .2))); const h = .1 + rnd() * .22; add('grass', p.x, p.y - .05, p.z, rnd() * 6, h * 2.4, h, h * 2.4, type === 'mountain' ? 0xd0bc78 : 0xc2d872); }
    }
  }
}
