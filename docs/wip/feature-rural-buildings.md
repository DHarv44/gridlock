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
  - `farmYard.ts`: a concrete or blue silo, a grain bin, and a machine shed in six colors that
    sometimes has bales.
- `ruralView.ts` draws each farm's buildings as one mesh per look per farm.
  - Dev flag `?ruralModels` draws the old Blender models instead (farmView.ts).
  - cityMeshes.ts calls ruralView where it used to call farmView.

## Status
Step 1 (farms):
- [x] Generated look, with variety. Checked in the game on several farms (shots in the Artist 3
  out folder, pr-rural-buildings).
- [ ] Interiors and entering. Farm buildings are `country` obstacles on a farm lot, not entries in
  `City.buildings`, so the interior system (world/interiors.ts, keyed by building index and
  `lot.building`) can't reach them yet. Two ways to do it:
  - (a) Give each farm building a `Building` entry of its own. This needs a lot or frame for it,
    plus server collision. It's shared generation, so keep it deterministic.
  - (b) Let an `Interior` take a footprint and a front instead of a lot, like the grounds rooms do
    (`building: -1`), but furnished by genericInteriors.ts.
  - (a) gives picking, the fade, the generated floors and the doors in one go. Decide with the
    coordinator before starting.
  - The layouts wanted: barn (stalls and a center aisle), farmhouse (`home`), machine shed and grain
    bin (`workshop`).
- [ ] Snow on the roofs: the `roof` material uses withSnow. Check it in the game in winter
  (`window.__forceTime` sets the hour, not the season).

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
- Perf guard: not run yet. On this machine it needs Chrome's throttling off; see
  art/out/pr-prison-perimeter/NOTES.md outside the repo.
