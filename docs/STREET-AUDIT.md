# Street audit at eye level (first-person view)

Bayhaven walked in the new first-person view (`\`), 2026-12-04, at commit f8d269a. Districts:
downtown, midtown, commercial (Market Street), residential, suburbs, park, industrial, docks and
waterfront, and under the elevated railway. Seen by day, by night (`__forceTime`), in rain and in
fog. Screenshots are in `docs/audit/` (800×450 JPGs). Positions are map meters (x, y).

The city was built to be read from 44 m up, and from up there it works. At 1.65 m the problems are
about what's at the height of your face. Signs lie flat. Doorways are painted onto solid walls.
Curbs are paint. Lamps give no light. The fades made for the top-down camera are still on, and
traffic pops in at 85 m ahead of you.

Status (2026-12-06): every item below was fixed or settled by changelog 234 (see "Done since"); the
problem write-ups after the ranking are the original findings, kept for the record, so read them as
history, not as open work. Interior problems (inside buildings) were handled by the interiors work
(docs/INTERIORS.md, docs/INTERIOR-ART.md) and are listed apart at the end.

## Ranking

How badly each problem breaks the eye-level view. **Cheap**: code or data, about a day or less.
**Art**: new models through the Blender pipeline (`art/build.py`).

| # | Problem | Area | Fix |
|---|---|---|---|
| 1 | Shop signs lie flat, so at eye level you see a black slab edge-on | signage | cheap |
| 2 | Top-down fades (playerFade, railFade) stipple tree crowns, awnings and the viaduct above you | streaming/render | cheap |
| 3 | Doorways are a frame on solid wall; walk-ins show facade where the gap is | storefronts | cheap, then art |
| 4 | NPCs and traffic spawn at 85–165 m, in plain view down a street | streaming | cheap/medium |
| 5 | Ground floors are the same as upper floors: no doors, plinth or storefronts on most buildings | buildings | medium shader, then art |
| 6 | Street lamps light nothing at night: no pools of light, heads unlit | street furniture | cheap |
| 7 | Sidewalks have no curb height; curbs are red paint, corners square | ground | medium |
| 8 | Street furniture is flat boxes (benches, trash cans, mailboxes, containers) | street furniture | art |
| 9 | Trees are identical lollipops with black undersides | props | art (+ cheap shading fix) |
| 10 | Teleport/spawn can put the camera inside a parked car or container (black screen) | camera | cheap |
| 11 | Peds are boxes; it shows at 2–3 m | peds | art (later) |
| 12 | Suburbs: pools and hedges are ground paint, no front doors, driveways don't reach the road | buildings | medium |
| 13 | Docks: plain colored boxes for containers; no quay edge, bollards or railing | props | art |
| 14 | No atmospheric depth in clear weather (fog starts at 500 m); the city reads as a diorama | lighting | cheap |
| 15 | Sky is flat color; no stars at night | lighting | cheap |

### Done in the first cheap pass

"Eye level" here means any view with the camera down in the streets: first person and the chase
view. `render/eyeLevel.ts` switches when the camera stops looking straight down, and the pieces
below listen to it.

- **S1** Upright signs at eye level: a fascia sign over the door and a two-sided blade sign
  sticking out from the wall. FOR SALE boards stand up too. From above, the flat boards are unchanged.
- **L1** The cutaway stipple (`overheadFade.ts`: player, rail and bridge fades) is off at eye level.
  Seeing yourself through buildings (`xray`) is off in first person only, so it still works in the
  chase view.
- **F1 (part)** Lamp heads glow at night, with a soft halo round each one at eye level
  (`render/lampLight.ts`). Not done yet: real point lights near the camera.
- **T1 (shading)** Tree crown undersides take light, so they aren't black. Species and silhouettes are
  still art work.
- **W4/L4** At eye level there's a sky dome (`render/skyDome.ts`): horizon to zenith, grayer under
  cloud, and stars on clear nights. Clear air hazes from about 220 m. Fog and the top-down view are
  unchanged.

### Done since (changelog id)

- **F1** Lamps light the street: pools of light under them, point lights near the camera (157).
- **L2** Peds and traffic no longer spawn in plain view (179).
- **B1/D1** Street floors: front doors (glazed shop doors, panelled house doors), stone plinths,
  warehouse roller shutters and clerestories, in the building shader (181). The Blender door kit was
  not needed: doors are shader work on the facade and read at eye level and from above.
- **G1** Curbs: a real curb mesh with batter, mitered corners and dropped ramps at drives and
  crossings (182). Corners stay square: the road layout has no radius to follow.
- **C1** The eye is pushed out of walls, parked cars and containers in first person (183).
- **B3** Front yards: driveways out to the road, hedges, pool coping standing proud (185).
- **G3** Ground detail at eye level: grit, mottle and grass that fade out by 40 m (186).
- **L3** First-person rain centered on the eye (188).
- **F2** Street furniture from Blender: lamp, hydrant, trash can, newsbox, mailbox (190).
- **T1** Trees from Blender: maple, plane, columnar, pine (192).
- **Walls** Outside walls: brick, render, precast, siding and ribbed steel by building, sills,
  lintels, reveals, streaks, cornice, downpipes (197). Inside walls came with the interiors work (191).
- The first cheap pass above was 156. The car interiors (`CAR-INTERIORS-PLAN.md`, phases 1-7): 160,
  162, 164, 167, 171, 173-178.

- **T2** Docks: shipping containers from Blender, corrugation as shading (199); the quay railing,
  mooring piles and bollards (208). The water is flush with the ground, so there's no quay wall face.
- Shop name awnings, slanted with the name on the front and top, came separately (201).
- Chase camera: stops under ceilings and the floor above; in a vehicle the right stick or the mouse
  orbit it (202). Perf: static city objects frozen out of the matrix walk, off-screen vehicles culled
  top-down (206).

- **B2** Industrial kit from Blender (`art/industrial.py`): roller-door hoods, guide channels and
  push-button boxes, wall packs lit at night, yellow guard posts, gas meters and pipe runs, electrical
  cabinets; a modern base's perimeter in chain-link with barbed wire (226). No raised loading docks
  or yard fences: those would change collision, so they're a lotgen job.
- **W1** The nearest cars' headlights light walls and people at eye level; a sodium glow low over
  the night horizon (230).
- **W2** Wet paving mirrors the sky at a low angle, with puddles; lamps and car lights streak down
  the wet road at night (232).
- **P2** Peds' pieces took Blender forms (234), then were rolled back to plain boxes on the
  user's call: they prefer the blocky look. Not to be redone.

Nothing from this audit is open.

---

## Signage

**S1. Shop signs are flat boards facing the sky (rank 1).** `render/storefronts.ts` lays every
sign on `flatGeo` (a plane rotated to face up) at `doorH + 1.4`, "flat so it reads from above".
Seen from the sidewalk it's a thin black slab edge-on with the name invisible. From under it you see
its dark backing box.
- Midtown gun shop (741, 756): `audit/mt-01-gunshop-across.jpg`, `mt-02-gunshop-door.jpg`,
  underside `mt-07-sign-underside.jpg`
- Bank, Crown Center (1121, 826): `audit/dt-05-bank-front.jpg`
- Pawn shop, Market Street (468, 831): `audit/cm-01-pawn-front.jpg`

Fix (cheap): keep the flat board for top-down and add an upright copy: a fascia sign on the band
already built along the frontage, plus a projecting blade sign. In first person, switch which one
shows (`worldView.firstPerson` is there already), or blend them by camera pitch. Same texture
(`signTexture`), so no new art.

**S2. Signs don't light up at night.** The flat sign is `MeshBasicMaterial`, so it is always the
same brightness. Its glow (`putGlows`) is a ground decal for the top-down view. At eye level a shop
front at night is a dark fascia and an unlit doorway: `audit/cm-02-pawn-night.jpg`. Fix (cheap): an
emissive night boost on the upright sign, and a lit window band (S3).

**Good:** traffic and parking signs ("NO PARKING / TOW AWAY ZONE") are upright and read well:
`audit/mt-04-corner-north.jpg`, `rl-01-viaduct-street.jpg`. Gang graffiti on warehouse walls reads
well at eye level: `audit/dk-02-waterfront-road.jpg`.

## Storefronts and doors

**D1. Doorways are frames on solid wall (rank 3).** A walk-in (`place.counter`) gets two posts and
a lintel "round the 1.6 m gap in the wall". The building mass behind is still drawn solid, so the
gap shows the procedural facade, a window included: `audit/mt-06-walkin-door-close.jpg`,
`cm-01-pawn-front.jpg`; at night the walk-in's doorway is as dark as the wall (`cm-02-pawn-night.jpg`).
Non-walk-in shops get a flat lit box in the frame. Nothing anywhere is a door leaf.
- Cheap: cut the opening out of the building mass's facade in the shader (the lot and the door rect
  are known), so you see into the dark (or into the interior when it's loaded). Give closed shops a
  glazed door: dark glass with a frame and a push bar.
- Art: a small Blender door kit (single glass door, double door, roller shutter, house front door,
  fire exit) placed by the same code.

**D2. Fascia and awnings.** The fascia is a flat colored box 1.1 m tall. Awnings
(`render/canopies.ts`) look like floating slats from the side: `audit/mt-04-corner-north.jpg`,
`mt-05-corner-west.jpg`, `dt-03-across-street.jpg` (dark green band). The striped awning seen from
underneath on the commercial block works: `audit/car-09-streetbike.jpg`. Fix (cheap): give awnings a
valance and side cheeks, and a soffit color.

## Buildings and facades

**B1. Ground floor = upper floors (rank 5).** `render/buildingMaterial.ts` draws the window grid
straight down to the sidewalk. Most buildings have no entrance, no plinth or base course, and no
storefront glazing at street level. Seen across a street it's an endless office grid:
`audit/dt-01-street-north.jpg`, `dt-02-facade-close.jpg`, `dt-03-across-street.jpg`,
`rs-01-street-day.jpg`.
- Cheap/medium (shader): a ground-floor band per zone (downtown: tall glazing and stone base;
  commercial: storefront glass with a stall riser; residential: stoop and entry door; industrial:
  roller doors), and a door on the lot's street side. The shader already has "storefronts" in its
  comments, so extend that band.
- Art: cornices, sills and window reveals give depth. Seen from below at an angle, flat painted
  windows give themselves away: `mt-07-sign-underside.jpg` shows the grid with no reveals.

**B2. Industrial is windowless slabs.** No loading docks, roller doors, fences or yards:
`audit/in-01-industrial.jpg` (1429, 673). Art: an industrial kit (roller door, dock leveler, pipe
runs, fence). Cheap: roller doors in the shader band.

**B3. Suburbs.** Pitched roofs read well. There are no front doors or porches facing the street.
Pools are a flat blue decal with no coping height. Hedges between plots are a dark green stripe on
the grass. Driveways are pads that don't meet the road: `audit/sb-01-suburbs-street.jpg`,
`sb-02-suburbs-yards.jpg` (216, 897). Cheap: raise hedges into low boxes, give pools a coping lip
and recessed water, run the driveway to the curb. Art: a front door / porch kit.

**Good:** rooftop water towers and massing read nicely from the street (`mt-03-intersection.jpg`).

## Ground: sidewalks, curbs, crossings, markings

**G1. No curbs (rank 7).** The sidewalk is the same height as the road, separated by a red paint
line. Corners are square, not radiused: `audit/mt-03-intersection.jpg`, `mt-05-corner-west.jpg`,
`in-02-rain.jpg`. Medium: a 12–15 cm curb strip mesh along every block edge (instanced, from the
road network), with curb cuts at crossings. The paint can stay for no-parking.

**G2. Crossings.** Arterials have striped crosswalks, stop bars and mast-arm signals, and they look
good: `audit/dt-08-signals-crossing.jpg` (961, 825), `dt-07-arterial-long.jpg`. Minor junctions have
only a stop bar and a stop sign: `mt-03-intersection.jpg` (785, 850). That's real for small
junctions, but they also lack ladder crossings where people walk.

**G3. Ground texture.** Grass (park, yards) is a flat bright green with no texture or variation:
`audit/pk-01-trees.jpg`. Concrete and asphalt get away with it from above; at eye level the near
sidewalk is a blurry flat slab. Cheap: a detail texture blended in by distance from the camera.

## Street furniture

**F1. Lamps light nothing (rank 6).** At night, lamp heads are unlit and there are no pools of light
on the sidewalk. The street is lit evenly by blue ambient light: `audit/rs-02-street-night.jpg`
(1037, 1134), `cm-03-junction-night.jpg`, `wx-02-fog-night.jpg`. Cheap: an emissive lamp head and a
projected light-pool decal (the ground already takes glows), a few real point lights nearest the
camera in first person, and a halo sprite in fog or rain.

**F2. Furniture is blocks (rank 8).** Mailbox = blue box, benches = brown slabs with no back or
legs, trash cans = boxes: `audit/dt-04-street-south.jpg`, `rl-01-viaduct-street.jpg`. Lamp and signal
posts are thick square columns at 1–2 m (`mt-05-corner-west.jpg`, `in-01-industrial.jpg`). Art: a
street-furniture pack in Blender (bench, trash can, mailbox, hydrant, newspaper box, bus shelter, round
lamp post, bollard), in place of the instanced boxes in `render/streetProps.ts` and
`render/breakables.ts`.

**F3. Traffic lights are good.** Mast arms and heads read correctly at eye level
(`dt-08-signals-crossing.jpg`). Minor: the backs of the heads are plain boxes.

## Trees and props

**T1. Trees (rank 9).** One lollipop shape scaled. The crown is a faceted blob with a near-black
underside and a thick conical trunk: `audit/pk-01-trees.jpg` (796, 970). Cheap: light the crown
underside (hemisphere or ambient term) so it isn't black. Art: 3–4 tree species with a branching
silhouette and leaf cards.

**T2. Docks (rank 13).** Containers are plain colored boxes with no ribs, doors or corner castings:
`audit/dk-01-docks-containers.jpg` (1763, 1838). The waterfront road just ends at the water; there's
no quay wall, bollards, railing or fenders (`dk-02-waterfront-road.jpg`). Art: a container model
(ISO 20/40 ft, corrugated) and a quay-edge kit.

**T3. Elevated railway** from the street: the deck slab and portal frames read well
(`audit/rl-01-viaduct-street.jpg`, 650, 760). The underside is untextured. Not checked from the
platform: getting up there needs the station stairs.

## Peds and vehicles in the street

**P1. Scale is right.** Life-size peds (`pedScale: 1`) sit correctly against cars, signs and doors:
`audit/dt-09-ped-scale.jpg`, `rl-01-viaduct-street.jpg`. **P2.** Peds are box limbs and box heads
(rank 11). Fine at 10 m, crude at 2 m. Art, later.

**P3. Parked cars hold up.** The Blender cars look good at eye level (`car-02-suv-left.jpg`). Other
cars' glass is opaque mirror-dark, so nobody is ever seen driving them (only saddled riders are
drawn). That works from outside, so keep it opaque; see CAR-INTERIORS-PLAN.md.

## Streaming, LOD and fades

**L1. Top-down fades are still on in first person (rank 2).** `playerFade.update(..., !!own, ...)`
in `game.ts` runs whatever the view. Tree crowns, awnings and signs within 8–13 m above your head
get the screen-door stipple: `audit/pk-02-tree-stipple.jpg`. Under the railway the viaduct and the
station tower stipple across the whole view: `audit/rl-02-station-stipple.jpg` (647, 899).
`railFade` / `bridgeFade` (worldView) and `xray` (seeing yourself through buildings) rest on the same
top-down idea. Fix (cheap): pass `on && !firstPerson`, and switch the others off the same way in first
person; the fades exist so you can see yourself from above.

**L2. Spawn and interest radius are tuned for top-down (rank 4).** Peds and traffic spawn at
85–165 m (`RULES.spawnRadius`) and the server sends entities within 190 m (`interestRadius`). From
44 m up that's off screen. At eye level, looking down a 1.9 km arterial, cars and people appear out
of nothing 85 m ahead, and the far street is empty past 190 m (`dt-07-arterial-long.jpg`). Fix:
spawn behind the player's view direction or beyond a fog/occlusion line in first person (the server
knows facing). Raise the interest radius along the view cone, or draw far traffic as cheap
headlight/tail-light sprites.

**L3. Ground chunks and weather follow the chase-camera rect.** `ground.update(cam.viewRect())`
and the rain tile are sized around the top-down view (about ±40 m plus a 40 m margin). In practice
distant road markings held up in every shot (a preview texture fills in), so this is minor. Rain is
heavier in mid-distance than right around you (`in-02-rain.jpg`). Fix: in first person, build the
view rect from the eye's frustum.

**L4. Distance.** Buildings are drawn to the island's edge with no visible pop-in (frustum-culled
tiles, all resident). Clear-weather fog starts at 500 m, so there's no aerial perspective and the
skyline is as crisp as the foreground (`dt-07-arterial-long.jpg`). Cheap: in first person, a gentle
height-fog/haze from about 150 m, by zone (more over the docks).

## Lighting, weather

**W1. Night.** Lit windows look good and vary well (`rs-02-street-night.jpg`). Missing: lamp pools
(F1), lit storefronts (S2), headlight light on facades. The sky is flat black with no stars or glow
over the city. Cheap: a sky gradient and a sodium glow at the horizon.

**W2. Rain** works at eye level: streaks, gray sky, softened distance (`in-02-rain.jpg`). Correction: the ground
does get wet (`ground.setWet`). It soaks in over a minute or so, so a quick rain cheat doesn't show
it yet. Reflections would be the next step.

**W3. Fog** works at eye level and looks good (`wx-01-fog-day.jpg`). The fog formula clamps camera
height to 26 m (`FOG_MIN_H`), giving about 9 m near / 52 m far, which is right for fog. At night lit
windows punch through and lamps have no halos (`wx-02-fog-night.jpg`).

**W4. Sky.** One flat color by day, with no gradient, clouds or sun. From top-down it was never
seen. Cheap: a gradient dome. Later: a cloud layer tied to the weather.

## Camera and collision

**C1. The camera can end up inside things.** Teleporting (or spawning) next to parked vehicles or
containers can put your eye inside them. You get a black screen (backfaces culled, dark interior):
`audit/dt-06-inside-parked-van.jpg`, `dk-03-inside-container.jpg`. Teleport is dev-only, but cars
parking or pushing into you will do the same. Cheap: a near-plane push-out (pull the eye back out of
any vehicle/prop AABB it's inside), and draw your own vehicle's interior shell (see the car plan).

## Notes for the interiors work (not fixed here; handled in docs/INTERIOR-ART.md)

- From the street, a walk-in doorway shows the solid facade through the frame; the room behind isn't
  visible until you're inside. The door gap should open to the room or to darkness
  (`mt-06-walkin-door-close.jpg`).
- First person inside a room: `seatView` puts a ceiling on when `room` is given. Ceiling height and
  lights at eye level are worth a pass.

## Suggested order

All of it is done (see "Done since" above, ending at changelog 234), so there is no order left to
follow. This section is kept as the record of how the audit was ranked. Peds stay boxes by the user's
choice.
