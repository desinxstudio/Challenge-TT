# Phase 2: motorcycle and rider

## Assets (already in the repository)
`vendor/sport-motorcycle.glb` (about 85k triangles) and `vendor/Rider.glb` (about 31k, skinned). `Hero.glb` (500k) is no longer loaded.
The source and licence of both new assets are not recorded in CREDITS.md: confirm them before publishing.

## Hierarchy
group (physics position, lean, pitch) > frame (turned to game forward, scaled to 1.42 m wheelbase) > model
- chassis (drops and pitches with suspension): Body, Fork (steers) > Wheel_Front + unsprung parts, Swingarm > Wheel_Rear, Rider
- Side_Stand hidden

## Physics mapping (`visual.sync(state, dt)`)
Wheel spin = dyn.wf / dyn.wr. Steering = delta (true angle, so small at speed). susF/susR move the fork, swingarm, shock and chassis.
Rider posture follows ax; hang and tuck come from the game. Arms and legs use two-bone IK onto grips and pegs. Brake light follows lever state.

## Materials
Clearcoat paint for the painted panels; the model's own PBR materials elsewhere; suit colour dyes the rider texture.

## Performance
Fewer triangles than before but more draw calls (dozens of meshes per bike instead of one). `lod()` hides hardware, shadows and re-posing with distance.
Frame rate has not been measured on a real GPU.

## Not done
No new textures, decals or race numbers; no separate medium/low meshes; chain does not move; no indicators; shock linkage is not modelled;
helmet and rim colours are only partly customisable (the helmet control no longer has an effect); wheel contact under lean and wheelie is approximate.
