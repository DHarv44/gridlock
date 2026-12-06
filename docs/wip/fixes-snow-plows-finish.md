# WIP: fixes/snow-plows-finish (Worker B)

Goal (coordinator, from the user: "finish any snow plow work"): close every gap between #461 and SPRINT
queue 5 (utilities depot, 8 plows, main roads first; "utility vehicles should be placed on the map as
they drive around"). Play a December game; list the gaps in READY and fix them. Out of scope: bridges
(30), snow that stays (16), ambulances/fire on the map (48): note, don't build. READY to the
integrator, then stop. Merge staging once. Remove T:\Dev\gl-plow afterwards.

## Gaps found
- (auditing)

## Done
- Branch off origin/staging c8aee8fd.

## Commands
- `npx tsc --noEmit`; `npm run build`; `npm run test:changed`; `npx tsx scripts/snow-plows.ts`; determinism.
- Logs: T:\Dev\gridlock-logs\2026-12-06\
- Browser look: scratchpad dev5246.mjs (server 5246, Vite 5247), `?mute`.
