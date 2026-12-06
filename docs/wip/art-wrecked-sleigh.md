# WIP: art/wrecked-sleigh (Artist 2)

**Goal:** the crash site when Nicky Claus is shot down (docs/SANTA.md, "Shooting him down"): his sleigh
(art/north_pole.py `sleigh()`) tipped on its side, the dash scroll and a runner snapped off, the sack
burst and boxes scattered, the traces trailing, a plowed furrow of snow, his hat in the snow. One static
prop `sleigh_wreck` in the `park` set (art/sleigh_wreck.py, registered in art/park.py). Loose reindeer
are the existing `reindeer` / `blitzen` vehicle models.

**Done:** branch claimed; this file.

**Next:** write art/sleigh_wreck.py, review sheet, export park.glb, checks, READY (delete this file).

**Commands:**
- Review: `npm run blender -- -b --factory-startup -P art/build.py -P art/review.py -- --set park --only sleigh_wreck --models sleigh_wreck --views side,front34,top --name wreck`
- Export: `npm run blender -- -b --factory-startup -P art/build.py -- --set park --export`
- Checks: tsc, `node scripts/test-all.mjs --changed origin/staging`, perf guard on GUARD_PORT=5262,
  diff stat vs `--ignore-cr-at-eol`.

**Gotchas:** art/gift-box (READY, maybe not merged) also edits park.py MODELS and materials.py; merge
staging before READY and re-export park.glb if it conflicts. Parts are moved with matrix_world
(kit.join bakes it); text objects too.
