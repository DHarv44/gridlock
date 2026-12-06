# feature/vehicle-interiors (Artist 3): the vehicle interiors overhaul

The brief is in docs/ARTIST-3.md, "NEW, FIRST: overhaul the vehicle interiors". Five slices, one
pull request each:
1. The cabin parts and dashes for everyday cars. **This branch, in review.**
2. The live parts (wheel, needles, signals and high beams, radio display, night glow, wipers,
   the handbrake lever).
3. Trucks, vans and the bus.
4. The signature vehicles (police, cab, ambulance, limo, ice cream truck, Swiftbox van, semi, bus,
   garbage truck and plow, boats, helicopters).
5. Bikes, boats and helicopters.

## What #406 lost, and what was there
#406 ("People in cars") didn't delete the cabin. `art/cabin.py` still builds one per class into
vehicles.glb, and render/cabinView.ts still shows it, but only in the car you're in. What #406
changed is the glass: people in a car now show through tinted glass in every view
(render/seated.ts, cabinGlass.ts). Every other car with people in it looked like a dark, empty box
with people floating in it. Its own cabin was plain too: a flat dash slab with the cluster, a
wheel, plain seats and door panels.

## Slice 1: how it works
- **Two levels of cabin**, by tag in the model (build.py groups by `anim`):
  - `cabin`, the coarse cabin: seats and headrests, the dash's shape, door cards, the floor's
    carpet, the wheelhouses. Drawn in the car you're in, and in cars within `SEATED_NEAR` (35 m)
    of you with people in them (worldView.ts → cabinView.ts `showCabin(..., near)`). One more
    merged mesh, one draw call, per car shown.
  - `interior`, the detail: everything else, drawn only in the car you're in, as before.
  - `steer`: the wheel, as before (lighter: 20 sides by 8, was 28 by 10).
- **Dash by kind.** The pack's `VehicleSpec.dash` (universes/bayhaven/dashes.ts) now goes into
  art/specs/game.json (scripts/model-specs.ts), and art/cabin_dash.py builds each kind's own:
  - economy: a small head unit, two knobs, round vents
  - standard: a wide screen with buttons, slatted vents
  - sport: three round vents, a small screen, a red starter button
  - hyper: a tablet on a stem over the dash, slot vents
  - luxury: a wide screen, an analog clock, chrome-framed vents, a wood glovebox
  - classic: a chrome radio with push buttons and a dial, slot vents
  - any other kind is built as standard (slices 3-5 add theirs)
  - every kind: a center stack, a glovebox with its handle, climate knobs (not classic or hyper)
- **Seats** (cabin_seats.py): headrests on chrome posts, side bolsters on buckets, the belt down
  the outboard side and the buckle inboard, rear headrests where there's room under the roof.
- **Door cards**: a top roll, armrest, pull, chrome handle, speaker, map pocket on each door (front
  and rear on four-doors), window switches on the driver's.
- **Console** (cabin_console.py): armrest lid, cupholders, the handbrake lever, and a shifter by
  kind: an automatic's lever in its PRND gate, a stick in a boot (sport, classic), a rotary
  selector (hyper), or a column shifter where there's no console (bench seats).
- **Pedals** (gas, brake, a clutch with a stick), a dead pedal, the floor's carpet, sun visors.
- New materials: `cabin_carpet`, `cabin_belt`, `head_unit`.
- armored_cab.py (SWAT, MRAP) uses the new dash body and console; its look is slice 4's.

## Numbers
- Triangles (sedan): body 2.4k, wheels 0.8k, coarse cabin 1.4k, detail 1.9k, wheel 0.5k. A car
  near you draws 4.6k (was 5.35k with its cabin hidden); the one you're in 6.9k.
  Cars run 6.2k-7.5k in all, over ART.md's 6k for a car, but the detail is only ever drawn in
  your own car. Coarse cabins: 0.2k (roadster) to 1.6k (wagon).
- vehicles.glb: 2.6 MB → 3.1 MB.
- Draw guard at Crown Center, against staging's models the same day: top 437 calls (was 432),
  chase 1125 (1106), first 1066 (1046); objects 14.3 K (14.1-14.2 K), limit 14.6 K. All within
  limits.

## Shots
Before and after, first person and chase, day and night, the same street in the Nestor Minivan,
and a Blender cockpit sheet (sedan, compact, sports, muscle): the Artist 3 out folder,
art/out/pr-vehicle-interiors.

## Not mine, seen on the way
- The local player's seated body fills the lower half of the first-person view, so the console
  is hard to see. Worker C's `fixes/fp-driver-camera` covers what's hidden in first person.

## Next (slice 2)
The live parts: the dash and gauges glowing at night, the head unit showing the station (it's a
dark `head_unit` face now), the handbrake lever (it needs a flag in the protocol), turn signal and
high-beam lights, wipers (render/windscreen.ts has them for your own car).
