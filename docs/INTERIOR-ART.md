# Interiors art pass: plan

Asked 2026-12-04: make the city's interiors read like a shipped top-down game: believable plans and
room flow, furniture with a purpose, light that sets the mood, floor and material variety, clutter
with a story, and venues you can tell apart at a glance. Builds on milestone F (docs/INTERIORS.md)
and P8's interiors kit (render/interiorKit.ts, render/interiorDressing.ts).

Status (2026-12-06): items 1-5, the re-planned rooms and the eye-level pass are shipped (marked
"done" below). Items 6-8, wall decor and the "Still open" list are not started and not assigned;
they are backlog ideas, not in the SPRINT queue. (Vehicle interiors, #467-#471, are a separate
piece of work: docs/ARTIST-3.md.)

## Where it stands (looked at in game, day and night; this was the starting point, before the work below)
- **Rooms read as empty pale boxes.** Shop walls, floors and shelves are all off-white; at the play
  camera the plan barely separates from the floor. Wall caps help a little.
- **Fixtures are bare slabs.** A shelf, a warehouse rack, a counter, a bar and a desk are one flat
  box each with nothing on them, so nothing says what the place sells or does.
- **Two shops, one look.** The gun shop and the corner store share layout `shop`: same gray
  shelves, same dressing.
- **The nightclub is one flat purple rectangle**: the dance floor fills the room with no light,
  no DJ, nothing behind the bar.
- **What already works:** the diner (checked floor, red booths, jukebox), the bar (planks, pool and
  darts), the precinct (cells, filing cabinets), the bank's plan, the night light pools.

## The plan, biggest win first
Look only unless marked: nothing here changes collision, AI or what you can do.

1. (done 2026-12-04, render/fixtureStock.ts, fixtureTops.ts) **Stocked fixtures.** Every fixture carries what it holds, drawn from above: product facings on
   shop shelves (color rhythm down the aisles), boxed and wrapped pallets on warehouse racks,
   bottles on the back-bar, books on a home's shelves, a register and card reader on a counter at the
   clerk's end, taps on a bar, a sink and stovetop on a kitchen counter, monitors and paper on desks,
   duvets and pillows on beds. Every venue and the generic rooms, upstairs too.
2. (done, render/floorZones.ts: rooms found by a flood over the plan with doorways closed)
   **Rooms inside the room.** Floor zones from the plan the room already has: concrete in a back
   or stock room, a rubber mat on the staff side of a counter, a door mat inside the entrance, rugs
   under a home's sofa and bed; skirting and darker walls so the plan reads against the floor
   (skirting and walls not yet).
3. (done, render/clubLights.ts; the beat is a fixed 124 BPM clock, clubs have no music yet)
   **The nightclub.** A lit dance floor in tiles that change color with the music's beat, a DJ
   booth on the far wall, a backlit back-bar, a dark floor, colored spots that roam.
4. (done: pack `shelves` on a place spec, ShelfGoods; guns, secondhand, groceries, snacks)
   **Shops you can tell apart.** A venue's look becomes a pack noun (what its shelves hold, its
   signature piece): the gun shop gets long guns racked on the walls and glass cases; the corner
   store snack aisles, drinks fridges and a lottery stand; the gas kiosk its coolers.
5. (done for warehouses, render/workFloors.ts; the workshop's car lift and tool boards not yet)
   **Warehouses and workshops.** Yellow aisle lines and hatched bays painted on the concrete, a
   forklift, a roller door, oil stains; the workshop a car lift and tool boards.
6. **Offices and homes** (some 1,900 generic buildings): desk chairs, cubicle screens, kitchens,
   rugs, plants, a lived-in mess that changes room to room.
7. **Bank, precinct, casino polish.** Brass stanchions and a marble floor at the bank; bulletin
   boards, bunks and steel toilets in the cells; a patterned casino carpet.
8. **Signature models from Blender** (art/, like the card tables): fridges, DJ booth, register,
   forklift, gun racks, once the code-built looks have settled what each needs to be.

## Re-planned rooms (approved 2026-12-04: rooms may be rebuilt and moved freely)
Generated layouts now live one per file on a shared LayoutCtx (world/layoutCtx.ts): the room's local
frame, walls, props (with `back` for a long seat's back and its own `color`), spots, floor `zone`s,
and `roofStair` (the back corner the roof stairs will take, so a layout keeps out of it).
- (done) **Shops** (world/shopLayout.ts): checkout by the door, gondolas running back with 1.8 m aisles
  and cross aisles every 8 m, wall shelving, drinks fridges across the back (food shops only); the gun
  shop a long display counter at the back with racks behind, rifle racks, rows of glass cases around a
  2.4 m middle aisle. Stepped shelving and fridges draw whole (render/shelving.ts).
- (done) **Diner** (world/dinerLayout.ts): booth pairs at the front glass, tables and chairs when
  deep, the counter with stools and the till at the flap, a kitchen behind a pass-through wall
  (cooking line and prep table, render/kitchenTops.ts) on quarry tiles.
- (done) **Nightclub** (world/clubLayout.ts): bar and stools, a centered dance floor sized to the room,
  a solid DJ booth (render/clubLights.ts dresses it), a lounge of couches and low tables, high tables.
- (done) **Hospital** (new walk-in venue, world/hospitalLayout.ts): waiting room and reception (the
  medical clerk heals there), double doors to curtained bays, a nurses' station, treatment rooms at
  the back of a big one, consulting rooms beside a wide one's waiting room (render/clinicTops.ts).
- (done) **Furniture shapes** (render/furniture.ts): kick plinths, an overhanging bar top, desks on
  end panels, beds on a base, prep tables on legs, curtains on rails.
- The roof stairwell trims shelving, racks and kitchen runs back to it instead of deleting them.
- (done) **Bar, saloon, warehouse on LayoutCtx** (barLayout.ts, saloonLayout.ts, warehouseLayout.ts):
  customer and barman face the bar, the warehouse customer the desk, whichever way the building faces.

## At eye level (first person and the chase view, changelog 158)
- (done) **Ceilings and their lights** (render/roomCeiling.ts): panels, beams and tube battens kept over
  the aisles, downlights, pendants over tables/bars/counters, billiard lamps; one fill light for the
  open room so faces and walls turned from the sun aren't black.
- (done) **Wall finishes** (render/wallFinish.ts): skirting, dado and rail by venue.
- Next: things on the walls (menu boards, back-bar mirror, posters, clocks, signs), front windows.

## Still open
- The club's VIP area; the fire station, respray and chop shop as walk-in venues.
- Redrock's Doctor's Office could use the hospital layout (old-world colors are in).
