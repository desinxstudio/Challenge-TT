# Assets: what to add or replace
The game runs as supplied. Everything below would make it look or sound closer to the real event.
Use only assets you made, bought or have a licence for. Do not take anything from commercial TT games.

## Replace first
| What | Now | Wanted | Where it plugs in |
|---|---|---|---|
| Bike models | 2 GLB models shared by all classes | One per class (1000, 600, lightweight twin), separate wheel meshes, under 3 MB each | `src/bike.js` MODELS |
| Elevation | Estimated from a few spot heights | LiDAR or DEM heights along the line (check the licence) | `tools/build_course.py` |
| Sound | Synthesised | Looped engine recordings per class, wind, tyres, crowd | `src/audio.js` |
| Road widths and verges | Estimated by section | Measured values | `src/track.js` ZONES |

## Add
| What | Examples | Where |
|---|---|---|
| Landmark models | Grandstand and scoreboard, Creg-ny-Baa, Ballaugh Bridge, Bungalow and tram, Guthrie's Memorial, Ramsey and Kirk Michael churches | `src/world.js`, landmarks section |
| Buildings | Douglas terraces, Manx cottages, pubs, farm buildings | `src/world.js` KINDS |
| People | Low-poly spectators and marshals (now capsule figures) | `src/world.js` person() |
| Trees and plants | Hedges, gorse, roadside planting | `src/world.js` KINDS |
| Textures | Manx stone wall, sod bank, patched tarmac, painted kerbs | `vendor/` + `src/world.js` |
| Liveries | Painted textures per bike (now a single colour tint) | `src/bike.js` livery() |
| Rider animation | Head turn, dab, seated start | `src/bike.js` pose() |

## Files you can delete
`vendor/Houses.glb`, `Island.glb`, `Street.glb`, `Wall.glb` (about 5 MB) are no longer loaded. They are kept in case you want them.
