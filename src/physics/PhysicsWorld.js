import { CONFIG as C } from './PhysicsConfig.js';
import { integrate } from './MotorcyclePhysics.js';

/** Fixed-timestep accumulator: identical results at any frame rate. */
export function advance(track, b, inp, weather, frameDt) {
  const d = b.dyn, h = C.dt / C.substeps;
  b.event = null;
  d.acc = Math.min((d.acc || 0) + frameDt, C.dt * C.maxSteps);
  d.shift = inp.shift || d.shift || 0;
  let event = null;
  while (d.acc >= C.dt - 1e-9 && !b.crash) {
    d.acc -= C.dt;
    for (let i = 0; i < C.substeps && !b.crash; i++) {
      integrate(track, b, { ...inp, shift: d.shift }, weather, h);
      d.shift = 0; event = b.event || event; b.event = null;
    }
  }
  b.event = event;
}
