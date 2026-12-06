# Artist 3: rural and east country (brief)

You're Artist 3 on GRIDLOCK, a 6-player top-down crime sandbox (three.js client, Node server,
TypeScript). You work on another computer from the rest of the team, so this page is your whole
brief. Written by the coordinator on 2026-12-06. The user, the product owner, chose this lane for you.

## Start here
1. Clone github.com/DHarv44/gridlock, check out `staging`, and `npm ci`.
2. Read, in order: docs/TEAM.md (how the team works), docs/ART.md (the art style guide: you follow
   it to the letter), art/README.md (the Blender pipeline), then this page's list.
3. You need Blender 5.2. Point scripts/tools.ts at it through `tools.local.json` (never commit that
   file). Headless builds: `npm run blender -- -b --factory-startup -P art/build.py -- --set <set> --export`.
   If the user has set up the workbench MCP on your computer, `blender_run` does the same live.
4. Run the game with `npm run dev` and look at your models in it, muted.

## Your lane
The countryside east of the city: Worker A (`feature/east-country`) is building the land right now
with colored placeholder boxes. Your models replace those boxes, then the prison, ranching and
speedway buildings that follow. **Other artists own other lanes: don't touch vehicles, garage parts
(Artist 2), holidays, snow or trees (the Artist).**

### In priority order
1. **Trailer homes**: single-wide about 4.3 x 20 m, double-wide about 8.5 x 20 m, one story about
   4 m. They replace the procedural box on a house lot; a trailer park is a grid of them on one lot.
   A few looks: skirting, a small porch or deck, steps, window units, a satellite dish on some.
2. **Barns** (about 14 x 24 m on a farm lot) and **silos / grain bins** (about 6 m across, 14 m tall).
   Grounds pieces, like art/horse_barn.py (roof and loft as their own pieces for cutaways).
3. **Junkyard**: junk piles (3-6 m) and crushed cars, props on the junkyard lot.
4. **Farmhouses**: try the house kit and art/cabin.py first; a porch, a pitched roof.
5. **Rural fences**: the ranch post-and-rail may do; a wire farm fence and a gate.
6. **Corn**: a field of corn that reads as rows from above and as a wall of stalks at eye level,
   cheap enough to cover whole fields (instanced, few materials; check the budgets). It changes
   with the seasons: green, tall and gold, then cut stubble. A **scarecrow** for the middle of one
   field: blocky like the game's people, a little unsettling. (It has a secret job in the game; the
   builder handles that, you just make it.)
7. **The state prison** (for Worker D's feature/prison; numbers are provisional until the plot is
   final). Concrete tan and gray, green-gray steel, blocky and low-poly. Frame: meters from the
   middle, +X front (toward the road), +Y along it. Walk-ins follow horse_barn: one model per
   building, with `<model>_roof` and `<model>_loft` cut away inside.
   1. prison_fence: one 4 m panel, chain link 4.5 m with razor coil on top, plus a post. A double
      perimeter, runs 4 m apart. It collides as a wall.
   2. prison_tower: 4 x 4 m, cab windows all around, floor at 7 m, about 10.5 m total, legs and a
      ladder. A prop; four of them.
   3. prison_gate: a gatehouse booth 4 x 5 m, plus prison_gate_leaf, an 8 m sliding fence-gate leaf,
      separate so it slides. Two leaves 14 m apart along an 8 m drive.
   4. prison_cellblock: walk-in, 16 (X) x 40 (Y) m, two tiers: a 4 m day-room aisle the full
      length; cells both sides, 2.5 wide x 3.5 deep, ten a side per tier; the upper tier a 1.5 m
      walkway with a railing and stairs at both ends (`_loft`, floor 3.2 m, eaves about 7 m); bar
      fronts; prison_cell_door (a 1 m leaf) separate; 1.6 m doorways at both aisle ends.
   5. prison_admin: walk-in 14 x 24 m, one floor: an intake desk by the front door, a visiting room
      (long counter, glass partition, stools both sides), a guard post with a barred gate.
      Doorways 1.2 m.
   6. prison_mess: walk-in 14 x 20 m, a kitchen across one end behind a serving counter, an open
      floor (Worker D places the tables). Doorways 1.6 m.
   7. Yard: bleachers (6 x 2 m), a basketball hoop, a weight bench.
   Reuse, don't remake: the parking lot, the glue works chain fence, park benches and tables, the
   county jail bars, bunks, counters.
