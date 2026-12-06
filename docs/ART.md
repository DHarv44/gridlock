# GRIDLOCK art style guide

How the game looks, how art is made, and how new art is reviewed. The artist owns this page;
everyone who adds a model, material, color or light follows it. Section 1 describes the look as it
is today (facts checked against the code); the rest says what new art must do.

## 1. The look today

- **One renderer** (render/scene.ts `Stage`): three.js, Lambert and Standard materials, ACES
  Filmic tone mapping, sRGB output, PCF soft shadows from one sun (2048 map, frustum fitted to the
  view), a hemisphere light for fill, and a RoomEnvironment reflection map for car paint, glass and
  chrome. No post-processing.
- **City buildings are procedural**, not Blender models: instanced boxes drawn by
  render/buildingMaterial.ts, whose shader paints the window grid, frames, floor bands, storefronts
  and roofs, and lights the windows at night (`uNight`). Wall and roof colors come from each
  district in the universe's zones (Bayhaven: src/universes/bayhaven/zones.ts). Kits add the
  details: facadeExtras, fireEscapes, industrialKit, storefronts, canopies. Anything with walls and
  a roof is generated this way, including the country's farms, prison, auction, packing plant,
  Children's Home and salvage shack (#475, render/rural/); Blender models are for props. The older
  rural building models stay behind the `?ruralModels` flag and are not deleted.
- **Everything else that has a real shape is built in Blender by script**: vehicles, weapons,
  animals and horses, trees, street furniture, park and zoo pieces, the ranch and glue works,
  furniture (section 6). People are plain boxes drawn by the client (render/pedDress.ts), by the
  user's choice: shaped body forms were tried and rolled back.
- **Detail comes from geometry and flat material colors.** Models carry no UVs or texture maps
  (build.py exports with `export_texcoords=False`). Text and pictures (signs, felt, screens,
  graffiti, dials) are canvas textures drawn by the client.
- **Matte world, glossy vehicles.** Props, trees, peds and buildings are Lambert (no specular).
  Vehicles are Standard, and in game their look comes from the material's *role*, not its
  authored roughness (section 4).
- **Measured triangle counts** (glb accessors, December 2026): cars 4.0–6.8k, bus 9.7k, bikes
  2.1–2.6k, helicopters 2.3–2.8k; weapons 0.3–1.5k; horses 6.6–8.9k; zoo animals 3.2–7.4k (zebra
  5.9k); trees 450–800; street props 138–168 (lamp 146, bin 138, hydrant 168); furniture 56–4.2k (dartboard 4.2k); whole grounds
  buildings 0.8–6k (glue works 6k, horse barn 5.9k); a full ped is a few hundred, all boxes;
  Redrock wagons with their team 13.5k.

## 2. Cameras and readability

Art is seen three ways. It must work in all three, and the top-down view comes first.

| View | Camera | What reads |
|---|---|---|
| Top-down (default) | straight down, 44 m up driving, up to 115 m; 50° lens | roofs, silhouettes, color blocks; about 4 cm per pixel at 1080p from 44 m, 10 cm from 115 m |
| Chase | behind and above you, among the buildings (render/seatView.ts) | sides, three-quarter views, ground clutter |
| First person / seated | at your eyes (render/eyeLevel.ts switches signs, cutaways, sky) | everything within about 10 m: doors, handles, faces, dashboards |

- **Top-down reads shape and value, not detail.** Anything under about 10 cm is invisible from
  above. A vehicle's roof, a person's head and shoulders, an animal's back and a building's roof
  are what players see most: give them their own shapes and colors.
- **Silhouettes first.** Each kind needs an outline you can name from above at 44 m: a pickup's
  bed, a bus's length, a lion's mane, a pine's point. Two things that play differently must not look
  alike from above.
- **Value contrast with the ground.** Actors (vehicles, people, animals) must separate from asphalt
  and sidewalk (mid grays, sRGB about 0.5–0.65). Very dark or ground-gray paint is fine on a few
  cars; never on anything the player must spot (pickups, objectives, police).
- **Eye level gets the close detail**: door frames, trims, panel lines, faces. Keep it in geometry
  you can afford (section 5), and don't let it make the top-down view noisy.
