# Combat pass 5: validation record

December 8, 2026. Branch: `combat/pass5-cover-tactics` in `TlKGames/gridlock`.
Based on Pass 4 at `9c066f3e04346da5610907492ac98523e14615f9`.

Tested clean-checkout commit: **`09b719b394e42e1ba02bb49f6e627173a0a8900a`**.
Workflow: [Combat pass 5 checks, run 48157062950](https://github.com/TlKGames/gridlock/actions/runs/48157062950).
Job `147799212508` completed successfully on December 8, 2026; its completed logs confirm the results below.
This validation-record update changes documentation only.

## Verified results

| Check | Result |
|---|---|
| Dependency installation and TypeScript checking | Passed |
| Repository core, socket and lobby audits | Passed |
| Selected combat, controls, inventory and movement suites | **33 passed, 0 failed** |
| Additional ally, walking, interaction and witness suites | **4 passed, 0 failed** |
| Regenerated weapon-balance report | Identical to committed report |
| Production client build using the real repository assets | Passed |
| Ordinary isolated lab with two real WebSocket clients | Passed |
| Opt-in two-opponent tactics lab with two real clients | Passed |

The final workflow checks out the exact source commit above without applying an uncommitted patch. The retained workflow is read-only: it neither modifies source nor deploys the game. Temporary patch-transport files are absent from the delivered branch. The 33-suite combat gate and four additional NPC suites total **37 selected suites**, not the entire repository suite.

## What the checks exercise

`cover-control` covers seven groups, including 72 rotated/translated/elevated probe cases; server/local-replay agreement; low/high shelter transitions; Ctrl and ceiling precedence; authoritative ammunition and predicted-recoil gating; release/Sprint/Jump behavior; melee/throw/vehicle transitions; and packed remote pose/status. The keyboard suite verifies actual C-to-cover input output, Ctrl-to-crouch, no Ctrl fire, and preservation of existing customized C assignments. Its simulated event environment is not a real browser.

`cover-tactics` covers eight groups: standing head exposure versus crouching protection; reachable cover reservations and release; vehicle movement, burning and removal; elevated firing and allied-body obstruction; reload withdrawal and physical crouching; recent-hit retreat and recovery; flanking/removing cover; and the real attack task acquiring shelter despite an initially blocked torso sight line. The new tests exposed an NPC stopping before its muzzle cleared the corner; the movement approaches a blocked peek more closely. Existing obstruction assertions remain.

The extra NPC suites retain walking/detours, allied retaliation, arrests, treatment, traffic clearance, gunfire reactions and witness sight/noise checks. These targeted regressions do not certify all city AI, dispatch, navigation or other universes.

Both socket lab runs serve the actual production client, connect distinct clients, and check ordinary firing, authoritative damage/outcomes, remote crouch, reload clocks, cooking/release, projectile replication/detonation and own-inventory equip operations. The tactics run additionally requires enemy crouch replication and an accepted enemy shot after emerging. Incompatible protocols and unrelated origins are rejected. No browser renderer is executed by these checks.

## Local playtest

Stop the server and commit or stash local changes before switching. With `origin` pointing to the fork:

```sh
git fetch origin
git switch combat/pass5-cover-tactics
git pull --ff-only origin combat/pass5-cover-tactics
npm ci
npm run play
```

Refresh the browser for **protocol 94**. No save wipe or character reset is required.

Ctrl remains crouch. **Hold C near cover to shelter; hold Aim to peek; release Aim while keeping C held to tuck.** Low cover requests crouch; Ctrl and overhead clearance can prevent standing to aim. Shelter without Aim blocks firing, not incoming damage. Aimed shots still obey the physical muzzle path. Release C, turn/walk away, or Sprint/Jump to leave deliberate shelter. Existing plain-Aim contextual leaning remains available; there is no wall snapping or blind fire. Melee and hand-thrown items keep their own ordinary controls.

For the new controlled drill, stop the ordinary server and run:

```sh
npm run build
node --import tsx scripts/combat-lab.ts --tactics
```

Open the printed address, normally `http://127.0.0.1:5230/?play=CombatTester#LAB2`. Two rifle opponents east of spawn use low cover and normal attack/reload/movement code. Flank them, damage them during a peek, or introduce fire/explosions. They reset after elimination. Test players retain damage protection. The lab binds loopback only and uses temporary data, not saved characters; omit `--tactics` for the ordinary target lanes.

## Reproduce validation

```sh
npm ci
npm run typecheck
npm run test:audit
node scripts/test-all.mjs --jobs 1 cover-control cover-tactics ctrl-crouch attack-flight attack-parity weapon-actions combat-reports combat-presentation weapon-balance combat-pose combat-parity combat-regions combat-foundation free-aim gunplay melee melee-guard melee-swing combat-ai combat-feel lean-out truck-bed driver-gun accuracy controls-clash pad-guard input-budget grenades parkour seen-in-cars revive trade-parts starter-kit
node scripts/test-all.mjs --jobs 1 npc-allies npc-walking npc-interactions witnesses
node --import tsx scripts/weapon-balance.ts --markdown
npm run build
node --import tsx scripts/combat-lab-smoke.ts
node --import tsx scripts/combat-lab-smoke.ts --tactics
```

## Acceptance not claimed

Visual camera/hand/foot alignment, animation quality, HUD legibility, controller ergonomics, moving-cover edge cases, generated interiors and live camera switching still require human playtesting. Six-player load, latency/packet loss and frame/tick/bandwidth budgets are not certified. Cover uses conservative sampled geometry and direct same-floor routes, not a general navigation graph or a promise of protection from every angle.

No new authored animation, near-miss suppression, squad planner, blind fire, sticky cover, deployables, vehicle weak points or historical hit registration is delivered here. Earlier branches and main were not merged or changed by this work; no production deployment occurred. See `COMBAT-PASS5.md` for implementation details and boundaries.
