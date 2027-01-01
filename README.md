# Challenge TT
A browser motorcycle road-racing game on the Snaefell Mountain Course (60.7 km), with riders starting one at a time.

## Run it
    python3 -m http.server          # in this folder
Open http://localhost:8000. It must be served over http; opening index.html from disk will not work.
To publish, upload the whole folder to any static host.

## Controls
| Action | Keyboard | Controller |
|---|---|---|
| Throttle / brake / rear brake | ↑ / ↓ / Space | RT / LT / B |
| Steer | ← → | left stick |
| Tuck | Shift | A |
| Gears (manual) | Z / X | LB / RB |
| Camera: chase, close, helmet, cockpit | C | Y |
| Menu | Esc | Start |

Also: G braking guide (practice), R back on the road (practice), H display, V replay, M sound.

## What is in it
- Modes: practice from any landmark, qualifying, race day, time trial with a ghost, five-round career.
- Events: Superbike, Superstock, Supersport, Sportbike, Senior (and the former Supertwin).
- Physics: lean and counter-steer, weight transfer, suspension, tyre grip, TC, ABS, engine braking, wheelies, jumps, crashes, fuel, tyre wear.
- Weather: clear, overcast, mountain fog, light rain, heavy rain.
- Pit stop to refuel after every second lap of a long race.

## First ride
Start in Practice with the steering aid on. The road markers go green, amber, red as you approach a corner too fast.
Choose "Learner" rival pace for your first races.

## Limits
- The road line comes from map data. Heights are mostly estimated, and widths are estimated.
- Buildings, walls and trees are representative, not copies of the real places. The coast and hills are approximate.
- Lap times are slower than the real TT, especially at the braking guide's pace.
- Computer riders follow their own speed profiles on the racing line; they do not run the full bike physics.
- Sidecar TT is not included.
- The steering aid can still crash in a few places, mostly in the wet or if you ignore the guide.

## Code
`src/track.js` course · `src/physics.js` motorcycle · `src/race.js` timing and rivals · `src/world.js` scenery · `src/flora.js` plants · `src/gfx.js` sky · `src/dash.js` speedometer · `src/bike.js` models and rider · `src/hud.js` · `src/audio.js` · `src/game.js`

Test the simulation with `node tests/sim.test.mjs`. Rebuild the course with `python3 tools/build_course.py`.
