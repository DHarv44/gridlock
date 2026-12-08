# Combat pass 5: deliberate shelter and tactical cover

Branch: `combat/pass5-cover-tactics`, based on Pass 4 at `9c066f3e04346da5610907492ac98523e14615f9`.
Bayhaven. December 8, 2026. Protocol **94**. No persistent schema change or save wipe.

## Player control

**Ctrl still crouches; left click still attacks. Hold C near cover to shelter, hold Aim to peek, and release Aim while keeping C held to tuck back.** Default Aim is right mouse. Shelter is rebindable in Controls, including controller Controls, where it is unbound by default. Existing custom C assignments are not stolen; explicit unbound/custom crouch choices remain intact. The previous one-time Ctrl migration is unchanged.

Deliberate shelter is available on foot with firearms, launchers and flame weapons. It is not active for melee weapons, fists or hand-thrown items, which retain their ordinary attack/guard/cook controls. It checks an obstacle within 0.9 meters along the current aim. Low cover requests crouch while sheltered; Aim requests a rise, but holding Ctrl or insufficient head clearance keeps the lower stance. High cover uses the existing contextual edge-lean calculation when Aim is held. Shelter without Aim returns the lateral offset to zero and lowers the upper body through the existing cover pose.

`shared/sim/coverIntent.ts` owns this intent/pose policy. Server movement, local prediction, the own-player snapshot and predicted recoil use it. Remote actors receive the same crouch/lean/hug pose through the existing packed row. There is no separate camera-only peek or client damage decision. The new HUD cue distinguishes **Sheltering**, **Peeking**, and **Aim blocked**. Its obstruction probe is a near-cover cue, not a guarantee that the actual gun, projectile or every pellet clears the obstacle.

Sheltering without Aim prevents firing and ammunition consumption; the recoil predictor also refuses that discharge. Trigger edges still advance, so a blocked semi-automatic press does not become another press when Aim is subsequently held. This is intentionally not blind fire. Aimed fire is permitted even with the blocked cue, but the physical muzzle/attack trace still hits the obstacle. Actual world geometry, stance and hit volumes determine exposure; shelter never grants damage immunity.

Release C, move away, turn away, or use Sprint/Jump to leave deliberate shelter. Movement axes remain under the player's control, with the existing stance/aim pace rules. The feet never snap to a wall, and no invisible wall-attachment constraint is added. Holding C continuously can engage another nearby obstacle; there is no automatic corner traversal. The earlier plain-Aim contextual leaning remains available after C is released, so this is an additive control rather than removal of existing cover behavior.

## NPC cover behavior

`ai/coverGeometry.ts` uses world heights, shared target poses, static/vehicle obstruction and the actual shooter's weapon origin for firing-lane checks. Before firing, a same-faction pedestrian intersecting the nominal lane is a reason to withhold fire. This does not remove spread or guarantee zero friendly fire when actors move between decision and impact.

Shelter candidates must screen sampled head/torso positions at both shoulders from the current threat. A low obstacle can therefore be accepted as crouching cover without being incorrectly accepted as standing head protection. This is a conservative sample policy, not a proof that every body point is protected from all possible shots. Candidates are tested for standing space and a direct same-floor route with lateral clearance; elevated positions require supporting geometry.

The search considers the current position, nearby parked vehicles and 24 local ring samples, on a bounded cadence rather than an all-world search each shot. A selected slot includes a hide point and reachable peek point. Live attackers reserve both areas through their existing fight state. Death, changing tasks, leaving the world or abandoning the slot releases the reservation without a separate persistent allocation.

During gaps and reloads, fighters return to the hide point and physically crouch when the chosen shelter requires it. Low magazines request a normal reload; its existing authoritative action clock still transfers ammunition. Reloading releases the firing turn rather than reserving one while unable to fire. A recent actual damage event prompts a short retreat; an old hit cannot pin the fighter indefinitely. Peeking includes travel time in the burst window and moves close enough to clear the actual firing lane instead of stopping short of a corner.

