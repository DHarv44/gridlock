# Combat pass 4: Ctrl crouch, melee contact and projectile flight

Branch: `combat/pass4-actions`, based on Pass 3 at `e02edc8420163ee3dee686d9819df5d2991bc262`.
Bayhaven. December 8, 2026. Protocol **93**. No persistent schema change or save wipe.

## Keyboard change

**Left Ctrl or Right Ctrl crouches. Left click fires/swings/throws; Ctrl no longer fires by default.** C is no longer the default crouch key. Hold/toggle crouch still follows Accessibility. Default, classic reset and Copy Default use these bindings. Controller assignments are unchanged.

A versioned one-time migration stays inside the existing Custom storage record. It removes either Ctrl from saved Fire bindings, moves an untouched C-only crouch binding to available Ctrl keys, and does not reset unrelated controls. A formerly Ctrl-only Fire binding receives left click when that does not steal another custom action. Explicit unbound Fire/Crouch and nondefault crouch assignments are preserved; a Ctrl already assigned to another applicable custom action is not stolen. Later deliberate rebinding remains possible and is not migrated again. Invalid/unavailable browser storage falls back to defaults. Bound game keys still suppress browser shortcuts, including Ctrl+R while playing.

## Melee contacts

The existing wind-up, active arc, heavy attacks, combos, cleave, guarding and dodging remain. Contact checks now use the shared crouch/lean target volumes and an attacker-height band, with a world/vehicle obstruction test before the target. The broad phase includes possible lateral pose displacement. Stomps also check cover and elevation instead of selecting only by ground distance. Vehicle strikes stop at the first solid vehicle on the central contact ray and cannot damage through an intervening wall.

A swing belongs to its actual held-weapon object. Replacing that object, changing weapons or entering a vehicle cancels it. Seated occupants are not treated as standing melee targets. Existing damage values and nonregional melee damage are retained.

This is a timed angular attack with a narrow vertical contact band and normalized body proxies, **not** animated blade/fist mesh collision, a continuous swept weapon capsule, authored reactions or historical hit registration. Existing physical reactions/protection policy are retained; this pass does not redesign guard balance or add stealth takedowns.

## Throwable release, ownership and preview

`throwRelease.ts` is the shared on-foot launch calculation. It uses the current floor altitude, crouch lowering, cover lowering and lateral lean. A body-to-hand sweep clips the release point before nearby cover. This removes the old discrepancy where the server added a forward gun-origin offset that the preview did not use. The nominal hand offset is still procedural, not measured from animated bones.

Both preview and server integrate the same lob physics and solid sweeps. Fuses and gravity advance at the simulation step, with a partial final step when necessary. Grenades bounce from walls, vehicle bodies, roof tops and ceilings; contact-burning thrown weapons break on the first solid contact. Raised solids use their actual top and underside. Closed generated doors block flight; open doors do not. The flight path is a **point sweep**, not a projectile-radius solver. Contacts apply the existing rebound/friction coefficients and discard the rest of that contact step; there is no continuous rigid-body solver, moving-surface velocity transfer or physical grenade-to-pedestrian bounce model.

Cooking is bound to the actual held object, so another grenade placed in the same slot cannot inherit its fuse. Equip lock, death and unavailable states cannot start cooking. The snapshot exposes accepted cooking time; the client uses that confirmation for the fuse rather than pretending a rejected trigger started it. An exhausted held grenade stays hidden until release/new input. Holding past the fuse consumes and detonates one grenade, not repeated grenades. The existing cancellation policy remains: switching/stagger/vehicle entry cancels cooking without dropping a live grenade. This is intentional retained behavior, not a physical pin simulation.

Preview agreement assumes the same world/target state. Moving cars, delayed snapshots and future player movement can change the actual trajectory. Existing distance-based thrown controls remain in each view; the eye-level camera's pitch requests throw distance rather than free ballistic velocity. Upper-floor strip previews remain hidden as before; in-world roof altitude is supported. No latency-compensated throw prediction is claimed.

## Launchers and fast projectiles

On-foot first-person/chase launchers use the corrected camera-to-muzzle yaw and pitch. Straight launcher previews and authority share the finite-segment first-impact calculation. Arcing launcher previews integrate the same gravity/bounce path through their fuse/lifetime. Top-down/NPC/vehicle straight launchers choose target height along their existing yaw; arcing launchers retain their automatic lob elevation in those modes.

