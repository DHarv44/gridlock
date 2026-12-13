# Bayhaven resident index re-audit

December 13, 2026 · Update #596 · [Control build #595](https://github.com/TlKGames/gridlock/commit/9e0118e632a7fa4661c65ae70c0afdfe2316b667)

## What changed

A resident can have several places on the street map and one active commute. The census records their history. The street and transit indexes should only contain current locations and trips.

- Employment changes now refresh both indexes when a job ends, including retirement, layoffs, unpaid staff leaving, temporary service posts and Grow dismissals. Another job can remain active.
- Leaving town or dying removes the resident from active location searches, commute routes and offscreen walking and occupancy lists. Reopening an older save skips inactive residents when rebuilding those lists. A revival or hospital admission restores the resident.
- New babies and children at the care home enter the location index. A child taken in by another household moves to the new address. New adults receive adult routines, including those still looking for work.
- No population caps, history retention rules, file formats or performance limits changed.

## Controlled comparisons

I ran the same hourly housing, employment, family and homelessness updates on each build with disposable saves. The 30-day checks cover 720 hourly changes per city, including four annual updates. They skip the intervening gameplay ticks. A separate run advanced only family life through ten annual updates on seed 1337.

| Measurement | Seed 1337, day 30 | Seed 1338, day 30 | Ten annual updates |
|---|---:|---:|---:|
| Living residents, both builds | 8,483 | 8,200 | 8,461 |
| Census records, both builds | 8,797 | 8,557 | 8,946 |
| Valid commuters, both builds | 5,407 | 5,185 | 5,197 |
| Obsolete routes, before → after | 277 → 0 | 290 → 0 | 579 → 0 |
| Obsolete route entries across map cells | 2,731 → 0 | 2,944 → 0 | 5,646 → 0 |
| Location entries for inactive people | 954 → 0 | 1,057 → 0 | 1,494 → 0 |
| Living people missing a location | 413 → 0 | 396 → 0 | 784 → 0 |

A trip crosses multiple map cells. The cell counts measure references, not additional people. Most people missing locations were children, who also have a separate school and family simulation. These counts do not establish that all of them were invisible to players.

Reloading the two control saves left 47 and 46 stale routes. Reloading the revised saves left zero. The new build had the same living population, total records and valid commute counts as the control at all 12 comparison points.

## Regression coverage

- [Resident indexes](../scripts/resident-indexes.ts) checks all residents against the actual location and transit cells at startup, weekly, on day 30 and after reload. It rejects obsolete trips, duplicate trip objects, incorrect endpoints and missing or extra locations.
- [Grow](../scripts/weed-grow.ts) checks both employees have the worksite indexed before the sale and neither keeps it after the sale. Payroll and ownership checks remain in place.
- [Family life](../scripts/family-life.ts) checks the parents leave the street index and the children appear only at their new home. [Revival](../scripts/revive-memory.ts) checks a resident leaves and re-enters that index.
- [Migration](../scripts/migration.ts) still changes one commuter's route 100 times, then verifies the original index sizes.

Run the focused checks with Node 24 and locked dependencies.

```sh
node scripts/test-all.mjs --jobs 1 resident-indexes migration family-life annual-census weed-grow revive-memory npc-commute durable-transfers
```

## Performance recheck

I ran the server guard twice on this branch, with a local catalog and with the lobby catalog supplied to a local simulation. Each run used six players, a 40-second warm-up, 600 steady ticks and two accelerated days. The comparison uses the isolated #595 runs from the post-merge audit. All times are milliseconds except counts.

| Measure | #595 local | #596 local | #595 hosted catalog | #596 hosted catalog |
|---|---:|---:|---:|---:|
| Room startup | 2,944 | 2,584 | 2,324 | 2,486 |
| Steady p99 | 15.4 | 18.6 | 17.0 | 17.7 |
| Steady ticks above 33 ms out of 600 | 5 | 2 | 0 | 0 |
| Worst hourly window | 283 | 94.0 | 274 | 37.4 |
| Worst midnight window | 23.5 | 33.1 | 23.8 | 18.8 |
| Peak save capture | 7.5 | 7.0 | 8.6 | 8.4 |

Both #596 runs passed the hard limits. The largest measured phase of the local hourly spike was movement and transit at 60.2 ms. In the hosted-catalog run it was population at 22.2 ms. Neither spike recorded overlapping garbage collection. The peak ticks were lower on this pass, but steady p99 increased and the 33 ms target remains open. One sample per configuration cannot establish a sustained performance gain. The two-day timing tests also cover less accumulated turnover than the 30-day index checks.

These simulations used disposable saves. They do not measure live network conditions, player GPU performance or the contents of an existing player database.

## Longer run and validation

With one player and 30 ticks sampled per hourly boundary over 16 accelerated days, retained heap after collection was 174, 186, 189, 189 and 191 MiB on days 0, 4, 8, 12 and 16. The save grew from 2,352 to 2,489 KiB. The run ended with 8,537 records and 8,385 living residents. The worst midnight took 32 ms. The largest life update took 25.2 ms, up from 17.2 ms in the previous audit. This run cannot isolate the cost of refreshing indexes or exclude slower memory growth.

TypeScript, the production build and the core, socket and lobby audits passed. The six-way run passed 161 of 163 checks. The processes running durable-transfers and npc-commute received SIGKILL. Both passed on their own with one job at a time. All 163 checks therefore passed across runs. The initial terminations remain unexplained.

For playtesting, use a copy of a populated Bayhaven save. Sell a staffed Grow site, verify that the workers keep any other job, then cross midnight and check payroll. Save and rejoin. Inspect a household that moved, check its current address and watch a remaining worker's commute.
