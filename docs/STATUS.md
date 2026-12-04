# Status

## Working (verified)
- Lobby: create room (4-letter code), join by code / invite link `/#CODE`, open-room list. Max 6 per room
  (`RULES.maxPlayers`). Rooms persist property ownership + player cash/garage by name in `data/room-CODE.json`.
- City: ~2 km island, 11 zone types over 25 named districts, river with bridges, ~2,600 buildings, docks
  containers, military base compound, parks, suburbs with driveways, parking lots, curb parking.
- Server sim at 30 Hz, ~2 ms/tick with 6 players (smoke test). Snapshots 15 Hz with interest radius,
  permessage-deflate on the socket.
- Client prediction for walking and driving with reconciliation; interpolation for everything else.
- 33 vehicles (cars, bikes, trucks, bus, emergency, army jeep/truck, tank, 4 helicopters), 21 hand weapons
  + 3 vehicle weapons. NPCs carry archetype-appropriate weapons and cash and drop them.
- AI: sidewalk pedestrians, lane-following traffic with lights, gangs that fight rivals, dealers,
  police patrols, 5-star wanted escalation (cops → SWAT/heli → feds → army, tanks, gunship),
  ambulances that revive bodies, fire trucks that put out fires.
- Economy: gun shops, armor, hospital heals, car dealers (garage), Paint & Body (respray: paint, dents, clears
  wanted), mechanics (engine and parts), chop shop,
  homes (respawn + garage) and businesses (hourly income).

- Detail pass (2026-11-22): podium/setback towers and split-height blocks, parapets, rooftop gear
  (stairwells, AC units, vents, water tanks, solar, skylights, helipads, antennas), gable-roof houses with
  chimneys, backyards with pools/patios/hedges, awnings, facades (now textured: see "Facades from textures" below;
  storefronts, lit windows at night). Cars use extruded side profiles with bevels, reflective paint/glass,
  mirrors, plates, rims. Street lamps with arms, live traffic signals (shared timing with the AI), hydrants,
  trash cans, mailboxes, bus shelters, benches, fountains. Animated water, bridge decks with railings and piers.
  Peds with hair, hands, shoes, belts. ~125 fps / ~100 draw calls at max zoom on the dev machine.

- Performance pass (2026-11-22): instanced city split into 160 m tiles so camera + shadow pass cull
  (street zoom ~1.05M → ~32k triangles, 83 → 48 draw calls); shadow frustum fitted to the view;
  ground chunks built within a 3 ms/frame budget; HUD writes only on change, radar at half rate;
  Esc → Graphics High/Medium/Low (saved) with automatic step-down when the median frame > 24 ms;
  delta snapshots (protocol v2: unchanged entities sent as ids, full refresh every 2 s): ~6 KB → ~2.4 KB
  raw, ~1.1 KB deflated (≈17 KB/s per player). Server steady state ~1.6 ms/tick with 6 players.
- Live: https://gridlock-production-8d9b4188.up.railway.app/ (Railway, deploys from GitHub `main`).

- Jobs (2026-11-22): gang payphones (shared/world/gangSpots.ts), six job kinds (server/game/missions:
  hit, torch, steal, courier, frenzy, meet; hits, pickups and meetings can be set indoors or up in a
  apartment or office, missions/indoors.ts) with content in packs/missions.ts, gang respect (saved per player,
  drives gang hostility), kill-frenzy crates, room modes (free / frag race / money race) in
  server/rounds.ts. `npx tsx scripts/missions.ts` runs every job kind headlessly.
- Controls (2026-11-23): gamepad via the browser Gamepad API (client/game/gamepad.ts): analog stick
  movement/steer, progressive triggers, right-stick aim, rebindable buttons, pad-driven menus
  (Pane.nav). Controls editor has Keyboard / Mouse (2 slots per action) and Controller tabs.
- Semi trailer: articulated (shared/sim/physics stepTrailer, server/systems/trailers.ts), angle at
  vehicle entity index 11 (0 for vehicles without a trailer).
- Characters (2026-11-23): stored in the browser (client/lobby/characterStore.ts, local storage
  `gridlock.characters.v1`), sent in `hello`, cleaned by server/characters.ts sanitizeCharacter,
  progress returned in `save` messages (every 4 s, on purchases, on leave). One game at a time per
  character id. `?play=Name` still joins as an unsaved guest. `npx tsx scripts/characters.ts`.
