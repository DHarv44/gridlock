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
- (nothing yet)

## Next
- Study the current snow rendering and state (see Commands).

## Commands
- `npx tsc --noEmit -p .`, `npm run test:changed`, `node --import tsx scripts/perf-guard-draws.ts`
- Browser: art server 5250 (scratchpad art-server.ps1), vite 5251; `?mute&play=Art`;
  `cheat month 1`, `cheat weather blizzard`, `cheat time 1200`.
