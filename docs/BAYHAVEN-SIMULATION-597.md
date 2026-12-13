# Bayhaven simulation re-audit

December 13, 2026 · Update #597 · [Control build #596](https://github.com/TlKGames/gridlock/commit/1fd3f614ae6436ea2a4a685720b144ef8c5ad568)

## Priorities 5 and 6

- **Collisions.** The solver rebuilds the vehicle index after initial impacts, then reuses it until a correction crosses a cell boundary. It delays pedestrian geometry and elevation work until a candidate is close enough. Nearby queries use direct lookup in the first 4,096 metres on each axis and retain sparse lookup elsewhere.
- **Movement, transit and NPCs.** Stationary cars reuse a level-ground result for an unchanged pose and terrain. Buses share a list of waiting residents within a tick, rechecking eligibility at each stop. Trains scan directly for the next station. Drivers separate junction planning from steering and skip unnecessary dry-road adjustments. Walkers reject distant vehicles before testing the path.
- Population caps, tick frequency, save format and performance thresholds are unchanged.

## Six-player comparison

Node 24.24.0, disposable Bayhaven rooms, three runs per build with hosted lobby metadata. The players are simulated locally. Each run warms up for 40 seconds, measures 600 steady ticks and samples hourly boundaries over two accelerated game days. The same timing script ran on both builds. Phase measurements include all 1,770 post-warm-up ticks per run. Each table entry is the median of three run-level statistics in milliseconds. The runs were grouped by build, so differences can include machine load and variation in the simulation.

| Phase | #596 median | #597 median | #596 p99 | #597 p99 |
|---|---:|---:|---:|---:|
| Collisions | 0.615 | 0.537 | 1.146 | 1.106 |
| Movement and transit | 1.285 | 1.195 | 2.518 | 2.775 |
| NPC AI | 3.630 | 3.220 | 8.111 | 7.936 |

| Per-run measure | #596 | #597 |
|---|---:|---:|
| Steady tick CPU, cheapest segment mean | 7.6 | 7.2 |
| Steady tick wall time, p99 | 13.6 | 14.5 |
| Worst hourly window tick | 91.5 | 85.3 |
| Worst midnight window tick | 35.7 | 20.0 |
| Peak save capture | 7.1 | 8.5 |

**The 33 ms target remains open.** Typical phase costs fell by 13% for collisions, 7% for movement and transit and 11% for NPC AI. Across 1,800 steady ticks per build, four exceeded 33 ms on #596 and two on #597. The median simulated entity count was 634 on each. Movement and transit p99 rose by 10%, and steady tick p99 rose by 0.9 ms. These runs show mixed results for slow ticks.

Hourly peaks were 86.0, 91.5 and 103.0 ms on #596 and 85.3, 62.8 and 107.0 ms on #597. The largest measured phases in the new peaks were spatial indexing (32.7 ms) and NPC AI (26.5 and 84.7 ms). The profiler recorded no overlapping garbage collection for those three ticks. The next investigation should isolate the slowest individual driver decisions and index rebuilds during these windows.

In a separate diagnostic run with Node’s `--trace-deopt` flag, the engine discarded optimized code for `cruise` and `advanceLane` 55 times in total on #597, compared with 215 for `cruise` on #596. This count varies between runs and cannot establish the cause of any single spike.

## Pileup comparison

Five overlapping sedans and 395 distant parked cars began each sample with the index already populated. Three alternating pairs of runs used 100 warm-ups and 500 timed calls each. The median of the three solver medians fell from 0.774 to 0.181 ms (77%). The median p99 fell from 1.360 to 0.564 ms. The final sample in each run reported 33 full index rebuilds on #596 and one on #597, with identical final positions for all five sedans. This measures a specific chain reaction. Normal traffic rarely needs that many correction passes.

A separate regression test pushes a car across a cell boundary and verifies grid membership. Spatial tests also compare query order and contents across negative coordinates, grid edges, large coordinates and repeated reuse.

## Longer run

One downtown player, 16 accelerated days, 30 ticks per hourly boundary. Heap after collection on days 0, 4, 8, 12 and 16 was 174, 189, 189, 189 and 192 MiB. The save grew from 2,352 to 2,490 KiB with 8,536 resident records and 8,374 living residents at the end. The [previous audit](BAYHAVEN-RESIDENT-INDEXES-596.md) ended at 191 MiB and 2,489 KiB. The worst hourly boundary took 109 ms, the worst midnight 25 ms and the largest life update 19.3 ms. Day 10 included 88 ms in housing alone. This sample cannot rule out slower memory growth.

## Local catalog

In a separate six-player run per build without hosted metadata, steady p99 went from 16.0 to 16.5 ms. The worst hour went from 106 to 104 ms. On #597, 69.9 ms of that spike fell inside the collision phase, with no recorded GC overlap. The #596 collision maximum was 5.4 ms. The isolated pileup improvement does not resolve this outlier. A follow-up trace should record pair counts and solver passes alongside thread CPU time to distinguish extra work from time spent off CPU.

## Validation and reproduction

TypeScript, the production build, core, socket and lobby audits, and all 163 automated tests passed. The performance checks passed their hard limits. The tighter 33 ms goal still needs work. These tests do not measure remote network conditions, rendering performance or an existing player database.

Use the #597 versions of both measurement scripts in disposable checkouts of each revision. Run one command at a time, with no other tests running. Repeat the hosted and pileup comparisons three times.

```sh
node --expose-gc --import tsx scripts/perf-guard.ts 2 --hosted
node --expose-gc --import tsx scripts/perf-guard.ts 2
node --import tsx scripts/collision-chain.ts --bench-pileup
node --expose-gc --import tsx scripts/perf-days.ts 16 --settle
```

For a playtest, use a copy of a busy Bayhaven save. Watch a queue clear a junction, check a low-speed pileup for persistent overlap, then board a crowded feeder and ride the train through a reversal. Watch for pauses when the hour changes and at midnight.
