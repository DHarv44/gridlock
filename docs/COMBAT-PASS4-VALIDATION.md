# Combat pass 4: validation record

December 8, 2026. Branch: `combat/pass4-actions` in `TlKGames/gridlock`.
Based on Pass 3 at `e02edc8420163ee3dee686d9819df5d2991bc262`.

Tested code commit: **`f0a2688259735af9f01b89f927fdef4b39a83fd0`**.
Workflow: [Combat pass 4 checks, run 48112065283](https://github.com/TlKGames/gridlock/actions/runs/48112065283).
Job `147639485091` completed successfully on December 8, 2026. Its completed logs confirm the results below.
This validation-record update changes documentation only.

## Verified results

| Check | Result |
|---|---|
| Dependency installation and TypeScript checking | Passed |
| Repository core, socket and lobby audits | Passed |
| Selected combat, inventory and movement regressions | **31 passed, 0 failed** |
| Regenerated balance report versus committed Markdown | Identical |
| Production client build using actual repository assets | Passed |
| Post-build isolated lab with two real WebSocket clients | Passed |

The final gate checked out the exact source commit above. It did not apply an uncommitted patch. These are focused regression checks, not the entire repository suite or a visual/performance certification.

## Local playtest

With the server stopped, commit or stash local changes before switching. `origin` must point to the fork.

```sh
git fetch origin
git switch combat/pass4-actions
git pull --ff-only origin combat/pass4-actions
npm ci
npm run play
```

Refresh the browser for protocol 93. No save wipe is required. Left/Right Ctrl crouch; C is free by default; left click attacks. Existing untouched C/Ctrl maps migrate once without resetting unrelated bindings; explicit custom crouch/unbound assignments remain yours. Controller defaults are unchanged.

For the loopback-only temporary-data lab instead:

```sh
npm run build
node --import tsx scripts/combat-lab.ts
```

Open the printed address, normally `http://127.0.0.1:5230/?play=CombatTester#LAB2`. It starts with the rifle equipped and supplies firearms, a bat, grenades, molotovs and launchers. Open Inventory and double-click stored molotovs or launchers to equip them in compatible slots. Backslash switches views; R reloads. Try Ctrl crouching while holding/releasing a throw; door, wall and car obstructions; partial-cover melee; elevated targets and surfaces. The lab does not load saved characters. Stop with Ctrl+C.

## Reproduce the focused gate

```sh
npm ci
npm run typecheck
npm run test:audit
node scripts/test-all.mjs --jobs 1 ctrl-crouch attack-flight attack-parity weapon-actions combat-reports combat-presentation weapon-balance combat-pose combat-parity combat-regions combat-foundation free-aim gunplay melee melee-guard melee-swing combat-ai combat-feel lean-out truck-bed driver-gun accuracy controls-clash pad-guard input-budget grenades parkour seen-in-cars revive trade-parts starter-kit
node --import tsx scripts/weapon-balance.ts --markdown
npm run build
node --import tsx scripts/combat-lab-smoke.ts
```

## Checks covered

The new input suite covers four groups: default/reset bindings, saved-key migration, preserved custom/unbound choices and actual keyboard-to-input output in foot/vehicle and camera contexts. It also checks Ctrl+R suppression, left-click fire, toggle crouch and focus loss. This uses simulated input events in Node, not a real browser.

The shared flight suite covers seven groups, including thin solids, closed/open generated doors, vehicle and ceiling bounces, crouched/leaned/elevated hand release, whole-trajectory agreement, high-speed first impacts and first-person/chase launcher previews. The attack integration suite covers ten groups, including fuse ownership and expiry, mounted-barrel obstruction, melee/stomp cover and floor checks, swing cancellation, height-aware blast attribution, and elevated/protected fire targets.

The two-client lab integration checks actual ordinary inputs, remote crouch, firearm damage and elimination, reload clocks, accepted cooking, remote projectile replication, detonation height and normal inventory swaps for stored weapons. Old protocols and unrelated origins are rejected. It serves the production build but does not execute its renderer in a browser.

The first complete run found the expanded lab had filled both long-gun equip slots with launchers before supplying the rifle. The lab now equips the reference firearms first, asserts that the starting rifle is usable, and exposes normal own-inventory moves. Existing firearm/damage assertions remain. Temporary patch-transport files are absent from the delivered branch; its retained workflow is read-only and does not modify source or deploy.

## Boundaries

These checks do not certify the entire repository suite, rendered alignment, audio mix, controller usability, six-player performance, packet loss/latency or final balance. Melee remains timed angular contact through normalized body proxies; projectile flight uses point sweeps and substepped bounce rules. Legacy explosions without projectile height retain their previous policy. No skeletal weapon collision, radius-based grenade solver, authored animation, guided weapons, deployables or historical hit registration is introduced.

Straight projectiles now use their configured range/speed lifetime rather than an extra 1.5 seconds. This also changes mounted straight-projectile range and needs playtesting. See `COMBAT-PASS4.md` for all behavior and remaining acceptance work. Earlier branches and main were not merged or deployed; the retained workflow is read-only and does not publish.
