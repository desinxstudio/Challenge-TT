// Streams the scenery around the camera: road, terrain, boundaries, buildings and landmarks.
// Layout follows the real line; buildings and trackside objects are REPRESENTATIVE, not surveyed.
// There are no people at the roadside.
import { weather } from './gfx.js';
import { createFlora } from './flora.js';
import * as THREE from 'three';

const CHUNK = 200, TILE = 320, CELLS = 32, MILE = 1609.34;
// Rough coastline [lat, lon], clockwise from Douglas Head. Approximate, for the distant view only.
const COAST = [[54.14, -4.47], [54.07, -4.62], [54.055, -4.8], [54.12, -4.78], [54.17, -4.71], [54.225, -4.70], [54.285, -4.61], [54.33, -4.57], [54.38, -4.52], [54.415, -4.37], [54.37, -4.36], [54.325, -4.375], [54.29, -4.33], [54.22, -4.38], [54.19, -4.40], [54.155, -4.45]];
// Summits [lat, lon, metres]
const PEAKS = [[54.2634, -4.4614, 621], [54.2852, -4.3880, 565], [54.2483, -4.4930, 540], [54.2727, -4.4080, 540], [54.2390, -4.4430, 480], [54.2050, -4.5580, 420], [54.2500, -4.5300, 460], [54.1900, -4.5200, 300]];
export function createWorld(scene, track, origin) {
  const [LAT0, LON0] = origin, MX = 111320 * Math.cos(LAT0 * Math.PI / 180);
  const toXZ = (la, lo) => [(lo - LON0) * MX, -(la - LAT0) * 111230];
  const TL = new THREE.TextureLoader();
  const image = (name, rx = 1, ry = 1) => { const t = TL.load(`./vendor/${name}`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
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
  const patch = (x, z) => Math.sin(x / 83 + Math.sin(z / 131) * 2) * Math.cos(z / 97 - x / 211);
  const tint = (h, c, x, z) => {
    const n = patch(x, z);
    if (h < 1) return c.setHex(0xb9a983);
    if (h > 330) return c.setHex(n > .25 ? 0xa88f62 : n < -.35 ? 0x6f6848 : 0x8f8a55);
    return c.setHex(n > .45 ? 0xe2c878 : n > .1 ? 0xa9bd62 : n < -.45 ? 0x4f7038 : 0x86a84e);
  };

  // ---- shared materials
  const asphalt = paint(1024, 1024, g => { // 12 m of road, edge to edge
    g.fillStyle = '#6b6d75'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 60000; i++) { const light = rnd() < .45; g.fillStyle = light ? `rgba(205,208,218,${rnd() * .2})` : `rgba(20,22,28,${rnd() * .24})`; const k = 1 + rnd() * 1.8; g.fillRect(rnd() * 1024, rnd() * 1024, k, k * 1.6); }
    for (const x of [215, 360, 600, 745]) { const f = g.createLinearGradient(x, 0, x + 80, 0); f.addColorStop(0, '#0000'); f.addColorStop(.5, '#00000030'); f.addColorStop(1, '#0000'); g.fillStyle = f; g.fillRect(x, 0, 80, 1024); }
    g.fillStyle = '#f3f3ee'; g.fillRect(28, 0, 17, 1024); g.fillRect(979, 0, 17, 1024);
    g.fillStyle = '#d9dad6aa'; g.fillRect(68, 0, 6, 1024);
    g.fillStyle = '#f3f3ee'; for (const y of [0, 512]) g.fillRect(505, y, 13, 230);
    for (let i = 0; i < 5000; i++) { g.fillStyle = 'rgba(70,72,78,.5)'; g.fillRect([28, 979, 505][i % 3] + rnd() * 14, rnd() * 1024, 2 + rnd() * 3, 2 + rnd() * 3); }
  });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping; asphalt.anisotropy = 16;
  const grain = paint(256, 256, c => { for (let x = 0; x < 256; x += 2) for (let y = 0; y < 256; y += 2) { const q = rnd() * 255 | 0; c.fillStyle = `rgb(${q},${q},${q})`; c.fillRect(x, y, 2, 2); } });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(5, 8); grain.colorSpace = THREE.NoColorSpace;
  const roadMat = mat({ map: asphalt, bumpMap: grain, bumpScale: .3, roughness: .74 }); weather(roadMat, true);
  const grassMat = mat({ map: image('grass.jpg'), color: 0xd6e6a4 }), terrainMat = mat({ map: image('grass.jpg'), vertexColors: true });
  const fieldMat = mat({ map: image('grass.jpg'), color: 0xffe08a }), heathMat = mat({ map: image('grass.jpg'), color: 0xc9b383 });
  weather(grassMat); weather(terrainMat); weather(fieldMat); weather(heathMat);
  const stoneMat = mat({ map: image('stone.jpg'), color: 0x96958f, side: THREE.DoubleSide }), darkStoneMat = mat({ map: image('stone.jpg'), color: 0x585a60, side: THREE.DoubleSide });
  const bankMat = mat({ map: image('grass.jpg'), color: 0x8aa558, side: THREE.DoubleSide }), paveMat = mat({ map: image('plaster.jpg'), color: 0x9a9b9e });
  const renderMat = mat({ map: image('plaster.jpg'), color: 0xffffff }), slateMat = mat({ map: image('slate.jpg'), color: 0x8a909c, side: THREE.DoubleSide });
  const white = mat({ color: 0xffffff }), dark = mat({ color: 0x2b2d30 }), wood = mat({ color: 0x8a6c4c }), rock = mat({ map: image('ashlar.jpg'), color: 0xb0aca2 });
  const flora = createFlora(), railMat = mat({ color: 0x8a6c4c, side: THREE.DoubleSide });

  // house fronts, painted once: [wall colour, brick?]
  const FRONTS = [['#f3f1ea'], ['#ecebe4'], ['#f1e2b8'], ['#b9d3dc'], ['#e3b9ac'], ['#9c5f55', 1], ['#c9c5bb'], ['#7f5046', 1]];
  const front = (base, brick) => paint(512, 512, g => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    if (brick) for (let y = 0; y < 512; y += 11) for (let x = (y / 11 % 2) * -14; x < 512; x += 28) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,225,200'},${rnd() * .2})`; g.fillRect(x, y, 26, 9); }
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(60,55,45,${rnd() * .07})`; g.fillRect(rnd() * 512, rnd() * 512, 5, 5); }
    const pane = (x, y, w, h) => {
      g.fillStyle = '#00000040'; g.fillRect(x - 8, y - 4, w + 22, h + 20);
      g.fillStyle = '#f7f6f0'; g.fillRect(x - 10, y - 12, w + 20, h + 22);
      const glass = g.createLinearGradient(x, y, x + w, y + h); glass.addColorStop(0, '#8ea8bf'); glass.addColorStop(.4, '#2c3946'); glass.addColorStop(1, '#131a22');
      g.fillStyle = glass; g.fillRect(x, y, w, h);
      g.fillStyle = '#f7f6f0'; g.fillRect(x, y + h / 2 - 4, w, 8); g.fillRect(x + w / 2 - 3, y, 6, h);
      g.fillStyle = '#d8d5cb'; g.fillRect(x - 18, y + h + 8, w + 36, 12);
    };
    pane(62, 78, 116, 130); pane(334, 78, 116, 130); pane(52, 306, 150, 130);
    g.fillStyle = '#f7f6f0'; g.fillRect(320, 286, 134, 226);
    g.fillStyle = ['#17355a', '#6d1d22', '#1f4030', '#222428'][rnd() * 4 | 0]; g.fillRect(338, 326, 98, 186);
    g.fillStyle = '#31404e'; g.fillRect(338, 298, 98, 22); g.fillStyle = '#ffffff22'; g.fillRect(350, 342, 32, 60); g.fillRect(392, 342, 32, 60); g.fillStyle = '#d9b45a'; g.fillRect(420, 418, 9, 9);
    g.fillStyle = '#0000002a'; g.fillRect(0, 0, 512, 16); g.fillStyle = '#00000022'; g.fillRect(0, 486, 512, 26);
    g.fillStyle = '#2b2d30'; g.fillRect(496, 0, 9, 512);
  });
  const bayTex = paint(256, 256, g => {
    g.fillStyle = '#eeece4'; g.fillRect(0, 0, 256, 256);
    for (const x of [14, 96, 178]) { const f = g.createLinearGradient(x, 40, x + 64, 200); f.addColorStop(0, '#8ea8bf'); f.addColorStop(.45, '#283440'); f.addColorStop(1, '#131a22'); g.fillStyle = f; g.fillRect(x, 46, 64, 140); g.fillStyle = '#eeece4'; g.fillRect(x, 108, 64, 7); }
    g.fillStyle = '#00000030'; g.fillRect(0, 226, 256, 30);
  });

  const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const plate = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
  const prism = new THREE.BufferGeometry(); // pitched roof, ridge along z, 1x1x1
  {
    const q = [[-.5, 0, -.5], [.5, 0, -.5], [0, 1, -.5], [-.5, 0, .5], [.5, 0, .5], [0, 1, .5]];
    const faces = [[0, 3, 5], [0, 5, 2], [1, 2, 5], [1, 5, 4], [0, 2, 1], [3, 4, 5]], p = [], uv = [];
    for (const f of faces) for (const i of f) { p.push(...q[i]); uv.push((q[i][2] + .5) * 3, q[i][1] * 2 + Math.abs(q[i][0])); }
    prism.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); prism.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); prism.computeVertexNormals();
  }
  const join = (...list) => { const p = [], n = [], c = []; for (const [shape, colour] of list) { const g = shape.index ? shape.toNonIndexed() : shape; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); const k = new THREE.Color(colour); for (let i = 0; i < g.attributes.position.count; i++) c.push(k.r, k.g, k.b); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return o; };
  const ball = (x, y, z, sx, sy, sz) => new THREE.IcosahedronGeometry(1, 1).scale(sx, sy, sz).translate(x, y, z);
  const sheep = join([ball(0, .58, 0, .32, .3, .52), 0xe8e4d8], [ball(0, .72, -.55, .14, .15, .2), 0x2a2826],
    ...[[-.17, -.28], [.17, -.28], [-.17, .28], [.17, .28]].map(([x, z]) => [new THREE.BoxGeometry(.08, .36, .08).translate(x, .18, z), 0x2a2826]));
  const tyres = join(...[0, 1, 2, 3].map(n => [new THREE.TorusGeometry(.3, .13, 6, 12).rotateX(Math.PI / 2).translate(0, .14 + n * .24, 0), 0xffffff]));

  const KINDS = {
    wall: [unit, renderMat], stonebox: [unit, rock], roof: [prism, slateMat],
    chimney: [unit, mat({ color: 0x9a5444 })], post: [unit, wood], pole: [new THREE.CylinderGeometry(.11, .15, 1, 7).translate(0, .5, 0), wood],
    wire: [unit, dark], lamp: [new THREE.SphereGeometry(.22, 8, 6), mat({ color: 0xfff2cc, emissive: 0x665533 })], metal: [unit, mat({ color: 0x8d9298, metalness: .6, roughness: .4 })],
    trim: [unit, white], bay: [unit, mat({ map: bayTex, roughness: .4 })],
    tyres: [tyres, mat({ color: 0x1c1d20, roughness: .7 })],
    bale: [new THREE.BoxGeometry(1.2, .9, .8).translate(0, .45, 0), white], rock: [new THREE.DodecahedronGeometry(1), rock],
    sheep: [sheep, mat({ vertexColors: true })],
    ...flora.kinds,
  };
  FRONTS.forEach(([c, brick], i) => KINDS['front' + i] = [plate, mat({ map: front(c, brick), roughness: .8 })]);
  const WALLS = [0xf3f1ea, 0xecebe4, 0xf1e2b8, 0xb9d3dc, 0xe3b9ac, 0x9c5f55, 0xc9c5bb, 0x7f5046];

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

  // what lies beside the road changes every few hundred metres
  const fieldAt = (s, side) => { const n = Math.floor(s / 420) * 2 + (side > 0 ? 1 : 0); return ['wheat', 'wood', 'pasture', 'wheat', 'wood', 'pasture', 'wood'][(n * 5 + 3) % 7]; };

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
    const built = t => t === 'town' || t === 'village' || t === 'suburb';
    const kind0 = track.type[Math.floor(s0 / track.ds) % track.N];
    ribbon(i => [-half(i), 0], i => [half(i), 0], roadMat);
    for (const side of [-1, 1]) {
      const strip = (f, g, m) => ribbon(...(side < 0 ? [g, f] : [f, g]), m, { uvLen: 4 });
      const beyond = built(kind0) ? grassMat : kind0 === 'mountain' ? heathMat : fieldAt(s0, side) === 'wheat' && kind0 === 'country' ? fieldMat : grassMat;
      strip(i => [side * half(i), -.005], i => [side * edge(i), -.04], kind0 === 'town' || kind0 === 'village' ? paveMat : kind0 === 'mountain' ? heathMat : grassMat);
      strip(i => [side * edge(i), -.04], i => [side * (edge(i) + 9), -1.0], beyond);
      if (beyond === fieldMat) strip(i => [side * (edge(i) + 9), -1.0], i => [side * (edge(i) + 24), -.95], fieldMat);
    }
    // boundaries
    for (const side of [-1, 1]) {
      const style = i => {
        const t = track.type[i];
        if (t === 'mountain') return 'fence';
        if (t === 'town' || t === 'suburb') return 'dark';
        if (t === 'village') return 'stone';
        if (t === 'glen') return Math.floor(i / 120) % 2 ? 'bank' : 'stone';
        const f = fieldAt(i * track.ds, side);
        return f === 'wheat' ? 'rail' : f === 'pasture' ? 'stone' : 'bank';
      };
      for (const [kind, material, h, thick] of [['dark', darkStoneMat, .85, .45], ['stone', stoneMat, 1.0, .45], ['bank', bankMat, .9, 1.2]]) {
        const skip = i => style(i) !== kind, lean = kind === 'bank' ? .5 : .05;
        ribbon(i => [side * (edge(i) + .02), -.1], i => [side * (edge(i) + lean), h], material, { uvLen: 1.6, skip, shadow: true });
        ribbon(i => [side * (edge(i) + lean), h], i => [side * (edge(i) + thick + .05), h], material, { uvLen: 1.6, skip });
      }
    }

    // wooden rails beside the wheat, following the road up and down
    for (const side of [-1, 1]) for (const y of [.5, .88]) ribbon(i => [side * (edge(i) + .15), y], i => [side * (edge(i) + .15), y + .11], railMat,
      { uvLen: 3, skip: i => track.type[i] !== 'country' || fieldAt(i * track.ds, side) !== 'wheat' });

    // ---- objects, placed every few metres on each side
    const free = (x, z, r) => { const n = track.near(x, z, r + 12); return !n || n.dist > track.W[n.i] / 2 + track.V[n.i] + r; };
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
    // a billboard plant at offset d beyond the boundary
    const plant = (kind, s, side, d, height, wide = 1, colour, drop = -.25) => {
      const i = Math.floor((((s % track.length) + track.length) % track.length) / track.ds) % track.N, p = track.pos(s, side * (edge(i) + d));
      if (!free(p.x, p.z, Math.min(2, d * .8))) return;
      const y = d < 9 ? p.y - (drop < -.5 ? drop + .35 : -drop * Math.max(0, Math.min(1, d / 2))) - (d > 2 ? (d - 2) * .11 : 0) : Math.min(p.y - .6, ground(p.x, p.z)) - .2;
      add(kind, p.x, y, p.z, rnd() * 6.28, height * wide, height, height * wide, colour);
    };
    const pick = list => list[rnd() * list.length | 0];
    const BROAD = ['oak', 'ash', 'lime', 'elm', 'beech', 'sycamore'], FIR = ['fir', 'spruce'];
    const LEAF = [0xffffff, 0xeaf6c8, 0xfff2c4, 0xd6e8c0];

    for (let s = s0; s < s1; s += 10) {
      const i = Math.floor(s / track.ds) % track.N, type = track.type[i];
      for (const side of [-1, 1]) {
        const e = edge(i), along = () => s + rnd() * 10, field = fieldAt(s, side);
        // buildings
        if (type === 'town' && s > 170) {
          const slot = Math.floor(s / 10);
          if ((slot + (side > 0 ? 3 : 0)) % 9 > 1) {
            const v = (Math.floor(slot / 3) + (side > 0 ? 5 : 0)) % 8;
            for (const o of [0, 5]) house(s + o + 2.5, side, side < 0 ? 5.5 : 3.6, 5, 7.5, 5.9 + (Math.floor(slot / 7) % 2) * .35, (v + o / 5) % 8);
          } else for (let n = 0; n < 2; n++) plant(pick(BROAD), along(), side, 3 + rnd() * 5, 10 + rnd() * 5, 1, pick(LEAF));
        }
        else if (type === 'village' && rnd() < .65) house(s + 4, side, 2 + rnd() * 2, 7.5, 7, rnd() < .7 ? 5.6 : 4.2, rnd() * 8 | 0);
        else if (type === 'suburb' && rnd() < .35) house(s + 4, side, 6 + rnd() * 5, 9, 8, 5.6, rnd() * 8 | 0);
        else if ((type === 'country' || type === 'glen') && rnd() < .02) house(s + 4, side, 12 + rnd() * 18, 11, 7, 4.8, rnd() * 3 | 0);

        // planting
        if (type === 'town' || type === 'village') {
          for (let n = 0; n < 2; n++) plant(pick(['hedge', 'privet']), along(), side, .9 + rnd() * .6, .8 + rnd() * .7, 1.5);
          if (rnd() < .5) plant(pick(BROAD), along(), side, 16 + rnd() * 30, 11 + rnd() * 7, 1, pick(LEAF));
          if (side < 0 && type === 'town') for (let n = 0; n < 6; n++) plant('grass', along(), side, .7 + rnd() * 3.5, .35 + rnd() * .3, 1.6, 0xb8d070, 0);
        } else if (type === 'suburb') {
          for (let n = 0; n < 3; n++) plant(pick(BROAD), along(), side, 2.5 + rnd() * 14, 9 + rnd() * 7, 1, pick(LEAF));
          for (let n = 0; n < 4; n++) plant(pick(['hedge', 'privet', 'flowers']), along(), side, .8 + rnd() * 2, .9 + rnd(), 1.4);
        } else if (type === 'glen') {
          for (let n = 0; n < 5; n++) plant(pick(rnd() < .3 ? FIR : BROAD), along(), side, 2 + rnd() * rnd() * 45, 7 + rnd() * 9, 1, pick(LEAF));
          for (let n = 0; n < 7; n++) plant(pick(['hedge', 'privet', 'gorse', 'bracken', 'flowers']), along(), side, 1.1 + rnd() * 5, .6 + rnd() * 1.4, 1.4, undefined, 0);
        } else if (type === 'country') {
          if (field === 'wheat') {
            for (let n = 0; n < 34; n++) plant('wheat', along(), side, .9 + rnd() * rnd() * 22, .8 + rnd() * .45, 1.5, 0xfff0c0, 0);
            if (rnd() < .22) plant(pick(BROAD), along(), side, 34 + rnd() * 40, 10 + rnd() * 6, 1.1, pick(LEAF));
            if (rnd() < .5) plant('gorse', along(), side, .9, .7 + rnd() * .6, 1.5, 0xffe14a, 0);
          } else if (field === 'wood') {
            for (let n = 0; n < 5; n++) plant(pick(BROAD), along(), side, 3 + rnd() * rnd() * 40, 8 + rnd() * 8, 1.1, pick(LEAF));
            for (let n = 0; n < 6; n++) plant(pick(['hedge', 'privet', 'bracken']), along(), side, 1.2 + rnd() * 3, 1 + rnd() * 1.2, 1.5);
          } else {
            for (let n = 0; n < 12; n++) plant('grass', along(), side, .9 + rnd() * 10, .35 + rnd() * .45, 1.6, 0xc8dc78, 0);
            if (rnd() < .3) plant(pick(BROAD), along(), side, 14 + rnd() * 60, 9 + rnd() * 7, 1, pick(LEAF));
            if (rnd() < .6) plant(pick(['gorse', 'hedge']), along(), side, 1.2 + rnd() * 2, .9 + rnd(), 1.5, undefined, 0);
          }
          if (rnd() < .35) plant(pick(BROAD), along(), side, 60 + rnd() * 90, 14 + rnd() * 8, 1.4, 0xbfd0b4); // distant tree line
        } else if (type === 'mountain') {
          for (let n = 0; n < 12; n++) plant('wheat', along(), side, .6 + rnd() * 18, .35 + rnd() * .4, 1.7, pick([0xe8dcb0, 0xb9b888, 0x98a870]), 0);
          for (let n = 0; n < 9; n++) plant('gorse', along(), side, 1 + rnd() * rnd() * 30, .8 + rnd() * 1.4, 1.5, 0xffffff, 0);
          if (rnd() < .55) plant(pick(['flowers', 'bracken']), along(), side, 1 + rnd() * 10, .5 + rnd() * .6, 1.6, undefined, 0);
          const at = d => track.pos(s + rnd() * 6, side * (e + d));
          const p = at(.3); add('post', p.x, p.y - .2, p.z, -p.h, .14, 1.3, .14);
          for (const y of [.55, .95]) { const m = track.pos(s + 5, side * (e + .3)); add('wire', m.x, m.y + y, m.z, -m.h, .03, .03, 10.1); }
          if (rnd() < .45) { const q = at(3 + rnd() * 30), size = .3 + rnd() * 1.1; add('rock', q.x, ground(q.x, q.z), q.z, rnd() * 6, size, size * .6, size); }
          if (rnd() < .07) { const q = at(6 + rnd() * 30); if (free(q.x, q.z, 2)) add('sheep', q.x, ground(q.x, q.z), q.z, rnd() * 6); }
        }
        // hedge growing along the top of the sod banks
        if (type === 'glen' || (type === 'country' && field === 'wood')) for (let n = 0; n < 5; n++) plant(pick(['hedge', 'privet']), s + n * 2 + rnd(), side, .8, 1.3 + rnd() * .6, 1.6, pick(LEAF), -.9);
        // wooden post-and-rail fence beside the wheat
        if (type === 'country' && field === 'wheat') for (let o = 0; o < 10; o += 2.5) {
          const p = track.pos(s + o, side * (e + .15)); add('post', p.x, p.y - .2, p.z, -p.h, .13, 1.25, .13);
        }
        // tyre walls: outside of bends, and long runs through the towns
        const bend = Math.abs(track.K[i]) > .006 && Math.sign(track.K[i]) !== side;
        if (type !== 'mountain' && (bend || (built(type) && side > 0 && Math.floor(s / 130) % 3 === 0))) for (let o = 0; o < 10; o += .82) {
          const p = track.pos(s + o, side * (edge(i) - .38)); add('tyres', p.x, p.y - .04, p.z, 0, 1, 1, 1);
        }
        // grass along the foot of the walls
        if (type !== 'town') for (let n = 0; n < 16; n++) { const p = track.pos(s + rnd() * 10, side * (half(i) + .25 + rnd() * Math.max(.1, track.V[i] - .2))); const h = .1 + rnd() * .22; add('grass', p.x, p.y - .05, p.z, rnd() * 6, h * 2.4, h, h * 2.4, type === 'mountain' ? 0xd0bc78 : 0xc2d872); }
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


    for (const [kind, list] of Object.entries(lists)) {
      const [geometry, material] = KINDS[kind], m = new THREE.InstancedMesh(geometry, material, list.length), green = kind in flora.kinds;
      list.forEach(([x, y, z, ry, sx, sy, sz, colour], n) => {
        D.position.set(x, y, z); D.rotation.set(0, ry, 0); D.scale.set(sx, sy, sz); D.updateMatrix(); m.setMatrixAt(n, D.matrix);
        m.setColorAt(n, C.setHex(colour ?? 0xffffff));
      });
      m.castShadow = !['wire', 'grass', 'wheat'].includes(kind) && !kind.startsWith('front'); m.receiveShadow = !green;
      if (green) m.customDepthMaterial = flora.depth;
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
      p.setY(i, h); uv.setXY(i, x / uvScale, z / uvScale); tint(h, C, x, z); col.set([C.r, C.g, C.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, terrainMat); m.receiveShadow = true; scene.add(m); return m;
  }
  grid(-17000, -17000, 34000, 190, (x, z) => regional(x, z) - 30, 60); // distant hills
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), mat({ color: 0x3f6f96, roughness: .35, metalness: .3 }));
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
  };
}
