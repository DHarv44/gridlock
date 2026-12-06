# feature/rural-buildings (Artist 3): the country's buildings, generated

The brief is in docs/ARTIST-3.md, "NEW, do this next". This page is the handoff: where it stands and what's left.

## What the user asked (2026-12-06)
- Generate buildings the way the city's are, so they get snow, lit windows, fade, picking and
  entering, interiors from the city's interior system, and a fit to any footprint. Keep every model
  and art/*.py script, behind a switch.
- "I like your work and want buildings to look like your model. build it like you did your models,
  give us some variety in the farm houses and stuff though." So the generators rebuild the models'
  shapes in code (siding, trim, sash windows, porches, gable and gambrel roofs), not plain city boxes.
  Each building is seeded, so no two farmyards match.
- "you will need to convert any building models that you are using, not just farm stuff." That means
  every building with walls and a roof that Artist 3 modeled, not only the farms.

## How it works
- `src/client/render/rural/shapes.ts` is the geometry kit. It mirrors art/kit.py: box, side-view
  prism (concave is fine), lathe, and tri/quad. It works in the models' frame (front +X, +Y along,
  Z up). `place()` turns a building into the world the way the models are placed. Every face has one
  of three looks, each with its own shared material:
  - `body`: snow on faces that point up
  - `roof`: snow, and the stipple opening over the player (playerFade)
  - `lit`: a dark pane by day that glows with the street lamps at night
- `parts.ts` holds the shared pieces: windows, doors, steps, gable and gambrel roofs, colors.
- The generators:
  - `farmhouse.ts`: three styles (two-story, story and a half with dormers, ranch) and four porch
    types (full, wraparound, half, stoop). Siding, trim, shutters, door, roof, footing and chimney
    all vary.
  - `barn.ts`: gambrel or gable roof, four paints, a lean-to now and then, 0 to 2 cupolas with a
    vane, a barn quilt now and then.
  - `farmYard.ts`: a concrete or blue silo, a grain bin, and a machine shed in six colors. The
    shed's front is closed, with a sliding door in each bay and a walk door in the middle, to
    match its walk-in.
- `ruralView.ts` draws each farm's buildings as one mesh per look per farm. A building you can walk
  into gets its own meshes, which hide with the walk-in cutaway (hideable.ts).
  - Dev flag `?ruralModels` draws the old Blender models instead (farmView.ts).
  - cityMeshes.ts calls ruralView where it used to call farmView, and skips the boxes of any
    building with a `gen`.

## Farm buildings are city buildings
The user chose (a), real city buildings (2026-12-06).
- `FarmBuildingSpec` (packs/types.ts) gained `gen` (which generator draws it), `use` (its walk-in:
  `home`, `workshop`, `stalls` or `none`), `kind` and `porch` (m of the footprint left outside the
  walls). Bayhaven's are in universes/bayhaven/country.ts.
- world/farms.ts makes a `Building` for each farm building, with its own `front`. city.ts appends
  them after the lots' buildings, so the older indexes don't move. Farm buildings no longer go in
  as `country` obstacles.
- buildingUse.ts `plainLayout` takes `b.use` first. interiors.ts frames a building with a `front`
  as if it were its lot's, and doesn't stack stories on a `gen` building.
- New generic layout `stalls` (genericInteriors.ts): an aisle from the door to the back wall,
  stalls down both sides, rails on their fronts, racks on the back wall. It uses the ranch barn's
  look (plank floor, red boards, beams, hanging lamps; interiorKit.ts, interiors.ts,
  roomCeiling.ts) and gets no exit sign (wallDetails.ts).
- City 1337: 48 generated buildings, 29 walk-ins (10 homes, 10 barns, 9 sheds).

## Status
Step 1 (farms):
- [x] Generated look, with variety. Checked in the game on several farms.
- [x] Walk-ins: farmhouse (home), barn (stalls), machine shed (workshop). Checked in the game: the
  shell hides, the doorway lines up with the generated door, collision holds.
- [x] Lit windows at night.
- [ ] Snow on the roofs: the `roof` material uses withSnow. Not checked in the game in winter yet
  (`window.__forceTime` sets the hour, not the season).
- Known: a wraparound porch reaches past the footprint onto the lawn (no collision there). The
  porch hides with the house while you're inside.

Shots are in the Artist 3 out folder, art/out/pr-rural-buildings (1-11).

Still to convert:
- the livestock auction's sale barn (`auction_barn`, `auction_barn_roof`), with the sale ring and
  stands as an interior layout
- the packing plant: generate it from the start. The models on `art/packing-plant` are its
  reference.
- the junkyard's office shack (`junk_shack`)
  - The junkyard still draws as placeholder boxes: its wrecks and shack aren't hooked to the
    models at all. The wrecks stay models, but someone has to hook them up.
- the prison: cellblock, admin, mess hall, gatehouse booth, guard towers
  - Waits for Worker D's `feature/prison` to reach staging. Don't touch that branch.
- later, the speedway's buildings

These stay models: fences and gates (the prison gate leaf too), corn, the scarecrow, junk piles and
crushed cars, trailer homes, pens and chutes, the pen shed, troughs, signs, and the yard props.

## Checks
- `npx tsc --noEmit -p .` is clean.
- `npm run smoke 30`: avg 3.6 ms/tick, NaN 0.
- Server perf guard: all within limits (save size 4294 KiB, limit 4300).
- Client draw guard: all within limits (top 386 calls, chase 1058, first 983; 13.2 K objects,
  limit 14.6 K). On this machine it needs Chrome's throttling off (the stock run times out).
