# WIP: feature/east-country (queue item 3)

Handoff for a fresh session. Delete this file in the READY merge commit.

## Goal
The east of Bayhaven, past the old city edge (x > 2048), goes from suburb to country:
- suburbs (Eastfield, Ashby, Millbrook);
- countryside houses (Harrow Corners, Pike's Crossing, Cedar Hollow);
- trailer parks (Pine Acres, Shady Rest);
- farmland (Cooper Flats, Mill Run, Dry Fork), with farms, the ranches, the glue works and a junkyard (Rusty's Salvage Yard).

It also leaves plots ("reserves") for the prison, the livestock auction, the packing plant and the speedway. Other items build on those plots. Placeholder boxes stand in until Artist 3's models land; the model spec is in the shared notes folder, east-country-models.md.

## Done (see git log)
- Reserves: `src/shared/world/reserves.ts`, `RESERVES` in `src/universes/bayhaven/country.ts`, and lot use 'reserve'. Current bounds:
  - prison: x 2624–2973, y 99–450;
  - livestock auction: x 2367–2606, y 973–1097;
  - packing plant: x 2624–2864, y 973–1097;
  - speedway: x 1985–2973, y 1317–1949.
- Paved country roads: `WildSpec.roads 'paved'`, plus farm plots (`plots`, `countryRoads.ts`).
- Farms: `world/farms.ts` and `render/farmPaint.ts`.
- Junkyard: verb 'junkyard', `world/junkyard.ts`.
- Zones and districts: `country.ts`, `zones.ts`.
- Ranches and glue works moved to farmland.
- SAVE_VERSION 17. The changelog has an `id: 0` entry.
- Open country yards: `ZoneSpec.lot.yard` (hedges and pool chance).
- The indoors check measures the curb stop along the street.
- Muted browser look done. Screenshots are in the shared notes folder (east-country-*.jpg).
- Redrock fingerprint unchanged: 1748805505 (`node gl-worker-a-ci/node_modules/tsx/dist/cli.mjs fp.mts redrock`, run from T:\Dev).

## Next
1. npc-commute: a subagent is looking at why it fails (`undefined !== 4`). Fix only the fixture, and only if it is a layout-tied fixture.
2. Run the farm checks:
   ```
   node node_modules/tsx/dist/cli.mjs scripts/<name>.ts
   ```
   for ranch, glue-works, ranch-business, horse-trailers and horse-tack. Also run citystats and `smoke 60`.
3. Merge origin/staging. Keep changelog `id: 0` on top. PROTOCOL stays 66 unless staging moved it.
4. Check the diff stat:
   ```
   git diff --stat origin/staging...HEAD
   ```
   It must match the same command with `--ignore-cr-at-eol`.
5. Push. Send READY to the integrator (local_e622aefb-ce40-4496-8432-f62d08af9e60), with a one-line copy to the coordinator. Include the reserve bounds, the model list and the check notes below.

## Gotchas and check notes
- Any change to the shared Rng order re-rolls the whole city, which breaks layout-tied fixtures. Redrock must stay bit-identical.
- These failures are **not** from this branch; report them, don't hide them in fixtures:
  - **hedges**: already fails on origin/staging (the crawl speed is 4.2 vs the 4.0 limit).
  - **medics**: the new layout exposes an emergency-driving AI bug. The Delancey ambulance takes the oncoming lane at x≈1700, y≈1232, hits a car head-on and wedges at (1634,1222).
  - **semi-recovery**: the new layout exposes a wrecker deadlock in `ai/wreckerManoeuvre.ts`.
    - `explore()` accepts the start as "near" the aisle entry pose.
    - The final hop then breaks the π/3 bend rule, and `manoeuvre()` retries forever.
    - `job.entry` is never cleared, so the wrecker never leaves.
    - Debug scripts: T:\Dev\dbg\stuck.mts and semi3*.mts.
- Port 5244 is held by someone else's `npm start` (PID 35180). Don't stop it. Use 5245, serving the built client: `vite build`, then the server with GRIDLOCK_PORT=5245.
- `lotgen.ts` is about 430 lines. A split is a possible follow-up.
