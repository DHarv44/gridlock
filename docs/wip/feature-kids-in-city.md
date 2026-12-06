# WIP: kids in the city and the Children's Home (queue 24, Worker A)

Branch `feature/kids-in-city`, from origin/staging. Spec: docs/SPRINT.md item 24.

## Goal
- Census children (under 18) out in the world: walking with their family, at school, playing in yards and parks.
- The Bayhaven Children's Home, an orphanage with its own lot. Tell Worker B when it lands (the El Gordo mission, item 25).
- FIXED RULE: kids can never be hurt or targeted by anything (shots, cars, explosions, melee, falls).
  - Vehicles brush past them, and aim skips them.
  - They run inside when violence starts nearby.

## Already on staging (art/kids, Artist 2)
- Archetypes `child`, `child_summer`, `child_school` and `child_home`, at the end of PEDS (bayhaven peds.ts), with `child: true`.
- The client never draws a child down, hurt or dead (pedMesh.ts).
- Kids are in no zone pool.

## Status
- Mapping the damage, targeting, fear and places code.
