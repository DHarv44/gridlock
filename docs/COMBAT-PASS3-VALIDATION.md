# Combat pass 3: validation record

December 8, 2026. Branch: `combat/pass3-weapon-feel` in `TlKGames/gridlock`.
Based on Pass 2 at `b9e6b7185b049362b9807384e7aa0ccfd23e9fd6`.

Tested code commit: **`191d90d02f4bc5d43007a7f58564df07fd5016f8`**.
Verified clean-checkout workflow: [Combat pass 3 checks, run 48096732303](https://github.com/TlKGames/gridlock/actions/runs/48096732303).
Job `147584776921` completed successfully on December 8, 2026. Its logs confirm all results below. This validation-record commit changes documentation only.

## Verified results

| Check | Result |
|---|---|
| Dependency installation and TypeScript checking | Passed |
| Repository core, socket and lobby audits | Passed |
| Selected combat, inventory and movement regressions | **28 passed, 0 failed** |
| Regenerated balance report versus committed Markdown | Identical |
| Production client build using actual repository assets | Passed |
| Post-build isolated lab with two real WebSocket clients | Passed |

The new weapon-action suite covers 12 groups, including reload load-point boundaries, fresh-trigger cancellation, same-slot replacement, attachment changes, vehicle transitions and 1,000 seeded operations that conserve ammunition. A committed post-transfer firing lock survives swapping.

The new report suite covers 11 groups, including actual health/armor loss, overkill clamping, pellet aggregation, nested source attribution, protected targets, down versus final elimination, revival, exactly-once finalization and delayed elimination feedback after an attacker respawns. The presentation suite verifies one firing sound/impulse per discharge, independent accessibility settings, shared action labels and confirmation-animation restart after an elimination. The balance suite uses seeded physical bullet and hit-proxy samples as well as explicitly optimistic perfect-contact timing bounds.

The lab integration starts the loopback server, serves the built client over HTTP and connects two distinct socket clients. Ordinary budgeted crouch, fire and reload inputs produce replicated poses/action clocks, structured damage and an elimination. Incompatible protocol versions and unrelated browser origins are rejected. This does not run the client renderer in a browser.

## Reproduce the focused gate

From the repository root, using Node.js 22 or newer:

```sh
npm ci
npm run typecheck
npm run test:audit
node scripts/test-all.mjs --jobs 1 weapon-actions combat-reports combat-presentation weapon-balance combat-pose combat-parity combat-regions combat-foundation free-aim gunplay melee melee-guard melee-swing combat-ai combat-feel lean-out truck-bed driver-gun accuracy controls-clash pad-guard input-budget grenades parkour seen-in-cars revive trade-parts starter-kit
npm run build
node --import tsx scripts/combat-lab-smoke.ts
```

Regenerate the balance report with `node --import tsx scripts/weapon-balance.ts --markdown`, or use `--json` for structured results. The retained CI workflow compares the Markdown output against `docs/COMBAT-BALANCE.md`. These are 28 selected suites, not the entire repository suite.

## Test-fixture changes

Melee fixtures that directly select a gun now complete its draw before testing the existing swing or firing-arc assertions. The neutral-region fixture explicitly removes reference-weapon tuning to test fallback multipliers; a separate integration case tests real content tuning through armor. The intermittent assigned-medic treatment-pose fixture now runs the actual assigned task in a clear lane instead of letting incidental traffic determine its treatment phase. Its pose, fee, death/credit, revival and One Life assertions remain. These adjustments are described in `COMBAT-PASS3.md`; they do not constitute new medic dispatch/pathfinding coverage.

## Local playtest

Commit or stash local changes before switching branches. With the local server stopped and `origin` pointing to the fork:

```sh
git fetch origin
git switch combat/pass3-weapon-feel
git pull --ff-only origin combat/pass3-weapon-feel
npm ci
npm run play
```

For the isolated lab instead of the ordinary game, stop the normal server and run:

```sh
npm run build
node --import tsx scripts/combat-lab.ts
```

Open the printed address, normally `http://127.0.0.1:5230/?play=CombatTester#LAB2`. The lab uses temporary data, not saved characters. It supplies reference guns and resets 100-health targets two seconds after elimination; the final lane has 100 armor. The overlay measures actual damage, damaging discharges per target, action duration and input-to-server-firing-confirmation delay. The latter is not pure network RTT, and per-target discharge counts exclude unattributed misses.

R reloads; C crouches; Backslash switches cameras. In top-down while aiming, V selects head height and B leg height. Try an early nonempty-reload trigger cancellation, an empty reload, swaps before/after transfer and the armored target in each view. Accessibility provides damage-flash intensity independently of camera shake.

Protocol **92** requires rebuilding both client and server and refreshing old tabs. No save-format change, world wipe or character reset is required. Earlier combat branches and main were not merged or deployed by this work. The retained workflow has read-only contents permission and does not publish or deploy.

## Acceptance not claimed

No new visual browser playtest, audio-mix approval, controller usability sign-off, six-player soak, latency/packet-loss run or frame/tick/bandwidth budget certification is claimed. The production build and socket integration are not substitutes for those tests. Weapon balance remains provisional; the pump pattern change is substantial and should be reviewed at several distances with and without armor.

The pass retains procedural first-person weapon motion and existing audio assets. It does not deliver authored reload animations, per-shell shotgun reloads, skeletal hitboxes, location-specific armor, historical hit registration, new deployables, vehicle weak points or new melee/throwable/projectile mechanics. See `COMBAT-PASS3.md` and `COMBAT-BALANCE.md` for implementation details and measurement assumptions.
