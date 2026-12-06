# WIP: perf/wide-map-tick (queue 34 fixes)

The findings, the measuring commands and the numbers are in docs/wip/perf-wide-map.md, on branch
perf/wide-map-notes.

## On this branch
- **Fix 1a:** in `ResidentPool.stationTraffic`'s `nearby()` check, the cheap test comes first: the origin lot's distance to the stop. It gives the same spawns.
- **Fix 1b:** a search that finds nobody asks about every other stop. It's now sliced at `STATION_SLICE_MS` (3 ms) a pass and resumes at the same stop and destination on the next population pass.
  - 1a alone wasn't enough: still 50 runs over 10 ms, worst 55 ms.
- **Fix 2:** `Doorways.update` walks the doors with a plain loop instead of forEach.
- Changelog id 435.

## Results
All runs are 5-minute busy soaks, 9,000 ticks.

| Measurement | Staging 6f94b125 (wide map) | This branch |
|---|---|---|
| Station traffic, runs over 10 ms | 53 | 4 |
| Station traffic, worst run | 48 ms | 22 ms |
| Station traffic, biggest step on late ticks | 50 | 49 (it still runs often, but each run is short) |
| Spawns from Station traffic (stcount) | 29 | 29 |
| Doorways.update per tick | 359 µs | 55 µs |

- For comparison, the old staging 6de3e089: Station traffic had 3 runs over 10 ms, and Doorways.update was 304 µs.
- The 1a-only commit 3af420b7 had 50 Station traffic runs over 10 ms, worst 55 ms.
- **Whole-tick soak:** this machine was too loaded during the runs to compare whole ticks.
  - Over-budget ticks varied 47–306 for the old staging alone, and the per-minute means ran 12–20 ms.
  - Pair 1 (old staging / wide map / branch): 306 / 383 / 237.
  - Pair 2: 47 / 78 / 124.
  - Both pairs ran the branch at 3af420b7 (fixes 1a and 2, before 1b).
- The per-step numbers above are the reliable ones.

## Checks
- tsc is clean.
- `npm run test:changed`: 71 passed, 0 failed, including npc-rail, npc-bus, npc-commute and determinism.
- READY sent to the integrator.
