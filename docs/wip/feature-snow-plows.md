# WIP: feature/snow-plows (Worker B)

Goal (SPRINT 5): Bayhaven Public Works plows the streets in snow and sweeps them otherwise. Plows and
other utility vehicles show as moving icons on the map and minimap. After this item: READY, then STOP
(coordinator, from the user: don't start the next winter item; wait for further notice).

## Done
- Road crew: server/game/systems/roadCrew.ts (picks streets, counts plowed/swept), roadSnow.ts
  plowStreet, stationFleet 'roads' units, serviceRoster unit kind 'roads'.
- Staging merged (2026-12-06): artist's `plow`/`sweeper` (vehicles.ts PUBLIC_WORKS, `works: true`) and
  VF.work (render/workParts.ts). The crew sets `v.work` while clearing, clears it heading home.
- Month-based season: plow in a month whose climate odds list snow/blizzard, or while snow lies.
- Works yard: verb `yard` (shared/verbs.ts), grounds kind (world/groundsKinds.ts → world/worksGrounds.ts)
  takes a whole free industrial block (no lot is 64x50), clears its lots, lays out the artist's
  world/worksYard.ts; solids + fences are obstacles of kind 'depot'; client cityMeshes calls
  render/worksView.ts, groundsPaint paints it, placePins has the `yard` pin. public_works is `late`.
- Idle trucks parked on the apron before every other bay (depotYard.ts) — the barn is one solid box.
- Map + radar: YouState.works [x, y, type][] (roadCrew.ts worksPositions), hud/worksMarks.ts, legend row.
- Retry: a street a truck couldn't get down gets up to 3 tries when nothing else is left.
- Wedged: a road truck that's not moved 6 m in 60 s, unseen (140 m), is checked in (crewWedged).
  Cause seen: a head-on standoff with a police car never resolving (ai/manoeuvres.ts resolveStandoff),
  a general traffic bug, not fixed here; report to coordinator.
- Leftovers: once it's stopped snowing the yard goes out while any street still wants plowing.
- Changelog id 0 entry written.

## Next (in progress)
- scripts/snow-plows.ts fails 2 checks: blizzard main passes (20, wants >20) and "side streets
  plowed in 2.5 game hours" (0 of 6). Cause under study: the evening crews never reach the yard
  (at 19:30 every road post's current worker has occupiedLot undefined); posts are `second` jobs.
  Trace script: scratchpad plowstaff.mts. Fix staffing, then rerun.
- medics.ts "let out: out and about" fails on this branch, passes on staging (gl-stagecheck worktree,
  remove after). City change from the yard block? Investigate.
- Then: merge origin/staging, PROTOCOL = staging+1 (YouState.works), browser look (?mute, 5246-5247),
  diff-stat CR check, forbidden paths, delete this file, push, READY.

## Gotchas
- T:\Dev\gl-saves is gone; node_modules junction now points at T:\Dev\gl-integrator\node_modules.
- Edit tool only for code. Never commit voice/, content/voice-models/, radio.local.json.
- Scratch .mts traces need file:///T:/... import URLs with .ts extensions (packs: packs/index.ts).

## Commands
- `npx tsc --noEmit` ; `npx tsx scripts/snow-plows.ts` (~6 min) ; `npm run test:changed`
- Logs: T:\Dev\gridlock-logs\2026-12-06\