8. **Livestock auction** (lot about 160 x 120 m: a sale barn with a ring and stands, pens, loading
   chutes) and **packing plant** (about 220 x 150 m: an industrial plant with pens, loading docks).
   These are for Worker B's ranching. Keep the packing plant matter-of-fact: nothing graphic.
9. **The speedway** (plot about 900 x 600 m): grandstands, pit buildings, a control tower, walls
   and catch fences, tire barriers, a scoring pylon. Worker A's plot sets the track shape; design
   with whoever builds the speedway feature.

Worker A sends exact footprints, model ids and the placement hook for 1-5 as it builds; they'll
be added to this page under "From Worker A". Until then use these sizes and ask.

## Rules that aren't optional
- **Everything is built by script** (art/*.py on kit.py, parts.py, materials.py), never by hand.
  Sizes come from the packs (art/specs/game.json), never eyeballed. No UVs, no textures: detail is
  geometry and flat colors. Matte world.
- **Budgets** (docs/ART.md section 5): a grounds building 6k triangles per piece, an instanced prop
  600, three materials or fewer on anything instanced. The perf guard must pass:
  `npx tsx scripts/perf-guard-draws.ts`.
- **Top-down first**: it must read from 44 m up by silhouette and color.
- **People stay blocky.** That's the user's choice.
- **No downloaded models or textures.** Only well-established packages. Any download (even CC0)
  needs the user's OK first; ask through the coordinator.
- **Lettering**: American English, bold and short, no real brands.
- **Your own glb set**: add a `rural` set to art/build.py (written to src/client/models/rural.glb,
  loaded in render/models.ts) so you don't conflict with the other artists' glbs. Touch shared
  files (build.py, models.ts, materials.py) as little as possible, and add new list entries at the
  END of any list (inserting mid-list breaks saved games).
- Files stay under about 300 lines: split builders by kind.
- Test muted: the game plays on the user's speakers.

## How to hand work over (you can't message the team)
- One branch per batch, `art/<item>` cut from `origin/staging`. Before you hand over: merge the
  latest `origin/staging`, rebuild and export, run `npm run typecheck` and the perf guard, and look
  at it in the game.
- Open a **pull request into `staging`** titled `READY TO MERGE: art/<item> <sha>`. In the body:
  what's in it, triangle counts per model, a Blender review sheet and an in-game shot (top-down and
  eye level), and anything a builder must wire up. Don't merge it yourself: the integrator merges it
  and numbers the changelog.
- **Questions**: open a GitHub issue titled `Artist 3: <question>`. The coordinator reads them and
  answers there or adds the answer to this page.
- Then start the next item. One item at a time.

## Staying in sync with the other computer (required)
The rest of the team works on another computer and lands work on `staging` many times a day.
- **Never push to `staging`, `testing` or `main`.** Only your own `art/<item>` branches.
- **Fetch first, every time**: `git fetch origin` before you start an item, before you build, and
  before you open the pull request. Cut each new branch from the latest `origin/staging`.
- **Merge `origin/staging` into your branch** at least at the start of each work session and right
  before you open the pull request. If a binary glb conflicts, don't pick a side: rebuild and
  re-export it from the merged scripts and specs.
- **Small, frequent batches**: one item per pull request, so conflicts stay small. Push your branch
  to origin as you go, so the team can see work in progress.
- **After a merge**: the integrator deletes your branch on origin. Delete it locally too, and cut
  the next one from fresh `origin/staging`.
- If the integrator asks for changes on the pull request (a comment), fix them on the same branch,
  merge `origin/staging` again and push. Don't open a new pull request.
- Check this page on `origin/staging` at the start of every session: answers, new footprints and
  priority changes land here.

## From Worker A
(Footprints, model ids and the placement hook go here.)