- Traffic signals (2026-11-23): AI obeys red and stops on amber when it comfortably can (driving.ts
  mustStop); stop lines aren't dropped while the light says stop, and distances are measured along
  the heading. `npx tsx scripts/signals.ts` measures stop-line crossings by light state (0.3% on red,
  was ~50%).
- Map (M) with waypoints and road routes; radio (R) with stations from packs/radio.ts.
- Models (2026-11-23): all 43 vehicles (incl. the semi's trailer) and 21 weapons are built in Blender
  by art/build.py from art/specs/*.json (sizes from the packs via `npx tsx scripts/model-specs.ts`),
  reviewed as contact sheets (art/review.py), exported Draco-compressed to src/client/models/*.glb
  (~1.1 MB). render/models.ts loads them at startup; vehicleMesh/weaponMesh build from them (the
  packs' box models stay as a fallback). See art/README.md for the commands.
- Hold-ups (2026-11-23): see docs/PLAN.md "Shop robberies". Aim is now sent to the server
  (BTN.aim) and clerks raise their hands (PF.hands); protocol 12. `npx tsx scripts/robbery.ts`.
- Indoor chases (2026-11-23): AI on foot reaches people inside walk-in places through the door gap
  (and follows them out), and up to tower/apartment floors by the elevator; pursuing drivers park at the
  door and their crew goes in. Distances to someone on another floor are measured through the
  building. server/game/ai/doors.ts; `npx tsx scripts/indoors.ts`.
- Stairwells (2026-11-26): towers and apartment blocks have a walled stairwell on every floor; walk
  up or down the flights a floor at a time (top floor: out of the roof door onto the roof, where
  there is one; else into a helicopter up there).
  Apartment blocks lost their stairs menu (walked now); towers keep the elevator. Inside a
  stairwell everything else is grayed out. docs/INTERIORS.md; `npx tsx scripts/floors.ts`.
- Sirens (2026-11-23): civilian traffic pulls over for any siren coming up behind or head-on in
  its road (player or AI driving it): eases to the curb, stops, and moves off a few seconds after
  it's gone (ai/driving.ts sirenApproaching, cruise). AI emergency drivers pass yielding traffic on
  the left when it's clear. `npx tsx scripts/sirens.ts`.
- Voiced calls (2026-11-23): docs/STORY.md (Bayhaven, the three crews, Harlan Price) and its cast in
  packs/calls.ts; 61 lines voiced with Chatterbox (one reference voice per person, made from Kokoro
  by the workbench `voice_ref` tool, rendered three takes a line and checked back with faster-whisper:
  `npx tsx scripts/voice-calls.ts`) to src/client/voice/*.ogg (~1 MB, loaded per call). Server picks
  who speaks (missions/talk.ts; `met` saved with the character), the client plays them as comic
  bubbles beside you (hud/talk.ts) down a payphone or cell line (audio/phoneVoice.ts). A ringing
  phone no longer takes the controls (P / LB answers, Backspace declines). Protocol 14.
  Your character talks back: two player voices, male and female (packs/calls.ts PLAYER_VOICES),
  picked with a sample in the character creator and saved on the character (`voice`); your turns
  are voiced in it, clean (not down the line). 2026-11-25: you also speak on your own in calls the
  server puts together (player.json "says", `[YOU, situation]` parts): picking up your cell or a
  payphone, asking for work when you ring someone, "on my way" after a payphone tip.
  2026-11-24: every call rewritten as a natural conversation (caller and you, line breaks kept and
  shown, no explaining the game); the three crews are three communities (Varrio 22 Chicano, Local 9
  Irish-American union, Argo 7 Greek-American shipping family). Content moved to content/ (see
  content/README.md): one JSON per character in content/characters/<folder>/ with voice/
  (recordings) and model/ (Chatterbox reference clips), the player's lines in content/player/,
  the radio in content/radio/. packs/calls.ts only loads it; the welcome call comes from the
  character marked "welcome" (none since 2026-12-03: the old Benny Lutz, welcome caller and
  mentor, was retired for the story's Benny; git tag `old-benny` has him and his recordings).
  `npm run voices` masters recordings into src/client/voice/, `npm run scripts` writes
  content/SCRIPTS.md. The user records the lines; the rest are silent bubbles until recorded (or
  filled by scripts/voice-calls.ts).
- Feel pass (2026-11-26):
  - Clipping: your predicted car or ped stops at other vehicles where they're drawn
    (shared/sim/dynamic.ts, client/game/obstacles.ts), never the car you're in.
  - Street furniture: lamp posts, hydrants, trash cans and boxes (packs/streetProps.ts,
    shared/world/breakables.ts, server systems/breakables.ts, render/breakables.ts) stop a slow
    car and topple to a fast one (a dent, sparks or water); they stand again after 150 s with
    nobody near. Protocol 17, then 18.
  - Vehicle damage (RULES.vehicleHpTake and the crash/wear numbers): dents show in full but cost
    half the health; below 70% health a car loses pull, top speed and grip and pulls to one side
    (shared physics `wear`, predicted too).
  - Melee (packs weapons knockback, stagger, hitSound): fists 18 a punch; blows shove and stagger;
    three in a row floor someone; FX.Hit plays the thud and jolts the camera; peds throw the blow
    (pedMesh blow()); melee auto-aim only reaches as far as the weapon.
  - Aim: a crosshair at the mouse (always on keyboard and mouse); Aim zooms in gently, never so far
    that the spot you're aiming at leaves the screen.
  - Tests: `npx tsx scripts/props.ts`, `scripts/melee.ts`, `scripts/drive.ts`.
- Persistent games (2026-11-26): the plan is one always-on server (Railway, a volume at
  GRIDLOCK_DATA; README "Over the internet, always on"), so nobody hosts: a room saves as it's
  played and when it empties, the server unloads it after ten idle minutes, and any member opens it
  again by its code (Continue, or the link) alone and finds it as it was. Room saves (v2) and
  characters (browser store v2) carry `universe` (packs UNIVERSE_ID 'bayhaven'; engine phase 2
  moves it to the universe manifest) and only load where it matches; older saves and characters
  were left unread (no migrations). /api/health reports memMB. `npx tsx scripts/rooms.ts`.
- Boats (2026-11-26): a `boat` movement kind (shared/sim/boat.ts: momentum carries through turns,
  low sideways grip, the rudder needs flow, land is a wall) on the sea around the island and the whole
  river, under bridges too (StaticWorld.boatWater; render/boats.ts drops a boat out of sight under
  the deck; boats only collide with boats and swimmers). Speedboat, skiff and cabin cruiser (packs,
  role 'moored', not for sale) lie moored along the riverbanks and coast where the bank is walkable
  (world/moorings.ts, server systems/moorings.ts, kept like helipad helicopters). Step down from the
  bank with the action key; you can only get out at the shore, going slowly; they float (a burnt-out
  one sinks). Rocking hull and a foam wake. `npx tsx scripts/boats.ts`.
- Handbrake and tires (2026-11-26): the handbrake (Space; controls store v11) locks the
  rear wheels (shared/sim/physics.ts stepHandbrake, cars and bikes): the car keeps sliding the way
  it was going while steering spins it round, so a handbrake 180 works (~0.7 s, then drive off the
  way you came). Tire marks and smoke (render/skids.ts) come from sideways slip, slamming the
  brakes or a very fast sharp turn, never an ordinary corner; a looping tire squeal follows the
  hardest slide (audio/sound.ts `tyres`; ASSETS.md `skid`, a CC0 Chrysler cornering squeal).
  `npx tsx scripts/drive.ts`. (A "point to drive" second mode was tried and removed: classic only.)
  Also: twin-stick aiming in vehicles (right stick: drive-by, heli
  guns, turret) and a shared car radio (protocol 16).
- Company (2026-11-23): waypoints go to the server and show, in each player's color, to everyone in
  the same vehicle; players riding inside a car have their names over it; a passed job's pay is split
  with the players riding with you or within RULES.shareRange; you can bail out of a moving vehicle
  (thrown down and hurt over RULES.bailFall, killed from RULES.bailDie). `npx tsx scripts/coop.ts`.
- Dragged out (2026-12-02): stop your car near someone who's after you and they get the door open
  and pull you out onto the road (ai/dragOut.ts, 0.9 s at the door): a cop arresting you (then
  cuffs), a cop out to shoot you if they're within 10 m, and anyone angry with you (a driver you
  rammed, a gang that doesn't respect you), who then lays into you. Not out of armor, buses,
  trains, boats or aircraft, nor a car that's moving. `npx tsx scripts/dragout.ts`.
- Helicopters (2026-11-23): cruise ~24 m/s (air drag sets it: accel / HELI_DRAG). They set down on
  roofs: StaticWorld.floorAt from the drawn massing (world/massing.ts, shared so server and client
  agree; per-building RNG). Walkable roofs (2026-12-02): get out onto any roof you set down on
  (body.alt = the roof's height; walls lower than you don't block, the parapet holds you and a
  taller block stops you: shared/sim/roofWalk.ts) and back in from there. Where the top floor's
  stairwell climbs to the roof there's a real roof door (world/roofDoors.ts: the stair housing's
  walls in collision, the client's rooftops.ts draws it in the same spot): walk in at it onto the
  top floor's landing and down the stairs; the top flight up, or the elevator's Roof stop, brings you
  out of it. 15 of the default city's buildings have one. Peds on roofs carry PF.roof; you shoot
  from roof height. Not yet: pickups on roofs, police following you up there.
  `npx tsx scripts/heli.ts` (and scripts/floors.ts).
- Vehicle damage per side (2026-11-23): every hit dents the side it came from (shots: the shooter;
  blasts; car-on-car; wall crashes, which now do damage above 7 m/s); levels 0-3 per side packed into
  the snapshot (protocol 13). The model crumples that side in a vertex shader (render/vehicleDamage.ts:
  deeper and further in per level, broken-up shading, scrape streaks and grime, glass going dark),
  lamps on a smashed end go out (one at 2, both at 3), a smashed front smokes. Paint & Body (the
  respray verb) knocks the dents out. `npx tsx scripts/damage.ts`.
- Vehicle parts (2026-12-02): besides its engine (hp) a wheeled vehicle has a radiator, brakes,
  steering and four tires (shared/sim/parts.ts). Hits wear the parts on the side they land
  (server combat/parts.ts; bullets can puncture a tire); they drive through sim/wear.ts on server
  and prediction alike (bent steering pulls, a flat front pulls its way, flats cost grip and pace,
  both rears flat it's on its rims, worn brakes stop late). A leaking radiator overheats the engine
  (systems/overheat.ts: steam VF.steam, the driver told once, the engine cooked down to a seize, not
  a fire). Mechanics (verb `mechanic`, placed `late` so nothing else moved: world/placegen.ts
  buildLate) sell each part or the lot, priced by damage × worth (sim/repairs.ts); stopping on the
  pad opens the dealership's showroom (hud/mechanicShop.ts on hud/showroom.ts): the car on the
  stand, a card per part and "Fix everything", condition bars, live prices. Duct tape patches engine and parts to 40%, a toolkit to 75% (items' `upTo`),
  never tires or bodywork. Parts and dents keep in the registry. Protocol 35 (`vparts`, `vheat`).
  `npx tsx scripts/vehicle-parts.ts`.
- Strip clubs (2026-12-02): dancers are all women (ped pack `gender`: spawnPed's npcGender, the
  roster hires only women for the post and lets a man holding one go, pedMesh gives them the
  women's hairstyles, WOMENS_HAIR). Their bikinis stand proud of the body and are picked to stand
  out against the skin. Properties with `music` play a local music station in their room
  (client audio/venueMusic.ts): one broadcasting from the club's zone (packs STUDIOS), never talk,
  on the broadcast clock; the soundtrack stands down inside.
- Homeless camps (2026-12-04): world/camps.ts puts camps (packs CAMPS) in some stretches of the
  L's corridor between cross streets, by ZoneSpec.camps, never by a station; each a lot of use
  'camp' with a real block (not in block.lots). game/campCensus.ts gives them census residents of
  no fixed address (profession life 'homeless', ped `bum` or `bum_woman` by ProfessionSpec.archFemale,
  CampSpec.men), one household per spot, appended after the firms from their own Rng; they're never
  hired by the services, given habits or put on the market.
  game/campLife.ts brings them out: at their spots by night ("Bedded down"), up the alley and out by
  day (a share stay), back down it in the evening. ResidentPool leaves them to it. SAVE_VERSION 15.
  game/homelessness.ts, at each day's turn: a household with nobody earning (no job, no pension)
  may fall a day behind (RULES.homeless.behindPerDay); evictDays behind it's evicted, grown-ups to
  the free camp spots nearest their old home, a family with children (or too many for the camps)
  out of town, the home listed. A camp resident of working age may be hired (hiredPerDay) and move
  into the cheapest listed home they can afford (HousingMarket.takeHome), else stays in camp.
  No police sweeps. What's in them (world/campProps.ts, CampSpec.props, models art/camp.py in the
  park set): a shelter behind each spot backing onto the alley's side, gear between spots, litter,
  a burn barrel at the far end; solid ones in collision.ts. render/campView.ts draws every camp in
  one PropBatches (stand-in boxes for solid things until the models load); CampFires lights the
  barrels from dusk (flames, smoke, a glow pool, a real light at the nearest).
  `npx tsx scripts/camps.ts`, `scripts/evictions.ts`.
- Bums (2026-12-02; census people since the camps): ped `bum`, behaviour `vagrant`. Each zone's
  `drifters` keeps that many near every player by day, drawn from the camps within 1 km who're out
  (game/campLife.ts), or with no camp within reach people of nowhere (systems/drifters.ts; most
  loiter at a spot, some drift
  around the block); the projects most, then downtown, midtown, the barrio, industrial, the docks
  and the parks. Every ~`pees` s one looks round for the nearest static (a wall, a tree, a post:
  ai/relief.ts raycasts), walks up to PEE_OFF m off it, faces it and pees for PEE_S; snapshot
  PF.pee, protocol 41. The client poses him (pedPoses `peeing`) and draws the arc, the run down the
  wall and a wet patch at its foot that dries off in a minute (effects `pee`). Trouble breaks it
  off. `npx tsx scripts/bums.ts`.
- Riders on bikes and everyone in an open-top car (Army Jeep, Spyder) are drawn, seated in their
  seats (spec `saddles`, protocol 11); gun trucks (Humvee, MRAP) traverse a roof
  gun like the tank (spec `turret`). `npx tsx scripts/riders.ts`, `npx tsx scripts/turret.ts`.

- Mobile (2026-11-29, docs/PLAN.md G): the lobby scrolls on phones (style.css #lobby). Touch play
  (client/game/touch.ts, merged by Input.mergeTouch into the pad's sticks; taps' made-up mouse events
  are ignored, touch.ts fromTouch). Driving by touch is point-to-go (client/game/pointDrive.ts; checks:
  `npx tsx scripts/pointdrive.ts`, `npx tsx scripts/universe.ts redrock pointdrive`), with handbrake
  turns (kinds.ts `handbrakeTurns`); the camera keeps the car centered (render/camera.ts `centered`).
  The phone HUD, menus, shops, tables and city map have their own layout in client/game/touch.css
  (the right-hand HUD is one `.hud-right` column; desktop layout unchanged); map gestures in
  hud/mapTouch.ts. Checked in headless Chrome at 360x627 and 740x340 (touch) and 1440x900 (desktop).

- Facades from textures (2026-12-01): building walls sample generated facade tiles
  (render/facadeArt.ts paints them, render/facades.ts packs them into mipmapped, anisotropic
  texture arrays and picks a style per building: brick, panel, glass curtain wall for most towers,
  corrugated metal for sheds, siding for houses, storefronts along dense blocks' ground floors; an
  older era gets clapboard, sash windows, plank barns and timber storefronts). Each wall gets a
  whole number of window cells stretched to its length and whole floors with plain wall above, so
  corners never cut a window. Which cells have windows / which variant / which are lit is an
  integer hash of the cell and the building's seed (flat varyings: interpolated per-building
  values made the old sin-hash flip into stripes that flickered). Walk-in interiors sit 3 cm inside
  the facade (they used to z-fight it).

- Driving smoothness (2026-12-01): the server moves your car (or ped) exactly one step per input
  (server systems/players.ts): when inputs run dry for a moment (a long browser frame, a late
  packet) it holds you up to HOLD_TICKS waiting for them, then catches up two a tick; it used to
  step on with your last input and apply the late ones on top, so your predicted car got pulled
  back about a tick's travel (~1 m at top speed) every hitch. Your prediction now meets other
  vehicles where the server has them (client/game/obstacles.ts obstacleLead: carried along their
  travel by the interpolation delay plus the round trip). The sun's shadow map follows the camera
  in whole texels (render/scene.ts setTime), so shadow edges don't crawl while you drive.
  `npx tsx scripts/netcode.ts` (prediction over a jittery network with browser hitches).

- Bonnie & Clyde proof of concept (2026-11-29, branch bonnie-clyde-poc; docs/PLAN.md L): hand-made
  maps at any angle (world/authored.ts) and the Dallas 1930 universe (`?u=dallas`). Streets empty
  for now: traffic and pedestrians still assume the grid. Checks: `npx tsx scripts/universe.ts dallas smoke 20`.

- A living city (2026-12-02, docs/PLAN.md M; started from TlKGames' npc-life fork): the census is
  families (couples, children, elders, flatmates) with professions from packs PROFESSIONS that dress
  them, set their shifts and their household's means, and pick their cars (CARS_BY_MEANS, a trade's
  own van or cab). Residents commute on their shifts, placed along the way off-screen from the clock
  (transit.ts); keep habits (habits.ts); remember what players did and react on sight (feelings.ts);
  age a year every RULES.yearDays game days, with deaths rippling through the family (lifeEvents.ts).
  Empty homes go on the market (phone Homes app); firms (packs FIRMS) fill workplaces as suites with
  owners, staff, wages and a payroll (phone Business app). Every plain street-facing building has a
  generated ground floor (world/genericInteriors.ts). Room saves v9. Tests: `scripts/npc-life.ts`,
  `housing.ts`, `firms.ts`, `plain-interiors.ts`, `building-inspection.ts`.
- Inventory (2026-12-02, docs/PLAN.md N; grid inventory the same day, docs/INVENTORY.md): a
  Tarkov-style screen on I (or a PlayStation pad's touchpad; the phone's Bag app opens it too).
  Equip slots Primary/Secondary (long guns), Holster, Melee, Throwable, Rig, Backpack; four 1×1
  pockets (RULES.pockets) plus the grids of the rig and backpack you wear (items with `container`;
  Bayhaven sells chest rig, tactical vest, daypack, duffel, hiking pack at the gun shop). Guns are
  things in the gear: number keys 1-5 pick the gun slots, fists always; a gun with no room is left
  lying. Things take cells (ItemSpec/WeaponSpec `cells`), turn with R, stack to 99; drag them about,
  double-click to use or equip, Ctrl-click to the stash, right-click for the rest (drop, split, give,
  sell); the pad gets a cursor. Weight is shown only. Pack items (Bayhaven's in
  universes/bayhaven/items.ts: food, first aid, tape and toolkits, lockpicks and crowbars, car keys,
  goods to fence) are bought over counters, fenced at chop shops (RULES.fenceAt), found on bodies,
  in parked cars' trunks, tills, safes, vaults and in the street; walking over things still picks
  them up. Stashes at your property or home are a grid (RULES.stashGrid). Saved with the character;
  a bust takes the guns you found (not blades) and the contraband you found. What you paid for stays with you through
  death; what you picked up (an empty found rig or backpack too) is left on the body with some of
  your cash for RULES.graveLife, marked by a headstone on your radar and city map until it's picked
  up. A gun you picked up can be bought outright at a gun shop to keep it. Server game/items/
  (gear*.ts, losses.ts), shared gearGrid.ts / gearView.ts, protocol `item` / `bag` (v34), client
  hud/inventory/. Old bag and stash saves were dropped, not migrated. `npx tsx scripts/inventory.ts`.
- Owning the zoo, slice 1 (2026-12-04, docs/ZOO.md): the zoo service's `zoo` spec (packs/zooTypes.ts:
  price, ticket, hours, species' feed and draw) makes it buyable at its office, a spot at the keepers'
  hut (Grounds.office). E there opens the bar games' box (hud/zooOffice.ts) with a canvas plan of the
  grounds (hud/zooPlan.ts: pens, animals, visitors on the paths). The owner sets the ticket and
  collects the till. Server game/zoo/zooBook.ts: hourly attendance (shared/zoo/attendance.ts: draw ×
  price × hour of the day), takings while the owner's in town, feed at midnight; saved in
  RoomSave.zoos. Protocol `zoo` (v43). `npx tsx scripts/zoo-own.ts`.
- Owning the zoo, slice 2a (2026-12-04): the pack's species carry `wants` (grounds, pool, shelter,
  glass, room, herd) and the spec has `grounds` and `build` prices. shared/zoo/wellbeing.ts rates a
  pen (its `well` scales the draw). server game/zoo/zooPens.ts buys/sells animals (half price back)
  and builds works; zooStock.ts keeps an owned zoo's animals in the world to the book (population.ts
  leaves those grounds to it), and a death there comes off the book. The office picks a pen on the
  plan (hud/zooPenPanel.ts). Protocol `zoo` ops `animal`/`habitat` (v44). `npx tsx scripts/zoo-pens.ts`.
  Still to do: 2b, the pens' looks in the world (signs, floors, pools, shelters, fronts).
- Owning the zoo, slice 3a (2026-12-04): ZooSpec.staff jobs (does care/cure/guard, wage, per,
  start, most). shared/zoo/staff.ts: keepers' care across the zoo (short of them, wellbeing.ts hits
  every pen; sick ones hit their pen). server game/zoo/zooNight.ts at midnight after the feed: wages
  from the till then the owner (staff walk out, the dearest first, if there's nothing to pay with),
  vets treat the sick, the untreated may die, new cases by how badly they fare. Office Staff group
  (hud/zooStaffPanel.ts). Protocol `zoo` op `staff` (v45). `npx tsx scripts/zoo-staff.ts`.
- Owning the zoo, slices 3b and 3c (2026-12-04):
  - Escapes (server game/zoo/zooEscape.ts): an owned pen below RESTLESS may lose a live animal
    each hour, while nobody's within 40 m. Guards make it less likely. ZooStock.loose lets the
    slot go, and graze.ts turnLoose ends keepPenned for it. It appears outside the gate as a
    stray (spot -1).
  - The office till held up (zooTill.ts): the ticket seller on shift works the window;
    ZooSpec.office.fightBack. robbery.ts `covering` is now exported and shared. On the alarm,
    the guards at the gate attack the robber. The owner gets a text.
  - Tests: `npx tsx scripts/zoo-escape.ts`, `npx tsx scripts/zoo-till.ts`.
- Owning the zoo, 3d (2026-12-04): the staff are census residents (server game/zoo/zooCrew.ts).
  Each ZooJob names a PROFESSIONS id (zookeeper, vet, zoo_guard, ticket_seller; no `at`, so
  assignJobs never hands them out). Each head is a roster post (serviceRoster.ts addPost/dropPost,
  posts now carry their own `starts` and profession): hired from the out of work, the trade and
  household means taken up; let go, out of work. On shift and arrived, they stand at their places
  (roster take); off shift, home. Wages stay in zooNight.ts (firms skip service lots).
  `npx tsx scripts/zoo-staff.ts`, `npx tsx scripts/zoo-till.ts`.
- Owning the zoo, slice 2b (2026-12-04): the pens drawn from the book. client render/zooPens.ts
  (rebuilt per zoo when its pens' looks change; zooState onZooView) draws each pen's front (rail or
  glass), sign, shelter, dressing and floor (render/zooPenFloor.ts, a sheet over the ground paint);
  render/zooView.ts keeps the fixed pieces. Collision stays the layout's.
- Owning the zoo, slice 4a (2026-12-04): stands. ZooSpec.stands (food, drinks, gifts, toilets;
  art/zoo_stands.py in park.glb) go in Grounds.stalls (shared/world/groundsStalls.ts, 10 in the
  promenade's verges). shared/zoo/stands.ts: the first of a kind adds draw and stay; counters sell
  to `share` of each hour's arrivals, up to `serves`, while their vendor (a census `stand_vendor`
  on post `zoo/stand/<slot>`, zooCrew.ts) is in; vendors' wages at midnight. Stands collide as
  PlacedBoxes layer 'zoo' (placedBoxes.ts now keeps layers). Office: slots on the plan,
  hud/zooStandPanel.ts. Protocol `zoo` op `stand` (v46). `npx tsx scripts/zoo-stands.ts`.
- Owning the zoo, slice 4b (2026-12-04): visitors (server game/zoo/zooVisitors.ts, zooTour.ts).
  A player within 200 m and the gates open: one in at the gate a second, up to the book's `inside`
  (at most ZooSpec.visitors.most, 24). Residents with a zoo outing come first (pool.bind), then
  `visitors.tourist` out-of-towners. Their tour runs by way of the promenade (paths[2]) to pen fronts
  and stand counters, on 'stand' posts with `doing` text. They leave at the end of the outing, at
  closing, or when the book shrinks. They're outside pedCapPerPlayer. `npx tsx scripts/zoo-visitors.ts`.
- Vet's offices (2026-12-04, PLAN.md O): PROPERTIES `vet_office` (last, count 3), interior plan
  `vet` (universes/bayhaven/interiorPlans.ts): the consulting room's two spots have a PlanJob
  profession, so the roster hires them as the trade (serviceRoster.ts planPost). Professions
  vet, vet_nurse (at property:vet_office) and vet_receptionist (counter); peds vet_nurse,
  vet_reception. shopStaff.ts counterWages also counts those trade spots, so the owner pays all three.
  `npx tsx scripts/vet-office.ts`.
- Placing things in your rooms (2026-12-04, docs/GROW.md slice 1, PLAN.md R): items with `place`
  (ItemSpec.place: footprint in 0.5 m grid cells, height, model, `tag` / `on`, `solid`, `light`) go
  down in a ground-floor room of yours (a property's walk-in room, a bought home's generic one):
  "Place" on it in the bag starts build mode (client game/build.ts): its ghost in front of you (the
  mouse points it in the top view), snapped to the grid, green where it fits; E or a click puts it
  down (the next one too, while you've more), R turns it, Esc or right-click is done; pad: Y, X, B.
  E beside one of yours picks it back up (still bought). Shared rules in shared/placing.ts (not on a
  wall, a prop, another thing or within a doorway's way through; within REACH; `on` things land on
  a free thing with that tag); solid things are boxes in StaticWorld.placed (world/placedBoxes.ts),
  so walking, driving prediction and bullets all meet them. Server game/items/placements.ts, saved
  in the room (RoomSave.placed); protocol `place` / `placed`, Profile.build (v42). Models in
  art/grow.py (in furniture.glb): Bayhaven's plastic plant pot and clamp grow lamp (a lamp goes on
  a pot; it throws a warm pool), at the corner store until the hardware store. Cheat `item <id> [n]`.
  `npx tsx scripts/placing.ts`.
- Walk-in dealership and owners' desks (2026-12-02): the car dealer is a showroom with the dealership
  at the sales desk in its back office; businesses with a back room keep the safe, pay-off and club
  meetings at a desk there (server-enforced). Gun shop armor is a modeled plate carrier.
- Bars, pool and darts (2026-12-02): six bars (property `dive_bar`, layout `barroom`, world/barLayout.ts)
  with one or two pool tables and a dartboard each (art/bar.py models). Eight-ball (games/pool.ts physics,
  poolRules.ts, poolAi.ts) and 301 darts (games/darts.ts) for a stake: play a regular, or another player
  walks up and challenges you; walking out forfeits the pot. Server systems/barGames.ts + barPlay.ts runs
  and plays each shot; clients replay it from the same start (hud/poolCanvas.ts, dartsCanvas.ts,
  barTables.ts). `npx tsx scripts/bar-games.ts`.

## Known gaps / next
- **The plan: docs/PLAN.md** (milestones A–G, agreed 2026-11-23). Work milestone by milestone.
- Residents have no voices of their own yet: that needs voiced civilian lines (no civilian talkers).
  NPCs aren't arrested, so there's no arrest ripple through a family.
- Places whose pack spec has no `interior` (respray, chop shop, hospital, fire station, heliport...)
  are still solid buildings.
- Redrock and Dallas have no items, so only their guns go in the inventory (no rigs, backpacks or
  item pictures there).
- Over the ~300-line ceiling: client/hud/phone.ts (~365), server/room.ts (~640), client/game/game.ts
  (~730). Split when next touched.
- The connection (client/net/connection.ts) holds messages that arrive before the game listens and
  hands them over just after it's built (the bag, homes and profile on joining used to be lost).
- `scripts/indoors.ts` "the car stopped outside the door" is flaky (fails about 1 run in 3: the
  patrol car sometimes parks 17 m off).
- Pre-existing failures on main: npc-commute, npc-driving, shop-staff, stolen-vehicles.
- Hosting for internet play: see README (port-forward, or deploy; ask the user before deploying).
