# Bayhaven performance re-audit

December 13, 2026 · Update #595 · [Previous build, #594](https://github.com/TlKGames/gridlock/commit/16fe5fb97d45ac934e68111ad0338d4b577fb0d1) · [Prior audit](BAYHAVEN-REAUDIT.md)

## Where the time went

- **Local audio discovery.** A sampled 102.7 ms tick included 90.1 ms under district children. The CPU profile traced synchronous reads through the choir, playlists and track durations. Standalone rooms now use the background asset worker and share pending scans. The choir can wait for an initial catalog. Hosted workers already receive the lobby catalog. That specific cold read does not explain a stall in a hosted session.
- **NPC travel and staffing.** A cached lookup preserves the first public room on each lot. The old code searched the city's interiors for each entrance request. Shop hiring now ranks eligible workers once per counter across shifts, and service staffing reads the same live census without repeatedly walking proxy objects. The actual assignments still go through the tracked records.
- **Aging.** The room spreads annual work over multiple ticks. It checks a 2 ms time allowance between batches. Index creation, hiring and naming can each exceed that allowance. Normal autosaves wait. A forced save, shutdown or jump to another hour completes pending work synchronously so the same resident cannot be aged twice after a reload.
- **Retained state.** Rehiring and moving now replace obsolete neighborhood and transit entries. Save completion retains settlement metadata instead of the entire encoding job while waiting for acknowledgement. No population limits, time budgets in the regression guard, or historical census records were reduced.

## Correctness checks

The annual check starts three rooms from the same saved world. It compares the stored age, household, identity, role, job, profession, death status and history of 8,263 residents after a single uninterrupted update, after small batches, and after requesting a shutdown save during aging. All three matched. Migration coverage alternates between working at home and commuting 100 times and verifies that the location and transit indexes return to their initial sizes.

The staffing comparison used deterministic identifiers and compared the complete serialized census with the old hiring implementation, with all other changes held constant. Each seed matched byte for byte. The times below measure the population constructor in a separate diagnostic while regression tests were running. The isolated whole-room numbers below are a better measure of startup.

| Seed | Residents | Previous hiring (ms) | Revised hiring (ms) |
|---|---:|---:|---:|
| 1337 | 8,158 | 2,332 | 1,128 |
| 1 | 8,294 | 2,533 | 971 |
| 42 | 7,843 | 2,202 | 1,379 |
| 1234 | 7,486 | 2,151 | 897 |
| 2026 | 7,438 | 2,095 | 920 |

## Regression results

TypeScript, production build, core, socket and lobby checks passed. The expanded suite passed **161 of 162** scheduled checks. The annual census check is new. The browser entry point measured 27 KiB and the front end including the Bayhaven pack measured 1,474 KiB. Both remain within budget.

The one failure was `grenades`. Two of three isolated reruns passed. A control with the previous server and test code at #594 passed four of five runs and failed the same assertion once. This establishes that the failure predates the performance changes. These small samples cannot show whether its frequency changed. The test remains enabled and the failure remains open.

The staffing optimization landed during the suite. I repeated 21 checks in two separate batches after that change, including heavy vehicle recovery, airport traffic, the census, rentals, migration and save recovery. All 21 passed.

## Six-player performance

The two local runs are separate observations on the same machine. All times are milliseconds. “Worst hour” and “worst midnight” are peaks within 30-tick windows, so the label alone cannot attribute a stall to a clock event. The CPU mean is the cheapest of four segments, following the repository guard.

| Metric | #594 local | #595 local | #595 hosted catalog | Target |
|---|---:|---:|---:|---:|
| Room startup | 4,341 / 3,562 | 2,276 / 2,374 | 2,417 | 3,000 |
| CPU mean | 8.7 / 8.1 | 9.1 / 8.0 | 7.3 | 12 |
| Steady p99 | 15.4 / 14.4 | 16.5 / 14.1 | 13.2 | 30 |
| Steady ticks above 33 ms, per 600 | 0 / 0 | 2 / 0 | 1 | 0 |
| Worst hour | 99.9 / 139 | 164 / 143 | 109 | 33 |
| Worst midnight | 109 / 37.6 | 21.5 / 21.0 | 41.7 | 33 |
| Peak save work | 7.7 / 8.1 | 20.5 / 6.7 | 8.9 | 16 |
| Save size in KiB | 2,424 / 2,423 | 2,427 / 2,433 | 2,424 | 3,800 |

