// Building assets: a parametric house prefab, per-section building rules and the named landmarks.
import * as THREE from 'three';

function createHouse(b) {
  const { track, kit, add, edge, free, rnd } = b, { WALLS } = kit;
    const house = (s, side, back, w, depth, h, variant) => {
      const i = Math.floor(s / track.ds) % track.N, p = track.pos(s, side * (edge(i) + back + depth / 2));
      if (!free(p.x, p.z, Math.max(w, depth) * .55)) return false;
      const ry = -p.h, y = p.y - .3; // local x = across the road, z = along it
      const local = (across, along) => [p.x + Math.cos(p.h) * across + Math.sin(p.h) * along, p.z + Math.sin(p.h) * across - Math.cos(p.h) * along];
      add('wall', p.x, y, p.z, ry, depth, h, w, WALLS[variant]);
      add('roof', p.x, y + h, p.z, ry, depth + .5, depth * .3, w + .12);
      const face = -side * (depth / 2 + .02), turn = ry + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      const [fx, fz] = local(face, 0); add('front' + variant, fx, y, fz, turn, w, h, 1);
      add('trim', p.x, y + h - .1, p.z, ry, depth + .3, .14, w + .1, 0x3a3d42);
      if (h > 4.5 && rnd() < .65) { // ground-floor bay window with its own little roof
        const along = (side > 0 ? -1 : 1) * w * .24, [bx, bz] = local(face - side * .35, along);
        add('bay', bx, y + .3, bz, ry, .7, 2.3, w * .38); add('trim', bx, y + 2.6, bz, ry, .95, .18, w * .42, 0x4a4d55);
      }
      const [cx, cz] = local(0, w * .44); add('chimney', cx, y + h + depth * .12, cz, ry, 1.1, depth * .28, .55);
      for (const o of [-.3, .3]) { const [x, z] = local(o, w * .44); add('chimney', x, y + h + depth * .4, z, ry, .22, .4, .22); }
      return true;
    };
  return house;
}

// one rule per road section type
const RULES = {
  town(b, house, s, side) {
    if (s <= 170) return;
    const slot = Math.floor(s / 10);
    if ((slot + (side > 0 ? 3 : 0)) % 9 > 1) {
      const v = (Math.floor(slot / 3) + (side > 0 ? 5 : 0)) % 8;
      for (const o of [0, 5]) house(s + o + 2.5, side, side < 0 ? 5.5 : 3.6, 5, 7.5, 5.9 + (Math.floor(slot / 7) % 2) * .35, (v + o / 5) % 8);
    }
  },
  village(b, house, s, side) { const r = b.rnd; if (r() < .65) house(s + 4, side, 2 + r() * 2, 7.5, 7, r() < .7 ? 5.6 : 4.2, r() * 8 | 0); },
  suburb(b, house, s, side) { const r = b.rnd; if (r() < .35) house(s + 4, side, 6 + r() * 5, 9, 8, 5.6, r() * 8 | 0); },
  country(b, house, s, side) { const r = b.rnd; if (r() < .02) house(s + 4, side, 12 + r() * 18, 11, 7, 4.8, r() * 3 | 0); },
};
RULES.glen = RULES.country;

export function buildBuildings(b) {
  const house = createHouse(b);
  for (let s = b.s0; s < b.s1; s += 10) for (const side of [-1, 1]) RULES[b.track.type[b.index(s)]]?.(b, house, s, side);
  buildLandmarks(b, house);
}

