# WIP: feature/prison (SPRINT queue 10)

Handoff for whoever continues this branch. Delete this file in the same commit as the READY merge,
so it never reaches staging.

## Goal

Build the state prison on its reserved plot in the east country. The plot is `prison` in
`src/universes/bayhaven/country.ts`, at about x 2624 to 2973, y 99 to 450. Long Jail Time sentences
are served there; the county jail keeps the short ones. This is the roadmap's 'state-prison' entry
(src/client/roadmap.ts). It sets up the jail timeskip and the jailbreak (queue 12, designs to the
user first).

Models from Artist 3 are already on staging (rural.glb, `art/prison_perimeter.py` and
`art/prison_yard.py`):
- prison_fence and prison_fence_post;
- prison_gate (the booth) and prison_gate_leaf;
- prison_tower;
- prison_bleachers, prison_hoop and prison_weights.

The cell block, admin and mess buildings aren't modeled yet (docs/ARTIST-3.md item 7).

## Done

- Checked out on origin (create-only push).
- Design: a "walled site" service (`ServiceSpec.walled`, `src/shared/world/walledSite.ts`).
  - lotgen's reserve branch lays it out on its reserve plot: a building lot (`campus`) for the
    cellhouse, a parking lot, and open lots for the rest.
  - Two fence lines meet the cellhouse's sides, with a gate gap through both. There's a booth
    outside, towers at the inner corners, and the yard behind.
  - Fences are 'walled' obstacles and the blocks are 'country' boxes. `city.walled` lists the pieces
    for the client.
- The cellhouse is a plan interior (`prisonPlan.ts`): intake, a sally port, a day room, and 27
  locked cells. Its staff come from the roster, with 10 held inmates.
  - It's a jail service with `jail.minDays: 5`; `nearestJail(w, x, y, days)` sends long sentences
    to it.
  - `cellSpot` faces the bars side.
- `scripts/prison.ts` passes and is in the test manifest.

## Next

- Client: `render/walledView.ts` draws the fence runs, posts, gate leaves, booth, towers and yard
  pieces with `Kit(ruralModel)`; skip 'walled' obstacles in cityMeshes.
- Browser look, the jail/bail/check-out/jail-restart checks, test:changed.
- Docs, changelog, PROTOCOL bump (city generation changed), merge staging, READY.

## Gotchas

- Bayhaven only (the user, 2026-12-06). Other universes just need to keep compiling.
- The plan is centered on the door and the building's wider than the plan, so walls with `a` 0
  snap to the room's side and nothing else does. Close gaps with such walls.
- The prison service is last in the list and late, so adding it moved nothing else. Interior
  indexes for properties and generic rooms shift by 1; the rejoin falls back to `nearestJail`.

## Commands

    npx tsc --noEmit -p .
    npx tsx scripts/prison.ts
    npx tsx scripts/jail.ts
    npx tsx scripts/hardcore.ts
