// Shared textures, materials and instanced geometries. Built once, reused by every chunk.
import * as THREE from 'three';
import { weather } from '../gfx.js';
import { createFlora } from '../flora.js';

export function createKit() {
  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const reseed = v => { seed = v; };
  const TL = new THREE.TextureLoader();
  const image = (name, rx = 1, ry = 1) => { const t = TL.load(`./vendor/${name}`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
  const mat = o => new THREE.MeshStandardMaterial({ roughness: .92, ...o });
  const flat = o => new THREE.MeshLambertMaterial(o);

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

  return { rnd, reseed, mat, KINDS, WALLS, sign, flora, roadMat, grassMat, terrainMat, fieldMat, heathMat, stoneMat, darkStoneMat, bankMat, paveMat, railMat };
}
