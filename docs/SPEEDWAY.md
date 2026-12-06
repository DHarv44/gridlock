# Saltmarsh Motor Speedway

The speedway on the east-country plot kept for it (country.ts RESERVES `speedway`, about x 1985-2973,
y 1317-1949). The user handed the design to Worker E ("Go with E, I won't check its design"), so these
are E's calls. PLAN.md "A speedway, after the east expansion" has the ask.

## The place
- **Name and look:** Saltmarsh Motor Speedway, after the coastal flats it stands on. Our own name, with
  no real series, track or brand.
  - House colors: deep teal (#1f5d63) with signal orange (#e8742a) and white.
  - The scoring pylon and the grandstand fascias carry SALTMARSH.
- **One complex, three courses, sharing the oval's straights** the way combined circuits do:
  - **Saltmarsh Oval** (stock cars). About 1.7 km, a long oval:
    - Two 400 m straights and two 150 m-radius turns, 20 m wide.
    - The turns are banked 16° and ease from flat over the last 40 m of each straight.
    - It runs counterclockwise: left turns, as ovals do.
  - **Infield Course** (open-wheel):
    - Down the front straight into turn 1.
    - Off the banking at its exit, into a tight infield section: a hairpin, the esses, a long sweeper.
    - Back onto the back straight halfway down, then turns 3-4 and home.
  - **Grand Prix Course** (GT):
    - The front straight and turns 1-2.
    - Out through a gap in the outer wall early on the back straight, into an outer loop behind the back stretch (a fast kink, a chicane, a hairpin).
    - Back in through a second gap before turn 3, then home.
- **Front stretch:**
  - The straight on the side of the plot nearest the city's middle, with the grandstands outside it.
  - Pit road runs inside it, behind a low pit wall, from turn 4's exit to turn 1's entry.
  - The pit garages are a long row of bays opening onto pit road.
  - The control tower stands at turn 4's end of pit road, with the race office in its base.
  - The scoring pylon stands in the infield, across from the start/finish line.
- **Walls and fences:**
  - A concrete outer wall runs all around the oval, as tall as the banking plus a meter on the turns.
  - A catch fence stands on top of it.
  - The two gaps for the Grand Prix loop sit on the back straight. In an oval race nothing closes them: the open world is open.
  - Tire barriers stand on the outside of the infield and outer course corners.
- **Buildings:**
  - The city builder draws them all with the shared building shader. They are generated, not glb models: grandstand sections, the pit garage row and the control tower.
  - Walk-in interiors go where people go:
    - Slice 1: the race office (a counter, timing screens, trophies, benches).
    - Slice 3: the pit garages, where cars are set up for the track.
  - Walls, catch fences, tire barriers and the pylon's display are props, drawn by render/speedwayView.ts.
- **Banking:** Bayhaven's ground is flat, and the physics has no slope across a road. So the bank is two shared, pure things:
  - A grip bonus in the banked turns (StaticWorld `bankGrip`, read in physics stepVehicle). A car can carry more speed there, as on real banking.
  - The bank's height, for drawing: the track ribbon is built at that height, and the ground lift tilts cars and people on it.
- **Map:** the speedway gets its own pin and legend row (a service with its own verb, `raceway`). The open reserve lots are named after it, as the prison's are, so the old "Speedway site" goes away.
- **Engine and pack:**
  - The pack (universes/bayhaven/speedway.ts) holds the nouns: names, sizes, colors, the courses' shapes as control points, the buildings.
  - The engine (shared/world/circuit.ts) lays out any service with a `circuit` on its reserve. It names no pack id.
  - Generation is arithmetic only:
    - Turns are rational-parametrized semicircles.
    - Corners are quadratic Béziers.
    - Points are spaced by arc length using sqrt, with no trig.
- **Ids and saves:**
  - The site's lots, buildings, obstacles and interior go after everything else's, as the prison's do (lotgen `later`).
  - SAVE_VERSION is bumped anyway, since the reserve's lots change.
  - Race state is not saved, except a short best-laps table (slice 2), so the save stays flat.

## Slices
1. **The site, drivable** (feature/speedway):
   - The courses, banking, walls, fences, tire barriers, pylon, pit road and buildings.
   - The race office interior.
   - The pin and legend.
   - Ground and big-map painting.
   - Check: `scripts/speedway.ts`.
2. **Races:**
   - Start one at the race office counter: pick a course, a class, laps and how many NPC racers. It is announced to the room; others join at the counter, or from the text, within a minute.
   - A rolling grid on the front straight.
   - Lap timing:
     - Progress along the course's line, with sector gates so cutting doesn't count.
     - Positions, last and best laps on a race HUD, and the pylon showing the top positions.
   - An NPC field that drives the racing line (a waypoint-following task built on the AI's steering).
   - Results with prize money, and a tiny saved best-laps board per course.
   - Check: `scripts/races.ts`.
3. **Garage and street-race tie-ins:**
   - The pit garages become a walk-in tuning garage: the tuning garage's parts and setups, fitted at the track.
   - Classes use the tuned car's performance (stock, sport, open), so tuning matters for which race you can enter.
   - The race engine takes any course of gates, so street races (roadmap `street-races`) run on it: a street circuit through town, started from the race office or by text.
   - Check: `scripts/race-classes.ts`.

## Known limits
- Snow lies on open ground but not on the track ribbon. The speedway is kept clear, which is a call, not a bug.
- NPC traffic doesn't drive onto the track outside races.
