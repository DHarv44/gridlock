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

Shots are in the Artist 3 out folder, art/out/pr-rural-buildings (1-11 farms, 12-21 the rest).

Step 2 (every other building Artist 3 modeled), all checked in the game:
- [x] The prison (world/walledSite.ts). Its cell blocks and mess hall are now real city buildings
  (`WalledSpec.blocks[].gen/use`, appended after the farms in city.ts), each with its own walk-in:
  - `cells` (world/siteInteriors.ts): two tiers of 2.5 x 3.5 m cells down both long walls, a
    gallery floor with rails over the upper tier (props lifted with `on`; a prop at `on` 1.8 or
    higher doesn't block you, and the new 'gallery' kind never does), stairs at the far end, the
    day room's tables and the guard desk. The walls are 6.8 m high (`Interior.wallH`).
  - `mess`: serving counter, stove, cooler, prep tables, long tables and benches.
  - The outside (render/rural/prison.ts) has a slit window to every cell, lined up with the floor
    plan. The gate booth (CHECKPOINT board) and the four towers are generated over their
    obstacles; `boothGen` and `tower.gen` in the pack choose that. Fences and the gate stay models.
- [x] The livestock auction and the packing plant. A kept plot's layout is now a pack field
  (`ReserveSpec.site`, world/reserveSite.ts): its buildings, pens (fence runs, drawn a panel at a
  time like the prison's), shed bays and pieces, laid out from the side facing the map's middle.
  - `sale` walk-in: a lobby with the clerk and a cafe table, seven tiers of stands, the sale ring
    with its fence and gates, the auctioneer's stage and desk.
  - `plant` walk-in: a front office, the processing floor (belts, prep tables, sinks), and a cold
    room with racks at the back. The cold store and the boiler house aren't walk-ins (`use: 'none'`).
  - Their outsides are in render/rural/auction.ts, with the LIVESTOCK AUCTION and BAYHAVEN PACKING
    CO. boards.
- [x] The Children's Home (`ServiceSpec.gen`, world/placeLooks.ts trims `yard` m off the back for
  the yard). render/rural/home.ts: tired brick, boarded windows, a fire escape, a tarp on the roof,
  the yard with a chain-link fence and a swing set. The SWIFTBOX FUTURES banner sits over the
  city's own CHILDREN'S HOME awning. A box tree goes out back in December only (holidayView.ts
  `decemberOnly`). Its walk-in is the new `orphanage` layout: office, common room, dining, dorm.
- [x] The salvage yard's office shack: generated over its obstacle, SALVAGE board on the road side.
  The wrecks and piles are still boxes.
- Index safety: the new buildings go after every older one (lots, walled lots, farms, walled
  halls, kept plots), and the new walk-ins go last in the interiors list. interiors.ts now maps a
  lot to its own building only, so the prison's interior no longer lands on the mess hall.

Left for later: the speedway's buildings, and the prison's admin building (its lot's own building, still drawn as a city box).

These stay models: fences and gates (the prison gate leaf too), the pen panels, corn, the scarecrow, junk piles and
crushed cars, trailer homes, pens and chutes, the pen shed, troughs, signs, and the yard props.

## Checks (after the staging merge, 2026-12-06)
- `npx tsc --noEmit -p .` is clean.
- `npm run smoke 30`: avg 4.5 ms/tick, NaN 0. `scripts/kids.ts` and `scripts/choir.ts` pass (the Home changed shape).
- Server perf guard: all within limits (save size 4281 KiB, limit 4300; staging is at 4209).
  - The census counts a lot as one workplace: a generated building on a lot that already has jobs
    (a farm's outbuildings, the prison's halls) adds none. Without that, the farms and halls
    added about 230 jobs, newcomers moved in to fill them, and the save went to 4340 KiB.
- Client draw guard: all within limits (top 397 calls, chase 1112, first 1044; 13.3 K objects,
  limit 14.6 K). On this machine it needs Chrome's throttling off (the stock run times out).
- City 1337: 2715 buildings, 61 generated.
