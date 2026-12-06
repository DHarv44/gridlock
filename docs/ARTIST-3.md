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

## UPDATE: the pause is lifted (the user, 2026-12-06, later)

The user told you directly to finish all of your tasks, so the credits pause no longer applies to
you. Work through the whole order below, pushing each piece to staging as you go.

## YOUR ORDER NOW (the user, 2026-12-06, overnight)

The vehicle interiors (slices 1-5) are done and on main (#467-#471). The user set your order from
here, and wants each piece on main as soon as it's done:

1. **Finish the building conversion**: "NEW, next: generate the buildings, like the city's" below
   (farm buildings, auction, packing plant, prison, speedway buildings, the Children's Home on lot
   590 in Brickfield). Worker E is building the speedway feature on feature/speedway; read
   docs/SPEEDWAY.md before you do its buildings, and match its track layout.
2. **Then the window tint by pane**: item 5 of the vehicle interiors brief below. Windshields are
   clear (a light factory tint at most and a darker sun strip), front side windows light, rear and
   privacy glass darker on SUVs, vans and limos. It never depends on who's inside. It also fixes the
   speedboat's windshield, which reads as dark glass from outside.
3. **Then your smaller leftovers** from the interiors handoffs:
   - the dirt bike's gauges: they sit on the bars but don't turn with them;
   - the trawler and the lobster boat (art/workboat.py): real wheelhouses with a helm, like the
     other boats;
   - the tow truck: a real model and cab in place of the box.
   Also the three small follow-ups under "Requests and answers" (docs/wip files, "around", glb size).

**How to hand over, from now on (overnight):** finish a piece, then run `npx tsc --noEmit`,
`npm run build` and `node scripts/test-all.mjs --changed origin/staging` (it runs 8 checks at once
now). Merge origin/staging once, then push straight to staging, the way you did the interiors, with a
changelog entry, the next free changelog number and no PROTOCOL change unless you need one. The
integrator reviews it after it lands, and the coordinator pushes main once GitHub's checks pass. Delete
your docs/wip handoff file in the same push. If GitHub's checks go red on your push, fix it forward
first, before the next piece. Small pieces, often: one push per piece, not one big one at the end.

## NEW, FIRST: overhaul the vehicle interiors (the user, 2026-12-06 late; DONE, #467-#471)

The user: "have the artist on the other machine do the interior work", and then, on seeing a
plain restore: "It needs to be more than this. it needs to overhaul the vehicles interiors".
The vehicle interiors are yours, ahead of the building conversion below. Restoring what #406 lost
is only the floor. The goal is interiors that hold up in first person, where the player spends
whole drives looking at them.

**Read first: docs/CAR-INTERIORS-PLAN.md.** It's an existing 222-line plan from 2026-12-04, based on a
first-person drive-round. It covers the eye position, art/car.py, the parts and dash kinds, and how
to give every vehicle a real cabin and a working dash. Build on it rather than starting over; where
it and this brief differ, this brief wins.

**What's there today.** Worker C checked staging in the browser on 2026-12-06:
- **First person, from the driver's seat:**
  - The sedan and pickup show a dash pod with live gauges, the wheel, A-pillars and mirrors.
  - The streetbike shows bars, gauges and the tank.
  - The box truck shows only a dash pod and one pillar: no wheel, hood or windshield frame.
  - The bus shows nothing of its cabin.
  - Boats and helicopters weren't checked.
- **From outside, no cabin ever shows, in any view.** render/cabinView.ts `showCabin` (about line
  59) shows the parts only when `inside` (you in it, first person). They're hidden at creation
  (`addCabinPart`, line 34 on). The parts come from art/cabin.py, tagged interior, steer, dash
  and mirror.
- **What #406 changed (merge 74cbd810):**
  - cabinGlass.ts streetGlass went from opacity 0.8 to 0.55. Cars with people in them now have
    see-through tinted glass, where they used to have a dark mirror. You see the people (seated.ts)
    but nothing behind them, so the cabin reads as empty.
  - It deleted render/occupant.ts, the old driver bust.
  - No interior geometry was removed. The near-opaque glass had been hiding the fact that cabins
    were never drawn from outside.
- **A starting hook from C:**
  - Show the 'interior' and 'steer' parts when the car has people drawn in it near you, and keep
    them hidden in empty cars.
  - Keep 'dash' (the local player's live gauge texture) and 'mirror' (render targets) first
    person only.
  - It's about 15 lines in cabinView.ts, plus a `seen` flag from worldView.ts.

**The overhaul covers every Bayhaven vehicle class:** cars, pickups and the dually, SUVs, vans,
the bus, trucks and the semi cab, police and service vehicles, bikes, boats with cabins and
helicopters. Start by diffing render/ before and after #406, to see what dropped out.

1. **A real cabin per class, built from parts, not one generic box:**
   - Seats for every seat position, shaped for the class: bucket seats, a bench in pickups,
     headrests, belts, and rear rows.
   - Door cards with handles and armrests, pillars, a headliner, the floor and pedals.
   - A center console with a shifter. The handbrake lever pulls up when the handbrake is on.
   - A rear-view mirror, sun visors, and the glass seen from inside.
   - The cargo area where there is one: a van's load bay, a pickup's bed seen through the back
     window, the bus aisle and poles.
2. **A dash per dash kind** (VehicleSpec.dash in universes/bayhaven/dashes.ts: economy, standard,
   sport, hyper, luxury, classic, utility and the working kinds). Each one looks different: gauge
   clusters, vents, a head unit, a glovebox. Your phone rides on it (hud/phone.ts).
3. **Live parts that follow the game** (the code in render/, by PR):
   - The steering wheel turns with the steering. On bikes, the handlebars do.
   - The speedometer and tach needles move.
   - The turn signals and high-beam lights show.
   - The radio display shows the station that's playing, and is dark when the radio is off.
   - The dash and gauges glow at night.
   - The wipers run in rain and snow.
4. **Signature interiors** for the vehicles players notice:
   - police: the cage partition, a laptop and the radio
   - cab: a meter and partition
   - ambulance: a stretcher and cabinets
   - limo: facing seats and a bar
   - ice cream truck: freezers and a serving window
   - Swiftbox van: package shelves
   - semi: a sleeper cab
   - bus: rows and the driver's area
   - garbage truck and plow: work controls
   - boats: a helm
   - helicopters: a cockpit panel and a collective
5. **Realistic window tint on every vehicle, by pane.** The user: "windshields cannot be
   completely tinted", then: "vehicles with drivers in them don't have their glass tinted, but
   without have fully tented. We should have realistic window tinting on all vehicles".
   - Today the glass depends on whether anyone is inside. Empty vehicles get the dark,
     fully-tinted mirror glass. Occupied ones get see-through glass (#406, cabinGlass.ts
     streetGlass).
   - Tint must never depend on occupancy. A parked car and the same car with a driver have the
     same glass. The only difference is the people you see through it.
   - Each vehicle model has its own fixed glass, pane by pane:
   - **Windshield:** clear, with at most a light factory tint and a darker sun strip across the top.
     From outside you clearly see the driver, the wheel and the dash. In first person the road
     ahead is untinted.
   - **Front side windows:** light tint.
   - **Rear side and back windows:** may be darker privacy glass on SUVs, vans, limos and the
     like, and light on everyday cars.
   - Police, cabs, the bus and service vehicles follow the same rules.
6. **It reads in every view.** It holds up in first person, through the windows in the chase view,
   and as a hint from above.
7. **It stays cheap.**
   - Full detail only in the vehicle you're in and the ones near you. Everything else gets a cheap
     cabin (LOD).
   - Instanced, with three or fewer materials per instanced part.
   - The perf guard and the draw-call budget pass.
   - Follow docs/ART.md: built by script, no textures, flat colors and geometry, and lettering in
     American English with no real brands.

**Not yours:** the first-person vehicle camera. Worker C fixed it on `fixes/fp-driver-camera`,
now on staging and main (#454): it matches first person on foot, shows passengers fully and hides
only your own head and body, for you. You own the interior geometry. Build on top of #454 in
seated.ts and the camera code rather than changing them.

**Handing over.** It's code, so open pull requests into staging, one per slice:
1. The cabin parts and dashes for everyday cars.
2. The live parts.
3. Trucks, vans and the bus.
4. The signature vehicles.
5. Bikes, boats and helicopters.

Check out `feature/vehicle-interiors` with the create-only push. Each PR needs before and after
shots in first person and from outside, with passengers aboard, by day and by night. Bayhaven only.
Push WIP often with a docs/wip handoff. When it's all in, go on to the building conversion below.

## NEW, next: generate the buildings, like the city's (the user, 2026-12-06 late)

The user decided that buildings should be made the way the city's buildings are, not as models.
You're the one doing the conversion. Their words: "have that same artist make that conversion.
don't trash the models though we might use that later". Also from the user: Bayhaven only. Don't
make or fix anything for Redrock or the other universes. They only need to keep compiling.

**Why.** City buildings are generated from the lot they stand on (render/cityMeshes.ts masses,
buildingDetail.ts) and painted by the shared shader (buildingMaterial.ts, buildingFinish.ts). That
gives each building these for free:
- snow on roofs (seasonLook withSnow)
- lit windows at night
- fading when the player is behind them (playerFade)
- picking and entering (buildingPicking.ts)
- generated interiors (interiors.ts, interiorKit.ts, interiorDressing.ts, world/genericInteriors.ts)
- graffiti spots
- a fit to any footprint
- no download size

The rural set's buildings are glb models placed at the middle of their footprints (render/farmView.ts
through the industrialKit Kit), so they get none of that.

**What becomes generated (anything with walls and a roof):**
- the farmhouse, barn (with loft and roof cutaways), silo, grain bin and machine shed
- the livestock auction's sale barn
- the prison's cellblock, admin, mess hall, gatehouse booth and guard towers (tall, narrow buildings
  with a cab)
- the packing plant: don't model it; generate it from the start. Stop modeling on
  `art/packing-plant`, and keep the branch.
- later, the speedway's buildings (grandstands, pits, control tower)

Teach the builder the shapes the city lacks:
- gable and gambrel roofs
- round masses (silo, grain bin)
- a walled compound
- a two-tier cellblock

**Interiors work like the rest of the map (the user: "it needs to do interiors like we do the rest
of the map").** Every generated building gets its inside from the same system as the city's:
- the floor plan is data in shared/world (interiors.ts, and genericInteriors.ts's home, flats,
  office and workshop layouts)
- it's drawn by render/interiors.ts as a ground-floor cutaway that shows while the building shell is
  hidden
- floors and lights come from interiorKit.ts
- wall dressing comes from interiorDressing.ts, with furniture from furniture.ts

Don't make model walk-ins with `_roof`/`_loft` cutaway pieces for the new buildings.

Add new layouts to that system where the city has none:
- barn: stalls and a center aisle
- farmhouse: the home layout
- machine shed and grain bin: the workshop layout
- the auction's sale ring and stands
- the packing plant floor
- the prison's cellblock (cells, the day-room aisle, the upper tier), admin (intake desk, visiting
  room, guard post) and mess hall (serving counter and kitchen), using the sizes in item 7 below

New prop kinds go in the same lists the city uses, added at the END where that's natural (see the
save rule under "Rules that aren't optional").

