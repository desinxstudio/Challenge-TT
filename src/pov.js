// First-person cockpit, modelled in code. Every part is placed in "reference pixels" (a 526 x 296 frame)
// at a chosen depth, so the composition on screen is the same at any resolution. Camera space: -z forward.
import * as THREE from 'three';
const T = Math.tan(36 * Math.PI / 180); // design field of view: 72 degrees
export function createPov(R, scene, cam) {
  const root = new THREE.Group(); cam.add(root); scene.add(cam); root.visible = false;
  const P = (x, y, d) => new THREE.Vector3((x - 263) / 148 * d * T, (148 - y) / 148 * d * T, -d);
  const S = (px, d) => px / 148 * d * T; // pixel length to metres
  const phys = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...extra });
  const carbonCanvas = document.createElement('canvas'); carbonCanvas.width = carbonCanvas.height = 32;
  { const h = carbonCanvas.getContext('2d'); for (let i = 0; i < 16; i++) { const x = i % 4, y = i / 4 | 0; h.fillStyle = (x + y) % 2 ? '#2a2d33' : '#0d0e11'; h.fillRect(x * 8, y * 8, 8, 8); } }
  const weave = new THREE.CanvasTexture(carbonCanvas); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(55, 55); weave.colorSpace = THREE.SRGBColorSpace;
  const paint = phys(0x1238c8, .22, .55, { clearcoat: 1, clearcoatRoughness: .06 });
  const carbon = phys(0xffffff, .3, .3, { map: weave, clearcoat: 1, clearcoatRoughness: .1 });
  const black = phys(0x0b0c0e, .45, .2), rubber = phys(0x090909, .85), leather = phys(0x101114, .5, 0, { clearcoat: .35, clearcoatRoughness: .35 });
  const armour = phys(0x17191d, .25, .35, { clearcoat: 1 }), alloy = phys(0x9ba1aa, .48, .85), gold = phys(0xd9a43a, .24, 1), red = phys(0xc8141c, .3, 0, { clearcoat: 1 });
  const chrome = phys(0xb7c6da, .02, 1), glass = phys(0x18232f, .04, .4, { transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide });

  const add = (geo, mat, parent = root) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; parent.add(m); return m; };
  // a bevelled panel from an outline in reference pixels
  const panel = (pts, d, mat, { thick = .012, bevel = .008, parent = root, sharp = false } = {}) => {
    const s = new THREE.Shape(), q = pts.map(([x, y]) => P(x, y, d));
    if (sharp) q.forEach((a, i) => s[i ? 'lineTo' : 'moveTo'](a.x, a.y));
    else {
    s.moveTo((q[0].x + q.at(-1).x) / 2, (q[0].y + q.at(-1).y) / 2);
    q.forEach((a, i) => { const b = q[(i + 1) % q.length]; s.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2); });
    }
    const m = add(new THREE.ExtrudeGeometry(s, { depth: thick, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 16 }), mat, parent);
    m.position.z = -d - thick; return m;
  };
  const both = pts => pts.map(([x, y]) => [526 - x, y]).reverse();
  // a rounded limb from a to b, radius r0 to r1 (pixels)
  const limb = (a, b, r0, r1, mat, parent = root) => {
    const p = P(...a), q = P(...b), v = q.clone().sub(p), ra = S(r0, a[2]), rb = S(r1, b[2]);
    const m = add(new THREE.CylinderGeometry(rb, ra, v.length(), 20, 1, true), mat, parent);
    m.position.copy(p).addScaledVector(v, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    for (const [c, r] of [[p, ra], [q, rb]]) add(new THREE.SphereGeometry(r, 20, 14), mat, parent).position.copy(c);
  };
  const disc = (x, y, d, r, h, mat, sides = 40, parent = root) => { const m = add(new THREE.CylinderGeometry(S(r, d), S(r * 1.06, d), h, sides), mat, parent); m.position.copy(P(x, y, d)); m.rotation.x = .95; return m; };

  // ---- windscreen, fairing, mirrors (fixed to the frame)
  panel([[160, 222], [184, 192], [222, 168], [263, 161], [304, 168], [342, 192], [366, 222], [263, 236]], .86, glass, { thick: .001, bevel: .001 });
  const rim = new THREE.CatmullRomCurve3([[160, 222], [186, 191], [223, 169], [263, 162], [303, 169], [340, 191], [366, 222]].map(([x, y]) => P(x, y, .855)));
  add(new THREE.TubeGeometry(rim, 60, .0028, 8), black);
  const side = [[126, 199], [158, 206], [188, 207], [212, 226], [218, 262], [200, 300], [178, 262], [172, 232], [148, 216]];
  const cowl = [[170, 214], [263, 196], [356, 214], [340, 250], [186, 250]];
  panel(cowl, .82, black);
  for (const pts of [side, both(side)]) { panel(pts, .78, paint, { thick: .016, bevel: .006, sharp: true }); }
  for (const s of [-1, 1]) limb([263 + s * 116, 207, .755], [263 + s * 62, 226, .755], 1.6, 2.4, black); // panel seam
  const mirror = [[86, 158], [112, 154], [146, 163], [156, 178], [142, 187], [108, 184], [90, 173]];
  for (const [pts, x0, x1] of [[mirror, 146, 176], [both(mirror), 380, 350]]) {
    panel(pts, .74, paint, { thick: .016, bevel: .012 });
    const cx = pts.reduce((a, p) => a + p[0], 0) / 7, cy = pts.reduce((a, p) => a + p[1], 0) / 7;
    panel(pts.map(([x, y]) => [cx + (x - cx) * .82, cy + (y - cy) * .74]), .705, chrome, { thick: .002, bevel: .003 });
    limb([x0, 180, .75], [x1, 212, .79], 4.5, 7, black);
  }

  // ---- instrument panel
  panel([[213, 189], [263, 185], [313, 189], [310, 228], [263, 232], [216, 228]], .73, black, { thick: .014, bevel: .006 });
  const c = document.createElement('canvas'); c.width = 512; c.height = 220; const h = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  add(new THREE.PlaneGeometry(S(90, .7), S(38.7, .7)), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })).position.copy(P(263, 208, .7));

  // ---- front end: everything here turns with the handlebars
  const front = new THREE.Group(); root.add(front);
  panel([[194, 240], [222, 232], [246, 236], [263, 230], [280, 236], [304, 232], [332, 240], [322, 256], [284, 252], [263, 262], [242, 252], [204, 256]], .66, alloy, { parent: front });
  for (const x of [209, 317]) {
    disc(x, 236, .63, 15, .03, gold, 40, front); disc(x, 232, .61, 10, .014, black, 40, front);
    disc(x, 230, .6, 7, .018, gold, 6, front); disc(x, 228, .588, 2.5, .016, alloy, 12, front);
  }
  disc(263, 246, .625, 12, .018, black, 40, front); disc(263, 243, .61, 8, .018, alloy, 6, front);
  for (const x of [240, 286]) disc(x, 246, .63, 3.5, .01, black, 12, front);
  const grips = {};
  for (const s of [-1, 1]) { // -1 left, +1 right
    const X = x => 263 + s * x;
    limb([X(62), 238, .64], [X(148), 262, .6], 6, 6, alloy, front);
    limb([X(100), 249, .625], [X(156), 265, .595], 11, 11.5, rubber, front);
    limb([X(156), 265, .595], [X(166), 268, .59], 8, 8, alloy, front); // bar end
    panel([[X(70), 228], [X(96), 230], [X(98), 254], [X(72), 252]], .625, black, { thick: .025, parent: front }); // switch block
    disc(X(84), 236, .588, 4, .012, s > 0 ? red : alloy, 16, front); disc(X(84), 246, .59, 3, .01, s > 0 ? alloy : red, 12, front);
    // brake and clutch levers pivot at the perch
    const pivot = new THREE.Group(); pivot.position.copy(P(X(82), 226, .66)); front.add(pivot);
    const arm = new THREE.CatmullRomCurve3([P(X(82), 226, .66), P(X(112), 228, .665), P(X(142), 239, .65), P(X(164), 249, .64)].map(v => v.sub(pivot.position)));
    add(new THREE.TubeGeometry(arm, 32, S(3.2, .65), 10), black, pivot);
    add(new THREE.SphereGeometry(S(4.2, .65), 16, 12), black, pivot).position.copy(arm.getPoint(1));
    limb([X(74), 224, .66], [X(94), 228, .66], 6, 5, black, front);
    // glove: cuff, palm, four fingers over the grip, thumb underneath, knuckle armour
    const hand = new THREE.Group(); front.add(hand); grips[s] = { pivot, hand };
    limb([X(147), 286, .54], [X(124), 266, .57], 19, 20, leather, hand);
    for (let i = 0; i < 4; i++) {
      const x = 104 + i * 13, y = 250 + i * 4;
      limb([X(x + 10), y + 14, .565], [X(x), y - 2, .565], 8.5, 7.2, leather, hand);
      limb([X(x), y - 2, .565], [X(x - 6), y - 7, .615], 7.2, 5.6, leather, hand);
      add(new THREE.SphereGeometry(S(6, .545), 18, 12), armour, hand).position.copy(P(X(x + 2), y + 1, .549));
    }
    limb([X(128), 276, .57], [X(100), 265, .6], 9, 6.5, leather, hand);
    limb([X(100), 265, .6], [X(88), 257, .62], 6.5, 5, leather, hand);
    // wrist strap, sleeve and shoulder-side armour
    limb([X(146), 285, .54], [X(156), 293, .53], 22, 23, armour, hand);
    limb([X(154), 292, .535], [X(200), 332, .48], 23, 33, leather, hand);
    limb([X(160), 290, .515], [X(190), 315, .485], 6, 8, paint, hand);
  }

  // ---- tank and airbox cover
  panel([[182, 300], [200, 272], [232, 259], [263, 256], [294, 259], [326, 272], [344, 300], [350, 345], [176, 345]], .6, paint, { thick: .02, bevel: .022 });
  panel([[222, 300], [234, 272], [263, 265], [292, 272], [304, 300], [300, 345], [226, 345]], .555, carbon, { thick: .008, bevel: .01 });
  disc(263, 286, .52, 15, .012, black); disc(263, 285, .51, 9, .01, alloy, 6);
  const fill = new THREE.PointLight(0xbfd4ff, .35, 2.5); fill.position.set(0, .25, -.15); root.add(fill);

  function dash(b) {
    const text = (t, x, y, px, col = '#fff') => { h.fillStyle = col; h.font = `italic 700 ${px}px 'Barlow Condensed', sans-serif`; h.textAlign = 'center'; h.textBaseline = 'middle'; h.fillText(t, x, y); };
    h.fillStyle = '#05070b'; h.fillRect(0, 0, 512, 220);
    const A = Math.PI * .75, W = Math.PI * 1.5, revs = Math.min(1, b.rpm / b.c.redline);
    const arc = (a, z, col, w) => { h.strokeStyle = col; h.lineWidth = w; h.beginPath(); h.arc(120, 114, 92, a, z); h.stroke(); };
    arc(A, A + W, '#dfe6ee', 4); arc(A + W * .82, A + W, '#ff2a2a', 14);
    for (let i = 0; i <= 14; i++) { const a = A + W * i / 14; text(i, 120 + Math.cos(a) * 70, 114 + Math.sin(a) * 70, 20); }
    h.strokeStyle = '#ff3b30'; h.lineWidth = 7; h.beginPath(); h.moveTo(120, 114); h.lineTo(120 + Math.cos(A + W * revs) * 86, 114 + Math.sin(A + W * revs) * 86); h.stroke();
    text(b.v < .5 ? 'N' : b.gear, 120, 162, 48, '#ffd23f');
    text(Math.round(b.v * 3.6), 370, 78, 112); text('km/h', 370, 140, 30, '#9fb0bc');
    text(`TC ${b.setup.tc}`, 290, 190, 28, b.tcActive ? '#ffb000' : '#36e4f5'); text('ABS', 370, 190, 28, b.absActive ? '#ffb000' : '#36e4f5');
    text(`${Math.round(Math.abs(b.phi) * 57.3)}°`, 452, 190, 28);
    tex.needsUpdate = true;
  }
  return {
    update(b, bike, colour, lean) {
      root.visible = true; paint.color.set(colour.paint);
      const k = Math.tan(cam.fov * Math.PI / 360) / T; root.scale.set(k, k, 1); root.rotation.z = lean;
      front.rotation.y = -Math.max(-.07, Math.min(.07, b.delta * .8));
      front.position.y = (b.susF || 0) * .12;
      grips[1].pivot.rotation.y = -b.bf * .16; grips[-1].pivot.rotation.y = b.cut > 0 ? .16 : 0; // brake and clutch
      grips[1].hand.position.y = -b.thr * .006; // wrist rolls on with the throttle
      dash(b);
    },
    hide() { root.visible = false; },
  };
}
