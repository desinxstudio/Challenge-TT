// Collects the meshes and instances of one 200 m chunk, and disposes of them together.
import * as THREE from 'three';
import { indexAt } from './trackAssembler.js';

export function createChunkBuilder(scene, track, kit, ground, chunk) {
  const group = new THREE.Group(), lists = {}, own = [], { s0, s1 } = chunk;
  const add = (kind, x, y, z, ry, sx = 1, sy = 1, sz = 1, colour) => (lists[kind] ||= []).push([x, y, z, ry, sx, sy, sz, colour]);
  const mesh = (geometry, material, shadow) => { const m = new THREE.Mesh(geometry, material); m.receiveShadow = true; m.castShadow = !!shadow; group.add(m); own.push(geometry); return m; };
  // ribbon along the road: offset/lift pairs given as functions of the sample
  const ribbon = (a, b, material, { step = 2, uvLen = 12, shadow = false, skip, from = s0, to = s1 } = {}) => {
    const p = [], uv = [], ix = []; let n = 0, on = false;
    for (let s = from; ; s += step) {
      const q = Math.min(s, to), i = Math.floor(q / track.ds) % track.N;
      if (skip && skip(i)) on = false;
      else {
        for (const [f, u] of [[a, 0], [b, 1]]) { const [d, y] = f(i), w = track.pos(q, d); p.push(w.x, w.y + y, w.z); uv.push(u, q / uvLen); }
        if (on) ix.push(n - 2, n - 1, n, n - 1, n + 1, n); n += 2; on = true;
      }
      if (q >= to) break;
    }
    if (!ix.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    return mesh(g, material, shadow);
  };
  const half = i => track.W[i] / 2, edge = i => track.W[i] / 2 + track.V[i];
  const free = (x, z, r) => { const n = track.near(x, z, r + 12); return !n || n.dist > track.W[n.i] / 2 + track.V[n.i] + r; };
  const board = (s, side, material, w, h, y) => {
    const i = indexAt(track, s), p = track.pos(s, side * (edge(i) - .1));
    const m = mesh(new THREE.PlaneGeometry(w, h), material); m.position.set(p.x, p.y + y, p.z); m.rotation.y = -p.h - side * .25;
    add('metal', p.x, p.y, p.z, -p.h, .07, y - h / 2, .07);
  };
  function finish() {
    const D = new THREE.Object3D(), C = new THREE.Color(), { KINDS, flora } = kit;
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
  return { track, kit, ground, chunk, s0, s1, rnd: kit.rnd, add, mesh, ribbon, half, edge, free, board, finish, inside: s => s >= s0 && s < s1, index: s => indexAt(track, s) };
}
