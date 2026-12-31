// Streams the scenery around the camera: road, terrain, boundaries, buildings and landmarks.
// Layout follows the real line; buildings and trackside objects are REPRESENTATIVE, not surveyed.
import { weather } from './gfx.js';
import * as THREE from 'three';

const CHUNK = 200, TILE = 320, CELLS = 32, MILE = 1609.34;
// Rough coastline [lat, lon], clockwise from Douglas Head. Approximate, for the distant view only.
const COAST = [[54.14, -4.47], [54.07, -4.62], [54.055, -4.8], [54.12, -4.78], [54.17, -4.71], [54.225, -4.70], [54.285, -4.61], [54.33, -4.57], [54.38, -4.52], [54.415, -4.37], [54.37, -4.36], [54.325, -4.375], [54.29, -4.33], [54.22, -4.38], [54.19, -4.40], [54.155, -4.45]];
// Summits [lat, lon, metres]
const PEAKS = [[54.2634, -4.4614, 621], [54.2852, -4.3880, 565], [54.2483, -4.4930, 540], [54.2727, -4.4080, 540], [54.2390, -4.4430, 480], [54.2050, -4.5580, 420], [54.2500, -4.5300, 460], [54.1900, -4.5200, 300]];
const SPECTATE = ['TT Grandstand', 'Bray Hill', 'Quarterbridge', 'Braddan Bridge', 'Union Mills', 'Ballacraine', 'Glen Helen', 'Kirk Michael', 'Ballaugh Bridge', 'Sulby Bridge', 'Ginger Hall', 'Parliament Square', 'Ramsey Hairpin', 'Gooseneck', 'Bungalow', 'Creg-ny-Baa', "Governor's Bridge"];