- **Scale.** Units are meters; Bayhaven people are life size (`pedScale` 1), Redrock's 1.1. Use the
  pack's sizes (scripts/model-specs.ts writes art/specs/game.json); never eyeball a size.

## 3. Color in a linear-light pipeline

The renderer lights in linear space and converts to sRGB only at the end. Palette values are
written as sRGB (hex, or 0–1 in art/materials.py) and **must be converted to linear before they
reach the GPU**. An sRGB value used as linear comes out too light and washes out; the reverse
comes out muddy and dark.

- **Blender:** materials.py `PALETTE` holds sRGB triples; `lin()` converts them (power 2.2) into
  the Principled BSDF and the glb. Add colors as sRGB through `get()`, never straight into a node.
- **Client:** `new THREE.Color('#hex')` and `color.set('#hex')` convert sRGB for you.
  `new THREE.Color(r, g, b)`, `setRGB(r, g, b)` without `THREE.SRGBColorSpace`, vertex-color arrays
  and `vec3` literals in shaders are taken as **linear**. Convert first, or pass the color space.
- **Canvas textures** (signs, faces, felt) set `texture.colorSpace = THREE.SRGBColorSpace`.
- **Reading a model color back as hex** for an instanced batch: `getHexString(THREE.SRGBColorSpace)`
  (industrialKit.ts, containerModels.ts do this).
- **Ranges.** Large surfaces stay between about sRGB 0.12 and 0.85 per channel: the sun at full
  strength plus ACES clips brighter whites, and darker blacks lose their form in shade. Small
  accents (lamps, signs, tire rubber, eyes) may go past either end.
- **Palettes are universe content.** Vehicle paints, horse coats and the civil, bright and dull
  sets are in the universe's palette.ts; district walls, roofs and ground in its zones.ts. An engine
  file never names a color a universe owns.
- **Bayhaven's palette** is a warm, sunlit coastal city: weathered brick and render downtown and in
  midtown, pastel stucco in the barrio, pale siding in the suburbs, gray-green steel at the docks
  and in industry. Saturated color belongs to signs, cars, awnings and neon, not to walls. Redrock
  is sun-bleached timber, adobe and red earth; old-era buildings use the `OLD_ERA` facade.

## 4. Materials

Each Blender material has a name and a role (art/materials.py). The name is the contract with
the client (weapons and props are matched by name); the role says how it is drawn.

| Role | Drawn as |
|---|---|
| `paint` | a vehicle's body color, tinted per car from the palette |
| `fixed` | its own color, baked to vertex colors |
| `shiny` | chrome, and glass (metal 0.9, roughness 0.08, environment reflections). Vehicle glass is drawn as its own see-through, tinted mesh by pane (windshield clear with a sun strip, front sides light, rear and privacy glass darker on SUVs, vans and limos; render/glassTint.ts, #479), the same whoever is inside |
| `head`, `tail`, `siren_*`, `lamp`, `neon`, `sign` | lit at night or when on |
| `leaf`, `bark`, `water`, `glass`, `felt`, `screen`, ... | special handling in a named render file |

- **In game, vehicles' paint and fixed parts share one material** (vehicleMesh.ts: metal 0.35,
  roughness 0.38). The roughness written in materials.py shows only in Blender renders. The one
  exception is rubber: wheelSpin.ts makes the darkest wheel colors matte and non-metallic.
- **Animals and anything with `material: 'flesh'`** use a matte Lambert hide. The environment
  reflection washed a gray elephant out to white.
- **Matte by default.** Tires, hides, fur, fabric, wood, concrete, brick, plastic and paper are
  matte. Gloss is for car paint, glass, chrome and wet surfaces.
- **No shiny material on a low-sided lathe.** A 16-sided wheel, pipe or barrel in a mirror-like
  material flashes in bands as it turns or as the camera moves (that is why tires went matte). Use
  a matte role, or enough sides that the bands don't show (24 or more for anything seen up close).
- **Emissive is for real light sources only**: lamps, signs, screens, windows at night, sirens.
  Never use it to brighten a dull surface; fix the color instead.
- **New names in American English** (`gray`, `color`). Existing names are a contract and stay as
  they are (`tyre`, `blanket_grey`).
