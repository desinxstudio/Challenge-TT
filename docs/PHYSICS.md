# Phase 1 motorcycle physics

## Install
Extract over the repository root. `src/physics.js` and `src/game.js` are replaced; the rest is new.

## Audit of the old model
One function; lateral motion and grip were clamped directly, no wheels (no wheel speed, slip ratio or lock physics), brake/drive forces were capped numbers, suspension was cosmetic, and timestep varied with frame length.

## Architecture
`src/physics.js` (facade, same API) -> `PhysicsWorld` (fixed 1/120 s, 8 substeps) -> `MotorcyclePhysics` -> engine, transmission, steering, suspension, tyres, brakes, aero, collision. Tuning: `PhysicsConfig.js`. Renderer, camera and HUD read the state object. F3 shows telemetry.
Decision: custom solver, no library; Rapier/cannon-es would not supply tyre or lean behaviour.

## Models
* Roll: Ix φ'' = m h (g sin φ − ay cos φ). The rider steers to get lean, so counter-steer emerges.
* Wheels: I ω' = T_drive − T_brake − Fx R; slip κ = (ωR − u)/u; Fx = μN sin(C atan Bκ).
* Cornering: demand u² tan δ / L, capped by each tyre's friction ellipse sqrt((μN)² − Fx²), with relaxation lag. Slip angles are derived from the force.
* Suspension: heave + pitch on two spring/dampers; Fx at CG height gives weight transfer.

## Presets
`beginner`, `sport` (default), `professional`, `simulation`. The old "real" setting selects `simulation`. To change: `defaultPreset` in the config (no menu entry yet).

## Limitations
* NOT tested in a browser; only Node tests.
* `tests/sim.test.mjs` does not fully pass: the scripted rider crashes on the full superbike lap (6 crashes; the old model had to have 0).
* Lateral/yaw is quasi-static, not a free rigid-body degree of freedom (the free version weaved unstably at speed). This is not a full simulator.
* Road contact uses the centreline height, curvature and added roughness, not the mesh; no banking.
* Lean does not yet alter suspension load; rear-lift/stoppie behaviour is crude; no manual clutch input; AI riders still use their own speed model; no render interpolation.
