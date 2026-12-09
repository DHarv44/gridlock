# Combat foundation: first implementation pass

Branch: `combat/aaa-foundation` in `TlKGames/gridlock`. Target: Bayhaven.
Date: December 8, 2026. Protocol: **90**. Save format: unchanged.

This is a reviewable combat-foundation increment, not a declaration that the game has reached AAA quality. It establishes shared hit, stance and obstruction rules while preserving existing content and combat behavior outside the changes below.

## Current mechanics audited

The server owns weapon cooldowns, magazines, reloads, recoil/spread, damage, armor and friendly-fire policy. The browser predicts movement and computes free-aim camera-to-muzzle correction. First-person and chase views send pitched firearm rays; top-down, NPC and vehicle gunfire use the existing planar path. Contextual cover already shifts the camera and muzzle around nearby wall or vehicle edges.

Melee already has wind-up/active/recovery timing, heavy attacks, guarding, dodging, stagger and finishers. Throwables already have cooking, release-to-throw, trajectory prediction, flight and explosions. Vehicles already have seat-dependent firing arcs, driver/passenger muzzle placement, exposed occupants, mounted weapons and material-dependent damage effects. These systems were regression-tested rather than replaced wholesale.

The important gaps found were a single neutral cylinder for pedestrian bullet hits; no player crouch action; gun barrels able to start a shot beyond intervening cover; directed flame damaging targets without a solid-obstruction check; and hit feedback guessing the victim from proximity.

## Implemented

### Shared hit regions and authoritative feedback

`src/shared/sim/hitRegions.ts` provides a pure finite-segment query shared by server hitscan and the client free-aim preview. The proxy consists of a smaller head cylinder, an oriented torso box and separate arm/leg boxes. It uses target orientation, floor height and crouch state. Nearest impact wins, with deterministic torso-first seam ties. Invalid coordinates are rejected. Cosmetics do not change the gameplay volumes.

Initial damage multipliers are **head 2.0, torso 1.0, extremity 0.65**, applied before the existing damage/armor/protection rules. These are starting values for balance playtests, not final weapon-specific tuning. Downed actors and non-humanoid rovers keep neutral cylinder damage until authoritative prone/non-humanoid poses exist.

`FX.Shot` appends victim ID, hit region and health-plus-armor actually removed. The client uses these for hit confirmation, headshot styling and hit reactions. Zero damage does not produce a confirmation. Vehicle occupant exposure remains the existing separate probabilistic path; it does not invent occupant headshots.

**Camera policy:** pitched first-person/chase firearm shots receive regional damage. Unpitched top-down/NPC/vehicle shots retain their previous planar body-damage behavior. Top-down cannot yet explicitly choose a head or limb, so this pass does not grant arbitrary bonuses there. This also means crouch is not a height-based defense against the planar path. Cross-mode balance needs an explicit targeting design before that changes.

### Crouch as a replicated stance

Hold **C** on foot. The action is rebindable. Controller crouch is exposed in Controls but intentionally unbound by default: existing controller bindings are not silently displaced.

`combatStance.ts` defines a 0.55-meter upper-body/camera/muzzle drop and 45% base movement pace. Crouch overrides sprint. Jumping, vehicle occupancy, existing parkour, being downed, sitting, skating and active revive/righting interactions prevent crouch. The server, local movement predictor, snapshots, first/chase cameras, gun origins, cover probes and rendered crouch pose use the same stance.

The render pose is an initial procedural knee-bend pose, not motion-captured locomotion. There is no toggle-crouch accessibility option, dedicated crouch locomotion animation set, stance-transition blend or capsule-height/head-clearance solver in this pass. Standing under low ceilings and animation/weapon-hand alignment require manual acceptance testing and follow-up work.

### More dependable cover

`muzzleClear.ts` clips a gun muzzle back to just before a solid obstruction. Server and client apply the same rule before their shot trace. A barrel crossing a wall or vehicle cannot make the bullet originate on its far side.

`shotObstacles.ts` provides height-aware static/vehicle obstruction checks for gun origins and directed flame. Flame damage and ignition require a clear path, and protected players do not ignite when damage was rejected. This is not a fluid flame simulation: cone visuals and incidental ground-fire placement remain the existing presentation/behavior.

Existing contextual edge leaning is retained. This is **not** a sticky cover controller, cover-slot system, blind-fire feature or complete authoritative leaned-body exposure solution. Those need explicit shared pose/state representation, not a camera-only patch.

### Maintenance and compatibility

Ranged impact/occlusion work is separated into `server/game/combat/ranged.ts`, leaving trigger timing/ammunition in `fire.ts`. Protocol 90 updates both ends for the new input/stance/impact data. Deploy matching client/server builds and reconnect old clients. No persistent schema was changed and no save wipe is required. Changelog entry 522 describes the player-visible changes.

