# Combat pass 2: validation record

December 8, 2026. Branch: `combat/pass2-parity` in `TlKGames/gridlock`.

Tested code commit: `aa049883dcbaa30c92e2b8f566a641b88542f16d`.
Verified full-checkout workflow: [Combat pass 2 checks, run 48081449935](https://github.com/TlKGames/gridlock/actions/runs/48081449935).
Job `147530305431` completed successfully. This validation-record commit changes documentation only.

## Results

- Dependency installation, TypeScript checking, and repository audits passed.
- All **21 selected combat/movement suites passed**. This is not the entire repository suite.
- The production build passed using the actual repository assets.
- The post-build isolated combat lab integration passed. It checks loopback HTTP/client serving, two real WebSocket clients with distinct identities and lab geometry, normal budgeted inputs producing local and remote crouch plus authoritative headshot damage, and rejection of old protocol versions and unrelated browser origins.

The earlier lean-out fixture placed its vehicle partly through a generated wall. It now selects a verified clear lane for window-origin assertions; the separate external-wall muzzle-obstruction test remains in place. The lab's street-selection threshold was corrected after an actual startup check, and the final CI gate includes startup and two-client integration so this cannot silently regress.

## Reproduce the focused gate

Use Node.js 22 or newer from the repository root:

```sh
npm ci
npm run typecheck
npm run test:audit
node scripts/test-all.mjs --jobs 1 combat-pose combat-parity combat-regions combat-foundation free-aim gunplay melee melee-guard melee-swing combat-ai combat-feel lean-out truck-bed driver-gun accuracy controls-clash pad-guard input-budget grenades parkour seen-in-cars
npm run build
node --import tsx scripts/combat-lab-smoke.ts
```

## Playtest

For the normal game, run `npm run play`. For the isolated playground, stop that server and run:

```sh
npm run build
node --import tsx scripts/combat-lab.ts
```

Open the address printed by the script, normally `http://127.0.0.1:5230/?play=CombatTester#LAB2`. The lab uses temporary data, supplies test guns, replenishes target health, and discards its world on exit. It does not load a saved character. Stop with Ctrl+C.

C crouches; Accessibility offers toggle crouch. While aiming in top-down, V selects head height and B selects leg height. These actions are rebindable; controller defaults are unbound. Backslash switches cameras. Target-height selection does not guarantee a hit: the physical first impact determines damage.

Protocol **91** requires matching rebuilt client/server code and refreshing old browser tabs. No save-format change or wipe is required. Neither the foundation branch nor main was merged or deployed by this work. The retained pass-two workflow is read-only and does not publish or deploy changes.

## Acceptance not claimed

The attempted automated browser session could not open the local page (`ERR_BLOCKED_BY_ADMINISTRATOR`). No policy bypass was attempted. The socket test is not a visual playtest: camera/hand alignment, procedural knee motion, outfits, generated interiors, graphics-quality settings and live camera switching still need human review. Six-player load, latency/packet loss, historical hit registration, performance budgets and final damage balance have not been signed off.

See `COMBAT-PASS2.md` for implementation details and boundaries. Projectile aiming, melee contacts, thrown arcs, new deployables, precise vehicle weak points and authored animation assets are not delivered by this pass.