export function createWorld(scene, track, origin) {
  const [LAT0, LON0] = origin, MX = 111320 * Math.cos(LAT0 * Math.PI / 180);
  const toXZ = (la, lo) => [(lo - LON0) * MX, -(la - LAT0) * 111230];
  const TL = new THREE.TextureLoader();
  const image = (name, rx = 1, ry = 1) => { const t = TL.load(`./vendor/${name}`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mat = o => new THREE.MeshStandardMaterial({ roughness: .92, ...o });
  const flat = o => new THREE.MeshLambertMaterial(o);

  // ---- regional height field and coast
  const coast = COAST.map(c => toXZ(...c));
  const inland = (x, z) => { let inside = false; for (let i = 0, j = coast.length - 1; i < coast.length; j = i++) { const [ax, az] = coast[i], [bx, bz] = coast[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside; } return inside; };
  const sources = [];
  for (let s = 0; s < track.length; s += 500) { const p = track.pos(s); sources.push([p.x, p.z, p.y]); }
  for (const [la, lo, h] of PEAKS) sources.push([...toXZ(la, lo), h]);
  const GS = 250, G0 = -17000, GN = 137, field = new Float32Array(GN * GN);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = G0 + i * GS, z = G0 + j * GS; let sum = 0, weight = 0;
    for (const [sx, sz, h] of sources) { const w = 1 / ((x - sx) ** 2 + (z - sz) ** 2 + 250 ** 2) ** 2; sum += h * w; weight += w; }
    field[j * GN + i] = inland(x, z) ? sum / weight + Math.sin(x / 310) * Math.cos(z / 270) * 9 : -25;
  }
  const regional = (x, z) => {
    const fx = Math.min(GN - 1.001, Math.max(0, (x - G0) / GS)), fz = Math.min(GN - 1.001, Math.max(0, (z - G0) / GS));
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, at = (a, b) => field[b * GN + a];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  const ground = (x, z) => {
    const near = track.under(x, z, 170), far = regional(x, z);
    if (!near) return far;
    const t = Math.min(1, Math.max(0, (near.dist - 19) / 150)), k = t * t * (3 - 2 * t);
    return (near.y - 1.1) * (1 - k) + far * k;
  };
  const tint = (h, c) => (h < 1 ? c.setHex(0xb9a983) : h < 210 ? c.setHex(0x8fb257) : h < 330 ? c.setHex(0x93995a) : c.setHex(0x8d8460));

  // ---- shared materials
  const asphalt = paint(512, 512, g => {
    g.fillStyle = '#5d5e62'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,240'},${rnd() * .2})`; g.fillRect(rnd() * 512, rnd() * 512, 2, 2); }
    g.fillStyle = '#0000001c'; g.fillRect(110, 0, 80, 512); g.fillRect(320, 0, 80, 512);
    g.fillStyle = '#ecebe2'; g.fillRect(14, 0, 8, 512); g.fillRect(490, 0, 8, 512); g.fillRect(252, 0, 7, 190);
  });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  const grain = paint(256, 256, c => { for (let x = 0; x < 256; x += 2) for (let y = 0; y < 256; y += 2) { const q = rnd() * 255 | 0; c.fillStyle = `rgb(${q},${q},${q})`; c.fillRect(x, y, 2, 2); } });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(5, 8); grain.colorSpace = THREE.NoColorSpace;
  asphalt.anisotropy = 16;
  const roadMat = mat({ map: asphalt, bumpMap: grain, bumpScale: 2.2, roughness: .86 }); weather(roadMat, true);
  const grassMat = mat({ map: image('grass.jpg'), color: 0xc8d8a0 }), terrainMat = mat({ map: image('grass.jpg'), vertexColors: true });
  weather(grassMat); weather(terrainMat);
  const stoneMat = mat({ map: image('stone.jpg'), side: THREE.DoubleSide }), bankMat = mat({ map: image('grass.jpg'), color: 0x7f9a55, side: THREE.DoubleSide });
  const renderMat = mat({ map: image('plaster.jpg'), color: 0xffffff }), gardenMat = mat({ map: image('plaster.jpg'), color: 0xd9d4c8, side: THREE.DoubleSide }), slateMat = mat({ map: image('slate.jpg'), color: 0xa9adb6, side: THREE.DoubleSide });
  const windowMat = mat({ map: image('window.jpg'), roughness: .35 }), doorMat = mat({ map: image('door.jpg') });
  const white = mat({ color: 0xffffff }), dark = mat({ color: 0x2b2d30 }), wood = mat({ color: 0x6b5238 }), rock = mat({ map: image('ashlar.jpg'), color: 0xb0aca2 });
  const foliage = paint(256, 256, c => { for (let i = 0; i < 420; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 112; c.fillStyle = `hsl(${78 + rnd() * 40},${35 + rnd() * 25}%,${20 + rnd() * 28}%)`; c.beginPath(); c.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 13, 6, rnd() * 3.14, 0, 6.3); c.fill(); } });
  const leaf = col => {
    const P = [], N = [], U = [], I = [], q = new THREE.PlaneGeometry(1, 1), v = new THREE.Vector3(), e = new THREE.Euler();
    const wide = [.36, .28, .42][col];
    for (let n = 0; n < 70; n++) {
      const a = rnd() * 6.28, y = rnd() * 2 - 1, r = Math.sqrt(1 - y * y) * (.45 + rnd() * .55), c = [Math.cos(a) * r * wide, .64 + y * .34, Math.sin(a) * r * wide], size = .2 + rnd() * .1;
      e.set(rnd() * 3, rnd() * 3, rnd() * 3);
      for (let i = 0; i < 4; i++) { v.fromBufferAttribute(q.attributes.position, i).multiplyScalar(size).applyEuler(e); P.push(v.x + c[0], v.y + c[1], v.z + c[2]); v.set(c[0], (c[1] - .5) * .8 + .25, c[2]).normalize(); N.push(v.x, v.y, v.z); U.push(q.attributes.uv.getX(i), q.attributes.uv.getY(i)); }
      for (const i of q.index.array) I.push(n * 4 + i);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  };
  const leafMat = flat({ map: foliage, alphaTest: .5, side: THREE.DoubleSide, emissive: 0x222222, emissiveMap: foliage });
  leafMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal *= faceDirection;'); };
  const trunk = new THREE.CylinderGeometry(.018, .04, .6, 6).translate(0, .3, 0), bark = mat({ color: 0x4d3d2e });
  const tuft = (() => { const p = []; for (let i = 0; i < 14; i++) { const x = rnd() - .5, z = rnd() - .5; p.push(x - .03, 0, z, x + .03, 0, z, x + (rnd() - .5) * .25, .5 + rnd() * .5, z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g; })();
  const join = (...list) => { const p = [], n = []; for (let g of list) { g = g.toNonIndexed(); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return o; };
  const limb = (r, l, x, y) => new THREE.CapsuleGeometry(r, l, 3, 8).translate(x, y, 0);
  const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const prism = new THREE.BufferGeometry(); // pitched roof, ridge along z, 1x1x1
  {
    const q = [[-.5, 0, -.5], [.5, 0, -.5], [0, 1, -.5], [-.5, 0, .5], [.5, 0, .5], [0, 1, .5]];
    const faces = [[0, 3, 5], [0, 5, 2], [1, 2, 5], [1, 5, 4], [0, 2, 1], [3, 4, 5]], p = [], uv = [];
    for (const f of faces) for (const i of f) { p.push(...q[i]); uv.push((q[i][2] + .5) * 3, q[i][1] * 2 + Math.abs(q[i][0])); }
    prism.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); prism.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); prism.computeVertexNormals();
  }
  const KINDS = {
    wall: [unit, renderMat], stonebox: [unit, rock], roof: [prism, slateMat], window: [new THREE.PlaneGeometry(1, 1), windowMat], door: [new THREE.PlaneGeometry(1, 1), doorMat],
    chimney: [unit, mat({ color: 0x9a5444 })], post: [unit, wood], pole: [new THREE.CylinderGeometry(.11, .15, 1, 7).translate(0, .5, 0), wood],
    wire: [unit, dark], lamp: [new THREE.SphereGeometry(.22, 8, 6), mat({ color: 0xfff2cc, emissive: 0x665533 })], metal: [unit, mat({ color: 0x8d9298, metalness: .6, roughness: .4 })],
    person: [join(limb(.17, .36, 0, 1.02), limb(.055, .5, -.23, .98), limb(.055, .5, .23, .98)), white], legs: [join(limb(.08, .62, -.1, .39), limb(.08, .62, .1, .39)), dark], tuft: [tuft, flat({ color: 0x6f8c3c, side: THREE.DoubleSide })], trim: [unit, white], head: [new THREE.SphereGeometry(.15, 8, 8), white],
    bale: [new THREE.BoxGeometry(1.2, .9, .8).translate(0, .45, 0), white], rock: [new THREE.DodecahedronGeometry(1), rock],
    sheep: [new THREE.CapsuleGeometry(.3, .5, 3, 8).rotateX(Math.PI / 2).translate(0, .55, 0), white],
    tree0: [leaf(0), leafMat], tree1: [leaf(1), leafMat], tree2: [leaf(2), leafMat],
  };
  const SHIRTS = [0xd33b32, 0x2b62b5, 0xeeeeee, 0x222222, 0xf0b41e, 0x3b8f57, 0xff6a00], PAINT = [0xf4f2ea, 0xf4f2ea, 0xf4f2ea, 0xe9c9b8, 0xc9dbe0, 0xf1e3b4, 0xb8b2a6, 0xc4776a];
  const spots = SPECTATE.map(n => track.mark(n).s);
  const crowdAt = s => spots.reduce((m, q) => { let d = Math.abs(s - q) % track.length; d = Math.min(d, track.length - d); return Math.max(m, 1 - d / 130); }, 0);

  const D = new THREE.Object3D(), C = new THREE.Color();
  const signs = new Map();
  const sign = (text, w, h, bg, fg) => {
    const key = text + bg;
    if (!signs.has(key)) signs.set(key, mat({ map: paint(512, Math.round(512 * h / w), g => {
      const H = Math.round(512 * h / w); g.fillStyle = bg; g.fillRect(0, 0, 512, H); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(8, 8, 496, H - 16);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let size = H * .55;
      do { g.font = `bold ${size}px sans-serif`; size -= 2; } while (g.measureText(text).width > 470);
      g.fillText(text, 256, H / 2);
    }), side: THREE.DoubleSide }));
    return signs.get(key);
  };

  function buildChunk(k) {
    const group = new THREE.Group(), s0 = k * CHUNK, s1 = Math.min(track.length, s0 + CHUNK), lists = {}, own = [];
    seed = 1000 + k * 7919;
    const add = (kind, x, y, z, ry, sx = 1, sy = 1, sz = 1, colour) => (lists[kind] ||= []).push([x, y, z, ry, sx, sy, sz, colour]);
    const mesh = (geometry, material, shadow) => { const m = new THREE.Mesh(geometry, material); m.receiveShadow = true; m.castShadow = !!shadow; group.add(m); own.push(geometry); return m; };
    // ribbon along the road: offset/lift pairs given as functions of the sample
    const ribbon = (a, b, material, { step = 2, uvLen = 12, shadow = false, skip } = {}) => {
      const p = [], uv = [], ix = []; let n = 0, on = false;
      for (let s = s0; ; s += step) {
        const q = Math.min(s, s1), i = Math.floor(q / track.ds) % track.N;
        if (skip && skip(i)) on = false;
        else {
          for (const [f, u] of [[a, 0], [b, 1]]) { const [d, y] = f(i), w = track.pos(q, d); p.push(w.x, w.y + y, w.z); uv.push(u, q / uvLen); }
          if (on) ix.push(n - 2, n - 1, n, n - 1, n + 1, n); n += 2; on = true;
        }
        if (q >= s1) break;
      }
      if (!ix.length) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      return mesh(g, material, shadow);
    };
    const half = i => track.W[i] / 2, edge = i => track.W[i] / 2 + track.V[i];
    ribbon(i => [-half(i), 0], i => [half(i), 0], roadMat);
    for (const side of [-1, 1]) {
      const [l, r] = side < 0 ? [1, 0] : [0, 1];
      const strip = (f, g, m) => ribbon(...(l ? [g, f] : [f, g]), m, { uvLen: 4 });
      strip(i => [side * half(i), -.005], i => [side * edge(i), -.04], track.type[Math.floor(s0 / track.ds) % track.N] === 'town' ? rock : grassMat);
      strip(i => [side * edge(i), -.04], i => [side * (edge(i) + 9), -1.0], grassMat);
    }
    // boundaries: stone walls, sod banks, garden walls, mountain fences
    for (const side of [-1, 1]) {
      const style = i => { const t = track.type[i]; return t === 'mountain' ? 'fence' : t === 'town' || t === 'village' ? 'wall' : (Math.floor(i / 160) + (side > 0 ? 1 : 0)) % 3 === 0 ? 'bank' : 'stone'; };
      for (const [kind, material, h] of [['wall', gardenMat, .8], ['stone', stoneMat, 1.05], ['bank', bankMat, 1.25]]) {
        const skip = i => style(i) !== kind;
        ribbon(i => [side * (edge(i) + .02), -.1], i => [side * (edge(i) + (kind === 'bank' ? .5 : .05)), h], material, { uvLen: 3, skip, shadow: true });
        ribbon(i => [side * (edge(i) + (kind === 'bank' ? .5 : .05)), h], i => [side * (edge(i) + (kind === 'bank' ? 1.3 : .45)), h], material, { uvLen: 3, skip });
      }
    }

    // ---- objects, placed every few metres on each side
    const free = (x, z, r) => { const n = track.near(x, z, r + 12); return !n || n.dist > track.W[n.i] / 2 + track.V[n.i] + r; };
    const house = (s, side, back, w, depth, h, colour) => {
      const i = Math.floor(s / track.ds) % track.N, p = track.pos(s, side * (edge(i) + back + depth / 2));
      if (!free(p.x, p.z, Math.max(w, depth) * .55)) return false;
      const ry = -p.h, y = p.y - .3; // local x = across the road, z = along it
      const local = (across, along) => [p.x + Math.cos(p.h) * across + Math.sin(p.h) * along, p.z + Math.sin(p.h) * across - Math.cos(p.h) * along];
      add('wall', p.x, y, p.z, ry, depth, h, w, colour);
      add('roof', p.x, y + h, p.z, ry, depth + .5, depth * .32, w + .15);
      const face = -side * (depth / 2 + .03), turn = ry + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      for (let floor = 0; floor < (h > 4.5 ? 2 : 1); floor++) for (const o of [-.28, .28]) { const [x, z] = local(face, o * w); add('window', x, y + 1.7 + floor * 2.5, z, turn, 1.15, 1.35, 1); for (const [dy, th] of [[.94, .12], [1.62, .08], [2.38, .08]]) add('trim', x, y + dy + floor * 2.5, z, ry, .14, th, 1.35); }
      add('trim', p.x, y + h - .08, p.z, ry, depth + .25, .12, w + .1, 0x333538);
      const [dx, dz] = local(face, 0); add('door', dx, y + 1.15, dz, turn, 1, 2.1, 1);
      const [cx, cz] = local(0, w * .38); add('chimney', cx, y + h + depth * .14, cz, ry, .9, depth * .32, .6);
      return true;
    };
    const person = (x, y, z) => { add('person', x, y, z, 0, 1, .9 + rnd() * .2, 1, SHIRTS[rnd() * SHIRTS.length | 0]); add('legs', x, y, z, rnd() * 6); add('head', x, y + 1.45, z, 0, 1, 1, 1, 0xc9997a); };
    for (let s = s0; s < s1; s += 10) {
      const i = Math.floor(s / track.ds) % track.N, type = track.type[i], crowd = crowdAt(s);
      for (const side of [-1, 1]) {
        const e = edge(i), at = d => track.pos(s + rnd() * 6, side * (e + d));
        if (type === 'town') s > 170 && house(s, side, 3.2, 9.4, 8, 6 + (Math.floor(s / 90) % 2) * .5, PAINT[(Math.floor(s / 10) + side + 9) % PAINT.length]);
        else if (type === 'village' && rnd() < .6) house(s, side, 1.2 + rnd() * 2, 8.5, 7, rnd() < .7 ? 5.4 : 3.2, PAINT[rnd() * PAINT.length | 0]);
        else if (type === 'suburb' && rnd() < .3) house(s, side, 5 + rnd() * 5, 9, 8, 5.4, PAINT[rnd() * PAINT.length | 0]);
        else if ((type === 'country' || type === 'glen') && rnd() < .018) house(s, side, 7 + rnd() * 20, 12, 7, 4.8, PAINT[rnd() * 3 | 0]);
        if (type === 'glen' || type === 'country' || type === 'suburb') {
          for (let t = 0; t < (type === 'glen' ? 4 : 2); t++) {
            const far = rnd() < .4, p = at(2.5 + rnd() * (far ? 90 : type === 'glen' ? 14 : 8));
            if (!free(p.x, p.z, 2) || (type === 'country' && rnd() < .45)) continue;
            const size = 6 + rnd() * 9; add('tree' + (rnd() * 3 | 0), p.x, far ? ground(p.x, p.z) - .5 : p.y - .6, p.z, rnd() * 3, size, size, size);
          }
        }
        if (type === 'mountain') {
          const p = at(.3); add('post', p.x, p.y - .2, p.z, -p.h, .14, 1.3, .14);
          for (const y of [.55, .95]) { const m = track.pos(s + 5, side * (edge(i) + .3)); add('wire', m.x, m.y + y, m.z, -m.h, .03, .03, 10.1); }
          if (rnd() < .35) { const q = at(3 + rnd() * 30), size = .3 + rnd() * 1.1; add('rock', q.x, ground(q.x, q.z), q.z, rnd() * 6, size, size * .6, size); }
          if (rnd() < .1) { const q = at(5 + rnd() * 30); if (free(q.x, q.z, 2)) add('sheep', q.x, ground(q.x, q.z), q.z, rnd() * 6, 1, 1, 1, 0xe9e5da); }
          if (rnd() < .2) { const q = at(3 + rnd() * 25); if (free(q.x, q.z, 2)) add('tree2', q.x, ground(q.x, q.z) - .2, q.z, rnd() * 3, 1.6, 1.2, 1.6, 0xd9c23c); }
        }
        if (crowd > 0 && rnd() < crowd + .2) for (let n = 0; n < 5; n++) { const p = track.pos(s + rnd() * 9, side * (e + 1 + rnd() * 1.6)); if (free(p.x, p.z, .6)) person(p.x, p.y + (type === 'mountain' ? -.2 : .1), p.z); }
      }
      if (type !== 'town') for (const side of [-1, 1]) for (let n = 0; n < 14; n++) { const d = edge(i) + .05 - rnd() * Math.max(.1, track.V[i] - .2), p = track.pos(s + rnd() * 10, side * d), k = .12 + rnd() * .2; add('tuft', p.x, p.y - .06, p.z, rnd() * 6, k * 2, k, k * 2); }
      // bales on the outside of tight corners
      if (Math.abs(track.K[i]) > .012) { const side = -Math.sign(track.K[i]); for (let n = 0; n < 6; n++) { const q = s + n * 1.6, p = track.pos(q, side * (e_(i) - .25)); add('bale', p.x, p.y, p.z, -p.h, .5, 1, 1, n % 4 < 2 ? 0xd8322c : 0xf2f2f2); } }
      if (s % 40 === 0 && type !== 'mountain') {
        const p = track.pos(s, -(edge(i) + .9)); if (free(p.x, p.z, .3)) {
          if (type === 'town' || type === 'suburb') { add('metal', p.x, p.y, p.z, -p.h, .14, 6, .14); add('lamp', p.x, p.y + 6.1, p.z, 0); }
          else { add('pole', p.x, p.y - .2, p.z, -p.h, 1, 8, 1); const m = track.pos(s + 20, -(edge(i) + .9)); for (const y of [7.4, 7.0]) add('wire', m.x, (p.y + m.y) / 2 + y, m.z, -m.h, .025, .025, 40); }
        }
      }
      if (s % 400 === 0) { const p = track.pos(s + 3, edge(i) - .05); person(p.x, p.y, p.z); add('person', p.x, p.y + .25, p.z, 0, 1.15, .55, 1.15, 0xff6a00); add('metal', p.x, p.y, p.z, -p.h, .06, 2.2, .06); }
    }
    function e_(i) { return edge(i); }

    // ---- signs: named places and mile posts
    const board = (s, side, material, w, h, y) => {
      const i = Math.floor((s % track.length) / track.ds) % track.N, p = track.pos(s, side * (edge(i) - .1));
      const m = mesh(new THREE.PlaneGeometry(w, h), material); m.position.set(p.x, p.y + y, p.z); m.rotation.y = -p.h - side * .25;
      add('metal', p.x, p.y, p.z, -p.h, .07, y - h / 2, .07);
    };
    const inside = s => s >= s0 && s < s1;
    for (const m of track.marks) if (inside(m.s) && m.s > 1) board(m.s, -1, sign(m.name.toUpperCase(), 3.4, .8, '#ffffff', '#111111'), 3.4, .8, 2.1);
    for (let n = 1; n <= 37; n++) if (inside(n * MILE)) board(n * MILE, 1, sign(`${n}`, .9, .9, '#10324a', '#ffd23f'), .9, .9, 1.9);

    // ---- landmarks
    const L = name => inside(track.mark(name).s) && track.mark(name).s;
    const pub = (name, label, side, back, w = 16, colour = 0xf6f4ee) => {
      const s = L(name); if (s === false) return;
      const i = Math.floor(s / track.ds) % track.N;
      if (house(s + 18, side, back, w, 9, 6.2, colour)) { const p = track.pos(s + 18, side * (edge(i) + back - .15)); const m = mesh(new THREE.PlaneGeometry(6, .9), sign(label, 6, .9, '#14213a', '#f3e6bd')); m.position.set(p.x, p.y + 3.2, p.z); m.rotation.y = -p.h - side * Math.PI / 2; }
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
      for (const o of [-2.8, -.9, .9, 2.8]) for (const f of [-1, 1]) add('window', tx + ax * o - az * f * 1.17, p.y + 2.1, tz + az * o + ax * f * 1.17, -across + f * Math.PI / 2, 1.3, .9, 1);
      house(s + 45, -1, 6, 12, 7, 3.4, 0xe8e2d2);
      const j = track.pos(s + 20, 9); add('stonebox', j.x, j.y - .3, j.z, -j.h, 2, 1.2, 2); add('person', j.x, j.y + .9, j.z, 0, 1.6, 1.3, 1.6, 0x9a7b3f); add('head', j.x, j.y + 2.95, j.z, 0, 1.6, 1.6, 1.6, 0x9a7b3f);
    } }
    for (const [name, label] of [['Black Hut', 'BLACK HUT'], ['Mountain Box', 'MOUNTAIN BOX']]) { const s = L(name); if (s === false) continue; const p = track.pos(s, -10); add('wall', p.x, p.y - .4, p.z, -p.h, 4, 3, 6, name === 'Black Hut' ? 0x222222 : 0xc9c4b4); add('roof', p.x, p.y + 2.6, p.z, -p.h, 4.4, 1.2, 6.2); board(s + 4, -1, sign(label, 3, .8, '#111111', '#ffffff'), 3, .8, 3.4); }
    if (k === 0) { // TT Grandstand, scoreboard, pit wall and start gantry on Glencrutchery Road
      const at = (s, d) => track.pos(s, d), base = edge(0);
      for (let s = 10; s < 150; s += 10) {
        for (let tier = 0; tier < 6; tier++) {
          const p = at(s, base + 3 + tier * 1.5); add('wall', p.x, p.y - .5, p.z, -p.h, 1.5, 1.4 + tier * .7, 10, 0xb9bfc6);
          for (let n = 0; n < 9; n++) if (rnd() < .8) { const q = at(s - 4.5 + n * 1.05, base + 3 + tier * 1.5); person(q.x, q.y + .7 + tier * .7, q.z); }
        }
        const r = at(s, base + 7); add('metal', r.x, r.y + 8, r.z, -r.h, 11, .25, 10.05);
        const c = at(s, base + 12.4); add('metal', c.x, c.y, c.z, -c.h, .3, 8, .3);
        const w = at(s, -(base + .6)); add('wall', w.x, w.y - .2, w.z, -w.h, .4, 1.1, 10, 0xf2f2f2);
        const g = at(s, -(base + 6)); add('wall', g.x, g.y - .3, g.z, -g.h, 6, 3.4, 9.6, 0x2a4a6a);
      }
      const gantry = at(2, 0);
      for (const side of [-1, 1]) { const p = at(2, side * (base - .1)); add('metal', p.x, p.y, p.z, -p.h, .35, 6.4, .35); }
      const banner = mesh(new THREE.PlaneGeometry(base * 2, 1.5), sign('ISLE OF MAN TT  ·  START / FINISH', base * 2, 1.5, '#10324a', '#ffd23f')); banner.position.set(gantry.x, gantry.y + 6, gantry.z); banner.rotation.y = -gantry.h;
      const sb = at(60, -(base + 10)); const m = mesh(new THREE.PlaneGeometry(24, 6), sign('TIMING & SCOREBOARD', 24, 6, '#111111', '#e8e8e8')); m.position.set(sb.x, sb.y + 7, sb.z); m.rotation.y = -sb.h + Math.PI / 2;
    }

    for (const [kind, list] of Object.entries(lists)) {
      const [geometry, material] = KINDS[kind], m = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach(([x, y, z, ry, sx, sy, sz, colour], n) => {
        D.position.set(x, y, z); D.rotation.set(0, ry, 0); D.scale.set(sx, sy, sz); D.updateMatrix(); m.setMatrixAt(n, D.matrix);
        m.setColorAt(n, C.setHex(colour ?? 0xffffff));
      });
      m.castShadow = kind !== 'wire' && kind !== 'tuft'; m.receiveShadow = !kind.startsWith('tree');
      if (kind.startsWith('tree')) { const t = new THREE.InstancedMesh(trunk, bark, list.length), M = new THREE.Matrix4(); list.forEach((_, n) => { m.getMatrixAt(n, M); t.setMatrixAt(n, M); }); t.castShadow = true; t.computeBoundingSphere(); group.add(t); }
      m.computeBoundingSphere(); group.add(m);
    }
    scene.add(group);
    return () => { scene.remove(group); own.forEach(g => g.dispose()); group.children.forEach(m => m.isInstancedMesh && m.dispose()); };
  }

  function grid(x0, z0, size, cells, height, uvScale) {
    const g = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2).translate(x0 + size / 2, 0, z0 + size / 2);
    const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = height(x, z);
      p.setY(i, h); uv.setXY(i, x / uvScale, z / uvScale); tint(h, C); col.set([C.r, C.g, C.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, terrainMat); m.receiveShadow = true; scene.add(m); return m;
  }
  grid(-17000, -17000, 34000, 190, (x, z) => regional(x, z) - 30, 60); // distant hills
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), mat({ color: 0x3f6072, roughness: .35, metalness: .3 }));
  sea.position.y = -3; scene.add(sea);

  const chunks = new Map(), tiles = new Map(), count = Math.ceil(track.length / CHUNK);
  return {
    roadMat,
    /** Keep what is near the bike loaded. `budget` limits builds per frame. */
    update(s, x, z, budget = 1) {
      const here = Math.floor(s / CHUNK), want = new Set();
      for (let o = 0; o <= 8; o++) { want.add((here + o + count) % count); if (o <= 3) want.add((here - o + count) % count); }
      for (const [k, dispose] of chunks) if (!want.has(k)) { dispose(); chunks.delete(k); }
      let left = budget;
      for (const k of want) if (!chunks.has(k) && left-- > 0) chunks.set(k, buildChunk(k));
      const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), need = [];
      for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) need.push([tx + a, tz + b, a * a + b * b]);
      need.sort((a, b) => a[2] - b[2]);
      let tl = budget > 1 ? 99 : 1;
      for (const [a, b] of need) { const key = a + ',' + b; if (!tiles.has(key) && tl-- > 0) tiles.set(key, grid(a * TILE, b * TILE, TILE, CELLS, ground, 7)); }
      for (const [key, m] of tiles) { const [a, b] = key.split(',').map(Number); if (Math.abs(a - tx) > 4 || Math.abs(b - tz) > 4) { scene.remove(m); m.geometry.dispose(); tiles.delete(key); } }
    },
    crowdAt,
  };
}