- **Each universe or place gets its own materials.** Don't borrow another place's: recoloring the
  zoo must never recolor the ranch. Prefix names by place (`zoo_`, `pk_`, `mk_`, `st_`).

## 5. Polygon and draw-call budgets

The game is bound by CPU and draw calls, not by pixels (perf review, December 2026). Triangles
matter most for things drawn hundreds of times; **parts and materials matter for everything**,
because every role on a model is its own draw group, and every part of an instanced prop is its own
InstancedMesh in each 160 m tile.

| Kind | Budget (triangles) | Notes |
|---|---|---|
| Car, van, pickup, SUV | 6k | today 4.0–6.8k; police and specials may reach 7k |
| Bus, fire truck, rig, monster truck | 10k | |
| Motorcycle | 3k | |
| Helicopter, boat | 3.5k | |
| Horse (legs, tack) | 7.5k | today up to 8.9k |
| Zoo animal | 4.5k; elephant, giraffe, rhino 6.5k; small (penguin, gull) 1.5k | zebra 5.9k is over |
| Person (all boxes) | 1.5k | a few hundred today |
| Weapon | 1.5k | seen close in first person |
| Tree species | 900 | instanced in thousands |
| Street prop (lamp, bin, hydrant) | 600 | lamp 146, bin 138, hydrant 168 |
| Furniture | 1.5k; a hero piece seen close 2.5k | |
| Grounds building (barn, gate, works) | 6k per piece | roof and loft as pieces of their own, for cutaways (horse_barn) |
| Shipping container, dumpster, crate | 600 | |

- Keep instanced props to **three materials or fewer**. Merge colors that are drawn the same.
- Build curved shapes with as few sides as the view needs: 8–12 for things only seen from above,
  16 for wheels, 24 or more only for close hero shapes.
- Print the count: build.py prints triangles per model. Put new numbers in the READY FOR TEST.

## 6. How art is built

Everything is built by script, never by hand, so it can always be rebuilt (art/README.md).

