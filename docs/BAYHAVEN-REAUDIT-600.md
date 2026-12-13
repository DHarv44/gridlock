# Bayhaven simulation re-audit · Update #600

December 13, 2026 · [Control build #599](https://github.com/TlKGames/gridlock/commit/729fc95070e056d1a42127daed1b58989e65dba1)

## Priority 4 remains open

The server spent less time on typical NPC decisions and missed fewer deadlines in the comparisons below. The worst six-player tick in the final five-day run took 136.6 ms. NPC AI accounted for 105.7 ms of it. The server passed its existing regression limits but still missed the 33 ms gameplay target.

## Changes

- Nearby searches within one strip of the street grid combine the two column masks once. The lookup retains row, column and insertion order and the same distance tests. Wider searches and offshore or upper-floor positions keep the general path.
- Walking routes reuse the last room cell within each world. Each sample still tests exact room boundaries. Multiplayer snapshots build optional pedestrian data directly on the outgoing row.
- Home storage checks examine player-owned and rented homes in census order. Ownership and rental edits invalidate that list. Untracked census tails fall back to the full list. The hourly market reads live census data, calculates affordability thresholds once per listing and finds the highest resident ID once per arrival batch. The final revision also counts existing employees once per batch and updates those counts as each family arrives.
- The performance guard now reports snapshot and economy timings, counts late ticks in hourly windows as well as steady play and shows thread CPU time for the ten slowest late ticks when supported.

Population settings, update rates, save format, network format and guard thresholds are unchanged.

## Six simulated players

Node 24.24.0, Bayhaven seed 1337, hosted lobby metadata, local simulated clients spread across six districts. Each run warms up for 1,200 ticks, measures 600 steady ticks and samples 30 ticks around each subsequent hour boundary. These accelerated runs skip the intervening play. Live AI uses elapsed-time budgets, so the number of active entities varies. No other benchmark ran alongside the five-day pair.

### Five-day comparison

All three runs used the updated timing script. Each had 3,930 measured ticks. Phase p99 includes all measured ticks. Each timing is in milliseconds.

| Measure | #599 | Before employer batching | #600 |
|---|---:|---:|---:|
| All ticks above 33 ms | 14 | 4 | 6 |
| Steady tick p99 | 13.2 | 13.3 | 14.1 |
| NPC AI p99 | 10.49 | 9.18 | 7.83 |
| Snapshot phase p99 | 4.51 | 4.22 | 3.15 |
| Snapshot phase peak | 70.0 | 12.5 | 15.7 |
| Economy and housing p99 | 6.02 | 5.57 | 5.12 |
| Worst hourly window | 141.5 | 109.1 | 110.4 |
| Worst midnight window | 27.3 | 29.3 | 25.8 |
| Save capture peak | 9.8 | 10.3 | 8.0 |
| Active entities at steady sample end | 659 | 626 | 646 |

The final run had two late steady ticks versus one on the control. The remaining four misses were in hourly windows. The largest phases on three different ticks over 100 ms were NPC AI, collisions and movement. None showed recorded garbage collection overlap. The timing data does not isolate a single cause.

### Two-day repeats before employer batching

Three runs per build before the last hiring optimization. The original control script reported late ticks for the steady section only. The updated script also counted 11 late ticks over all 5,310 measured ticks in that branch revision. The first control run overlapped the end of a CPU profiling run during startup. Runs were grouped by build. Machine load, runtime pauses and changing AI workloads can affect individual peaks.

| Build | Steady ticks over 33 ms per 600 | Steady p99 (ms) | NPC AI p99 (ms) | Worst hourly window (ms) |
|---|---|---|---|---|
| #599 | 2, 3, 0 | 16.0, 14.5, 13.4 | 10.83, 9.06, 9.90 | 284, 113, 47.3 |
| Before employer batching | 1, 0, 0 | 12.4, 15.4, 13.4 | 8.99, 7.91, 7.73 | 136, 39.9, 35.2 |

The small number of misses makes the size of the improvement uncertain. These measurements exclude real network latency, client rendering and physical playtesting.

## Final trace and simulation parity

A separate two-day run with detailed tracing had one late tick out of 1,770. It took 35.9 ms with 30.8 ms of thread CPU. Snapshot work accounted for 14.4 ms. Ambient traffic took 8.0 ms. This run did not reproduce the worst spikes, so the trace cannot explain the 136.6 ms result.

A separate deterministic comparison used six scripted players for 900 ticks, hashing the full entity rows retained for each player every second tick. Both builds produced the same SHA-256 digest. After advancing the housing market alone through 720 hourly updates, the hashes of all households and each resident’s ID, household, job and role also matched, with 8,352 resident records per build. The median housing update measured 1.62 ms on #599 and 1.12 ms on #600. This isolates market work and excludes other hourly systems.

## Extended check and regressions

A separate single-player run sampled 16 accelerated days before the last hiring optimization. The slowest tick was 95 ms on day 14. The first day included a 42 ms tick with 35 ms in housing. Residents grew from 8,166 to 8,542 including historical records. Retained heap grew from 174 to 192 MiB and the save grew from 2,355 to 2,497 KiB. These samples alone cannot establish a leak.

TypeScript, the production build, core audits and 17 focused tests passed. Coverage included order and radius checks in the spatial grid, walking, driving, indoor movement, commutes, visibility, multiplayer motion and snapshots, rental access, migration, payroll, resident indexes, census continuity, deterministic simulation and save recovery. The full repository suite was not rerun.

### Reproduction

Use the same version of the timing script on both builds. Run the measurements one at a time.

```sh
node --expose-gc --import tsx scripts/perf-guard.ts 5 --hosted
node --expose-gc --import tsx scripts/perf-guard.ts 2 --hosted --trace-slow
node --expose-gc --import tsx scripts/perf-days.ts 16 --settle
node scripts/test-all.mjs --jobs 4 netcode snapshot-sharing multiplayer-motion collision-chain npc-driving npc-walking indoors migration npc-life npc-commute walker-visibility economy-continuity resident-indexes census sellow-rent determinism save-off-tick
```
