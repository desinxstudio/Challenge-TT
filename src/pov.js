// First-person cockpit, fixed to the camera. Units are metres: x right, y up, -z forward.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function createPov(R, scene, cam) {
  const root = new THREE.Group(), bars = new THREE.Group(); root.add(bars); cam.add(root); scene.add(cam); root.visible = false;
  const M = (color, roughness = .4, metalness = 0, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...extra });
  const paint = M(0xc3121c, .28, .1, { clearcoat: 1, clearcoatRoughness: .08 }), black = M(0x0b0c0e, .55), rubber = M(0x141416, .85),
    alloy = M(0xb9bec4, .32, 1), steel = M(0x6d7278, .25, 1), gold = M(0xc9962f, .25, 1), leather = M(0x15171c, .6), suit = M(0x1746c9, .5), white = M(0xe8e8e8, .5);
  const add = (geo, mat, x = 0, y = 0, z = 0, to = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; to.add(m); return m; };
  const tube = (pts, r, mat, to = bars) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))); add(new THREE.TubeGeometry(c, 24, r, 14), mat, 0, 0, 0, to); for (const p of [pts[0], pts.at(-1)]) add(new THREE.SphereGeometry(r, 14, 10), mat, ...p, to); };
  const cyl = (r, len, mat, x, y, z, to, rx = 0, rz = 0) => { const m = add(new THREE.CylinderGeometry(r, r, len, 32), mat, x, y, z, to); m.rotation.set(rx, 0, rz); return m; };
  const slab = (pts, depth, mat, y, z, tilt, to = root) => { // bevelled plate drawn in plan view
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelThickness: .012, bevelSize: .012, bevelSegments: 4 }); g.rotateX(-Math.PI / 2);
    const m = add(g, mat, 0, y, z, to); m.rotation.x = tilt; return m; };
  // tank, filler cap and its bolts
  add(new THREE.SphereGeometry(1, 48, 32), paint, 0, -.66, -.5).scale.set(.23, .2, .34);
  cyl(.075, .02, alloy, 0, -.462, -.52, root, .12); cyl(.052, .03, steel, 0, -.455, -.52, root, .12);
  for (let i = 0; i < 7; i++) cyl(.007, .012, black, Math.cos(i * .898) * .063, -.449, -.52 + Math.sin(i * .898) * .063, root);
  // side fairings and nose
  for (const s of [-1, 1]) {
    slab([[s * .14, 0], [s * .34, .08], [s * .37, .27], [s * .2, .42], [s * .12, .3]], .04, paint, -.5, -.66, .22);
    slab([[s * .17, .08], [s * .27, .12], [s * .28, .26], [s * .18, .3]], .008, black, -.448, -.67, .22);
  }
  // top yoke, fork caps, ignition, bars
  slab([[-.19, -.02], [-.16, .05], [-.05, .07], [.05, .07], [.16, .05], [.19, -.02], [.06, -.04], [-.06, -.04]], .022, alloy, -.378, -.7, .1, bars);
  cyl(.028, .03, black, 0, -.34, -.71, bars); cyl(.012, .034, steel, 0, -.335, -.71, bars);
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
  // screen: tinted shell with a dark rim
  const rim = [[-.34, -.34, -.86], [-.24, -.19, -.95], [0, -.135, -.98], [.24, -.19, -.95], [.34, -.34, -.86]];
  tube(rim, .007, black, root);
  const shield = new THREE.Shape(); shield.moveTo(-.34, -.34); shield.bezierCurveTo(-.22, -.09, .22, -.09, .34, -.34);
  add(new THREE.ShapeGeometry(shield, 32), M(0x8fa6b8, .05, 0, { transparent: true, opacity: .14, depthWrite: false }), 0, 0, -.94);
  slab([[-.36, 0], [-.2, .1], [.2, .1], [.36, 0]], .03, paint, -.405, -.83, .25);
  // instrument cluster, redrawn from live physics
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const h = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const pod = new THREE.Group(); pod.position.set(0, -.26, -.79); pod.rotation.x = -.3; root.add(pod);
  add(new THREE.BoxGeometry(.29, .15, .05), black, 0, 0, -.027, pod);
  add(new THREE.PlaneGeometry(.27, .135), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, .001, pod);
  const label = (t, x, y, px, col = '#fff') => { h.fillStyle = col; h.font = `italic 700 ${px}px 'Barlow Condensed', sans-serif`; h.textAlign = 'center'; h.fillText(t, x, y); };
  function dash(b) {
    const red = b.c.redline, top = Math.ceil(red / 1000) + 1, A = v => 2.36 + v / top * 4.71;
    h.fillStyle = '#05070a'; h.fillRect(0, 0, 512, 256);
    h.lineWidth = 10; h.strokeStyle = '#e5231b'; h.beginPath(); h.arc(132, 135, 108, A(red / 1000), A(top)); h.stroke();
    for (let i = 0; i <= top; i++) label(i, 132 + Math.cos(A(i)) * 88, 143 + Math.sin(A(i)) * 88, 22);
    const a = A(b.rpm / 1000); h.strokeStyle = '#ff3b20'; h.lineWidth = 6; h.beginPath(); h.moveTo(132, 135); h.lineTo(132 + Math.cos(a) * 102, 135 + Math.sin(a) * 102); h.stroke();
    label('x1000 rpm', 132, 185, 18, '#8aa');
    h.fillStyle = '#b9d8c8'; h.fillRect(262, 42, 232, 150);
    label(Math.round(b.v * 3.6), 345, 150, 104, '#08120e'); label('km/h', 345, 180, 24, '#08120e'); label(b.v < .5 ? 'N' : b.gear, 455, 130, 80, '#08120e');
    label(`${Math.round(b.temp)}°C    ${b.fuel.toFixed(1)} L`, 378, 228, 28, '#9fe');
    const f = (b.rpm / red - .78) / .18; for (let i = 0; i < 8; i++) { h.fillStyle = f > i / 8 ? (i < 5 ? '#3ddc61' : '#ff3b30') : '#222'; h.fillRect(274 + i * 27, 14, 20, 14); }
    tex.needsUpdate = true;
  }
  // mirrors show a live rear view, refreshed every third frame
  const rt = new THREE.WebGLRenderTarget(384, 192, { type: THREE.HalfFloatType }), rear = new THREE.PerspectiveCamera(32, 2, .5, 1500);
  rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.repeat.x = -1;
  for (const s of [-1, 1]) {
    tube([[s * .22, -.33, -.87], [s * .42, -.25, -.89], [s * .53, -.18, -.87]], .012, black, root);
    const pod2 = new THREE.Group(); pod2.position.set(s * .59, -.15, -.86); pod2.rotation.set(0, -s * .42, s * .08); root.add(pod2);
    add(new THREE.SphereGeometry(1, 32, 20), paint, 0, 0, -.012, pod2).scale.set(.115, .064, .03);
    add(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ map: rt.texture, color: 0xcfd6dd }), 0, 0, .022, pod2).scale.set(.1, .052, 1);
  }
  let frame = 0;
  return {
    update(b, bike, colour, lean) {
      root.visible = true; root.position.y = .065; paint.color.set(colour.paint); suit.color.set(colour.suit);
      root.scale.x = Math.min(1.12, Math.max(.6, cam.aspect / 1.78)); root.rotation.z = lean; bars.rotation.y = -lean * .05;
      dash(b);
      if (frame++ % 3) return;
      bike.updateMatrixWorld(true); rear.position.copy(bike.localToWorld(V(0, 1.15, .9))); rear.lookAt(bike.localToWorld(V(0, .9, 20)));
      root.visible = false; const auto = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
      R.setRenderTarget(rt); R.render(scene, rear); R.setRenderTarget(null); R.shadowMap.autoUpdate = auto; root.visible = true;
    },
    hide() { root.visible = false; },
  };
}
