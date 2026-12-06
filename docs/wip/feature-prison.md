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

## Next

- Map the systems: the county jail service and plan, walk-ins, reserves, the junkyard's fence and
  props, gates, and the staff roster.
- Lay out the campus and make it a jail that holds the long sentences.

## Gotchas

- Bayhaven only (the user, 2026-12-06). Other universes just need to keep compiling.

## Commands

    npx tsc --noEmit -p .
    npx tsx scripts/jail.ts
    npx tsx scripts/hardcore.ts
