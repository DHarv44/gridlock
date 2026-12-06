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

## Status
READY was sent at 7f28b9a6. The coordinator sent it back: the bugs this item exposes go back on this item. The integrator was told to hold.

Already passing: npc-commute (fixture fixed), the farm checks, smoke 60 and perf-guard-draws (`GUARD_PORT=5245`).

## Next
1. **semi-recovery**: done.
   - Engine (546d4114): `manoeuvre()` treats "near" the goal as arrived when leaving a lot and the last hop is refused.
   - Fixture (906e3154): the taxi waits on the north arm, because the wrecker now approaches up the east arm.
   - heavy-tow, tow-yards and npc-tow also fail on origin/staging, independent of this branch. heavy-tow fails the same way here without the wrecker change. Report these to the coordinator; don't fix them here.
2. **medics**: fixed in `driving.ts`, commit "Emergency and other driveTo drivers...". 8 of 8 spots pass. Three changes:
   - `driveTo` keeps every vehicle in its own lane up to the junction. This used to apply only to tow trucks.
   - `planDriveRoute` starts from an end of the street the vehicle is on, not the nearest node across a block.
   - The siren overtake goes up the middle at 8 m/s when oncoming traffic is ahead.
   The driving checks ran in the background (log: T:\Dev\dbg\drive-checks.log). Check that log.
3. **Split `src/shared/world/lotgen.ts`** (431 lines): `src/shared/world/lotLayouts.ts` is written and not yet wired in. It holds `houseRows`, `compoundBlock`, `containerStacks` and `plainStalls`.
   - In lotgen, replace `houses`/`house`, `compound`, `containers`, `stalls` and `splitRect` with calls to these, in the same order.
   - Keep the Rng call order, so Redrock stays 1748805505 and the Bayhaven layout is unchanged. Check with `npx tsx scripts/citystats.ts`.
3b. Artist 3's rural models landed on staging (b4e1656a): `ruralModel(id)` in `render/models.ts`, built by `art/rural.py`. Hook `farms[].buildings` and the trailer plots to them only if that's small; otherwise say it's for the coordinator's follow-up.
- **FREEZE** from the user: after READY, stop and wait. Don't start queue 39. The speedway plot stays big (the user's call).
4. Merge origin/staging and bump PROTOCOL_VERSION to 72 (staging is at 71, from Worker D's melee). Keep changelog `id: 0` on top.
5. Check the diff stat:
   ```
   git diff --stat origin/staging...HEAD
   ```
   It must match the same command with `--ignore-cr-at-eol`.
6. Delete this file in the READY merge commit. Push, then re-send READY to the integrator (local_e622aefb-ce40-4496-8432-f62d08af9e60), with a one-line copy to the coordinator. Include the reserve bounds, the model list and the check notes below.

## Gotchas and check notes
- Any change to the shared Rng order re-rolls the whole city, which breaks layout-tied fixtures. Redrock must stay bit-identical.
- **hedges**: leave it alone. It fails on staging (crawl speed 4.2 against the 4.0 limit), and Worker E owns it.
- **Trailer-home model hook**: not this item. The coordinator will queue it.
- Next item after this: queue 39, street crowds back to the old level.
- The new layout exposes these two engine bugs, and they get fixed on this branch:
  - **medics**: the new layout exposes an emergency-driving AI bug. The Delancey ambulance takes the oncoming lane at x≈1700, y≈1232, hits a car head-on and wedges at (1634,1222).
  - **semi-recovery**: the new layout exposes a wrecker deadlock in `ai/wreckerManoeuvre.ts`.
    - `explore()` accepts the start as "near" the aisle entry pose.
    - The final hop then breaks the π/3 bend rule, and `manoeuvre()` retries forever.
    - `job.entry` is never cleared, so the wrecker never leaves.
    - Debug scripts: T:\Dev\dbg\stuck.mts and semi3*.mts.
- Port 5244 is held by someone else's `npm start` (PID 35180). Don't stop it. Use 5245, serving the built client: `vite build`, then the server with GRIDLOCK_PORT=5245.
