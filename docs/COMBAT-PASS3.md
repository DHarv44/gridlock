# Combat pass 3: weapon actions, reports and measured reference tuning

Branch: `combat/pass3-weapon-feel`, based on Pass 2 at `b9e6b71`.
Bayhaven. December 8, 2026. Protocol **92**. No persistent schema change or save wipe.

## Weapon-action contract

`shared/sim/weaponAction.ts` defines readying, reloading and chambering clocks. The server's `combat/weaponActions.ts` binds each action to the actual held gun object, its fitted stats, vehicle and seat. The own-player snapshot includes the authoritative phase, elapsed time, duration and slot. The HUD, first-person reload/equip motion, timing cues and recoil predictor consume the shared action rules. They do not decide whether ammunition or damage is accepted.

A reload starts only when there is space in the magazine, reserve ammunition and no conflicting action. Thrown stacks do not use magazine reloads. Rounds transfer exactly once at the content-defined load point; the rest of the duration is a firing lock. Remaining rounds are retained, not discarded. A fresh trigger press before transfer cancels a nonempty reload and can fire if the ordinary cooldown permits; an empty magazine cannot cancel its reload by firing. Holding the trigger is not repeated cancellation. After transfer, firing waits for chambering. The committed remaining readying time survives switching, so rapid swaps cannot skip it.

Changing weapons, removing/replacing the gun, changing its fitted stats, changing seats, entering/exiting a vehicle, death, knockdown or stagger cancel the action. Before transfer ammunition is unchanged; afterward transferred rounds stay in that gun. Switching never shortens an existing firing cooldown. Crouching, aiming and ordinary movement do not cancel reloads. Inventory mutations that bypass normal weapon cycling are detected on the next simulation step. No new save data is introduced.

The first-person model still uses procedural dip/raise motion and simple timing cues from existing audio assets. This is not a new authored animation or recorded reload-sound set, per-shell shotgun reload, staged detachable-magazine simulation or complete latency-reconciled animation controller. The chamber label represents the post-transfer firing lock. Remote weapon animations retain their existing presentation.

## Authoritative damage and outcomes

`shared/combatEvents.ts` defines structured damage and outcome payloads. The server records actual health and armor removed after protection rules, source category, weapon when known, attacker, victim, region mask, armor break, source position when known, attack identity, input acknowledgement and simulation time. Overkill is not counted as removed health. Unknown weapon/source information stays unknown rather than being inferred from the attacker's current equipment.

All pellets in one firearm discharge share one attack report. Losses are aggregated per pedestrian victim, including the existing vehicle-occupant exposure path. Each tracer and physical hit remains separate. Firing audio, first-person kick and camera jolt occur once per discharge. The client selects one strongest confirmation per attack: ordinary hit, armor contact, headshot, armor break, down or elimination. The ledger suppresses duplicate damage/outcome events with bounded memory.

Damage direction comes from the recorded source, not the nearest recent explosion or shot. Ongoing burning without a known origin has no invented direction. Shot contacts and text notices are no longer proof of damage or a kill. Protected targets do not confirm damage. A downed player gets a down outcome; final elimination comes only at WASTED. A revive prevents that finalization, and repeated finalization cannot award feedback or credit twice. Involved players receive reports even outside the ordinary spatial FX radius.

The existing global armor policy is unchanged: bullet damage, including headshots, removes armor before health. Fire keeps its existing partial armor absorption. This is not helmet/plate-location armor, precise vehicle-seat damage or hull weak points. Hull visual effects retain their existing behavior.

## Reference weapon tuning

Only the named Bayhaven reference weapons receive new balance profiles. Other guns retain their prior damage multipliers and no new falloff. All firearm camera paths use the same physical distance/region calculation; attachments that extend range extend the full-damage distance too.

| Weapon | Draw time | Ammo transfer | Full damage through | End-range damage | Head / limb multiplier |
|---|---:|---:|---:|---:|---:|
| Pistol | 0.20 s | 72% of reload | 25 m | 60% at 55 m | 2.0 / 0.65 |
| Assault rifle | 0.30 s | 75% of reload | 35 m | 65% at 80 m | 1.8 / 0.70 |
| Pump shotgun | 0.34 s | 80% of reload | 8 m | 25% at 28 m | 1.3 / 0.65 |

