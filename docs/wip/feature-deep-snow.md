# WIP: feature/deep-snow (Artist)

Handoff for a fresh session ("continue feature/deep-snow"). Delete this file in the READY commit.

## Goal (sprint item 8, "the deep-snow look"; the coordinator's brief from the snow-plow assignment)
Driven by the per-road snow state (shared/sim/snow.ts, server roadSnow.ts; Worker B's plows add plowing):
- up to 6 inches (15 cm) on roads;
- up to 3 feet (0.9 m) of drifts and roadside berms;
- plowed lanes show a thin packed layer;
- plow spray, and berms building along the curb as a plow passes;
- tire tracks and slush on top.
Keep it cheap and inside the perf guard (scripts/perf-guard-draws.ts) and the render-streaming check.
People and cars sink a little in deep snow if that's cheap. Screenshots wanted: a street mid-plow.

## State
- Branch checked out on origin from staging fa9e6cdf.
- Worker B's feature/snow-plows (a19741b9, WIP, paused) is NOT on staging: plowing and packed lanes come from
  there. Build the look on what staging has (per-street depth, tire tracks) and leave hooks for plowed state.

## Done
- render/roadSnowMap.ts: RoadSnowMap(city) builds three GPU textures (2 m street index, street lines,
  per-street state: depth, packed, curb berm). `update(predict.snow)` each frame (game.ts). Berms grow when
  a street turns PACKED (what came off goes to the curbs) and settle as the ground snow melts.
- render/roadSnowLook.ts: ROAD_SNOW_GLSL (roadSnowAt, snowDepthM, deepSnowGround, snowBanked), included in
  SEASON_GLSL; snowGround takes the deep path while `uRsInfo.w` (server snow live). withSnow banks snow on
  walls and props up to the drift's height.
- seasonLook updateSeason takes `lying` (inches off road from the server); the cover eases to lying/3 in.
- tsc clean.

## Next
- Browser check (cheat month 1, weather blizzard, snow 6): suburb, downtown, berms, drifts. Simulate a plowed
  street: `__game.predict.snow.seg[i] = 1 | 32` (PACKED) on a street.
- Sinking: worldView offsets peds (<= ~0.25 m) and vehicles (<= ~0.12 m) by depth under them.
- Plow spray: at worldView's animateWork, when VF.work, speed > ~2 and snow under > 1 in, white fx.alpha puffs
  thrown right of the blade.
- Perf guard, `npm run test:changed`, changelog (id 0), screenshots + notes (notes folder art/, deep-snow.md).

## Gotchas
- Plowing (seg = 1 | PACKED) comes from Worker B's feature/snow-plows, not on staging yet.
- Bridges are left out of the index (decks are drawn by render/water.ts).

## Commands
- `npx tsc --noEmit -p .`, `npm run test:changed`, `node --import tsx scripts/perf-guard-draws.ts`
- Browser: art server 5250 (scratchpad art-server.ps1), vite 5251; `?mute&play=Art`;
  `cheat month 1`, `cheat weather blizzard`, `cheat time 1200`.
