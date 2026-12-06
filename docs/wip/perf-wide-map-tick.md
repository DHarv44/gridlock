# WIP: perf/wide-map-tick (queue 34 fixes)

The findings, the measuring commands and the numbers are in docs/wip/perf-wide-map.md, on branch
perf/wide-map-notes.

## On this branch
- **Fix 1a:** in `ResidentPool.stationTraffic`'s `nearby()` check, the cheap test comes first: the origin lot's distance to the stop. Same spawns; `nearby()` goes from 2.45 to 0.99 ms; a pass averages 27 → 3.6 ms, worst 69 → 19 ms (prototype numbers, 5 min busy).
- **Fix 2:** `Doorways.update` walks the doors with a plain loop instead of forEach: 0.40 → 0.025 ms a tick at 36,564 doors.
- **Fix 1b (slicing the pass):** left out. With 1a, the worst passes are one `nearby()` call (19 ms, which slicing can't split) or about 6 ms.
- Changelog id 423.

## Still to do
- [ ] Busy soak, ABBA: old staging 6de3e089, staging 6f94b125 (with the wide map), this branch.
  - Run `node --expose-gc --import tsx scripts/performance.ts 5 busy`, one run at a time.
- [ ] READY to the integrator with the before/after numbers, and a one-line copy to the coordinator.

## Soak results
(pending)
