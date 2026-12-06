# WIP: feature/snow-plows (Worker B)

Goal (SPRINT 5): Bayhaven Public Works plows the streets in snow and sweeps them otherwise. Plows and
other utility vehicles show as moving icons on the map and minimap.

## Done
- Road crew system: server/game/systems/roadCrew.ts (picks streets, counts plowed/swept), roadSnow.ts
  plowStreet (packed layer), stationFleet 'roads' units, serviceRoster unit kind 'roads'.
- Merged origin/staging (2026-12-06). Took the artist's models and flags: vehicles `plow`/`sweeper`
  (vehicles.ts PUBLIC_WORKS, `works: true`), VF.work (blade/spinners/beacons, render/workParts.ts).
  My stand-in models, VehicleSpec.beacon and VF.beacon are gone. The crew sets `v.work` while clearing.
- seasonWork is month-based: plow in a month whose climate odds list snow/blizzard, or while snow lies.

## Next
- World gen: claim a lot for the yard (shared/world/worksYard.ts worksYardFit/layoutWorksYard) for
  the `public_works` place; its `solids` and `fences` into static collision; client calls
  render/worksView.ts with the yards; plows park in `yard.bays`, leave through `yard.gate`.
- Map + minimap icons for utility vehicles (plow, sweeper, other `works` vehicles) as they drive.
- scripts/snow-plows.ts: fix part 1 (expects a January storm to fall as a blizzard; now months give
  snow/blizzard odds directly). Run it plus test:changed.
- Changelog id 0 entry is on top; rewrite to match. PROTOCOL bump at READY (staging+1) if the wire changes.

## Gotchas
- T:\Dev\gl-saves is gone; node_modules junction now points at T:\Dev\gl-integrator\node_modules.
- Edit tool only for code. Never commit voice/, content/voice-models/, radio.local.json.

## Commands
- `npx tsc --noEmit` ; `npx tsx scripts/snow-plows.ts` ; `npm run test:changed`
