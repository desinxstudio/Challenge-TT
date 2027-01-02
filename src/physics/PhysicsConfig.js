import { DIM } from '../vehicleDimensions.js';
// All tunable numbers (SI units). Representative 1000 cc values, not manufacturer data.
// Axes: forward (u), lateral (right +), vertical (up +). Roll + = right, pitch + = nose up, yaw + = right.
export const CONFIG = {
  dt: 1 / 120, substeps: 8, maxSteps: 12, defaultPreset: 'sport',
  chassis: { wheelbase: DIM.wheelbase, cgToFront: 0.70, cgHeight: 0.62, riderMass: 72, rollInertia: 20, pitchInertia: 55,
    rake: DIM.rake },
  wheel: { radius: DIM.wheelRadius, inertiaF: 0.55, inertiaR: 0.75 },
  engine: { idle: 1800, inertia: 0.012, limiter: 1.0, brakingFraction: 0.16, throttleRise: 8, throttleFall: 11, launchFrac: 0.55 },
  gearbox: { primary: 1.63, efficiency: 0.92, shiftCut: 0.06, upAt: 0.96, downAt: 0.72 },
  brakes: { frontTorque: 900, rearTorque: 260, rise: 6, fall: 12, absSlip: 0.11 },
  tyre: { Bx: 14, Cx: 1.6, By: 15, Cy: 1.45, camber: 0.92, relaxation: 0.22, response: 0.04, loadSens: 0.06 },
  suspension: { // natural frequency Hz, damping ratios, travel m
    soft: { f: 1.9, comp: 0.55, reb: 0.8 }, standard: { f: 2.3, comp: 0.65, reb: 0.9 }, stiff: { f: 2.9, comp: 0.7, reb: 1.0 }, travel: 0.12 },
  aero: { rho: 1.2, sitUp: 1.25, tuck: 0.9, normal: 1.08 },
  steering: { kp: 16, kd: 10, maxPush: 10, maxDelta: 0.5, rate: 2.2, lowSpeed: 7 },
};
// leanMargin: fraction of tyre friction the rider/assist will ask for. 
export const PRESETS = {
  beginner:     { abs: true,  tc: 3, antiWheelie: true,  cornerBrake: true,  leanMargin: 0.68, throttleSoft: 0.6 },
  sport:        { abs: true,  tc: 2, antiWheelie: true,  cornerBrake: true,  leanMargin: 0.72, throttleSoft: 0.3 },
  professional: { abs: true,  tc: 1, antiWheelie: false, cornerBrake: false, leanMargin: 0.82, throttleSoft: 0 },
  simulation:   { abs: false, tc: 0, antiWheelie: false, cornerBrake: false, leanMargin: 0.95,   throttleSoft: 0 },
};
