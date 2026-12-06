# WIP: art/kids (Artist 2)

**Goal:** kid models for docs/SPRINT.md item 24: blocky children about half adult height, a few looks
(walking with families, at school, playing in yards). FIXED RULE: kids can never be hurt or targeted,
so they have no ragdoll, injury or death states. People are box-built in code (render/pedMesh.ts +
pedDress.ts), not Blender, so the "model" is a child body plus kid archetypes. Spawning kids, their
brains and making them unharmable on the server are the feature's (item 24), not this branch's.

**Done:**
- types.ts: `PedArchetype.child`, look `size` / `head`, outfit `'summer'` (tee + shorts with socks).
- hairstyles.ts `KIDS_HAIR`; pedDress.ts: kids' hair, summer outfit, the head/hair/hat scaled about
  the neck top by `look.head`.
- pedMesh.ts: the figure scaled by `look.size`, `stride` (short legs step quicker), `child` never
  drawn down, dead, flinching or stomped.
- bayhaven peds.ts (appended at the end): `kid`, `kid_summer`, `kid_school`, `kid_home`; size 0.52,
  head 1.4. In no zone pool, so nothing spawns them yet.
- cardPoker.ts: poker seats skip `child` archetypes (it draws from every civilian archetype).

**Next:** look at them in the browser (dev servers artist2-server 5256 / artist2-client 5257), tune
size/head/colors, a sheet to notes art/kids-sheet.png + art/kids-art.md, checks, READY.

**Commands:** tsc, `node scripts/test-all.mjs --changed origin/staging`, perf guard on GUARD_PORT=5262,
diff stat vs `--ignore-cr-at-eol`. In the browser: `await import('/src/client/render/pedMesh.ts')` gives
the game's own module (makePed(id, archIndex, null)).

**Gotchas:** append archetypes only at the end of PEDS (indices go on the wire). Don't put kids in
zone pools here.
