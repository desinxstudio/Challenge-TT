// Race-leather graphics painted on the rider in its bind pose, so they stick to the suit as it moves.
// Sponsor names are invented.
import * as THREE from 'three';

let patch;
function backPatch() {
  if (patch) return patch;
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const label = (text, y, w, h, bg, fg) => { g.fillStyle = bg; g.fillRect(128 - w / 2, y - h / 2, w, h); g.fillStyle = fg; g.font = `italic 800 ${h * .72}px sans-serif`; g.fillText(text, 128, y + 2, w - 12); };
  label('MANNIN', 120, 180, 46, '#f4f4f0', '#111');
  label('SNAEFELL', 268, 240, 70, '#c8161d', '#fff');
  label('37 MILE', 372, 150, 40, '#f4f4f0', '#c8161d');
  patch = new THREE.CanvasTexture(c); patch.colorSpace = THREE.SRGBColorSpace; patch.anisotropy = 8;
  return patch;
}

export function dressRider(shader, geometry) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  Object.assign(shader.uniforms, { restMin: { value: min.clone() }, restSize: { value: max.clone().sub(min) }, patchMap: { value: backPatch() } });
  shader.vertexShader = 'uniform vec3 restMin, restSize;\nvarying vec3 vRest;\nvarying float vBack;\n' + shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvRest = (position - restMin) / restSize;\nvBack = -normalize(normal).z;');
  shader.fragmentShader = 'uniform sampler2D patchMap;\nvarying vec3 vRest;\nvarying float vBack;\n' + shader.fragmentShader.replace('#include <roughnessmap_fragment>',
    `{
      float y = vRest.y, x = abs(vRest.x - .5);
      float body = step(x, .2) * step(.08, y) * step(y, .82);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .008, .012), step(.52, y) * step(y, .575) * step(x, .2));   // waist band
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75), step(.765, y) * step(y, .79) * step(x, .24));             // shoulder stripe
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .008, .012), body * step(.085, x) * step(x, .1) * step(y, .52)); // leg seams
      vec2 uvP = vec2((vRest.x - .5) / -.26 + .5, (y - .5) / .3);
      if (vBack > .25 && uvP.x > 0. && uvP.x < 1. && uvP.y > 0. && uvP.y < 1.) { vec4 t = texture2D(patchMap, uvP); diffuseColor.rgb = mix(diffuseColor.rgb, t.rgb, t.a); }
    }
    #include <roughnessmap_fragment>`);
}
