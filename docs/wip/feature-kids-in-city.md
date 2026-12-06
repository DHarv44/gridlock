# WIP: kids in the city and the Children's Home (queue 24, Worker A)

Branch `feature/kids-in-city`, from origin/staging. Spec: docs/SPRINT.md item 24, plus the user's
crying and grief addition (via the coordinator).

## Done (pushed)
- Sounds: kid_cry_a/b/c (loops), kid_scream_a/b, from Freesound CC0, credited in ASSETS.md and
  THIRD_PARTY_NOTICES.md. Sources in T:\Dev\gridlock-logs\2026-12-06\sfx-src\kids\.
- The fixed rule (`shared/kids.ts` untouchable), checked at every damage path and target pick:
  - damagePed, killPed, explode, hitscan (shots go on past), flame, projectiles, fires, burning;
  - melee sweep, stomp, soft lock; car and trailer contacts (brushed aside, the car doesn't feel it);
  - the dev knockdown, NPC attack and arrest (brain.ts), and the client aim help, crosshair and hit marker.
- Places: `school` (3) and `childrens_home` (1) service verbs, late-placed, with map pins.
  The Home is a census household (kids/kidPlaces.ts careHousehold), seeded with 6 named kids,
  kept off the housing market. Orphans with no kin go there (lifeEvents.ts takeIn).
- Kid life (server kids/): school-age kids (5-12) out by day:
  - out front of the school at recess, back in after;
  - in front of home and in parks after school, weekends and summer;
  - with a parent (population.ts brings them along);
  - the Home's kids out front of it.
- Reactions (kids/kidMinds.ts):
  - a kill nearby: crying, run to a parent and hold on till calm, else run inside;
  - a parent killed: down by the body kicking and screaming (PF.grief, PF.cry);
  - the body taken away (or 90 s): home to whoever's left, else kin, else the Children's Home.
- Client: grief pose (render/griefPose.ts), quiet crying loops and a scream (game/kidCries.ts).
- Check: scripts/kids.ts (29 checks, all pass), in the manifest.

## Next
- Regression checks (medics, npc-walking, npc-life, determinism), the perf guard, merge staging,
  PROTOCOL one above staging, changelog, READY.
