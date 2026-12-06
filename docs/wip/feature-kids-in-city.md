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
- **Paused, 2026-12-06:** the user stopped all builders after their current feature. Nothing is built yet; this branch holds only this handoff. Resume only when told.

## Found so far (for whoever picks it up)
- Census children exist: under 18, role 'child', profession 'child' ("At school", `arch: 'civilian'` in bayhaven professions.ts; switch it to a kid archetype).
- `outAlone()` (census.ts) keeps them off the street; `ResidentPool.nearby()` uses it.
- Orphans: lifeEvents.ts `takeIn()` gives children with no grown-up to kin or a family nearby. The Children's Home would be the fallback there.
- Families: families.ts (ADULT = 18).

## Next
- Map the damage entry points (bullets, melee, vehicles, explosions, fire, falls), targeting (player aim assist, NPC target choice), fear and flee from violence, and how authored places (hospital, prison, zoo) get a lot.
- Build in this order:
  1. Invulnerability: one guard on `spec.child` at every damage path. Vehicles brush past, aim skips them.
  2. Run inside on nearby violence.
  3. Spawning: with family (follow a parent), in yards, in parks, at school.
  4. The Children's Home lot and its kids (`child_home`). Then tell Worker B (item 25).