All three guard runs passed the regression limits. Startup met its target, and both local midnight peaks improved. Ordinary-hour spikes remain over target and the worst was higher than in #594. The first local run also exceeded the preferred save budget. Its peak was capture work, with encoding and writing peaking at 3.6 and 1.6 ms separately.

## Memory, saves and yearly changes

In the eight-day comparison, day seven's midnight tick fell from **51 to 19 ms**. Its life work fell from about 45 to 13.8 ms. Peak midnight over eight days was 19 ms. The ordinary-hour peak worsened from 44 to 91 ms. The save grew by 75 KiB again, and heap after collection grew by 14 MiB (175 to 189), compared with 22 MiB previously. Resident records increased from 8,165 to 8,370.

A separate 16-day run gave background work time to finish between hourly windows and awaited save settlement before sampling retained heap. Each day samples 30 ticks per hour and skips the intervening time.

| Day | Resident records | Living residents | Households | Save (KiB) | Heap after GC (MiB) |
|---|---:|---:|---:|---:|---:|
| 0 | 8,165 | 8,165 | 3,852 | 2,352 | 174 |
| 4 | 8,227 | 8,220 | 3,888 | 2,367 | 189 |
| 8 | 8,374 | 8,271 | 3,913 | 2,429 | 188 |
| 12 | 8,417 | 8,311 | 3,936 | 2,447 | 189 |
| 16 | 8,541 | 8,377 | 3,945 | 2,483 | 190 |

Heap stayed between 188 and 190 MiB after day four while the save continued to grow. This run shows no sustained steep increase. It cannot exclude slower leaks or growth specific to continuous driving. The longest life update was 23.4 ms. The worst midnight took 32 ms, and the worst other hour took 35 ms.

## Slow ticks still need work

The worst ordinary-hour ticks in the two local runs spent 136.9 ms in NPC AI and 135.9 ms in snapshots respectively. The hosted-catalog peak spent 87.8 ms in AI. None recorded overlapping GC. An additional instrumented 110.2 ms tick included 83.4 ms of thread CPU. Individual observations included 15.6 ms on one walker, 13.6 ms on a driver and 6.0 ms on curb parking. No single actor accounted for the whole stall. The CPU samples and phase timings are insufficient to blame either garbage collection or a particular driver for every stall.

For another diagnostic, add `--trace-slow` to the guard. After warm-up it reports up to ten slow ticks, thread CPU where supported, elapsed time, recorded GC overlap, the largest phase and traced steps taking at least 3 ms. This adds overhead. Keep those timings separate from the normal benchmark. Capture comparable traces on the playtest host before changing traffic behavior.

## Reproduction

Use Node 24.24.0 with locked dependencies. Run the timing checks individually on an idle host. The guard loads a fresh room with six players in different districts, waits 40 simulated seconds, measures 600 steady ticks and samples two game days by jumping to hourly boundaries. Hosted mode supplies the lobby metadata catalog to a local simulation. It does not measure a live network.

```sh
npm ci
npm run typecheck
npm run build
npm run test:audit
node scripts/test-all.mjs --jobs 4
node scripts/test-all.mjs --jobs 1 annual-census migration choir
node --expose-gc --import tsx scripts/perf-guard.ts 2
node --expose-gc --import tsx scripts/perf-guard.ts 2
node --expose-gc --import tsx scripts/perf-guard.ts 2 --hosted
node --expose-gc --import tsx scripts/perf-guard.ts 2 --hosted --trace-slow
node --expose-gc --import tsx scripts/perf-days.ts 8
node --expose-gc --import tsx scripts/perf-days.ts 16 --settle
```

**Playtest priorities.** Use a copy of a populated Bayhaven world. Drive between districts through shift change with another player across town. Check the server tick graph at the end of game day six, when day seven begins. Save and rejoin, then inspect a family and confirm the calendar, jobs and ages persist. The automated checks used disposable saves. They do not establish client GPU frame rates or the condition of a specific player's database.
