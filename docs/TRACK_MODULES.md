# Modular track system
`src/world.js` only orchestrates; each 200 m chunk is built by the stages in `src/modules/`.

| Module | Holds | To extend |
|---|---|---|
| trackAssembler.js | chunks split into road sections by type | chunk length |
| roadSections.js | `ROAD_SECTIONS`: verge, ground, boundary | add a section type (also use it in `ZONES`, add a building rule and vegetation set) |
| terrainChunks.js | height field, coast, streamed ground tiles | tile size, peaks |
| buildingAssets.js | house prefab, per-section rules, landmarks | add a rule or landmark |
| vegetationClusters.js | `CLUSTERS` and `SETS` | edit density, species, distance |
| trackside.js | fences, tyres, bales, poles, signs | add props |
| assetKit.js | shared materials and geometries | add an instanced kind to `KINDS` |
| chunkBuilder.js | ribbon/instance helpers and disposal | |
