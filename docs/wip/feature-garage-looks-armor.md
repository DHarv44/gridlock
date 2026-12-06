# WIP: feature/garage-looks-armor (Worker E). Delete this file in the READY merge commit.

## Goal
Tuning garage slice 4 (last): decals, armor (armorable vehicles only), and snow chains / studs that
show on the wheels. Stacked on feature/garage-performance: send READY only after that one is merged.

## Done
- Decals: `render/decals.ts` (canvas atlas projected by face direction; hidden once badly dented),
  parts in `src/universes/bayhaven/garage.ts` (stripes, flames, checker, bolt, number).
- Armor: CarPart.armor {hull, runFlats}; `shared/garage.ts` armorOf/isArmored used by
  combat/damage.ts, parts.ts, fire.ts, ai/dragOut.ts; contacts.ts bumps at the tuned mass.
  Visuals: artist 2's `armorMesh(id)` from `render/garageLooks.ts`.
- Treads: CarPart.tread; `render/stance.ts` grows the wheels first (liftWheels), then treadWheels
  (artist 2's order).
- Roadmap: tuning-garage item removed (done). Check `scripts/garage-looks.ts` (16 checks).
- Merged feature/garage-performance f853334b (READY sent; per-car parts, hedges fix, staging aace33f4)
  into it; PROTOCOL 73 (perf is 72); changelog id 0.

## Next
1. Once garage-performance is on staging: fetch + merge origin/staging, resolve the changelog
   (keep this slice's entry at id 0; performance's entry takes staging's number), PROTOCOL one above
   staging.
2. Optional: in garage-looks.ts, two sedans, one armored, through a rejoin (garage.ts already checks
   two sedans with different finishes).
3. `npx tsc --noEmit -p .`, `npm run test:changed`, a muted look (`/?mute`, Paint & Body, cheat car).
4. Push; READY to the integrator, one line to the coordinator.

## Gotchas
- Same as performance: Edit tool only, never commit `.claude/launch.json`, own ports 5272/5273.
- Dev: `g = window.__game`; `g.conn.send({t:'console', line:'cheat car pickup'})`; `g.openPaint(shop)`.
