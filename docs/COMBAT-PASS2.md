# Combat pass 2: camera parity and shared poses

Branch: `combat/pass2-parity`, based on `combat/aaa-foundation` at `f25757b`.
Target: Bayhaven. December 8, 2026. Protocol **91**; no save-format change.

## Implemented behavior

### One finite hitscan query

All firearm hitscan paths now use the same height-aware first-impact query: first person, chase, top-down, NPC guns, hand guns in vehicles, and mounted hitscan weapons. `combatTrace.ts` owns actor/vehicle intersection and deterministic seam ordering. Walls and vehicle bodywork still win before an obscured pedestrian. World heights include actor altitude and terrain height. Projectile weapons, melee contacts, and thrown arcs are not converted by this change.

First person and chase supply an explicit pitch. Top-down and NPC/vehicle guns select a target height along their existing yaw before recoil and spread. The height selector does not change yaw, guarantee a hit, or allow a shot around cover. It chooses the nearest eligible projected target; a nearer obstructing object can still absorb the shot. Out of a target corridor, fire continues along the muzzle's level heading.

Top-down defaults to center mass. Hold **V** for head height or **B** for legs while aiming; both actions are rebindable. When both are held, legs take priority. Keyboard and controller Controls expose the actions; controller defaults remain unbound rather than displacing existing assignments. A separate labeled impact marker appears while aiming in top-down, leaving the original mouse aiming anchor unchanged. It previews the nominal shot, not the random spread of every pellet or future recoil.

Actual first contact, not the selected height, determines the hit region and damage. Initial multipliers remain head 2.0, torso 1.0, extremity 0.65 through the existing armor/protection rules. NPCs retain aim wobble and recoil; their physical shots may also contact a head or limb. This changes cross-mode balance and needs time-to-kill playtesting.

Seated occupants are excluded from standing pedestrian proxies. Vehicle bodywork and the existing probabilistic occupant-exposure rule remain in use; this is not precise window/seat/bone damage. A vehicle barrel or reaching arm is now clipped against external solids before firing, while ignoring its own vehicle.

### Continuous crouch and exposed leaning

The server simulates crouch fraction, lateral cover offset, and cover-lowering fraction. Local prediction, remote interpolation, camera, muzzle, rendered upper body, and hit proxies consume that same pose. Crouch enters/exits over 0.2 seconds; the full drop remains 0.55 meters. Hold C by default. **Toggle crouch** is available in Accessibility. Focus/menu changes, vehicle entry, jump requests, and unavailable interactions clear the toggle latch and require deliberate new input.

Standing is vetoed when the standing body lacks overhead clearance. Movement checks the current stance height against interior ceilings, upper-floor strips, and raised solid undersides. The stance stays crouched after release under a low ceiling until standing fits. The body keeps its existing horizontal movement radius. This is a conservative height/circle check, not a full swept character-capsule controller; stairs, moving obstructions, teleports and cramped generated interiors still need visual acceptance.

Cover leaning grows and settles continuously and exposes the upper-body hit volumes. Lateral offsets are rejected when intervening geometry blocks the pose probes. Legs step partway under the lean; a procedural two-link solve bends the visible knees. These are gameplay proxies and procedural locomotion, not animated bone collision or authored motion capture. Cosmetic body proportions still do not change damage volumes. Existing edge-cover intent remains Aim near an obstacle; no sticky cover slots, blind fire, or corner-transition animation system is added.

Raised solid intersection checks include undersides and tops in the flat Bayhaven world, including vertical rays that would otherwise cross a thin beam between stepped height probes. Terrain worlds keep their previous stepped terrain algorithm; only compilation is in scope for those universes.

### Protocol and maintenance

Pedestrian rows reserve [12] for a packed three-byte combat pose and [13] for altitude. Optional worn gear moves to [14], and weapon parts begin at [15]. The own-player state carries an unquantized pose for deterministic input replay. Both ends use shared row constants, and remote pose samples interpolate on the same timeline as position. The protocol change requires matching client/server builds and reconnecting older clients. No world wipe or character reset is required.

