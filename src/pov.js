// First person uses the bike's own model. This only mounts the live speedometer on it.
import * as THREE from 'three';
import { drawGauge } from './dash.js';

export const EYE = new THREE.Vector3(0, 1.31, -.09);
export function createPov() {
  const c = document.createElement('canvas'); c.width = 770; c.height = 515; const h = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const W = .2, mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, W * 515 / 770), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  mesh.material.color.setScalar(1.5); // the film tone curve would otherwise dull the display
  mesh.position.set(0, 1.085, -.47); mesh.rotation.x = -Math.atan2(EYE.y - 1.085, EYE.z + .47);
  return {
    update(b, visual) {
      if (mesh.parent !== visual.group) visual.group.add(mesh);
      mesh.visible = true; h.clearRect(0, 0, c.width, c.height);
      drawGauge(h, c.width / 2, c.height / 2, 220, b); tex.needsUpdate = true;
    },
    hide() { mesh.visible = false; },
  };
}