## Automated validation

New `combat-regions` checks cover 13 contract groups including 180 rotation/translation cases: head/torso/limb classification, seam priority, misses, finite inputs, vertical/inside rays, altitude, crouch, downed/rover fallback, muzzle clipping, pace priority, procedural pose and confirmation routing.

New `combat-foundation` checks cover 11 integration groups using a real Room and actual firing/input/snapshot/prediction code in a controlled lane: server damage and metadata, planar body damage, armor, friendly-fire/god protection, crouched shooter/target, walls, a barrel through cover, vehicles, first/chase preview agreement across both stances, directed flame obstruction, stance prediction and vehicle entry. Test walls use controlled static queries; these checks do not replace tests against every generated building layout.

The free-aim regression fixture now resets target health between camera checks; otherwise the newly effective headshots killed the fixture before the later camera checks. Its geometric assertions are preserved.

Run the branch gate:

```sh
npm ci
npm run typecheck
npm run test:audit
node scripts/test-all.mjs --jobs 1 combat-regions combat-foundation free-aim gunplay melee melee-guard melee-swing combat-ai combat-feel lean-out truck-bed driver-gun accuracy controls-clash pad-guard input-budget grenades parkour
npm run build
```

The manifest includes both new checks. The branch-specific workflow runs this focused gate without deploying or merging. These are **18 selected suites**, not the entire repository suite. All 18 passed locally across focused runs and together in the sequential full-checkout GitHub gate. Combined local parallel retries had stalled; sequential execution completed successfully.

**Verified CI:** [Combat foundation checks, run 48043798080](https://github.com/TlKGames/gridlock/actions/runs/48043798080), tested commit `504cbe00160031909a76c4b59fb0ad8208cab364`, completed December 8, 2026. Dependency installation, TypeScript, repository audits, **18 passed / 0 failed**, and the production build all succeeded. This validation-record update changes documentation only.

The additional `help-swifty` interaction suite also passed locally when rerun sequentially (11 checks, 8.9 seconds); its earlier concurrent attempt had exceeded the local command limit. The righting implementation is unchanged except for an exported active-interaction query used to prevent crouch. This additional suite is not part of the 18-suite CI gate above.

## Manual acceptance still required

Use two clients and switch among all three views on Low, Medium and High. Check crouch onset/release while moving, firing, aiming, jumping, reloading, entering/exiting vehicles and reviving. Check gamepad rebinding and pre-existing custom layouts. Confirm cameras, hands, knees, gun models, visible hit proxies and tracers remain credible for different outfits, body types, weapon lengths, slopes, roofs, stairs and interiors.

Test shoulder swaps and edge leaning on both sides of cover, crouching behind short obstacles, standing near low ceilings, close-range walls, moving vehicles and elevated targets. Test remote stance updates, delayed/held inputs, reconnects and high latency. Check that feedback never identifies a nearby bystander as the hit victim and that protected targets do not confirm damage. Profile the additional region/vehicle tests during sustained shotgun fire and populated multiplayer scenes.

No manual browser session, visual approval, multiplayer latency soak or performance budget sign-off is claimed by these automated checks.

## Ordered follow-up work

1. **Camera/pose parity:** define top-down precision-targeting policy; shared leaned-body exposure; capsule/head-clearance stance transitions; smooth crouch/camera blending; hand/weapon alignment and animation-authored locomotion. Preserve physical muzzle obstruction in all views.
2. **Weapon feel and damage balance:** per-weapon regional tuning, armor-location policy, aim-assist limits, reload interruption rules, recoil recovery, damage/kill feedback, directional hit audio and latency-aware authoritative hit registration. Do not trust client-reported hits.
3. **Melee and throwables:** stance-aware melee contact windows, sweeps and obstruction, readable hit reactions, crouched throwable hand/arc alignment, projectile-camera aiming parity, explosive obstruction and multiplayer reconciliation. Existing throwable trajectories are preserved in this pass, not refitted to the crouch hand pose.
4. **Cover interactions and AI:** intentional enter/exit, corner transitions, peeking, blind fire, suppression, cover selection and counterplay. Avoid forced snapping that steals movement control.
5. **Deployables and vehicle combat:** placement previews, surface/slope validity, owner/team/lifetime limits, replication and counterplay; vehicle weak-point/seat exposure models, turret limits, recoil/camera treatment and physical projectile validation. No new deployable is implemented here.
6. **Release gate:** multi-camera combat playground, visual recordings, weapon time-to-kill review, input/accessibility review, latency and packet-loss runs, six-player soak and frame/tick budgets. Expand automated tests as each feature lands.
