// Visual upgrade: clouds, non-repeating surface wear, PBR bike split.
import * as THREE from 'three';
export function clouds() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const g = c.getContext('2d');
  for (let n = 0; n < 130; n++) { const x = Math.random() * 2048, y = 200 + Math.random() * 250, s = 25 + Math.random() * 70 * (1 - y / 700);
    for (let k = 0; k < 24; k++) { const px = x + (Math.random() - .5) * s * 4, py = y + (Math.random() - .5) * s * .7, r = s * (.3 + Math.random() * .6);
      const f = g.createRadialGradient(px, py, 0, px, py, r); f.addColorStop(0, 'rgba(255,255,255,.17)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(px - r, py - r, r * 2, r * 2); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(new THREE.SphereGeometry(25000, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false }));
  m.renderOrder = -1; return m;
}
// World-space wear so surfaces don't visibly tile. road: adds tar patches and seams.
export function weather(mat, road) {
  mat.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 wp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = `varying vec3 wp;
    float h(vec2 p){ p = mod(p, 289.); return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
    ` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    diffuseColor.rgb *= .78 + .3 * n(wp.xz / 23.) + .14 * n(wp.xz / 3.7);` + (road ? `
    diffuseColor.rgb *= 1. - .3 * smoothstep(.71, .73, n(wp.xz / 5.3 + 40.));
    diffuseColor.rgb *= 1. - .35 * (1. - smoothstep(.004, .012, abs(n(wp.xz / 2.1 + 7.) - .5))) * step(.55, n(wp.xz / 17.));` : ''));
  };
}
// The bike GLBs have one material each: split rubber / paint / trim by texel colour.
export function bikeSurface(m) {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
      float rubber = 1. - smoothstep(.015, .08, hi), gloss = smoothstep(.05, .25, hi - lo);
      roughnessFactor = mix(mix(.34, .2, gloss), .85, rubber);`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      material.clearcoat *= 1. - rubber;`);
  };
}
