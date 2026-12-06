# feature/vehicle-interiors-trucks (Artist 3): interiors slice 3, trucks, vans and the bus

Slice 3 of 5 of the vehicle interiors overhaul (docs/ARTIST-3.md; docs/CAR-INTERIORS-PLAN.md).
It branches from slice 2 (`feature/vehicle-interiors-live`), which holds slice 1, so merge those
first; this pull request then shows only slice 3. All art: no engine code changed.

## What was wrong
- **Every truck had a car's dash.** truck.py builds a truck's cab as a car (`<id>_cab`) with
  dims of its own, and those never carried the pack's `dash`. So the box truck, the semi, the
  garbage truck, the plow, the sweeper, the ambulance and the fire truck all got `standard`.
- **The working dash kinds had no art.** `utility`, `fleet`, `trucker` and `transit` (and the
  rest) had their cluster faces (universes/bayhaven/dashFaces.ts) but were built as `standard`.
- **The bus's rows were drawn only from the driver's seat.** From the street, a bus with people
  in it showed riders floating in an empty shell (the chase view looked straight down into it).

## What's in it
- **truck.py** passes the truck's `dash` into its cab.
- **The working dashes** (new art/cabin_dash_work.py; cabin_dash.py hands them its stack and
  extras):
  - `utility` (pickups, SUVs): a chunky screen, the 4x4 selector (its pointer lit at night),
    square vents, a steel grab handle across the passenger's side, a tray on the dash top with
    a pair of work gloves in it.
  - `fleet` (vans, box trucks, the sweeper): a single-DIN radio over a coin tray, an open cubby
    where the glovebox would be, the day's clipboard on the passenger's seat.
  - `trucker` (the semi, garbage truck, plow): rocker switches in the stack and on a switch wing
    right of the wheel, with the air brakes' knobs (the parking brake's yellow diamond, the
    trailer's red octagon). The CB radio in a console overhead, with its handset and coiled
    cord, and the air horn's pull cord by the windshield's corner.
  - `transit` (the bus): the destination sign's keypad in the stack, the door console at the
    driver's left with its lit switches and the kneel (yellow) and door (green) buttons.
  - The rocker, key and switch legends are `backlit`: they glow at night (slice 2).
- **Seats** (cabin_seats.py):
  - Pickups and the dually have their own class, `pickup`: a split bench right across, with
    headrests and belts at the windows and the middle seat's back folded down as an armrest.
    A column shifter, so no console (and no handbrake lever).
  - Truck and bus drivers sit on an air-ride base (`seats.air`): a plate on a rubber bellows
    on a steel foot.
- **Props** (new art/cabin_props_work.py):
  - `bay`: the van's load bay behind its bulkhead, a plywood floor and lining, tie-down rails,
    boxes stacked against the bulkhead with a strap over them. Seen through the grille.
  - `grab`: grab handles up the A-pillars inside every truck cab.
  - `poles` (bus): yellow stanchions at the aisle every other row, rails along the ceiling, the
    stop cord along the windows.
  - `shield` (bus): the driver's barrier, a panel to the shoulder and its frame to the roof.
- **The bus's rows show from outside.** A prop can now return (coarse, detail), like the seats;
  the rows, the poles and the shield's panel go in the coarse cabin. The rows are plainer
  (a chamfered cushion, a flat back) and in a new transit-blue fabric (`cabin_transit`), so
  they read through the windows.
- art/review.py has three more cockpit views: `cockpit_rear`, `cockpit_up`, `cockpit_pass`.

## Numbers
Triangles, slice 2 → slice 3 (`cabin`: the coarse cabin, drawn in cars near you with people in
them; `interior`: the detail, only in your own):

| Vehicle  | cabin       | interior    |
|----------|-------------|-------------|
| pickup   | 692 → 540   | 2,072 → 1,572 (no handbrake lever now) |
| SUV      | 1,004       | 2,376 → 2,556 |
| van      | 824         | 2,036 → 2,748 |
| box truck| 720         | 1,740 → 2,480 |
| semi     | 616         | 1,740 → 2,676 |
| bus      | 596 → 2,740 | 7,032 → 3,072 |

A bus near you with people in it draws 2.1k more; the bus you drive draws 1.8k less. vehicles.glb
3.30 MB → 3.34 MB.

## Shots
Before (slice 2) and after, art/out/pr-vehicle-interiors-trucks in the Artist 3 out folder: the
pickup's stack and bench, the semi's dash, looking up, and at night, the van's load bay, the
bus's dash and door console, the bus from the chase view by day and by night, the van's clipboard.

## Not done here
- The Swiftbox van and truck, the tow truck, the heavy wrecker and the yard tractor are still box
  models (universes/bayhaven/vehicles.ts `model:`), with no cabin at all. They need Blender
  models first; the Swiftbox ones are slice 4's (package shelves).
- The semi's sleeper, the bus's fare and stop signs, the garbage truck's and plow's controls:
  slice 4 (signature vehicles).

## Next (slice 4)
The signature vehicles: police, cab, ambulance, limo, ice cream truck, the Swiftbox van, the
semi's sleeper, the bus, the garbage truck and plow. Window tint by pane (brief item 5) is still
unassigned.
