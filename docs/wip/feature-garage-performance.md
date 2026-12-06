# WIP: feature/garage-performance (Worker E). Delete this file in the READY merge commit.

## Goal
Tuning garage slice 3: engines (stages 1-3), suspension (sport, lowered), lift kit (trucks/SUVs),
nitrous (bottle seconds, held on the gallop action with gas, refilled at the garage). Plus two
follow-ups that must land with it:
- **Per-car parts** (coordinator): bought parts belong to one car, not every car of that model.
- **hedges.ts** (integrator): "gas held, a car pushes slowly through" failed on staging after the
  wide-map re-roll (#414); add `src/shared/world/**` to its manifest covers in the same change.

## Done
- Parts, tuning (`shared/sim/tuning.ts` tunedSpec/driveSpec), lift visuals from artist 2's
  `render/garageLooks.ts` (`render/stance.ts`), HUD nitrous bar. Check `scripts/garage-performance.ts`.
- Per-car parts: saved mods are `CarModsOf[]` ({model, id, mods}), one entry a car
  (`shared/packs/garageTypes.ts`, `shared/garage.ts` cleanGarageMods). The car's registration keeps the
  same id (`Registration.car`, saved with the room, carried over by `server/reset.ts` storedCars).
  `server/game/systems/carMods.ts`: keepMods updates only that car's entry; applyMods (on join) puts
  each entry on the registration with its id, else on a car of that model the room doesn't know yet,
  else on one with nothing on it. `scripts/garage.ts` checks two sedans with different finishes
  through another game, a rejoin, a restart and the reset carry-over.
- hedges.ts: the push-through speed is measured while the car's nose is in the hedge (the open
  ground past a thin length was what pushed it over 4 m/s). Swept 120 lengths on 3 seeds: max 3.72.
  Manifest covers now include `src/shared/world/**`.
- Merged origin/staging; PROTOCOL 71 (staging 70); changelog entry id 0 (the integrator numbers it).

## Next
1. `npm run test:changed` (runs everything: the manifest changed). Fix anything it finds.
2. Fetch + merge origin/staging again; PROTOCOL one above staging; changelog id stays 0.
3. Push, then send the integrator "READY TO MERGE: feature/garage-performance <sha>", stating the
   per-car fix (bound by a stable car id) and the hedges.ts fix + covers; one line to the coordinator.
4. Then feature/garage-looks-armor (T:/Dev/workerE-looks), see its own docs/wip file.

## Gotchas
- Edit tool only (no sed/Python edits); room.ts is CRLF, keep it so. Never commit `.claude/launch.json`.
- `npm ci --prefer-offline` in a fresh worktree; no node_modules junction. Own dev ports 5272/5273.

## Commands
- `npx tsc --noEmit -p .`
- `npx tsx scripts/garage.ts`, `scripts/garage-tires.ts`, `scripts/garage-performance.ts`, `scripts/hedges.ts`
- `npm run test:changed`