The existing maximum of two firing turns against one target remains. Cover is periodically revalidated against the target and world: flanking, disappearing/moving vehicles, burning cars, fire patches or obstructed routes can invalidate it. Failed cover does not confer invulnerability. The real attack task checks for usable shelter even when its initial torso sight line is obscured by the low wall.

NPC stance uses the shared crouch transition, hit proxies and remote rendering. Noncombat walkers retain their earlier movement policy and do not receive a new headroom query every tick. The normal NPC step is factored into `stepNpcPed` so the local drill exercises the same weapon/movement code.

This is not a squad planner, near-miss suppression system, new perception/memory model, navigable cover-slot graph, vault/corner-transition controller or a general stairs/upper-floor cover solver. The existing target-acquisition rules remain. Combat samples and the lab target Bayhaven; other universes are compiled, not gameplay-certified.

## Local playtest

With dependencies installed, `npm run play` builds and starts the ordinary game. Refresh old browser tabs: protocol 94 requires matching client/server builds. No saved world or character reset is required.

The ordinary isolated lab remains available. For the new two-opponent drill, stop the other local server and run:

```sh
npm run build
node --import tsx scripts/combat-lab.ts --tactics
```

The optional port precedes or follows the flag, for example `node --import tsx scripts/combat-lab.ts 5230 --tactics`. Open the printed address, normally `http://127.0.0.1:5230/?play=CombatTester#LAB2`. Omitting `--tactics` leaves the previous target-lane lab unchanged apart from the new controls/help.

Two rifle opponents east of spawn use placed low walls, real attack decisions, shared movement and normal reload/firing code. They start with a low magazine to make shelter/reload behavior observable. Flank their cover, interrupt a peek with damage, or use the supplied explosive/incendiary weapons. They reset after elimination. Test players retain the lab's damage protection; blast knockdown still follows the earlier reaction policy. This is a controlled attack-task drill, not the full city perception, dispatch or persistence simulation. It selects a connected test player as its threat deliberately.

Try C/Aim beside low and high cover in top-down, first-person and chase; keep Ctrl held to remain crouched while aiming; walk away and sprint away; reload while tucked; and switch to a melee weapon or grenade. Watch from a second client. In the standard target lanes, compare a peek's visible head/torso against the debug hit volumes. A blocked cue may persist when the camera can see but the weapon cannot physically clear cover; this is not permission to fire through it.

The server binds loopback only and uses temporary data, not saved characters. The drill flag is a server command-line option, not a production-room client command. Existing protocol/origin checks and own-inventory restrictions remain.

## Checks and acceptance

New `cover-control` groups cover rotated/elevated probes, high/low transitions, server/replay agreement, Ctrl/ceiling precedence, fire/recoil gating, disengagement, invalid timing, melee/throw/vehicle transitions and packed remote poses. The existing Ctrl suite now checks C's actual input bit and preservation of customized C assignments.

New `cover-tactics` groups cover standing-head exposure versus crouching protection, reachable reservations and release, vehicle invalidation, elevated firing and ally obstruction, reload crouching, recent-hit recovery, flank invalidation, and the real attack task from an initially obscured sight line. The full-build lab smoke test can run both normally and with `--tactics`; the latter also requires replicated enemy crouch and an accepted enemy discharge. Socket tests do not execute the browser renderer.

The focused gate contains **33 selected suites**, not the whole repository. Record exact clean-checkout CI results in `COMBAT-PASS5-VALIDATION.md`. The initial tactic tests found an NPC stopping within the old arrival tolerance before its muzzle actually cleared the corner; the movement now approaches the peek more closely when the firing lane remains blocked. No obstruction assertion was removed.

Human acceptance remains required for camera/hand/foot alignment, cue legibility, controller ergonomics, transitions around varied moving cover, doors and generated interiors, and real three-view fights. Profile cover-query cost and six-player fights under latency and packet loss. No animation-authoring, browser-rendered visual approval, hardware frame/tick budget, final balance, full-suite or production-release certification is implied.

No sticky wall snapping, blind fire, authored cover transitions, deployables, vehicle weak points or historical hit registration is included. Earlier combat branches and main remain unchanged; no deployment or merge is performed.