Simulation resolves timing at 30 Hz, so observed completion can be rounded up to a tick. Falloff is linear between the two distance endpoints. Base damage, ammunition capacity, fire rates and existing recoil/recovery profiles are retained. The pump shotgun's pellet-cone radius changes from 0.22 to 0.08 radians to establish a dependable close-range role; other shotguns are not changed.

In 1,000 seeded, cold aimed shots at a standing proxy 5 m away, the old 0.22-radian pump pattern averaged 32.96 raw damage; the new 0.08 pattern averages 105.82, with 89% of those samples reaching 100 damage. At 10 m the new pattern averages 49.89; at 20 m, 8.81. These are controlled geometric samples before armor/overkill clamping, not multiplayer balance approval. Armor, movement, sustained-fire bloom, real aim, cover and latency change the outcome.

`docs/COMBAT-BALANCE.md` is generated by `node --import tsx scripts/weapon-balance.ts --markdown`. `--json` emits machine-readable measurements. It separates optimistic perfect-contact shots-to-kill/time bounds from actual seeded bullet-generator samples; shotgun lower bounds assume all pellets hit the same region and must not be presented as typical results.

## Lab and accessibility

The isolated combat lab now uses 100-health targets, with 100 armor on its last lane. Targets reset two seconds after elimination. The overlay shows actual health/armor removed, discharge counts, per-target damaging discharges, first-hit-to-outcome time, observed action duration and server firing-confirmation delay from acknowledged local input. Misses are not attributed to a target, so the per-target count is not total shots-to-kill. Confirmation delay includes scheduling and transport, and is not pure network RTT. Diagnostic sets/maps are bounded and reset on player identity changes.

Accessibility has independent Full/Reduced/Off damage flashes; directional arcs remain visible. Camera shake controls now cover shot jolts and damage flinches as well as existing shake. Disabling cosmetic movement never disables functional recoil or spread.

```sh
npm ci
npm run play
# Or, stop the ordinary server and start the isolated lab:
npm run build
node --import tsx scripts/combat-lab.ts
```

Open the lab address printed by the script, normally `http://127.0.0.1:5230/?play=CombatTester#LAB2`. It is loopback-only and uses temporary data, not saved characters. C crouches, Backslash changes cameras, and while aiming in top-down V chooses head height and B leg height. R reloads. Use the ordinary weapon controls to compare the supplied pistol, rifle and shotgun. Refresh old browser tabs after rebuilding protocol 92.

## Validation and boundaries

New suites cover weapon-action boundaries/ownership, actual damage and outcomes, presentation coalescing/accessibility, and seeded balance samples. Existing geometry, crouch/lean, gunplay, melee, vehicle, input-budget, inventory and revive tests remain in the selected gate. Fixtures that directly selected a weapon now finish its draw before testing swing timing or firing arcs; dedicated action tests exercise the draw lock itself. The neutral-region integration fixture explicitly removes a reference weapon's balance override to test the fallback multipliers; `combat-reports` separately tests the real content profiles through authoritative hits and armor.

The legacy revive suite's assigned-medic pose check was intermittent in the full city (failed during the combined run, passed in both the unmodified baseline and a standalone diagnostic). Its treatment/pose phase now calls the real assigned revive task in a clear static lane rather than depending on incidental traffic after several minutes of world simulation; all its pose, fee, death/credit, revival and One Life assertions remain. This is not a new dispatch/pathfinding certification.

Record the exact full-checkout CI commit and results in `COMBAT-PASS3-VALIDATION.md` after verification. Source-only local work cannot certify a production asset build. The lab socket integration tests actual server input, replicated stance/action clocks and structured damage/outcome messages; it is not a visual playtest.

Manual acceptance is still required for model/hand alignment, audio mix, HUD legibility, animation transitions, all three camera modes, controller inputs, graphics-quality settings and generated interiors. Six-player load, latency/packet loss, historical hit registration, bandwidth/frame/tick budgets and final weapon balance are not signed off. This pass does not add deployables, new projectile aiming, skeletal hitboxes, per-shell reloads, suppression or new melee/throwable mechanics. No production release, merge or deployment is performed.