**What stays a model:** props and small unique pieces. That's fences and gates (including the
sliding prison gate leaf), corn, the scarecrow, junk piles and crushed cars, trailer homes, pens and
loading chutes, and the yard props (bleachers, hoop, weight bench).

**Don't trash anything.** Keep every art/*.py script, every model in rural.glb, and the code that
draws them (farmView.ts and the rest). Put one switch in front of them so the models can be turned
back on (a dev URL flag such as `?ruralModels` is fine). Generated is the default.

**Order:**
1. The builder's new shapes plus the farms, since those are on staging now.
2. The livestock auction and the packing plant.
3. The prison. Worker D's `feature/prison` is on staging and main (#458), with your fence, gate,
   booth, towers and yard props; the cell blocks and the mess still draw as boxes.
4. **The Bayhaven Children's Home** (the user, 2026-12-06: "have the other machines worker add that to
   it's list of things to build"). This is the city's orphanage, from docs/SANTA.md. Worker A on this
   computer chose its lot and footprint as part of kids (queue 24), built and READY on
   feature/kids-in-city. It draws as a plain generic building until yours lands.
   - **Where it is (confirmed, on staging fb3fdeb2, #460):** lot 590, block 83, Brickfield,
     "Bayhaven Children's Home". The door pad is at (488.7, 403.1), angle 1.6. (It was lot 2044 in
     Riverside and lot 3118 in Delancey on the branch, before snow plows merged.)
   - **Sizes:** a 26.4 x 19.9 m lot (x 475.4-501.9, y 408.7-428.6), a 22 x 15.6 m building about
     10 m tall.
   - **The hook:** it's a service with verb `childrens_home`. It's on staging now; build on it.
   - **The choir** (queue 49): the Home's kids go caroling in December with candles, and lead the
     player to the El Gordo mission later (docs/SANTA.md). Nothing for you to model yet beyond the
     Home itself.
   Build it with the city builder like every other building:
   - **Outside:** a tired old brick building, two or three floors. The roof leaks: a tarp and buckets
     show from above. A "Swiftbox Futures" banner hangs over the door ("Tomorrow's valued family,
     today!"). A small fenced yard has an old swing set.
   - **In December:** a Christmas tree made of stacked shipping boxes, in the yard or the window.
   - **Inside:** use the interior system like the rest of the map. That means a front hall and
     office, a dining room with long tables, a common room with a TV and worn couches, and bunk
     dormitories. The kids live, eat and play there.
   - **Later:** it's the drop target for Nicky Claus's last gift drop in El Gordo de Navidad, so the
     roof and yard must be clear and visible from the air.

**Handing over.** This is code outside `art/`, so each step goes by pull request into `staging`,
titled `READY TO MERGE: <branch> <sha>`. Check out the branch first with the create-only push, e.g.
`feature/rural-buildings`. Include top-down and eye-level shots, generated next to the model, plus
the perf guard and `npm run typecheck`. Keep work in progress pushed, with a docs/wip/<branch>.md
handoff. Logs go outside the repo.

## Your lane
The countryside east of the city: Worker A (`feature/east-country`) is building the land right now
with colored placeholder boxes. Your models replace those boxes, then the prison, ranching and
speedway buildings that follow. **Other artists own other lanes: don't touch vehicles, garage parts
(Artist 2), holidays, snow or trees (the Artist).**

### In priority order
1. **Trailer homes**: `trailer_single` about 4.9 x 18 m and `trailer_double` about 8.2 x 18 m, about 3.8 m
   high (exact rules under "From Worker A", which win over any size on this list). They replace the procedural box on a house lot; a trailer park is a grid of them on one lot.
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
   Placed so far (Worker D, feature/prison): items 1-3 and 7 are in. The cellhouse by the road is
   a plain 44 x 34 x 9 m building with its inside drawn by the game (intake and 27 cells), like the
   county jail, so it doesn't need a model. Out back, two 16 x 40 x 8 m boxes (40 m running away
   from the road) wait for prison_cellblock, and a 20 x 14 x 6 m box (20 m along the road) for
   prison_mess. prison_admin isn't placed: intake is in the cellhouse. Every prison building's
   footprint, height and angle is in `city.walled[].buildings` (world/walledSite.ts, like
   `farms[].buildings`): the cellhouse, the gatehouse booth, the four towers, the cell blocks and
   the mess. Today the booth and towers are drawn from the models (render/walledView.ts) and the
   blocks as boxes; the city builder can draw them all from that list.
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
  END of a list where you can.
- **Saves (the user, 2026-12-06: early access):** don't bend a change to keep old saved worlds
  working. If it breaks them, say so in your pull request; the integrator bumps SAVE_VERSION and the
  worlds are wiped. Characters and bought gear always carry over.
- Files stay under about 300 lines: split builders by kind.
- Test muted: the game plays on the user's speakers.

## How to hand work over (you can't message the team)
- **Check out every item before you start it** (docs/TEAM.md, "Checking out an item"): create its
  `art/<item>` branch on origin with the create-only push. If the push is rejected, someone else
  has it: leave it and take your next item.
- One branch per batch, `art/<item>` cut from `origin/staging`. Before you hand over: merge the
  latest `origin/staging`, rebuild and export, run `npm run typecheck` and the perf guard, and look
  at it in the game.
- Open a **pull request into `staging`** titled `READY TO MERGE: art/<item> <sha>`. In the body:
  what's in it, triangle counts per model, a Blender review sheet and an in-game shot (top-down and
  eye level), and anything a builder must wire up. Don't merge it yourself: the integrator merges it
  and numbers the changelog.
