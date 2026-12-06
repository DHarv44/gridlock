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
- `src/shared/sim/physics.ts`: HANDBRAKE_SPIN 1.7 → 1.5, HANDBRAKE_SLEW 0.5 → 0.56 (a gentler,
  longer handbrake turn). HANDBRAKE_FRICTION stays 0.65: AI drivers hold and emergency-stop on the
  handbrake held straight, and softening that made an ambulance miss a spot in scripts/medics.ts.
  Weather already reaches it through snowSpec's grip and brake.
- `src/server/game/systems/roadUse.ts` (new): class (alley; lanes > 1 busy; trail or a zone of
  layout 'houses' quiet; else ordinary), then traffic counted around players (decaying, per meter,
  against the city's watched mean), with slack so it doesn't flip. Called once a second from
  roadSnow.ts tickRoadSnow; stepSnow fills/melts by use; DRY_H 1.5 → 4 game hours.
- Checks: scripts/snow-driving.ts (rain, use, handbrake, drying, busy road clearer) and new
  scripts/road-use.ts (class start, traffic makes busy/quiet, client matches). Manifest updated.
- PROTOCOL 78 (staging 77), changelog id 0 ("Slippery when wet").

## Next
1. `npm run test:changed` (physics.ts and the manifest changed: everything runs), fix fallout.
2. Muted look in the browser (cheat weather/rain if there is one), merge origin/staging, push, READY.
3. Then queue 30 (bridges like other roads): check out feature/bridge-roads first.

## Commands
- `npx tsc --noEmit -p .`; `npx tsx scripts/snow-driving.ts`; `npx tsx scripts/road-use.ts`
- Distribution probe (scratch): `npx tsx T:\Dev\gridlock-logs\2026-12-06\usedist.mts`
