import { CONFIG as C } from './PhysicsConfig.js';
import { G, clamp } from '../track.js';

/** Heave + pitch of the chassis on two spring/dampers. Weight transfer emerges from Fx acting at CG height. */
export function suspensionStep(track, b, m, Fx, dt) {
  const { wheelbase: L, cgToFront: a, cgHeight: h, pitchInertia: I } = C.chassis, rear = L - a;
  const s = C.suspension[b.setup.suspension], d = b.dyn, w = 2 * Math.PI * s.f;
  const Nf0 = m * G * rear / L, Nr0 = m * G * a / L;
  // road: crest/dip curvature changes apparent gravity, small irregularities excite each wheel
  const y = x => track.lerpAt(track.Y, x);
  const vertAcc = clamp(b.v * b.v * (y(b.s + 4) - 2 * y(b.s) + y(b.s - 4)) / 16, -7, 7);
  const rough = x => .004 * Math.sin(x * 1.7) + .003 * Math.sin(x * .53 + 1.3);
  const wheel = (rest, off, roadOff) => {
    const comp = d.q + off * d.th + rough(b.dist + roadOff), vel = d.qd + off * d.thd;
    const k = rest / G * w * w, cd = 2 * (rest / G) * w * (vel > 0 ? s.comp : s.reb);
    const bump = comp > C.suspension.travel * .6 ? (comp - C.suspension.travel * .6) * k * 6 : 0;
    return { N: Math.max(0, rest * (1 + vertAcc / G) + k * comp + cd * vel + bump), comp: clamp(comp, -.08, C.suspension.travel) };
  };
  const f = wheel(Nf0, -a, a), r = wheel(Nr0, rear, -rear);
  d.qd += (m * G + m * vertAcc - f.N - r.N) / m * dt; d.q += d.qd * dt;
  d.thd += (a * f.N - rear * r.N + Fx * h) / I * dt; d.th += d.thd * dt;
  b.susF = -f.comp; b.susR = -r.comp;
  b.pitch = Math.max(0, d.th - .045);
  return { Nf: f.N, Nr: r.N };
}