function buildLandmarks(b, house) {
  const { track, kit, add, mesh, edge, free, board, inside, rnd, s0 } = b, { sign } = kit, k = s0;
    const L = name => inside(track.mark(name).s) && track.mark(name).s;
    const pub = (name, label, side, back, w = 16, variant = 0) => {
      const s = L(name); if (s === false) return;
      const i = Math.floor(s / track.ds) % track.N;
      if (house(s + 18, side, back, w, 9, 6.2, variant)) { const p = track.pos(s + 18, side * (edge(i) + back - .15)); const m = mesh(new THREE.PlaneGeometry(6, .9), sign(label, 6, .9, '#14213a', '#f3e6bd')); m.position.set(p.x, p.y + 3.2, p.z); m.rotation.y = -p.h - side * Math.PI / 2; }
    };
    pub('Creg-ny-Baa', 'CREG-NY-BAA', -1, 2.5, 20); pub('Ginger Hall', 'GINGER HALL', -1, 1.2); pub('Glen Helen', 'GLEN HELEN', -1, 8, 22);
    pub('The Highlander', 'THE HIGHLANDER', 1, 3); pub('Ballacraine', 'BALLACRAINE', -1, 4); pub("Sarah's Cottage", "SARAH'S COTTAGE", 1, 1.5, 10);
    pub("Kate's Cottage", "KATE'S COTTAGE", -1, 3, 10); pub('Sulby Bridge', 'SULBY', 1, 4);
    for (const [name, side] of [['Braddan Bridge', -1], ['Kirk Michael', 1], ['Parliament Square', 1]]) {
      const s = L(name); if (s === false) continue;
      const p = track.pos(s + 30, side * 26); if (!free(p.x, p.z, 9)) continue;
      add('stonebox', p.x, p.y - .5, p.z, -p.h, 9, 8, 18); add('roof', p.x, p.y + 7.5, p.z, -p.h, 10, 4, 18.3);
      const tx = p.x + Math.sin(p.h) * 11, tz = p.z - Math.cos(p.h) * 11; add('stonebox', tx, p.y - .5, tz, -p.h, 5, 16, 5); add('roof', tx, p.y + 15.5, tz, -p.h, 5.2, 4.5, 5.2);
    }
    { const s = L('Ballaugh Bridge'); if (s !== false) for (const side of [-1, 1]) for (let o = -12; o <= 12; o += 3) { const i = Math.floor((s + o) / track.ds), p = track.pos(s + o, side * (edge(i) - .02)); add('stonebox', p.x, p.y - .2, p.z, -p.h, .5, 1.25, 3.05); } }
    { const s = L("Guthrie's Memorial"); if (s !== false) { const p = track.pos(s, -11); add('stonebox', p.x, p.y - .5, p.z, -p.h, 3, 2.2, 3); add('stonebox', p.x, p.y + 1.7, p.z, -p.h, 1.3, 2.4, 1.3); } }
    { const s = L('Bungalow'); if (s !== false) {
      const p = track.pos(s), across = p.h + Math.PI / 2, ax = Math.sin(across), az = -Math.cos(across);
      for (const o of [-.55, .55]) add('metal', p.x + Math.sin(p.h) * o, p.y - .03, p.z - Math.cos(p.h) * o, -across, .08, .05, 60);
      const tx = p.x + ax * 17, tz = p.z + az * 17; // the Snaefell Mountain Railway car, waiting clear of the road
      add('wall', tx, p.y + .5, tz, -across, 2.3, 2.5, 9, 0xa8322a); add('roof', tx, p.y + 3, tz, -across, 2.5, .6, 9.3);
      for (const o of [-2.8, -.9, .9, 2.8]) for (const f of [-1, 1]) add('bay', tx + ax * o - az * f * 1.17, p.y + 2.1, tz + az * o + ax * f * 1.17, -across + f * Math.PI / 2, 1.3, .9, .06);
      house(s + 45, -1, 6, 12, 7, 3.4, 1);
    } }
    for (const [name, label] of [['Black Hut', 'BLACK HUT'], ['Mountain Box', 'MOUNTAIN BOX']]) { const s = L(name); if (s === false) continue; const p = track.pos(s, -10); add('wall', p.x, p.y - .4, p.z, -p.h, 4, 3, 6, name === 'Black Hut' ? 0x222222 : 0xc9c4b4); add('roof', p.x, p.y + 2.6, p.z, -p.h, 4.4, 1.2, 6.2); board(s + 4, -1, sign(label, 3, .8, '#111111', '#ffffff'), 3, .8, 3.4); }
    if (k === 0) { // TT Grandstand, scoreboard, pit wall and start gantry on Glencrutchery Road
      const at = (s, d) => track.pos(s, d), base = edge(0);
      for (let s = 10; s < 150; s += 10) { // the stand is empty: rows of seats under the roof
        for (let tier = 0; tier < 6; tier++) {
          const p = at(s, base + 3 + tier * 1.5); add('wall', p.x, p.y - .5, p.z, -p.h, 1.5, 1.4 + tier * .7, 10, 0xc6ccd2);
          add('trim', p.x, p.y + .9 + tier * .7, p.z, -p.h, .5, .45, 9.4, tier % 2 ? 0x2c5f9e : 0xb8362f);
        }
        const r = at(s, base + 7); add('metal', r.x, r.y + 8, r.z, -r.h, 11, .25, 10.05);
        const c = at(s, base + 12.4); add('metal', c.x, c.y, c.z, -c.h, .3, 8, .3);
        const w = at(s, -(base + .6)); add('wall', w.x, w.y - .2, w.z, -w.h, .4, 1.1, 10, 0xf2f2f2);
        const g = at(s, -(base + 6)); add('wall', g.x, g.y - .3, g.z, -g.h, 6, 3.4, 9.6, 0xe9e7df);
        add('roof', g.x, g.y + 3.1, g.z, -g.h, 6.6, 1.4, 9.8);
        for (const o of [-2.4, 2.4]) { const q = at(s + o, -(base + 2.98)); add('trim', q.x, q.y - .2, q.z, -q.h, .08, 2.4, 3.4, 0x24384e); }
        const t = at(s + 5, -(base + 22)); add(['oak', 'ash', 'lime'][s % 3], t.x, t.y - .6, t.z, rnd() * 6, 13, 13, 13);
      }
      const gantry = at(2, 0);
      for (const side of [-1, 1]) { const p = at(2, side * (base - .1)); add('metal', p.x, p.y, p.z, -p.h, .35, 6.4, .35); }
      const banner = mesh(new THREE.PlaneGeometry(base * 2, 1.5), sign('ISLE OF MAN TT  ·  START / FINISH', base * 2, 1.5, '#10324a', '#ffd23f')); banner.position.set(gantry.x, gantry.y + 6, gantry.z); banner.rotation.y = -gantry.h;
      const sb = at(60, -(base + 10)); const m = mesh(new THREE.PlaneGeometry(24, 6), sign('TIMING & SCOREBOARD', 24, 6, '#111111', '#e8e8e8')); m.position.set(sb.x, sb.y + 7, sb.z); m.rotation.y = -sb.h + Math.PI / 2;
    }
}
