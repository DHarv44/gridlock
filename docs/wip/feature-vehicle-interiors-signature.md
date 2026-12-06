# feature/vehicle-interiors-signature (Artist 3): interiors slice 4, the signature vehicles

Slice 4 of 5 of the vehicle interiors overhaul (docs/ARTIST-3.md; docs/CAR-INTERIORS-PLAN.md).
It branches from slice 3 (`feature/vehicle-interiors-trucks`), which holds slices 1 and 2, so
merge those first. After that, this pull request shows only slice 4. It's all art: no engine code
changed.

## What was wrong
- **The vehicles players notice had nothing of their own inside.**
  - The ambulance's box was a solid block, with flat gray panels for back windows.
  - The ice cream truck was a delivery van inside, with a bulkhead and cardboard boxes.
  - The limo was a sedan with a long, empty middle.
  - The semi's sleeper and the plow's and garbage truck's controls weren't there.
- **The Swiftbox van and truck had no Blender model.** They were the old box models.

## What's in it
- **Ambulance** (new art/truck_bodies.py; truck.py's `box_body` takes `solid=False`):
  - The patient box is built as walls, not a block. Its back doors have real windows, and a
    pass-through in its front wall lines up with the cab.
  - Inside:
    - cabinets with smoked-glass doors down the street side, and a counter with drawers
    - the squad bench, with cupboards over it
    - the stretcher, with its yellow frame, rails, legs and castors
    - the attendant's seat facing back
    - the monitor, the oxygen bottle, a ceiling rail and lights
  - The big pieces are tagged `cabin` (drawn when there are people aboard near you). The small
    ones are tagged `interior`.
  - The cab gets the police `radio` prop (the siren controller), and so does the fire truck.
- **Ice cream truck:**
  - The cabin gets a `serve` span (car.py): glass in the curb side only.
  - `extras: serve` (parts.serving_hatch) adds the frame, the awning propped on struts and the
    ledge.
  - Inside, the `freezer` prop: the counter under the window, two chest freezers along the other
    wall, the soft-serve machine with its spouts and pulls, cone towers, topping jars and the
    menu.
  - cabins.json drops the van's bulkhead and bay with the new `-name` prop syntax (cabin.layout).
- **Limo**, the `lounge` prop:
  - a seat facing back against the partition
  - a bench down the passenger's side
  - a bar down the driver's side: dark wood, bottles, glasses and an ice bucket, with a lit strip
    under its lip and another along the ceiling
- **Police** (both cars), the `radio` prop: under the dash's middle, the lights-and-siren
  controller with lit buttons and a red slide, the radio head with lit digits, and the mic on
  its clip with a coiled cord.
- **Partitions and cages** now show through the side glass from outside (they return
  (coarse, detail)).
- **Semi**, the `sleeper` prop: in the cab's back, behind the seats:
  - the bunk with drawers under it
  - the mattress, blanket and pillow
  - cupboards across the back wall, with a reading lamp
  - the curtains tied back on their rail
- **Garbage truck and plow** (`packer` and `plowctl`, new art/cabin_props_rig.py): a control box
  on a post by the driver's right hip, where the arm to the wheel doesn't cover it.
  - The packer has two levers (red and yellow), lit rockers, a PTO lamp, and a backup camera's
    screen on the dash.
  - The plow has the blade's stick with a yellow grip, and the spreader's orange box with its
    rate dial, readout and blast button.
- **Bus**, the `stopsign` prop: STOP REQUESTED, hung from the ceiling behind the driver, lit at
  night.
- **Swiftbox van and truck:** new entries in vehicles.json. The game looks models up by id, so
  they now use the Blender models.
  - The van is the courier van in navy, with the orange band, SWIFTBOX lettering and the orange
    roof box. cabins.json gives it `shelves` in place of the `bay`: steel shelving down both
    walls with parcels, some with orange tape.
  - The truck is the box truck with a new `band` (truck_bodies.band): the orange stripe and
    SWIFTBOX on the box. The cargo doors (render/cargoDoors.ts) still work: they are drawn
    from the spec's dimensions.
- art/review.py has a `rear` view.

## Numbers
- **Triangles, slice 3 → slice 4** (`cabin` / `interior`):

  | Vehicle | cabin | interior |
  |---|---|---|
  | limo | 988 → 1,316 | 2,426 → 2,762 |
  | police | 1,356 → 1,624 | 2,296 → 2,380 |
  | police SUV | 1,004 → 1,320 | 2,648 → 2,684 |
  | taxi | 1,356 → 1,464 | 2,052 → 1,944 |
  | ambulance | 720 → 1,152 | 1,984 → 3,184 |
  | fire truck | 704 | 1,984 → 2,336 |
  | ice cream truck | 824 → 1,012 | 2,252 → 2,182 |
  | semi | 616 | 2,676 → 3,440 |
  | garbage truck | 720 | 2,676 → 3,124 |
  | plow | 704 | 2,676 → 3,108 |
  | bus | 2,740 | 3,072 → 3,706 |
  | Swiftbox van (new model) | 824 | 3,456 |
  | Swiftbox truck (new model) | 720 | 2,480 |

  - The ambulance's body grows by 80 triangles and the ice cream truck's by 192.
  - The bus sign's lettering is most of its 634.
- **vehicles.glb:** 3.34 MB → 3.55 MB.
- **Draw guard** (no-throttle copy, Crown Center at noon), all within limits:
  - top: 383 calls, 13.8K objects
  - chase: 1126 calls, 13.9K objects
  - first person: 1064 calls, 13.9K objects
- **tsc:** clean.

## Shots
They are in art/out/pr-vehicle-interiors-signature/ (Artist 3's out folder). "Before" is slice 3's
models, swapped in on the same build.
- 1, the ice cream truck's shop over the driver's shoulder
- 2, the ice cream truck's curb side from outside
- 3, the Swiftbox van from outside
- 5, the limo through its side glass
- 7, the plow's controls
- 8, the ambulance's back doors
- 9, the police controller at night

Shots 4 (the Swiftbox cab), 6 (the semi's sleeper) and 10 (the Swiftbox truck) are after-only.

## Not done
- The ambulance's pass-through is past where the first-person view can turn, so from the seat
  you don't see the patient box. You see it from outside through the back windows.
- The Swiftbox van's shelves are detail only: from outside, its back glass shows an empty bay.
  Making them coarse would cost about 2.6k triangles per occupied van near you.
- The tow truck, the heavy wrecker and the yard tractor still have box models.
- Slice 5: bikes, boats and helicopters.
