// REPRESENTATIVE GAME VALUES, not manufacturer specifications. Tune freely.
// torque: [rpm fraction of redline, fraction of peak torque]
const INLINE4 = [[0, .45], [.3, .66], [.5, .82], [.68, .97], [.78, 1], [.9, .94], [1, .82]];
const TWIN = [[0, .6], [.3, .85], [.55, 1], [.75, .97], [.9, .86], [1, .72]];
export const CLASSES = {
  superbike: { name: 'Superbike 1000', mass: 172, peakTorque: 122, redline: 14500, cyl: 4, curve: INLINE4, cdA: .31, ratios: [2.50, 2.00, 1.70, 1.50, 1.35, 1.24], final: 4.25, brake: 1.0, roll: 2.5, mu: 1.30, tank: 24, mpg: 1, model: 0, raceLaps: 6 },
  superstock: { name: 'Superstock 1000', mass: 178, peakTorque: 116, redline: 14000, cyl: 4, curve: INLINE4, cdA: .32, ratios: [2.50, 2.00, 1.70, 1.50, 1.35, 1.24], final: 4.35, brake: .96, roll: 2.4, mu: 1.25, tank: 22, mpg: .95, model: 0, raceLaps: 4 },
  supersport: { name: 'Supersport 600', mass: 164, peakTorque: 72, redline: 16000, cyl: 4, curve: INLINE4, cdA: .29, ratios: [2.70, 2.10, 1.76, 1.53, 1.38, 1.27], final: 5.38, brake: .97, roll: 2.9, mu: 1.28, tank: 20, mpg: .68, model: 1, raceLaps: 4 },
  sportbike: { name: 'Sportbike', mass: 160, peakTorque: 76, redline: 11000, cyl: 2, curve: TWIN, cdA: .30, ratios: [2.46, 1.75, 1.39, 1.17, 1.04, .96], final: 5.55, brake: .93, roll: 3.0, mu: 1.25, tank: 18, mpg: .55, model: 1, raceLaps: 4 },
  supertwin: { name: 'Supertwin (pre-2026)', mass: 155, peakTorque: 70, redline: 11000, cyl: 2, curve: TWIN, cdA: .29, ratios: [2.46, 1.75, 1.39, 1.17, 1.04, .96], final: 5.65, brake: .93, roll: 3.1, mu: 1.25, tank: 18, mpg: .52, model: 1, raceLaps: 3 },
};
export const EVENTS = {
  superbike: { name: 'Superbike TT', bike: 'superbike' }, superstock: { name: 'Superstock TT', bike: 'superstock' },
  supersport: { name: 'Supersport TT', bike: 'supersport' }, sportbike: { name: 'Sportbike TT', bike: 'sportbike' },
  supertwin: { name: 'Supertwin TT (historic)', bike: 'supertwin' }, senior: { name: 'Senior TT', bike: 'superbike', laps: 6 },
};
export const TYRES = {
  soft: { name: 'Soft slick', dry: 1.04, wet: .60, wear: 1.7 }, medium: { name: 'Medium slick', dry: 1.0, wet: .60, wear: 1.0 },
  hard: { name: 'Hard slick', dry: .96, wet: .58, wear: .6 }, wet: { name: 'Wet', dry: .86, wet: .86, wear: 1.2, dryWear: 4 },
};
// water: 0 dry .. 1 standing water.  fog: visibility in metres.
export const WEATHER = {
  clear: { name: 'Clear', water: 0, fog: 3200 }, overcast: { name: 'Overcast', water: 0, fog: 2200 },
  fog: { name: 'Mountain fog', water: .15, fog: 2000, mountainFog: 90 }, drizzle: { name: 'Light rain', water: .6, fog: 900 },
  rain: { name: 'Heavy rain', water: 1, fog: 420 },
};
export const DEFAULT_SETUP = { suspension: 'standard', gearing: 'standard', brakeForce: 1, brakeBias: .72, tc: 2, abs: true, tyre: 'medium' };
