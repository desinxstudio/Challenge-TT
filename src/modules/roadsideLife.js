// Race-day dressing: spectators, parked cars, avenue trees, marshal tents and advert boards.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/utils/BufferGeometryUtils.js';

const SHIRTS = [0xc23b32, 0x2f6fb5, 0xe8e6df, 0x33363d, 0x2f8a5b, 0xe2a62c, 0x7b8794, 0xd76d8a];
const CARS = [0x1f4fa8, 0xb3231f, 0xd9dcdf, 0x22252a, 0x6d747c];
const ADS = [['MANX ROAD OILS', '#c81f25', '#fff'], ['SNAEFELL TYRES', '#ffd23f', '#111'], ['ELLAN VANNIN ALES', '#123b63', '#fff'], ['PEEL LEATHERS', '#f1f1ec', '#14213a']];

function register(kit) {
  const { KINDS, mat } = kit, box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const limb = (r0, r1, h, x, y) => new THREE.CylinderGeometry(r0, r1, h, 6).translate(x, y, 0);
  KINDS.legs = [mergeGeometries([limb(.09, .065, .86, -.11, .43), limb(.09, .065, .86, .11, .43)]), mat({ color: 0x2b3142 })];
  KINDS.torso = [mergeGeometries([limb(.23, .16, .62, 0, 1.16), limb(.06, .05, .6, -.28, 1.13), limb(.06, .05, .6, .28, 1.13)]), mat({ color: 0xffffff })];
  KINDS.head = [new THREE.SphereGeometry(.13, 9, 7).translate(0, 1.63, 0), mat({ color: 0xffffff })];
  KINDS.carbody = [mergeGeometries([box(1.75, .55, 4.1, 0, .62, 0), box(1.6, .12, 2.1, 0, 1.47, -.25)]), mat({ color: 0xffffff, roughness: .3, metalness: .35 })];
  KINDS.carglass = [box(1.62, .52, 2.2, 0, 1.15, -.25), mat({ color: 0x1b2630, roughness: .12, metalness: .5 })];
  KINDS.wheels = [mergeGeometries([-1.35, 1.35].map(z => new THREE.CylinderGeometry(.34, .34, 1.85, 12).rotateZ(Math.PI / 2).translate(0, .34, z))), mat({ color: 0x17181a })];
  KINDS.tent = [new THREE.ConeGeometry(2.4, 1.3, 4).rotateY(Math.PI / 4).translate(0, 2.9, 0), mat({ color: 0xf4f4f0 })];
}

export function buildRoadsideLife(b) {
  const { track, kit, add, mesh, edge, free, rnd, ground } = b;
  if (!kit.KINDS.legs) register(kit);
  const pick = list => list[rnd() * list.length | 0];
  const place = (s, side, d, r) => {
    const i = b.index(s), p = track.pos(s, side * (edge(i) + d));
    if (!free(p.x, p.z, r)) return null;
    return { ...p, y: d < 4 ? p.y - .12 : Math.min(p.y - .3, ground(p.x, p.z)) };
  };
  const person = (s, side, d) => {
    const p = place(s, side, d, .4); if (!p) return;
    const ry = -p.h + side * Math.PI / 2, k = .92 + rnd() * .14;
    add('legs', p.x, p.y, p.z, ry, k, k, k); add('torso', p.x, p.y, p.z, ry, k, k, k, pick(SHIRTS)); add('head', p.x, p.y, p.z, ry, k, k, k, pick([0xd9a684, 0xc08a66, 0xe8bfa0, 0x8a5a3c]));
  };
  for (let s = b.s0; s < b.s1; s += 10) {
    const i = b.index(s), type = track.type[i], built = type === 'town' || type === 'village' || type === 'suburb';
    for (const side of [-1, 1]) {
      // crowds: lines through the towns, small groups out in the country
      const gathering = built ? Math.floor(s / 90) % 3 !== 2 && side < 0 : Math.floor(s / 260) % 5 === 1 && side === (Math.floor(s / 520) % 2 ? 1 : -1);
      if (gathering) for (let n = 0; n < 6; n++) if (rnd() < .7) person(s + n * 1.6 + rnd(), side, .9 + rnd() * 1.4);
      if (type === 'town' && side < 0 && s % 20 === 0) { // avenue trees
        const p = place(s + 4, side, 3.4, .8), h = 12 + rnd() * 5; if (p) add(pick(['ash', 'lime', 'beech', 'sycamore']), p.x, p.y - .4, p.z, rnd() * 6, h, h, h, 0xeaf6c8);
      }
      if (built && rnd() < .12) {
        const p = place(s + 5, side, 3, 1.2);
        if (p) { const ry = -p.h; add('carbody', p.x, p.y, p.z, ry, 1, 1, 1, pick(CARS)); add('carglass', p.x, p.y, p.z, ry); add('wheels', p.x, p.y, p.z, ry); }
      }
    }
    if (s % 600 === 300) { // marshal post
      const p = place(s, 1, 4.5, 2.5);
      if (p) { add('tent', p.x, p.y, p.z, -p.h); for (const o of [-1.4, 1.4]) add('metal', p.x + Math.cos(p.h) * o, p.y, p.z + Math.sin(p.h) * o, 0, .08, 2.3, .08); person(s + 2, 1, 2.2); }
    }
    // advert boards along the outside of bends
    if (s % 20 === 0 && type !== 'mountain' && Math.abs(track.K[i]) > .004) {
      const side = -Math.sign(track.K[i]), p = track.pos(s, side * (edge(i) - .05)), [label, bg, fg] = ADS[(s / 20) % ADS.length | 0];
      const m = mesh(new THREE.PlaneGeometry(4, .75), kit.sign(label, 4, .75, bg, fg)); m.position.set(p.x, p.y + 1.15, p.z); m.rotation.y = -p.h - side * Math.PI / 2;
    }
  }
}
