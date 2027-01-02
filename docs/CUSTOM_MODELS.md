# Using your own bike and rider
Put either file in `vendor/`. It is picked up automatically; if a name is missing, the console says which and the built-in model is used.

**custom_bike.glb**: nodes `Body`, `Fork`, `Wheel_Front`, `Swingarm`, `Wheel_Rear` (`Side_Stand` optional). Metres, facing +Z, Y up, wheelbase about 1.40, rear axle at z = -0.70, front at z = 0.70, wheel origins on their axles.

**custom_rider.glb**: skinned, bones `Hips`, `Spine02`, `Spine01`, `Spine`, `neck`, `Head`, and for `Left`/`Right`: `Arm`, `ForeArm`, `Hand`, `UpLeg`, `Leg`, `Foot`. Same scale and facing as `vendor/Rider.glb`.

Keep each under 25 MB (GitHub web upload limit). Only use models whose licence allows it, and record the credit in CREDITS.md.
