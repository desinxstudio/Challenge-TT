// Streams the scenery around the camera: road, terrain, boundaries, buildings and landmarks.
// Layout follows the real line; buildings and trackside objects are REPRESENTATIVE, not surveyed.
// There are no people at the roadside.
// Orchestrator only: the scenery itself lives in src/modules/.
import { createKit } from './modules/assetKit.js';
import { createTerrain } from './modules/terrainChunks.js';
import { assembleTrack, CHUNK } from './modules/trackAssembler.js';
import { createChunkBuilder } from './modules/chunkBuilder.js';
import { buildRoad } from './modules/roadSections.js';
import { buildBuildings } from './modules/buildingAssets.js';
import { buildVegetation } from './modules/vegetationClusters.js';
import { buildTrackside } from './modules/trackside.js';
import { buildRoadsideLife } from './modules/roadsideLife.js';

const STAGES = [buildRoad, buildBuildings, buildVegetation, buildTrackside, buildRoadsideLife];

export function createWorld(scene, track, origin) {
  const kit = createKit(), terrain = createTerrain(scene, track, origin, kit);
  const plan = assembleTrack(track), chunks = new Map(), count = plan.length;
  function buildChunk(k) {
    kit.reseed(1000 + k * 7919);
    const b = createChunkBuilder(scene, track, kit, terrain.ground, plan[k]);
    for (const stage of STAGES) stage(b);
    return b.finish();
  }
  return {
    roadMat: kit.roadMat,
    /** Keep what is near the bike loaded. `budget` limits builds per frame. */
    update(s, x, z, budget = 1) {
      const here = Math.floor(s / CHUNK), want = new Set();
      for (let o = 0; o <= 8; o++) { want.add((here + o + count) % count); if (o <= 3) want.add((here - o + count) % count); }
      for (const [k, dispose] of chunks) if (!want.has(k)) { dispose(); chunks.delete(k); }
      let left = budget;
      for (const k of want) if (!chunks.has(k) && left-- > 0) chunks.set(k, buildChunk(k));
      terrain.update(x, z, budget);
    },
  };
}
