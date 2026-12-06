# feature/vehicle-interiors-bikes-boats (Artist 3): interiors slice 5, bikes, boats and helicopters

The last slice of the vehicle interiors overhaul (docs/ARTIST-3.md; docs/CAR-INTERIORS-PLAN.md).
It branches from slice 4 (`feature/vehicle-interiors-signature`), which holds slices 1 to 3, so
merge those first. After that, this pull request shows only slice 5.

Staging took changelog ids 460 to 466 while the slices were open, so this branch moves the five
slices' entries to 467 to 471 (slice 1 is 467, this slice is 471). When slices 1 to 4 merge,
their changelog conflicts resolve to these numbers.

## What was wrong
- **Bikes:** the handlebars were fixed to the frame. The brief asks for them to turn the way a car's
  wheel does. There were no levers, switches or mirrors.
- **Boats:** the speedboat, skiff and cruiser were the old box models. In first person you sat on a
  white slab (the cruiser) or behind a black block (the speedboat). There was no helm, wheel or
  gauges.
- **Helicopters:** the cockpit was there (slice 1), but the cyclic didn't move and nothing lit up at
  night but the face.
- **The car cheat put boats on land**, where they can't move.

## What's in it
- **A `helm` part** (render/cabinView.ts): a steering part that is also seen from outside. It turns
  with the steering while you're aboard, and sits straight otherwise.
  - A model can set its own steering ratio (`steer_ratio` on the steer marker, through
    build.py → models.ts `steerRatio` → vehicleMesh.ts → addCabinPart). Without one it's a car's 15.
  - Bars and the tiller turn 1:1. A boat's wheel turns like a car's. The heli's cyclic leans at
    half the road wheels' angle.
- **Bikes** (art/bike.py):
  - The bars, grips, levers, switch pods, top clamp and throttle are the `helm`. They turn about
    the steering head's line, from the head toward the front axle.
  - The street bike and the police bike have mirrors on the fairing. Their faces are `door_mirror`,
    so they show the road behind from the saddle. The chopper's mirrors ride on the bars and are
    chrome all over.
  - Lit telltales sit under the clocks.
- **Boats** are new Blender models, which replace the box models by id:
  - Helpers:
    - art/boat_hull.py: a vee hull on workhull.py's lines; a cockpit cut that follows the hull's
      sections, so the sides stay whole; rails, an outboard, nav lights, a wraparound windshield,
      walls with windows.
    - art/boat_helm.py: the console with its sloped panel, the live face (`dash_screen`), lit
      switches, the wheel (`helm`), the throttle, the compass, seats.
  - **Speedboat:**
    - an open bowrider, with the cockpit sunk in the hull behind a wraparound windshield
    - the helm to starboard and a twin console to port, with a glovebox and grab rail
    - two helm seats on pedestals, the stern bench, the outboard and the bow rails
  - **Skiff:**
    - floorboards, three thwarts, oars, a red fuel tank, a coil of line and an anchor
    - a tiller outboard: the whole motor swings on its clamp as you steer
  - **Cruiser** (art/boat_cruiser.py):
    - the deckhouse is built as walls with windows and glass, and a raked windshield with
      mullions
    - inside: the lower helm to starboard with a wood wheel, a companion seat, the settee and table
      to port, and the galley aft
    - outside: the aft cockpit with its transom bench, the swim platform and ladder, the flybridge
      rail, bench and radar mast on the roof, the bow pulpit, the anchor and a hatch
- **The first-person eye afloat** (game/viewMode.ts): a boat rides 22% of its height down in the
  water (render/boats.ts `afloat`), and the seat's eye now comes down with it. Before, the eye was
  that far over the helm.
- **Helicopters** (art/cockpit.py):
  - The cyclic is the `steer` part: it leans into a turn about its foot.
  - An overhead panel between the seats has toggles and lit legends.
  - The radios on the pedestal have lit windows and buttons.
- **The car cheat** (server/game/systems/cheats.ts): a boat goes beside you if its whole hull
  fits in the water there. Otherwise it goes to the nearest water where it fits, within 400 m,
  searching a meter at a time close in so it can come alongside the bank. With no water near, the
  cheat says so.

## Numbers
- **Triangles**, slice 4 → slice 5:

  | Vehicle | body | helm | interior |
  |---|---|---|---|
  | streetbike | 1,218 → 1,274 | 332 | 12 → 60 |
  | dirtbike | 1,164 → 1,076 | 332 | 12 |
  | chopper | 1,212 → 1,112 | 464 | 12 → 60 |
  | police bike | 1,428 → 1,540 | 276 | 12 → 60 |
  | speedboat (new model) | 5,190 | 576 | 60 |
  | skiff (new model) | 2,950 | 436 | — |
  | cruiser (new model) | 6,272 | 592 | 72 |
  | heli_civil | 1,022 | (steer 98) | 1,680 → 2,228 |
  | gunship | 1,486 | (steer 98) | 1,680 → 1,824 |

  - The bikes' bars moved out of `body` into `helm`.
  - Each bike and boat now has one more mesh (its helm).
- **vehicles.glb:** 3.55 MB → 3.71 MB.
- **Draw guard** (no-throttle copy, Crown Center at noon), all within limits:
  - top: 392 calls, 13.8K objects
  - chase: 1175 calls, 13.8K objects
  - first person: 1122 calls, 13.9K objects
- **tsc:** clean.

## Shots
They are in art/out/pr-vehicle-interiors-bikes-boats/ (Artist 3's out folder). "Before" is slice 4's
models, swapped in on the same build. Every vehicle was spawned with the cheat and driven. The
boats come out on the river by the new cheat, and I drove there.
- 1: the streetbike's bars turning (first person)
- 2: the streetbike's mirrors
- 3: the speedboat's helm (before and after)
- 4: the speedboat from outside (before and after)
- 5: the skiff with its tiller over (outside, at dusk)
- 6: the cruiser's helm (before and after)
- 7: the heli's panel at night
- 8: the cruiser's saloon
- 9: the cruiser from outside
- 10: the cruiser's helm at night
- 11: the heli's overhead panel at night

## Not done
- The speedboat's windshield reads as dark glass from outside. That's the glass tint, which is
  item 5 of the brief and comes next.
- The dirt bike's clocks sit on its bars, but they stay put while the bars turn.
- The trawler and the lobster boat (art/workboat.py) still have solid wheelhouses with no helm
  inside. They're working boats, and the brief's boats were the three above.
- On the streetbike I went down three times in traffic, after bumps and hard braking, with god mode
  on. I didn't track down why (it's outside this slice), but someone should look.
