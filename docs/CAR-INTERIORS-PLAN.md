# Car interiors and live dashboards: plan

> **Status (2026-12-06): shipped.** The interiors, live dashes, glass and cabin classes this plan
> describes are in the game: car interiors (#467), live dashboards (#468), truck, van and bus cabs
> (#469), signature interiors such as ambulance, ice cream truck and limo (#470), helms for bikes,
> boats and helicopters (#471), and window tint by pane (#479). The builders are `art/cabin*.py`;
> the client side is `src/client/render/dashFace.ts` and `dashDials.ts`. Sections 1 and 2 describe
> the state before this work, not today's. Left over: the dirt bike's gauges, real wheelhouses for
> the trawler and lobster boat, and a real tow truck model, tracked in docs/ARTIST-3.md and
> docs/PLAN.md. Check the code before assuming any phase 7 polish item (rain on glass, head lean,
> driver silhouettes in nearby cars) exists.

What the driver's-eye view looks like now, why, and how to give every vehicle a real cabin and a
working dash. Written 2026-12-04 from a first-person drive-round (screenshots `docs/audit/car-*.jpg`)
and a read of `art/car.py`, `art/kit.py`, `art/parts.py`, `art/materials.py`,
`src/client/render/models.ts`, `vehicleMesh.ts`, `seatView.ts`, `kenoFace.ts`, `gameTables.ts`,
`game/game.ts` and the Bayhaven vehicle packs.

## 1. What you see now

First person in a vehicle puts the eye at the vehicle's center (x, y), 1.3 m up, 0.12 m forward
(`game.ts`: `eye: own.vid ? 1.3 : 1.65`; `seatView.ts`: `EYE_FWD`), facing straight ahead. You can't
turn your head (yaw is forced to 0 unless seated at a table).

| Vehicle | What you see | Shot |
|---|---|---|
| SUV (1.8 m) | Over a flat white deck at waist height. No roof, pillars, glass, dash, wheel or seats. Looking up is open sky; looking back is the same deck. | `car-01-suv-ahead.jpg`, `car-02-suv-left.jpg`, `car-03-suv-up-no-roof.jpg`, `car-04-suv-behind.jpg`, `car-05-suv-down.jpg` |
| Sedan (1.45 m) | The dark hood and deck ahead with nothing around you; the eye is just under the roof line. | `car-06-sedan-ahead.jpg` |
| Police car | As the sedan; no MDT, cage or light bar from inside. | `car-07-police-ahead.jpg` |
| Sports (1.2 m) | The eye is **above the roof**: you sit on top of the car looking down the red hood. | `car-11-sports-eye-above-roof.jpg` |
| Bus (3.2 m) | The eye is **inside the body**, below the window line: a pale blue band and the wheels underneath. | `car-08-bus-eye-inside-body.jpg` |
| Semi (3.2 m) | The eye is **in the chassis**: you look out between the front wheels at the back of the grille. | `car-10-semi-eye-in-chassis.jpg` |
| Street bike | Best of the lot: the rider is drawn (saddles), so you see your own sleeves either side and a black slab of a dash. | `car-09-streetbike.jpg` |

Why:
- **No interior geometry exists.** `car.py` builds a lower-body loft whose top runs the full length
  (the "deck"), and a greenhouse loft sitting on it (open-ended, outward faces only). Open cars get a
  `cuts` cockpit box with an `interior` material, and some `extras.seats`; closed cars get nothing
  inside.
- **Everything is single-sided.** `vehicleMesh.ts` draws bodies with `bodyMat` / `shinyMat`
  (`MeshStandardMaterial`, front faces only). From inside, the roof, pillars and glass are all
  back faces, so they're culled.
- **Glass is opaque.** The `glass` material has role `shiny` (metalness 0.9, roughness 0.08): a dark
  mirror. That's right from outside (no empty cabins on show), but it means a transparent windshield
  needs a different material for your own car.
- **One eye height for everything.** 1.3 m suits a sedan's roof, not a sports car, a bus or a semi.
- **No look-round.** `seatView.apply` gets `{0,0}` look in a vehicle.

## 2. Target

At the driver's eye you should see: the dash top and cluster with live needles, a steering wheel
that turns, A-pillars and the roof edge framing the windshield, a rear-view mirror, door cards and
seats when you turn your head, tinted glass you see through, and your own hood ahead. Passengers
see the same cabin from their seat. Other cars stay as they are from outside (dark glass), with an
optional silhouette of the driver up close.

## 3. Model structure (Blender)

**Interior shells per cabin class, not per vehicle.** There are 54 vehicle ids but about a dozen
cabin layouts. Build one interior per class, sized to the vehicle at build time from its spec (the
same way `car.py` sizes bodies from `specs/game.json`).

| Cabin class | Vehicles (Bayhaven) | Notes |
|---|---|---|
| `economy` | compact, hatchback, minivan | narrow dash, small cluster, cloth seats |
| `saloon` | sedan, wagon, coupe, taxi, police, federal, limo (front) | wide dash; taxi adds meter + partition; police adds MDT laptop + cage |
| `sport` | sports, roadster, supercar | low seat, hooded twin-dial cluster, bucket seats, high sill |
| `classic` | muscle, lowrider | flat chrome dash, bench seat, big thin wheel |
| `utility` | suv, pickup, jeep, monster | tall dash, upright seats |
| `van` | van, swiftbox_van, icecream, ambulance (cab) | upright, flat floor behind (load/serving/medical) |
| `truck` | boxtruck, swiftbox_truck, garbage, towtruck, wrecker, semi, semi_cab, yardtractor, firetruck | high cab, big flat wheel, air-gauge cluster |
| `bus` | bus, metro | driver's pod, fare box, rows of seats behind |
| `military` | humvee(_gun), mrap(_gun), army_truck, tank | painted metal, switch panels, vision blocks |
| `moto` | streetbike, dirtbike, chopper, police_bike | bars, clocks, tank top; rider already drawn |
| `heli` | heli_police, heli_news, heli_civil, gunship | instrument panel, cyclic, bubble glass |
| `boat` | skiff, speedboat, cruiser | console, wheel, throttle |

How it's built:
- **A new builder, `art/cabin.py`** (verbs), with class data in **`art/specs/cabins.json`**
  (nouns): dash profile (a lathe/loft section swept across the width), cluster position and dial
  list, wheel size/rake, seat shape (bucket/bench/upright), door-card style, extra props
  (partition, MDT, fare box, cage). Shares `kit.py` lofts and `parts.py`.
- **Fit to the body.** `car.py` already knows the cabin stations (`cabin.x`: cowl, A-pillar top,
  C-pillar top, rear) and the belt line (`zt`). `cabin.py` takes those to place the dash at the
  cowl, front seats behind the A-pillar, rear seats at the C-pillar, and keep everything inside
  the body's width (`w(xf)`).
- **Cut the deck for closed cars.** Extend `Car.cuts()` with a cabin well: a cutter box from the
  cowl to the rear seat back, inside the sills, down to floor height. It works like the open-car
  cockpit cut that exists today. From above the greenhouse covers it, so the top-down look doesn't
  change.
- **Inner skin for the greenhouse.** Give the greenhouse's paint faces (pillars, roof) a
  `SOLIDIFY` (as the open-car windshield does) or a second, inward-facing loft with a headliner
  material, so pillars and the roof are solid from inside.
- **Export.** The interior is a child node `<id>_interior` under each vehicle (as `_trailer` is a
  sibling node today), or nodes per class `cabin_<class>` placed by the client. Prefer per vehicle,
  since the build already sizes per vehicle and Draco keeps it small. Animated parts use the
  existing `anim` property with their pivot at the origin: `steer` (the wheel), and optionally
  `needle_speed` / `needle_rpm` if needles are geometry.
- **New material roles** in `materials.py` (the contract with the client): `dash_screen` (the
  cluster face, live texture), `head_unit` (radio screen), `mdt_screen`, `headliner`, `seat`
  (already there), `glass_in` (see 4). `models.ts` already passes role and name through.
- **Review sheets.** Add a `cockpit` view to `review.py` (camera at the eye point, 70° FOV) so each
  class can be checked in Blender before export.

## 4. Glass and transparency

- **Others' cars: keep the dark mirror glass.** Occupants aren't drawn (only saddle riders), so
  see-through glass would show empty cabins. It reads correctly from outside today.
- **Your own car in first person: swap glass.** When `seatView.inside` and you're in a vehicle,
  switch that vehicle's `cab.shiny` mesh to a transparent, double-sided glass material (tint 15–25%,
  low alpha, env reflection kept via `envMapIntensity`, `depthWrite: false`), and draw it after the
  interior. Do the same for the dented variants (`vehicleDamage.ts` makes its own).
- **Separate chrome from glass.** Chrome trim, mirrors and lamp bezels share the `shiny` role, so
  they'd go transparent too. Give glass its own role (`glass`) in `materials.py`. In `fromModel` it
  joins `shiny` for others and becomes its own mesh for yours.
- **Interior shown only for yours (to start).** Build `<id>_interior` meshes only for the vehicle
  you're in (and the one you're entering), so there's no cost to traffic.
- **Rain on glass** (later): a screen-space droplet layer and wiper sweep on the windshield when
  `wet` and you're inside.

## 5. Live dash (like the keno screen)

The pattern exists already: `gameTables.ts` finds parts with role `keno_screen`, gives them
front-facing UVs (`frontUv`), and maps a `CanvasTexture` from `kenoFace.ts` that redraws when the
state changes. Do the same for the cluster:

- **`render/dashFace.ts`**: one canvas (512×192) for the vehicle you're in, redrawn at ~15 Hz while
  you're inside, idle otherwise. It's emissive at night (`emissiveMap`), like the keno and jukebox.
- **What it shows, from state the client already has:**
  - Speed: `predict.body` velocity (`vx`, `vy`) in mph or km/h (a settings preference).
  - Revs: derived from speed and `spec.maxSpeed` through a fake transmission, with an idle wobble.
    Purely cosmetic.
  - Damage: `you.vhp` drives an engine-temperature needle and a warning light.
  - Headlight and brake tell-tales: from the state `carLights.ts` already uses (there are no
    turn signals in the sim yet).
  - Head unit: the radio station name (`radio`).
  - Fuel: **there's no fuel in the sim** (nothing in `src/shared` or `src/server`). Either draw a
    fixed needle or leave the gauge off until fuel is a decided feature. Don't invent the system
    for a gauge.
- **Layout is data (nouns and verbs).** The dash kinds already exist (`VehicleSpec.dash`:
  economy, standard, sport, hyper, luxury, classic, utility, cab, vendor, transit, fleet, trucker,
  mdt, rescue, military, moto, marine, avionics; `universes/bayhaven/dashes.ts`). Give each a
  `DashSpec` in the pack: a list of dials and lamps (`{ kind: 'speed', max: 140, at: [x, y, r] }`,
  `{ kind: 'revs', redline: 6.5 }`, `{ kind: 'lamp', of: 'lights' }`) and a face style (colors,
  font). The engine draws from that list and never names a dash kind. Redrock's wagons have no
  dash, which is already handled (no `dash` = phone in hand).
- **Needles**: draw them in the canvas (cheapest, one texture). Geometry needles (anim parts) only
  if the canvas looks flat up close.
- **Steering wheel**: rotate the `steer` anim part by the steering input × lock (about ±450° for
  cars, less for sports cars, more for trucks and the bus). `worldView` already animates turret and
  rotor parts the same way.
- **Extras per kind**: the MDT (`mdt_screen`) shows the wanted list or the dispatch call; the taxi
  meter shows the fare when a fare is aboard; the bus has a fare box and stop sign. Each is a role +
  a painter, added one at a time.
- **The phone** already sits landscape on the dash in the HUD (`hud/phone.ts`). Later it could live
  in a 3D cradle on the dash; not needed for this plan.

## 6. Where the camera goes

- **Add an eye point to the spec**: `VehicleSpec.eye?: { x: number; y: number; z: number }` in
  meters from the vehicle's center (x + forward, y + to the driver's right, matching `saddles`), and
  optionally `seats?: { x, y, z }[]` for passenger eyes. Without one, derive it: from the model's
  cabin stations (the driver's seat sits just behind the A-pillar base, y = -0.25 × width for
  left-hand drive, z = seat cushion + 0.75 m sitting eye).
