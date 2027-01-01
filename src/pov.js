// First-person cockpit, fixed to the camera. Units are metres: x right, y up, -z forward.
import * as THREE from 'three';
import { drawDash } from './dash.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function createPov(R, scene, cam) {
  const root = new THREE.Group(), bars = new THREE.Group(); root.add(bars); cam.add(root); scene.add(cam); root.visible = false;
  const M = (color, roughness = .4, metalness = 0, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...extra });
  const paint = M(0xc3121c, .28, .1, { clearcoat: 1, clearcoatRoughness: .08 }), black = M(0x0b0c0e, .55), rubber = M(0x141416, .85),
    alloy = M(0xc4c7c9, .42, .85), steel = M(0x6d7278, .25, 1), gold = M(0xc9962f, .25, 1), leather = M(0x15171c, .6), suit = M(0x1746c9, .5), white = M(0xe8e8e8, .5);
  const add = (geo, mat, x = 0, y = 0, z = 0, to = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; to.add(m); return m; };
  const tube = (pts, r, mat, to = bars) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))); add(new THREE.TubeGeometry(c, 24, r, 14), mat, 0, 0, 0, to); for (const p of [pts[0], pts.at(-1)]) add(new THREE.SphereGeometry(r, 14, 10), mat, ...p, to); };
  const cyl = (r, len, mat, x, y, z, to, rx = 0, rz = 0) => { const m = add(new THREE.CylinderGeometry(r, r, len, 32), mat, x, y, z, to); m.rotation.set(rx, 0, rz); return m; };
  const slab = (pts, depth, mat, y, z, tilt, to = root) => { // bevelled plate drawn in plan view
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelThickness: .012, bevelSize: .012, bevelSegments: 4 }); g.rotateX(-Math.PI / 2);
    const m = add(g, mat, 0, y, z, to); m.rotation.x = tilt; return m; };
  // tank, filler cap and its bolts
  add(new THREE.SphereGeometry(1, 48, 32), paint, 0, -.66, -.5).scale.set(.23, .2, .34);
  for (const x of [-.09, .09]) add(new THREE.SphereGeometry(1, 32, 24), white, x, -.66, -.5).scale.set(.028, .202, .342);
  cyl(.075, .02, alloy, 0, -.462, -.52, root, .12); cyl(.052, .03, steel, 0, -.455, -.52, root, .12);
  for (let i = 0; i < 7; i++) cyl(.007, .012, black, Math.cos(i * .898) * .063, -.449, -.52 + Math.sin(i * .898) * .063, root);
  // side fairings and nose
  for (const s of [-1, 1]) {
    slab([[s * .14, 0], [s * .34, .08], [s * .37, .27], [s * .2, .42], [s * .12, .3]], .04, paint, -.5, -.66, .22);
    slab([[s * .17, .08], [s * .27, .12], [s * .28, .26], [s * .18, .3]], .008, black, -.448, -.67, .22);
  }
  // top yoke, fork caps, ignition, bars
  slab([[-.19, -.02], [-.16, .05], [-.05, .07], [.05, .07], [.16, .05], [.19, -.02], [.06, -.04], [-.06, -.04]], .022, alloy, -.378, -.7, .1, bars);
  add(new THREE.CylinderGeometry(.037, .037, .018, 48), steel, 0, -.35, -.7, bars);
  add(new THREE.CylinderGeometry(.026, .026, .03, 6), steel, 0, -.342, -.7, bars); cyl(.011, .034, black, 0, -.34, -.7, bars);
  for (const x of [-.085, .085]) cyl(.009, .03, black, x, -.35, -.69, bars);
  for (const s of [-1, 1]) {
    cyl(.035, .2, gold, s * .155, -.43, -.71, bars); cyl(.026, .03, steel, s * .155, -.32, -.71, bars); cyl(.012, .045, alloy, s * .155, -.31, -.71, bars);
    tube([[s * .17, -.37, -.7], [s * .3, -.385, -.66], [s * .39, -.39, -.63]], .017, black);
    tube([[s * .35, -.389, -.645], [s * .5, -.395, -.59]], .027, rubber);
    add(new THREE.BoxGeometry(.055, .06, .06), black, s * .32, -.385, -.655, bars);
    add(new THREE.BoxGeometry(.018, .012, .012), s < 0 ? white : paint, s * .32, -.352, -.63, bars);
    tube([[s * .3, -.37, -.69], [s * .38, -.375, -.72], [s * .48, -.39, -.67]], .008, alloy); // lever
    tube([[s * .29, -.39, -.68], [s * .2, -.36, -.8], [s * .08, -.45, -.82]], .006, black);
    // glove: palm, knuckle guard, four fingers, thumb; then sleeve
    const gx = s * .43;
    add(new THREE.SphereGeometry(1, 24, 16), leather, gx, -.366, -.598, bars).scale.set(.062, .036, .058);
    add(new THREE.SphereGeometry(1, 20, 12), white, gx, -.336, -.625, bars).scale.set(.052, .012, .022);
    for (let i = 0; i < 4; i++) { const x = gx + s * (i - 1.5) * .027; tube([[x, -.348, -.625], [x, -.366, -.668], [x, -.408, -.655]], .0125, leather); }
    tube([[gx - s * .045, -.375, -.59], [gx - s * .06, -.41, -.615]], .016, leather);
    tube([[gx, -.375, -.565], [s * .48, -.41, -.5]], .04, white);
    tube([[s * .48, -.41, -.5], [s * .52, -.47, -.38], [s * .5, -.6, -.25]], .058, suit);
    // master cylinder reservoir on the right
    if (s > 0) { cyl(.03, .045, M(0xd9d2b8, .2, 0, { transparent: true, opacity: .85 }), .27, -.33, -.69, bars); cyl(.032, .012, black, .27, -.302, -.69, bars); }
  }
  // screen: tall clear bubble with a bright catch-light on its edge, as on a road-race superbike
  const rim = [[-.33, -.33, -.88], [-.22, -.19, -.98], [-.09, -.075, -1.04], [0, -.055, -1.05], [.09, -.075, -1.04], [.22, -.19, -.98], [.33, -.33, -.88]];
  tube(rim, .0028, new THREE.MeshBasicMaterial({ color: 0xeef4fa }), root);
  const shield = new THREE.BufferGeometry().setFromPoints(rim.slice(1).flatMap((p, i) => [V(0, -.37, -.9), V(...p), V(...rim[i])]));
  add(shield, new THREE.MeshBasicMaterial({ color: 0x9fb4c4, transparent: true, opacity: .09, depthWrite: false, side: THREE.DoubleSide }));
  for (const s of [-1, 1]) { slab([[s * .13, 0], [s * .34, .02], [s * .31, .09], [s * .15, .07]], .02, paint, -.37, -.84, .5); cyl(.012, .01, steel, s * .27, -.31, -.86, root, 1.2); }
  slab([[-.24, 0], [-.15, .08], [.15, .08], [.24, 0]], .03, black, -.405, -.83, .25);
  // instrument cluster, redrawn from live physics
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const h = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const pod = new THREE.Group(); pod.position.set(0, -.26, -.79); pod.rotation.x = -.3; root.add(pod);
  add(new THREE.BoxGeometry(.29, .15, .05), black, 0, 0, -.027, pod);
  add(new THREE.PlaneGeometry(.28, .14), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, .001, pod);
  function dash(b) { drawDash(h, b); tex.needsUpdate = true; }
  return {
    update(b, bike, colour, lean) {
      root.visible = true; root.position.y = .065; paint.color.set(colour.paint); suit.color.set(colour.suit);
      root.scale.x = Math.min(1.12, Math.max(.6, cam.aspect / 1.78)); root.rotation.z = lean; bars.rotation.y = -lean * .05;
      dash(b);
    },
    hide() { root.visible = false; },
  };
}
