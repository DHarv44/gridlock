# Interiors art pass: plan

Asked 2026-12-04: make the city's interiors read like a shipped top-down game: believable plans and
room flow, furniture with a purpose, light that sets the mood, floor and material variety, clutter
with a story, and venues you can tell apart at a glance. Builds on milestone F (docs/INTERIORS.md)
and P8's interiors kit (render/interiorKit.ts, render/interiorDressing.ts).

## Where it stands (looked at in the game, day and night)
- **Rooms read as empty pale boxes.** Shop walls, floors and shelves are all off-white; at the play
  camera the plan barely separates from the floor. Wall caps help a little.
- **Fixtures are bare slabs.** A shelf, a warehouse rack, a counter, a bar and a desk are one flat
  box each with nothing on them, so nothing says what the place sells or does.
- **Two shops, one look.** The gun shop and the corner store share layout `shop`: same grey
  shelves, same dressing.
- **The nightclub is one flat purple rectangle**: the dance floor fills the room with no light,
  no DJ, nothing behind the bar.
- **What already works:** the diner (checked floor, red booths, jukebox), the bar (planks, pool and
  darts), the precinct (cells, filing cabinets), the bank's plan, the night light pools.

## The plan, biggest win first
Look only unless marked: nothing here changes collision, AI or what you can do.

1. (done 2026-12-04, render/fixtureStock.ts, fixtureTops.ts) **Stocked fixtures.** Every fixture carries what it holds, drawn from above: product facings on
   shop shelves (colour rhythm down the aisles), boxed and wrapped pallets on warehouse racks,
   bottles on the back-bar, books on a home's shelves, a till and card reader on a counter at the
   clerk's end, taps on a bar, a sink and hob on a kitchen counter, monitors and paper on desks,
   duvets and pillows on beds. Every venue and the generic rooms, upstairs too.
2. (done, render/floorZones.ts: rooms found by a flood over the plan with doorways closed)
   **Rooms inside the room.** Floor zones from the plan the room already has: concrete in a back
   or stock room, a rubber mat on the staff side of a counter, a door mat inside the entrance, rugs
   under a home's sofa and bed; skirting and darker walls so the plan reads against the floor
   (skirting and walls not yet).
3. (done, render/clubLights.ts; the beat is a fixed 124 BPM clock, clubs have no music yet)
   **The nightclub.** A lit dance floor in tiles that change colour with the music's beat, a DJ
   booth on the far wall, a backlit back-bar, a dark floor, coloured spots that roam.
4. (done: pack `shelves` on a place spec, ShelfGoods; guns, secondhand, groceries, snacks)
   **Shops you can tell apart.** A venue's look becomes a pack noun (what its shelves hold, its
   signature piece): the gun shop gets long guns racked on the walls and glass cases; the corner
   store snack aisles, drinks fridges and a lottery stand; the gas kiosk its coolers.
5. (done for warehouses, render/workFloors.ts; the workshop's car lift and tool boards not yet)
   **Warehouses and workshops.** Yellow aisle lines and hatched bays painted on the concrete, a
   forklift, a roller door, oil stains; the workshop a car lift and tool boards.
6. **Offices and homes** (some 1,900 generic buildings): desk chairs, cubicle screens, kitchens,
   rugs, plants, a lived-in mess that changes room to room.
7. **Bank, precinct, casino polish.** Brass queue posts and a marble floor at the bank; notice
   boards, bunks and steel toilets in the cells; a patterned casino carpet.
8. **Signature models from Blender** (art/, like the card tables): fridges, DJ booth, till,
   forklift, gun racks, once the code-built looks have settled what each needs to be.

## Needs the user's OK first (generation and gameplay)
- Re-planning rooms (the shared plans in world/interiors.ts move solid furniture): shop aisles
  running back from the door, a diner kitchen behind the counter, the club's VIP area.
- New walk-in venues: the hospital, the fire station, the respray and chop shop.