- **Typical eye heights**: sports/supercar 1.0–1.05 m, sedan/compact 1.15 m, SUV/pickup 1.45 m,
  van 1.6 m, bus 2.3 m, semi/boxtruck/fire 2.4 m, bike: saddle z + 0.8 m (from `saddles`).
- **`game.ts`** passes `eye` and the lateral offset through to `SeatView`. `SeatSpot` needs a
  side offset (today it only goes forward along `angle`).
- **Look round in a vehicle.** Let the mouse (pointer lock) or right stick turn your head in a
  vehicle too, clamped (about ±110° yaw, -35°/+45° pitch), easing back to ahead when you let go.
  Use `fpYaw`/`fpPitch` the way walking does, relative to the car's heading.
- **Head motion.** A little lean into corners and a nod on braking, from `predict` acceleration
  (lateral g × 2 cm). It sells speed cheaply.
- **Near plane**: 0.05 m is fine inside a cabin.
- **The new chase view** (changelog 151) is separate and unchanged; first person in a vehicle
  should still be reachable from it with `\`.

## 7. Passengers and other cars

- **Passenger view**: the client needs to know which seat you're in. `you` carries `vid`/`vt` but no
  seat index today, so add one (protocol change, bump `PROTOCOL_VERSION`). The eye moves to that seat's eye point. Same cabin, same
  glass swap, no steering.
- **Bus / metro passengers**: rows of seats are part of the `bus` cabin; a passenger's eye sits at a
  row seat. The other passengers aren't drawn (same rule as now).
- **Other cars up close** (first person only): keep the dark glass. If it looks too empty at 2–5 m,
  draw a simple seated driver silhouette (a low-poly head and shoulders) in occupied vehicles near
  you. That needs the snapshot to flag occupied vehicles (a bit, if it isn't there already).
- **Your own exterior**: keep drawing your car's body in first person (hood, mirrors through the
  side glass). The interior goes in the same root group, so it moves, dents and breaks with it.
  Wrecked: interior goes dark like the body.

## 8. Rear-view and side mirrors

- **Rear-view mirror**: a small render target (256×80) from a camera at the eye looking back, only
  in first person in a vehicle, drawn every other frame, mapped onto the mirror glass (`mirror`
  role). One extra cheap render.
- **Side mirrors**: two more targets, or reuse the rear-view render cropped. Phase it in after the
  rest, behind a quality setting.

## 9. Phased order of work

1. **Camera first (cheap, fixes the worst shots).** `VehicleSpec.eye` with derived defaults; side
   offset in `SeatSpot`; head look in vehicles; push the eye out of geometry. Fixes the sports car
   (on the roof), the bus and the semi (inside the body) before any art.
2. **Glass + inner skin.** Split the `glass` role from chrome; transparent double-sided glass for
   your own car in first person; solidify/inner skin on the greenhouse so pillars and the roof show
   from inside; cut the cabin well out of the deck.
3. **First cabin, end to end: `saloon`.** `cabin.py` + `cabins.json` for one class: dash, cluster
   face (`dash_screen`), wheel (`steer`), front and rear seats, door cards, headliner, rear-view
   mirror shape. Export `<id>_interior` for sedan, taxi, police. Client: load it, show it only for
   your own vehicle, `dashFace.ts` with speed and revs, wheel turning. Review in Blender
   (`review.py --views cockpit`) and in game.
4. **Live dash data.** The `DashSpec` pack field and generic painter; tell-tales; head unit radio
   name; MDT screen; taxi meter.
5. **Roll out cabin classes** in order of how often you're in them: economy, utility, sport, van,
   classic, truck, bus, moto (clocks and bars), heli, military, boat.
6. **Passengers.** Seat index in `you`, passenger eye points, bus rows.
7. **Polish.** Rear-view mirror render target, side mirrors (quality setting), rain and wipers,
   head lean, driver silhouettes in nearby cars.

## 10. Risks and checks

- **Top-down must not change.** The cabin well and inner skin sit under the opaque greenhouse, so
  from 44 m nothing changes. Check with `review.py` top views and an in-game top-down shot after
  step 2.
- **Draw cost.** Interiors only for your own vehicle, so one extra mesh and one canvas texture.
- **Box-model fallback.** Vehicles without a Blender model (`buildParts` from pack parts) get no
  interior. Keep the eye-point fix (step 1) so they're at least framed right.
- **Dents.** `vehicleDamage.ts` swaps body/shiny materials when damaged. The glass swap in step 2
  has to apply to the dented material too.
- **Universes.** Redrock (wagons, horses) uses saddles and has no dash. The eye-point and look-round
  changes must keep working there; cabin classes are Bayhaven's packs.
