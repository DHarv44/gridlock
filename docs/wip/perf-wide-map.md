# WIP: server tick and draws guard on the wide map (queue 34, Perf)

Status, 2026-12-06: findings done. The fixes go on branch `perf/wide-map-tick`, with its own notes in
docs/wip/perf-wide-map-tick.md. The draws-guard retune is READY as `perf/guard-wide-objects` b800ffaf.

Commits:
- Staging before the wide map: 6de3e089.
- The wide map: ef75569f, the merge of feature/wide-map (#414), a 3072 × 2048 city.
- The board's figures: the busy soak went from 21.7–22.2 to 22.9–26.5 ms a tick, and over-budget ticks from 8.5% to 13%.

## How to measure
Run one at a time, never two heavy scripts together. In a worktree checked out at the commit:
- Busy soak: `node --expose-gc --import tsx scripts/performance.ts 5 busy`.
  - Three observers, seed 1337, 9,000 ticks.
  - It prints per-minute mean, p95, p99 and over-budget ticks, and a phase table.
- Population's own steps: a script that sets `world.traceStep` and adds the time from one step's trace call to the next, per step.
  - The step names are in systems/population.ts `update()` and residentPool.ts `update()`.
- Station traffic: wrap `room.pop.residents.stationTraffic` and `.nearby`, then count passes, `nearby()` calls and spawns.
- Doors: `room.world.statics.doors.list.length`, and time `room.doorways.update()` 5,000 times.
- Client objects: run `scripts/perf-guard-draws.ts`. For a breakdown, traverse `__game.stage.scene` in the browser and group by kind and by world x (a mesh's bounding-sphere center; InstancedMesh's own `boundingSphere`).

My 5-minute busy runs on this machine (a noisy one) gave means of 11–16 ms. Over-budget ticks out of 9,000:

| Commit | Over-budget ticks | Population ms/tick | Population biggest on |
|---|---|---|---|
| staging 6de3e089 | 116, 89, 23, 69 | 1.00–1.25 | 19–73 late ticks |
| wide map ef75569f | 142, 262, 78, 148 | 1.37–2.07 | 75–207 |
| wide map + prototype of fix 1 | 72, 79 | 1.43–1.58 | 68–70 |

## Finding 1: Station traffic, the main cause
In `ResidentPool.stationTraffic` (src/server/game/residentPool.ts):

| Station traffic | ms/tick | worst | runs over 10 ms | biggest step on late ticks |
|---|---|---|---|---|
| staging | 0.012 | 35 ms | 3 | 4 |
| wide map | 0.154 | 52 ms | 56 | 57 of 129 |

Why:
- It runs only while `w.peds.size < RULES.pedCap` (260).
  - Staging sits at about 264 pedestrians, so it ran 10 passes in 5 minutes.
  - The wide map holds 204–214, so it ran 71.
  - Worker A: the lower density is a side effect. Residents are spread over the new homes, and pedCap didn't change.
- Only 29 of the 71 passes spawned anyone. A pass with no spawn calls `nearby()` for every other stop: 16–17 calls at about 2.5 ms each, 54–69 ms in one tick.
- Stops are the same on both maps: 7 stations and 7 bus stops.
- The transit index grew from 34K to 59K entries, but `transit.passing()` is only 0.2–0.4 ms of each `nearby()`.

Fixes:
- **1a. Cheap test first.** In the `nearby()` predicate, test the distance from the origin lot to the stop (`< 140` for bus, `< 240` for the L) before `parking.available()` and `footGoal()`.
  - It gives the same answers: 29 vs 30 spawns.
  - `nearby()` goes from 2.45 to 0.99 ms; a pass averages 27 → 3.6 ms, worst 69 → 19 ms.
- **1b. Slice the pass.** Give each pass a 3 ms budget (`aiNow()`). Resume at that stop and destination on the next population pass, with `nextStationTraffic = w.time`.
  - With 1a alone, the worst pass was about 19 ms, so 1b is optional.

## Finding 2: Doorways.update walks every door every tick
In `src/server/game/systems/doorways.ts`:
- `doors.swing.forEach` over all doors costs 0.33 ms on staging (30,150 doors) and 0.40 ms on the wide map (36,564 doors).
- **Fix 2a.** A plain `for` loop over the Int8Array: 0.025 ms.
- **Fix 2b.** A set of open doors kept by DoorWorld open/shut, in shared/world/doorState.ts: about 0 ms.

## Smaller costs and what's ruled out
- Smaller costs grow with the census (residents 6,227 → 9,413):
  - resident sweeps 0.34 → 0.44 ms/tick (sliced, so no spikes);
  - household parking 0.17 → 0.23 ms.
- Ruled out:
  - the spatial hash, which is sparse and follows entities, not area;
  - NPC AI, which is cheaper on the wide map (fewer pedestrians).

## Draws guard: objectsK 14.1 against a limit of 12.5
- Crown Center goes from 12,096 to 14,062 objects.
  - 2,500 sit east of x 2048, and 2,161 of those are the city's per-tile InstancedMeshes (render/instancing.ts, 160 m tiles).
  - None of them are on screen there.
- Per frame they cost nothing measurable: `updateMatrixWorld` 6.5 vs 6.1 ms, the walk over visible objects 0.16 vs 0.25 ms.
- The limit is raised to 14.6 on `perf/guard-wide-objects` b800ffaf.
- The client matrix pass, about 6 ms a frame on both maps, is a candidate for PLAN; the coordinator is adding it.
- The guard's calls and triangle limits are far above today's counts (top: 351 calls and 535K triangles against 560 and 5.2M), worth re-basing later.

## Next, for whoever carries on
1. On `perf/wide-map-tick`, from origin/staging, land 1a, 1b (if the soak shows it helps) and 2.
2. Run the busy soak, ABBA against staging, as above.
3. Add a changelog entry and send READY to the integrator.
