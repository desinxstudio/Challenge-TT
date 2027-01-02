// Reusable road sections. To add a road style, add an entry here and use its name in ZONES (track.js).
//   verge: material beside the asphalt   beyond: ground past the verge   wall: boundary style
import { fieldAt } from './trackAssembler.js';

export const ROAD_SECTIONS = {
  town:    { verge: 'paveMat',  beyond: () => 'grassMat', wall: () => 'dark' },
  suburb:  { verge: 'grassMat', beyond: () => 'grassMat', wall: () => 'dark' },
  village: { verge: 'paveMat',  beyond: () => 'grassMat', wall: () => 'stone' },
  glen:    { verge: 'grassMat', beyond: (s, side) => 'grassMat', wall: i => Math.floor(i / 120) % 2 ? 'bank' : 'stone' },
  country: { verge: 'grassMat', beyond: (s, side) => fieldAt(s, side) === 'wheat' ? 'fieldMat' : 'grassMat',
             wall: (i, side, s) => ({ wheat: 'rail', pasture: 'stone', wood: 'bank' })[fieldAt(s, side)] },
  mountain:{ verge: 'heathMat', beyond: () => 'heathMat', wall: () => 'fence' },
};
// [style, material, height, thickness, top lean]
const WALLS = [['dark', 'darkStoneMat', .85, .45, .05], ['stone', 'stoneMat', 1.0, .45, .05], ['bank', 'bankMat', .9, 1.2, .5]];

export function buildRoad(b) {
  const { track, kit, ribbon, half, edge } = b;
  const wallAt = (i, side) => ROAD_SECTIONS[track.type[i]].wall(i, side, i * track.ds);
  for (const { s0: from, s1: to, type } of b.chunk.sections) {
    const section = ROAD_SECTIONS[type], range = { from, to };
    ribbon(i => [-half(i), 0], i => [half(i), 0], kit.roadMat, range);
    for (const side of [-1, 1]) {
      const strip = (f, g, m) => ribbon(...(side < 0 ? [g, f] : [f, g]), kit[m], { uvLen: 4, ...range });
      const beyond = section.beyond(from, side);
      strip(i => [side * half(i), -.005], i => [side * edge(i), -.04], section.verge);
      strip(i => [side * edge(i), -.04], i => [side * (edge(i) + 9), -1.0], beyond);
      if (beyond === 'fieldMat') strip(i => [side * (edge(i) + 9), -1.0], i => [side * (edge(i) + 24), -.95], beyond);
    }
  }
  for (const side of [-1, 1]) {
    for (const [style, material, h, thick, lean] of WALLS) {
      const skip = i => wallAt(i, side) !== style;
      ribbon(i => [side * (edge(i) + .02), -.1], i => [side * (edge(i) + lean), h], kit[material], { uvLen: 1.6, skip, shadow: true });
      ribbon(i => [side * (edge(i) + lean), h], i => [side * (edge(i) + thick + .05), h], kit[material], { uvLen: 1.6, skip });
    }
    // wooden rails beside the wheat
    for (const y of [.5, .88]) ribbon(i => [side * (edge(i) + .15), y], i => [side * (edge(i) + .15), y + .11], kit.railMat, { uvLen: 3, skip: i => wallAt(i, side) !== 'rail' });
  }
}
