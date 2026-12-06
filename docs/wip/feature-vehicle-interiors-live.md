# feature/vehicle-interiors-live (Artist 3): interiors slice 2, the live parts

Slice 2 of 5 of the vehicle interiors overhaul (docs/ARTIST-3.md; docs/CAR-INTERIORS-PLAN.md).
It branches from slice 1 (`feature/vehicle-interiors`) and holds it, so merge slice 1 first; this
pull request then shows only slice 2.

## What was live already
The steering wheel turning, the needles and the tell-tales on the cluster (render/dashFace.ts), the
wipers in rain (render/windscreen.ts) and the mirrors were all there before this. Slice 2 adds the
rest of the brief's list:

- **The radio's screen** (render/radioFace.ts, new): the head unit's face in art/cabin_dash.py is
  now its own material, `radio_screen`, and the game draws the station on air on it: "FM 99.9"
  over "JAZZY J", in the dash kind's colors. The frequency comes from the station's own name
  ('103.3 Linda Live', 'New Country 96.3'), with a fixed spot worked out from any name without
  one. Dark glass with the radio off. A dash face with `radio: 'dial'` (Bayhaven's classic: the
  muscle car and the lowrider) draws an old radio's lit dial with the needle on the station. That's
  data in the universe's dashFaces, so the engine never names a dash kind.
- **Lit at night**: button marks, the climate knobs' pointers, the PRND plate, the luxury clock's
  face and the driver's door lock switch are the new `backlit` material. They're pale gray by day
  and glow in the cluster's ink color at night (`emissiveIntensity` = night × 1.4).
- **The handbrake lever** is its own part, `anim: hbrake`, pivoting at its foot. It pulls up
  0.42 rad while you hold the handbrake (the local `handbrake` control: Space, the pad, touch) and
  drops back when you let go. It has a grip in the armrest's trim and a chrome button so it reads
  from the seat.
- **Turn signals**: the sim has none (CAR-INTERIORS-PLAN says as much). So, like the revs, they're
  cosmetic. A good swing of the wheel (past 1.6 rad) under 15 m/s puts the signal on for that
  side, and it cancels when the wheel comes back under 0.6 rad, as a stalk does. A green arrow
  blinks at that edge of the cluster, about 85 times a minute.
- **High beams**: with the lights on, out where the sky is dark (the zone's star limit ≥ 4.25:
  Bayhaven's country zones are 4.3-4.6, the town 3-4, the universe's default 4.5), the headlamp
  tell-tale turns blue with straight rays. Low beam stays green with dipped rays.
- **Wipers in snow**: they get max(rain, snow × 0.8).

## Fixes to slice 1 found on the way
- The handbrake lever sat inside the armrest lid, so it couldn't be seen. The lid is now shorter
  (0.16 m) and the lever's foot is just behind the shifter's gate.
- In a short stack (the sedan's), the four buttons sat over the screen. The screen now takes the
  height the stack leaves, with the buttons under it.

## How it works (code)
- art: `materials.py` adds `radio_screen` and `backlit` (roles of the same name). In `cabin.py`,
  `_tag` (and armored_cab.py's loop) keeps a part's own `anim`. `cabin_console.py` tags the lever,
  grip and button `hbrake`.
- `vehicleMesh.ts` splits the `radio_screen` and `backlit` parts out of `interior` (as it does
  `dash_screen`), into cabin tags `radio` and `backlit`.
- `cabinView.ts`:
  - `CabinTag` gains `radio`, `backlit` and `hbrake`.
  - `showCabin` takes a `CabinLive` (radio, rain, snow, night, handbrake, dark) in place of
    `radio, rain`.
  - The backlit glow is set on the mesh's own material, because worldView swaps every vehicle
    material for its bridge-fade copy.
  - **The parts seen only from the seat** (`interior`, `steer`, `dash`, `mirror`, `radio`,
    `backlit`, `hbrake`) are made the first time you sit in that car (`pending`), like the
    windshield's wipers. Only the coarse `cabin` is made up front. Before this, every car on the
    street carried about a dozen hidden meshes. The draw guard counts objects, and the three new
    tags pushed it over its limit (14.7K against 14.6K) until they became lazy.
- `worldView.ts` holds `cabinLive`, and `game.ts` fills it each frame next to the rain.
- `dashFace.ts` / `dashDials.ts`: `signal` and `high` on the input; `signalArrow`; the headlamp's
  rays.

## Numbers
- Triangles, drawn only in your own car:
  - The sedan's detail is 1,844 plus 228 for the handbrake (was 1,876).
  - The compact's is 2,312 plus 228.
- vehicles.glb: 3.18 MB → 3.30 MB.
- Draw guard: see the PR text.

## Shots
Before (slice 1) and after, in the Artist 3 out folder, art/out/pr-vehicle-interiors-live:
- first person by day and the stack close up
- the handbrake pulled (after: released too)
- the stack at night
- the cluster with the signal and high beams at night
- the muscle car's radio at night
- the chase view by day and by night

In the close-ups your own seated body is hidden with a debug hook, because it covers the console
(Worker C's `fixes/fp-driver-camera`). The high-beam shot forces `dark` on, because the street is
in town.

## Next (slice 3)
Trucks, vans and the bus: their own cabins and dashes (utility, fleet, trucker, transit), a van's
load bay, the bus's aisle and poles. Realistic window tint by pane (brief item 5) isn't in a
numbered slice yet. It also changes slice 1's rule that only occupied cars near you show their
cabin, since empty cars would then be see-through too.