- **Data:** sizes from the packs in art/specs/game.json (`npx tsx scripts/model-specs.ts`); looks in
  art/specs/*.json (vehicles, weapons, animals, cabins, horses); Redrock in art/specs/redrock/.
- **Builders:** one module per kind (car.py, truck.py, animals.py, trees.py, street.py, park.py,
  ...) on shared helpers: kit.py (lofts, lathes, prisms, joins, auto-smooth at 40°), parts.py
  (wheels, decals, light bars, lettering), materials.py (named materials).
- **Sets:** build.py `--set <set>` builds one glb (vehicles, weapons, furniture, street, trees,
  docks, park, animals, industrial, people, harbour, fishing, swifty); `--only a,b` rebuilds
  models; `--universe redrock` builds another universe's specs into src/universes/redrock/models/.
- **Export:** `--export` writes Draco-compressed glbs (level 7, 14-bit positions, 10-bit normals)
  with custom properties (`model`, `anim`, `pivot`, `hubs`, `eye`, `steer_axis`). Each model is an
  empty named after its game id with a static body and moving parts whose origins are their
  pivots (wheels, rotors, turret, legs, a cab's interior).
- **Commands:** live, workbench `blender_run <repo>/art/build.py -- --set trees --export`;
  headless, `npm run blender -- -b --factory-startup -P art/build.py -- --set trees --export`.
- **Review sheets:** `blender_run art/review.py -- --models a,b --views front34,rear34,side,top`
  writes art/out/sheet_<name>.png (gitignored). They use the Workbench engine, so they show shape
  and color, not the game's light. Always check the final look in the game too.
- **New sets** are added to build.py (`GRID`, `COLS`, the row in `assemble`) and loaded in
  render/models.ts.

## 7. Signage, decals and fonts

- **Signs are canvas textures** drawn by the client (storefronts.ts, nameAtlas.ts, stairSigns.ts,
  gasStations.ts). From above a sign lies flat and reads north-up; at eye level the upright fascia
  and blade signs show instead (eyeLevel.ts).
- **Fonts are system fonts with fallbacks** and nothing is downloaded: Bahnschrift, then Segoe UI,
  then sans-serif for modern lettering; Rockwell, then Georgia, then serif for painted boards and
  the old era. A face that might be missing always has a fallback that keeps the layout.
- **Lettering:** bold weights (700–900), short words, high contrast with the board, letters
  about two thirds of the board's height (storefronts.ts: 62 px on 96). A sign must read from 44 m
  above.
- **Decals** (road markings, oil, graffiti, lot paint, lamp pools) are painted into the chunked
  ground canvas or drawn as planes just above the surface. Gang graffiti uses the faction's color
  and symbol (gangSymbols.ts).
- **No real brands, logos or trade dress.** Every name, logo and livery is made up for the
  universe.
- **All sign text is American English**, whether drawn on a canvas or modeled into a glb (raised
  letters from parts.text, livery lettering in specs/vehicles.json): RESTROOMS, WOMEN and MEN,
  not TOILETS, LADIES and GENTS; SCALE HOUSE, not WEIGHBRIDGE; PARKING, not CAR PARK; TIRES,
  CENTER, THEATER. A model's id may stay British (`skip`, `weighbridge`); its words may not.

## 8. Lighting by time of day

Stage.setTime runs every frame from the game clock. Weather (applyWeather) dims the sun under
cloud and closes the fog in.

- **Day:** a warm white sun (`#fff2dc`) at up to 3.0 against a cool sky fill (`#cfe0ff`), so lit
  faces stand against shaded ones. Exposure 1.05. Environment reflections at their strongest.
- **Golden hours and dusk:** a low sun runs warm (to `#ff9a5a`) through morning and evening; night
  falls fast between about 17:30 and 18:30 (night 0 → 0.39 at 18:00 → 0.97 by 18:30).
- **Night:** moonlight (`#7f9cff`), a blue-gray sky, exposure up to 1.30. Light comes from things
  in the world: lit windows, lamp heads and their pools on the ground, shop signs, headlights and
  tail lights, neon, sirens. At eye level a few real lights do the work near you: 4 lamp lights,
  3 headlight spotlights, a room fill, and 4 flash lights for explosions and muzzle flashes. Their
  count is fixed so nothing recompiles; never add a light per object.
- **New art must hold up at all three**: check day, 18:00 and 23:00 (`window.__forceTime = 1080`).
  Something with a light source shows it lit at night; something dark by day must not vanish at
  night against the ground.

## 9. What "AAA but readable" means here

- **Readable wins.** Every object is recognizable from the top-down camera at a glance: its
  kind, whether it's a threat, whether you can use it. Detail is added only where it doesn't blur
  that.
- **Real construction.** Things look built: panel gaps, frames round doors and windows, bolts where
  parts meet, thickness on every sheet. No floating parts, no gaps at joins, no paper-thin walls
  seen edge-on.
- **Believable wear, not grime.** Muted, weathered colors and a few clear signs of use (rust at a
  container's seams, soot over a chimney). Clean shapes; no noise for its own sake.
- **One consistent hand.** The same bevel sizes, segment counts and color ranges across a set, so a
  new prop sits next to an old one without standing out.
- **Original.** The game's feel follows GTA2's top-down play, but its art copies no named game's
  look, models or liveries.

## 10. Review checklist (QA/QC and the artist)

1. Built by script from specs; rebuilds with build.py and exports without errors.
2. Triangle count within section 5; three materials or fewer on an instanced prop.
3. Sizes come from the pack (game.json), and the model sits on the ground at the right scale.
4. Colors are sRGB in materials.py or hex in the client, and converted to linear (section 3); no
   washed-out or muddy surfaces.
5. Matte unless it is paint, glass, chrome or wet; no shiny low-sided lathes; emissive only on
   real lights.
6. Reads from top-down at 44 m (silhouette, color against the ground), from chase, and in first
   person within 10 m.
7. Looks right at day, dusk and night, and under rain and fog.
8. Materials belong to this place or universe; nothing borrowed that another place could recolor.
9. Lettering is bold, short and readable from above, in American English; fonts have fallbacks;
   no real brands.
10. Before and after images (Blender sheet and in-game shot) and how to find it in the game are in
    the READY FOR TEST report.