## Local combat playground

After installing dependencies and building:

```sh
npm run build
node --import tsx scripts/combat-lab.ts
```

Open the address printed by the script, normally `http://127.0.0.1:5230/?play=CombatTester#LAB2`.
An optional first argument chooses a different port. The server binds loopback only, uses a temporary data directory, never loads a saved character, and discards its data when stopped with Ctrl+C. It accepts ordinary input and ping messages, not client requests to mutate the lab. No production room exposes a lab-enable command.

Lanes progress east from spawn: open target, crouched target behind low cover, high cover, elevated target, leaning target, cycling crouch target; a car sits beyond them. A low overhead tunnel is behind the start. Targets replenish health each simulation tick. A rifle, pistol, and shotgun are supplied. The debug overlay colors head/torso/limb proxies and shows the latest server shot line, victim, hit region, and damage. Camera switching uses the normal Backslash binding.

The lab runs a deliberately restricted input/vehicle/snapshot loop with controlled target poses, not the full city AI, economy, mission or persistence simulation. It is a reproducible combat scene, not a multiplayer soak or performance certification. In a Vite development session, `?combatDebug` enables the overlay without adding the lab geometry. Ordinary production rooms do not enable it from that URL parameter.

## Automated checks

`combat-pose` covers nine contract groups: continuous stance, packing/interpolation, hold/toggle reset behavior, bounded lean and blocked-offset rejection, moved hit volumes, precision aiming without yaw snapping, first-impact ordering, head-clearance lookup and procedural joint finiteness.

`combat-parity` covers eight integration groups in a real Room and physical placed geometry: all three aim regions over partial stances and raised floors, top-down/explicit-pitch preview agreement, real low-cover protection, NPC collision, raised beam surfaces, exposed leaning and release, vehicle muzzle obstruction, snapshot/prediction agreement, ceiling release veto and crouched entry under a low overhead. The NPC case fixes random sampling at the center of the cone to isolate collision; the separate accuracy suite retains normal randomness.

Three existing assertions were intentionally revised: top-down shots now reach body height rather than remaining level, and lean reaches its target over simulation steps rather than instantly. Their damage, aim geometry and obstruction assertions remain in place. The vehicle lean-out fixture now chooses a verified clear road location: its old spawn offset placed the car through a generated building wall, which the new muzzle clipping correctly blocked. External-wall clipping remains explicitly tested in `combat-parity`.

The focused gate is:

```sh
npm run typecheck
npm run test:audit
node scripts/test-all.mjs --jobs 1 combat-pose combat-parity combat-regions combat-foundation free-aim gunplay melee melee-guard melee-swing combat-ai combat-feel lean-out truck-bed driver-gun accuracy controls-clash pad-guard input-budget grenades parkour seen-in-cars
npm run build
```

This is 21 selected suites, not the entire repository. Record the exact tested commit and CI result in the delivery report. A local source-only workspace lacks binary model assets, so a production-build result must come from a full checkout rather than a stubbed asset build.

## Remaining acceptance and boundaries

Use two clients on Low, Medium and High. Check crouch onset/release while moving, firing, reloading and jumping; toggling with focus loss and menus; ceiling entry/exit; both corner directions; rapid turns near moving cars; every outfit and weapon length; roofs, stairs and interiors; and camera changes while crouched or leaning. Confirm another client sees the exposed position, not a camera-only peek. Verify no false hit confirmations for protected targets.

Run latency/packet-loss sessions, six-player firefights and sustained shotgun performance captures. Shared pose removes independent geometry rules; it does not remove network delay or add lag-compensated historical hit registration. Remote actors still render on an interpolated timeline while the server hits current poses.

Dedicated animation assets, full skeletal collision, precise vehicle weak points, deployables, additional melee/throwable polish, new projectile aiming, cover slots, suppression and advanced AI remain separate work. No AAA-quality, full-suite, hardware-performance or production-release sign-off is implied by this increment.
