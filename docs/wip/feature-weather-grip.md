# WIP: feature/weather-grip (Worker E, queue 28). Delete this file in the READY merge commit.

## Goal
docs/SPRINT.md queue 28: snow a notch more slippery (slush lanes still grippier than fresh, the
VehicleSpec.traction differences kept); rain noticeably but only a little slippery while it rains
and for a while after; a softer handbrake everywhere that slides more wet and in snow; busy roads
(main roads, avenues, real traffic) lose less grip in weather, alleys and residential streets more:
for snow depth, wet slip and the handbrake alike. Bayhaven only.

## Done
- `src/shared/sim/snow.ts`: surface code gains the street's use (bits 8-9: USE_ORDINARY/BUSY/QUIET/
  ALLEY); slickness × [1, 0.7, 1.2, 1.35] by use; snow curve ×1.15 (≈1.15 at six inches fresh);
  wet 0.09 a step (was 0.04). `RoadSnow.use` travels in the `sn` wire as value | use << 6.
  `wetOf` masks now (trailerBody used it).
- `src/shared/sim/physics.ts`: HANDBRAKE_SPIN 1.7 → 1.5 (a gentler handbrake turn).
  HANDBRAKE_FRICTION (0.65) and HANDBRAKE_SLEW (0.5) stay: AI drivers hold and emergency-stop on the
  handbrake, sometimes still steering. Friction 0.52 made an ambulance miss a spot in
  scripts/medics.ts; slew 0.56 failed scripts/revive.ts about 1 run in 3 (staging 0 of 8).
  Weather already reaches it through snowSpec's grip and brake.
- `src/server/game/systems/roadUse.ts` (new): class (alley; lanes > 1 busy; trail or a zone of
  layout 'houses' quiet; else ordinary), then traffic counted around players (decaying, per meter,
  against the city's watched mean), with slack so it doesn't flip. Called once a second from
  roadSnow.ts tickRoadSnow; stepSnow fills/melts by use; DRY_H 1.5 → 4 game hours.
- Checks: scripts/snow-driving.ts (rain, use, handbrake, drying, busy road clearer) and new
  scripts/road-use.ts (class start, traffic makes busy/quiet, client matches). Manifest updated.
- PROTOCOL 78 (staging 77), changelog id 0 ("Slippery when wet").

## Next
1. `npm run test:changed` (physics.ts and the manifest changed: everything runs); last full run
   before the slew revert was 83/84, revive the one failure.
2. Merge origin/staging, delete this file, push, READY. Browser check done (rain wet = 2, no errors).
3. Coordinator: stop after READY; don't start queue 30 (bridges) until told.

## Commands
- `npx tsc --noEmit -p .`; `npx tsx scripts/snow-driving.ts`; `npx tsx scripts/road-use.ts`
- Distribution probe (scratch): `npx tsx T:\Dev\gridlock-logs\2026-12-06\usedist.mts`