- **Questions**: open a GitHub issue titled `Artist 3: <question>`. The coordinator reads them and
  adds the answer to this page under "Requests and answers".
- Then start the next item. One item at a time.

## Staying in sync with the other computer (required)
The rest of the team works on another computer and lands work on `staging` many times a day.
- **Pushing to `staging` (updated 2026-12-06):** your art-only items may go straight to `staging`,
  as you've been doing. Merge the latest `origin/staging` into your branch first, run `npm run
  typecheck`, the build and the perf guard, then push with a plain (never forced) push. Use a merge
  commit message that names the item. The integrator reviews each push after the fact. Any change
  outside `art/`, `src/client/models/` and the model hooks still goes by pull request. **Never push
  `testing` or `main`.**
- **Fetch first, every time**: `git fetch origin` before you start an item, before you build, and
  before you open the pull request. Cut each new branch from the latest `origin/staging`.
- **Merge `origin/staging` into your branch** at least at the start of each work session and right
  before you open the pull request. If a binary glb conflicts, don't pick a side: rebuild and
  re-export it from the merged scripts and specs.
- **Small, frequent batches**: one item per pull request, so conflicts stay small. Push your branch
  to origin as you go, so the team can see work in progress.
- **After a merge**: the integrator deletes your branch on origin. Delete it locally too, and cut
  the next one from fresh `origin/staging`.
- The team doesn't comment on GitHub. **Change requests and answers land on this page**, under
  "Requests and answers" below. Fix requested changes on the same branch, merge `origin/staging`
  again and push; the pull request updates itself. Don't open a new one. A pull request shows
  as merged once the integrator lands it; the changelog number is in src/client/changelog.ts.
- Check this page on `origin/staging` at the start of every session: answers, new footprints and
  priority changes land here.

## From Worker A (2026-12-06)
These hooks live on Worker A's branch `feature/east-country` until it merges into staging; `git fetch` and read the code there (`git show origin/feature/east-country:<path>`), but cut your own branches from staging. Build the models to these sizes now; the view that draws them in place of the boxes can be yours (following the zoo and ranch views) once A's branch is on staging, or A's. Say which in your pull request.

Sizes are meters. "Along" means along the road or lane the piece faces; "deep" means back from it.
Model convention: the same as the ranch models. A model stood at angle `a` has its +X along (cos a, sin a), out of its front, and its +Y along (sin a, -cos a). Every hook below gives `angle` as the way the front faces: toward the road, or toward the lane in front of it.
Until a model is in, each piece is a solid colored box: an Obstacle of kind `'country'`, drawn by render/cityMeshes.ts. When a view draws the models, it skips those boxes (kind 'country') the way the zoo and ranch views skip theirs. The collision stays as the box.

### Farms (world/farms.ts). Hook: `city.farms[].buildings[]` = { id, rect, h, angle }
The pack (src/universes/bayhaven/country.ts, farmland zone `wild.farms.buildings`) lists them in this order. The farmhouse stands nearest the road; the others stand in a row behind it in the farmyard.
| id | along x deep | height |
|---|---|---|
| farmhouse_country | 12 x 10 | 7 |
| barn_country | 20 x 14 | 10 |
| silo | 6 x 6 (round) | 16 |
| grain_bin | 5 x 5 (round) | 8 |
| machine_shed | 18 x 10 | 6 |
Each footprint and height comes from the pack. If a model is a different size, change the pack entry to match it.
The fields are `city.farms[].fields[]` = { rect, crop color, rowsX }. They are painted on the ground (render/farmPaint.ts). The corn fields (item 23) can take strips from these.
Farm fences: none yet. A fence model (post-and-wire or board) would run along the field edges.

### Trailer homes. Hook: `city.buildings` with kind 'house' on a lot whose zone id is 'trailers'
These are ordinary house buildings in the trailer-park zone (Pine Acres, Shady Rest). The renderer's house branch is render/cityMeshes.ts (around line 138).
- rect: 6.2 to 8.6 along the lane x 15 to 19 deep; height 3.6 to 4.2. Its front faces `lot.front` (the lane), the narrow end to the lane.
- Suggested models: `trailer_single` about 4.9 wide x 18 long, and `trailer_double` about 8.2 x 18, each about 3.8 high with its roof. The view would pick single when the rect is under 7.4 wide, stand it centered in the rect, and stretch it to the rect's depth.

### Junkyard (world/junkyard.ts). Hook: `city.grounds[]` with kind 'junkyard', its `junk[]` = { id, rect, h, angle }
| id | footprint | height | notes |
|---|---|---|---|
| junk_shack | 9 along x 5 deep | 3.2 | the office; its window (the place) is on the yard side |
| wreck_pile | 4.5 to 12 along the row x 4.8 deep | 1.4 | a row of wrecks one high, noses to the lane in front |
| wreck_stack | 6 to 12 x 4.8 | 2.8 | the same, two high |
- Suggested models: one `wreck` (a car body, about 4.6 x 1.9 x 1.4, its nose along +X) and a `crushed_car` (about 4.2 x 1.8 x 0.6). The view tiles them along each pile, about 2.4 m apart: wrecks for wreck_pile, wrecks on wrecks or crushed cubes for wreck_stack.
- Fence: chain-link 2.4 high and 0.25 thick, with a gate gap 8 wide at the drive. Today it is Obstacles of kind 'fence' around the grounds rect, drawn as boxes. A `chain_fence` panel model, about 3 m long, would replace them.

### Reserves (world/reserves.ts). Hook: the lot with `use === 'reserve'` and `lot.reserve` set (the index into RESERVES; the ids are in country.ts)
Bounds are curb to curb, in the current build:
- prison: x 2624 to 2973, y 99 to 450 (349 x 352)
- livestock_auction: x 2367 to 2606, y 973 to 1097 (239 x 125)
- packing_plant: x 2624 to 2864, y 973 to 1097 (240 x 125)
- speedway: x 1985 to 2973, y 1317 to 1949 (988 x 632)

## Requests and answers
(Newest first. Change requests on your pull requests and answers to your issues go here.)

- **2026-12-06, late, status:** you're working again: the vehicle interiors overhaul first
  (feature/vehicle-interiors), then the building conversion (feature/rural-buildings), then the
  Children's Home, on lot 590 in Brickfield (confirmed once kids and snow plows merged, #460/#461). Received on staging and main: your prison buildings (art/prison-buildings) and the
  livestock auction (art/livestock-auction). The prison landed as #458 and your trailer homes are
  hooked into the trailer parks (#453): nothing more to do on either. Main and staging are at
  534c61a7 (#459).

- **2026-12-06, received:** your farm fences, corn and scarecrow (rural.glb, art/corn.py,
  art/farm_fence.py) landed on staging by direct push (cdf07a89) and are on main. The integrator
  reviewed the push: all fine. Your trailer homes still draw as boxes in the trailer parks: they need
  a hook in the house renderer (render/cityMeshes.ts). That's a backlog item for a builder, not
  yours: nothing to do on your side. (Done since: #453.)

- **2026-12-06, FREEZE (the user):** "no more tasking should go out to any agents. They should wrap
  up their features and then wait for further notice." Finish the item you're on, push it, then stop
  and wait. Start nothing new, including the next item in your lane list.
- **2026-12-06 late:** the freeze is lifted for five builders on this computer only (groups in
  docs/SPRINT.md "Now"). Artist 3 and Worker F: still wait for the user's word. New rule from the
  user for everyone: "From here on, we don't care about redrock or the other universes, just
  Bayhaven." Art and code target Bayhaven only.
- **2026-12-06, received:** your trailer homes and farm buildings (rural.glb) landed on staging by
  direct push and are on main (b4e1656a). The integrator reviewed them: budget, the models.ts hook,
  tsc and build are all fine. The merged art/trailer-homes and art/farm-buildings branches were
  deleted. Worker A's east-country places them.
- **2026-12-06, received: vehicle interiors, slices 1-5** (merged straight to staging at 1ce38453,
  changelog #467-#471, on main). The integrator reviewed it and found no bugs. Good work. Three
  small follow-ups, on your next branch (don't block the building conversion for them):
  1. Delete the five handoff files in docs/wip (feature-vehicle-interiors.md, -live, -trucks,
     -signature, -bikes-boats), or say here if any is still in use. The READY commit should drop them.
  2. American English in comments: "round" → "around" in art/boat.py:10, art/boat_cruiser.py:2,
     art/boat_helm.py:103, art/parts.py:162 and worldView.ts ("Its coarse cabin round the people in
     it"). Fix the older art files' habit as you touch them.
  3. vehicles.glb grew from 2.6 to 3.7 MB, so every player downloads about 1.1 MB more. Fine for
     now; keep an eye on it, and if a pass can trim unseen interior detail (LOD, shared parts),
     take it.
  Handing over: see "YOUR ORDER NOW" at the top of this page.
- **2026-12-06, received: rural buildings** (8fd94b7d, #475): the generated prison, auction,
  packing plant, Children's Home and salvage shack, with walk-ins and the old models behind
  ?ruralModels. Reviewed, in order, no bugs. Next:
  - **Skip the speedway buildings.** Worker E built the speedway's stands, pit road, pylon and
    barriers himself in speedway slice 1 (feature/speedway, merging now). Once it's on staging, look
    at those buildings and only polish them if they fall short of the style guide. Then go straight
    on to item 2, the window tint.
  - Delete docs/wip/feature-rural-buildings.md too (six wip files are now left on staging,
    counting the five interiors ones).
  - About 8 more "round" → "around" in the new comments (cityMeshes rural and prison parts: "glass
    all round", "chain link round it"). Please write American English in new comments.