Fast straight projectiles sweep their complete per-tick segment against pedestrian hit proxies, vehicle bodies and static solids, instead of checking only the endpoint. Straight-projectile lifetime now equals configured range divided by speed, removing the previous extra 1.5 seconds of flight beyond the preview's range. This also affects mounted straight projectiles. Arc weapons retain the earlier lifetime allowance and their fuse. Vehicle barrels and reaching throw origins are clipped before external solids while ignoring their own vehicle. A source vehicle is captured at launch, so changing vehicles after firing does not change which original vehicle is excluded from the projectile query.

Rocket/grenade-launcher release events use weapon firing audio and first-person/camera kick, not the hand-throw animation. Hand-thrown weapons retain their throw presentation. Projectile visuals still travel through replicated entity snapshots; there is no client-predicted projectile reconciliation or guided rocket system. Projectile direct contact triggers the existing explosion, not a new regional direct-impact bonus.

## Elevated blasts and fire

Projectile explosions carry impact height and weapon identity. Damage uses three-dimensional distance and two sample lines for solid shielding, including doors, roofs and vehicle bodywork. This is a conservative two-sample exposure rule, not volumetric pressure simulation. Vehicle/environmental explosions invoked without height keep their previous rules; this is not a full vehicle damage overhaul. Existing protection, armor and down/elimination rules continue to run after the damage calculation.

Molotov patches select a supporting static surface reachable from their impact and carry its elevation. Fire pulses reject different-height targets and blocked paths; protected players do not ignite when damage was rejected. Ground fire still uses zero height. Fire and boom presentation receive the replicated height; airborne blasts omit ground-only scorch/debris decoration. Fire does not attach to moving vehicles, and residual burning retains its existing attribution policy.

## Lab and checks

The loopback-only combat lab now supplies the pistol, rifle, shotgun, bat, grenades, molotovs, grenade launcher and rocket launcher, in a test-only expanded inventory. It starts with the rifle selected in a normal equip slot. Molotovs and launchers are stored in the expanded pockets: open Inventory and double-click to swap them into compatible equip slots. The lab accepts only ordinary own-inventory equip/move operations with no stash or persistence callback. The lab runs projectile and fire updates instead of discarding fire at every snapshot. Its test players have damage protection; nearby blasts can still knock them down under the existing reaction rules. Targets reset after elimination. No saved character or production room is modified.

```sh
npm ci
npm run play
# Or, stop the ordinary server and use the isolated lab:
npm run build
node --import tsx scripts/combat-lab.ts
```

Open the printed address, normally `http://127.0.0.1:5230/?play=CombatTester#LAB2`. Ctrl crouches, Backslash changes views, R reloads, left click attacks (Aim held for top-down firearm fire), and holding/releasing Fire readies/throws a grenade. V/B still select head/leg height for top-down firearm aiming. Rebuild and refresh old tabs for protocol 93.

New `ctrl-crouch` checks cover defaults, resets, migration, preserved custom/unbound assignments, actual keyboard-to-button output across contexts, mouse fire, toggle and focus reset. The Node input test substitutes event objects and ignores only the touch CSS import; it is not a browser automation run.

New `attack-flight` checks exercise actual static geometry, generated doors, ceilings, vehicles, partial stances, elevated releases, matching server/preview flight, high-speed impacts and first-person/chase launcher agreement. New `attack-parity` checks cover held-object ownership, cook snapshots/expiry, melee/stomp obstruction, swing cancellation, 3D blast shielding/attribution and elevated fire. Presentation tests distinguish launchers from hand throws. The lab socket test also selects, cooks, releases and observes a replicated grenade detonation through ordinary budgeted inputs.

The first full-checkout lab test caught a loadout error: giving launchers first filled both long-gun equip slots, leaving the rifle stored and an invalid selected index. The loadout now equips the reference firearms first, validates the selected rifle, sends the inventory view, and tests normal equip operations for every stored weapon. No firearm/damage assertions were removed.

The focused gate contains **31 selected suites**, not the whole repository. Final clean-checkout CI results and the exact tested commit belong in `COMBAT-PASS4-VALIDATION.md`. No stubbed-asset build is evidence of production readiness.

## Remaining acceptance

Human playtests are still required for throw-hand/model alignment, camera transitions, release timing/audio, bouncing readability, partial cover, moving vehicles, interiors/doors and controller usability. Smoke-test generated layouts beyond the controlled lanes. Profile launcher/throw preview cost, populated explosions, sustained fire patches and six-player combat under latency/packet loss. Neither these tests nor a successful build certify visual polish, all collision edge cases, final balance or performance budgets.

No deployables, precise vehicle weak points, lag compensation, skeletal hitboxes, authored animation assets or production deployment are included. Earlier combat branches and main are not merged or changed by this work.
