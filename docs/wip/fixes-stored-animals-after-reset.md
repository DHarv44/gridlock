# WIP: fixes/stored-animals-after-reset (Worker B)

**Goal:** after the wide map's city restart (SAVE_VERSION 16, server/reset.ts), a player's stored horses and trailers must come out without a home. Cars already came from the Cars app.

**Done** (all pushed; origin/staging merged at 0038d901):
- `shared/sim/kinds.ts`:
  - `callable(spec)`: movement trait `called` (wheels, bike, rotor, legs), not horses;
  - `drivenUp(spec)`: has seats, moves and doesn't fly; anything else is dropped off.
- `systems/carDelivery.ts`:
  - callCar takes any callable vehicle, plus a rig's unhitched pieces (cab and trailer);
  - a horse model goes to mounts.ts callHorse;
  - a standing trailer or a helicopter is dropped off with no valet;
  - ensureOwned counts an unhitched rig's trailer as the rig, so no duplicate rig is made.
- `systems/horseboxes.ts` storedHorse: a stored horse (or one boxed in a stored trailer) is shown 45–80 m away around a corner.
- `systems/mounts.ts`:
  - the whistle falls back to storedHorse;
  - callHorse is the Cars app's pick of one horse.
- `client/hud/phone.ts`: the Cars app lists callable vehicles and horses.
- `server/reset.ts`: the join notes say the Cars app for vehicles, and whistle or Cars app for horses.
- `shared/sim/physics.ts`: `ofTop` guards 0/0 for maxSpeed 0. A standing trailer at rest used to go NaN; that bug is on staging too.
- `scripts/stored-animals.ts`: 13 checks, all pass. Added to the manifest.
- Changelog: id 0, "Horses and trailers come to you".

**Next:** test:changed after the staging merge, then delete this file in the READY commit, push, and send READY to the integrator with a copy to the coordinator.

**Gotchas:**
- feature/wide-map is already merged into staging; merge origin/staging only.
- The changelog conflicts with staging's entries; keep the id 0 entry on top.

**Commands:**
- `npx tsx scripts/stored-animals.ts`
- `npm run test:changed`
- `npx tsc --noEmit -p .`
