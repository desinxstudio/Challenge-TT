// Terrain: height field, coast, sea and the square ground chunks streamed around the camera.
import * as THREE from 'three';

const TILE = 320, CELLS = 32;
// Rough coastline [lat, lon], clockwise from Douglas Head. Approximate, for the distant view only.
const COAST = [[54.14, -4.47], [54.07, -4.62], [54.055, -4.8], [54.12, -4.78], [54.17, -4.71], [54.225, -4.70], [54.285, -4.61], [54.33, -4.57], [54.38, -4.52], [54.415, -4.37], [54.37, -4.36], [54.325, -4.375], [54.29, -4.33], [54.22, -4.38], [54.19, -4.40], [54.155, -4.45]];
// Summits [lat, lon, metres]
const PEAKS = [[54.2634, -4.4614, 621], [54.2852, -4.3880, 565], [54.2483, -4.4930, 540], [54.2727, -4.4080, 540], [54.2390, -4.4430, 480], [54.2050, -4.5580, 420], [54.2500, -4.5300, 460], [54.1900, -4.5200, 300]];

export function createTerrain(scene, track, origin, { mat, terrainMat }) {
  const [LAT0, LON0] = origin, MX = 111320 * Math.cos(LAT0 * Math.PI / 180);
  const toXZ = (la, lo) => [(lo - LON0) * MX, -(la - LAT0) * 111230];
  const C = new THREE.Color();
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

  const tiles = new Map();
  function update(x, z, budget) {
    const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), need = [];
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) need.push([tx + a, tz + b, a * a + b * b]);
    need.sort((a, b) => a[2] - b[2]);
    let tl = budget > 1 ? 99 : 1;
    for (const [a, b] of need) { const key = a + ',' + b; if (!tiles.has(key) && tl-- > 0) tiles.set(key, grid(a * TILE, b * TILE, TILE, CELLS, ground, 7)); }
    for (const [key, m] of tiles) { const [a, b] = key.split(',').map(Number); if (Math.abs(a - tx) > 4 || Math.abs(b - tz) > 4) { scene.remove(m); m.geometry.dispose(); tiles.delete(key); } }
  }
  return { ground, update };
}
