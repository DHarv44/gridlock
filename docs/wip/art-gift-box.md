# WIP: art/gift-box (Artist 2)

**Goal:** Nicky Claus's gift pickup (docs/SANTA.md, "His gifts"): a stolen Swiftbox parcel re-wrapped in
brown paper, a red ribbon and bow, a hand-stamped red NOT SWIFTBOX; plus a lump of coal with a bow.
Art only, in the `park` prop set (art/gifts.py, registered in art/park.py MODELS): `gift_box`,
`gift_coal`. Reuses the np_ materials from Nicky's sleigh; new `gf_coal`.

**Done:** branch claimed; this file.

**Next:** write art/gifts.py, review sheet, export park.glb, checks, READY (delete this file in
that commit).

**Commands:**
- Review: `npm run blender -- -b --factory-startup -P art/build.py -P art/review.py -- --set park --only gift_box,gift_coal --models gift_box,gift_coal --views side,front34,top --name gifts`
- Export: `npm run blender -- -b --factory-startup -P art/build.py -- --set park --export`
- Checks: `npx tsc --noEmit -p .`, `node scripts/test-all.mjs --changed origin/staging`,
  `GUARD_PORT=5262 node --import tsx scripts/perf-guard-draws.ts`, diff stat vs `--ignore-cr-at-eol`.

**Gotchas:** art/swift-watch (not merged yet) also edits swifty.py and materials.py near "navy";
keep gift materials next to the np_ block instead.
