// Plants as crossed cut-outs from vendor/botany.webp (a 4 x 4 atlas), instanced by the scenery.
import * as THREE from 'three';

// name: [column, row, planes]
const PLANTS = {
  oak: [0, 0, 3], ash: [1, 0, 3], lime: [2, 0, 3], elm: [3, 0, 3], beech: [0, 3, 3], sycamore: [1, 3, 3],
  fir: [2, 3, 3], spruce: [1, 1, 3], privet: [2, 1, 2], grass: [3, 1, 2], wheat: [3, 1, 2],
  flowers: [0, 2, 2], hedge: [1, 2, 2], bracken: [2, 2, 2], gorse: [3, 2, 3],
};

export function createFlora() {
  const atlas = new THREE.TextureLoader().load('./vendor/botany.webp');
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  const material = new THREE.MeshLambertMaterial({ map: atlas, alphaTest: .42, side: THREE.DoubleSide, emissive: 0x3a3a2c, emissiveMap: atlas });
  // light both faces of a leaf card the same way
  material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal *= faceDirection;'); };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: .42 });
  const card = (col, row, planes) => {
    const P = [], N = [], U = [], I = [], e = .004;
    const u0 = col / 4 + e, u1 = (col + 1) / 4 - e, v0 = 1 - (row + 1) / 4 + e, v1 = 1 - row / 4 - e;
    for (let n = 0; n < planes; n++) {
      const a = n * Math.PI / planes, x = Math.cos(a) * .5, z = Math.sin(a) * .5;
      P.push(-x, 0, -z, x, 0, z, -x, 1, -z, x, 1, z);
      for (let i = 0; i < 4; i++) { const sx = i % 2 ? .45 : -.45, q = new THREE.Vector3(Math.cos(a) * sx, .85, Math.sin(a) * sx).normalize(); N.push(q.x, q.y, q.z); }
      U.push(u0, v0, u1, v0, u0, v1, u1, v1);
      const k = n * 4; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  };
  // the atlas is painted in soft light: ripe wheat and gorse in flower need lifting
  const lifted = (r, g, b) => { const m = material.clone(); m.color.setRGB(r, g, b); m.onBeforeCompile = material.onBeforeCompile; return m; };
  const special = { wheat: lifted(2.1, 1.85, 1.15), gorse: lifted(1.5, 2.3, .6) };
  return { depth, kinds: Object.fromEntries(Object.entries(PLANTS).map(([name, p]) => [name, [card(...p), special[name] || material]])) };
}
