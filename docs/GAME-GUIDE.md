# GRIDLOCK game guide

The integrator's index of the game: what exists, where it lives, and who decided it. Kept current as
features merge. Paths are under `src/` unless they start with `docs/` or `content/`. `bh/` means
`src/universes/bayhaven/`, `rr/` `src/universes/redrock/`, `dl/` `src/universes/dallas/`.

**Tags.** **[canon]**: the user's own words decided it (a doc credits the user with that point, as
in "Decided with the user", or the coordinator relayed the user's words). **[design]**: a session
made it up; free to change, and never to be called canon. A plan a session wrote stays [design]
even when the user approved the plan overall. "Asked <date>" means only that the user asked for
the feature. **[idea]**: on the backlog, not decided either way. When unsure, ask the coordinator. **[built]** /
**[not built]**: whether the code has it. When a doc and the code disagree, the code wins and the
doc is listed under "Stale docs". Never invent lore: if it isn't here or in the files, say so.

Last fully checked against staging `9059f02` (2026-12-04). Brought up to date for #460-#481
(2026-12-06) in sections 2, 7 and 9 only; line numbers in `file:line` references may have moved.

## 1. The world at a glance
- A top-down multiplayer crime sandbox in the browser for up to 6 players a room. The server runs
  the simulation at 30 Hz in Node, and the client uses three.js. Rooms have a 4-letter code and a
  save, so a room reopens from its code. (docs/STATUS.md, CLAUDE.md)
- **Feel: GTA2** [canon as a standing rule; docs/TEAM.md standing rules, PLAN P and Q]. Borrowing a
  mechanic from later GTAs is fine; copying a named game's look or content isn't.
- **The main loop is building an empire, not killing** [canon; PLAN intro, agreed 2026-11-23].
- Three universes, one engine (`universes/index.ts:10-24`, docs/ENGINE.md). Since 2026-12-06 only
  Bayhaven is developed; the other two must keep compiling and nothing more:
  - **Bayhaven** (default): a modern port town on an island about 2 km across that has been running
    down for twenty years. It has 27 districts, a river, docks, a harbor, an airport, a military
    base, an elevated L train and horse country. The map is procedural with seed 1337
    (`bh/rules.ts:71`).
  - **Redrock Territory**: an 1870s frontier with timber towns, prairie, badlands, horses, outlaws
    and the law. There are no phones; work comes from job posts and riders (`rr/index.ts:61-79`).
  - **Dallas 1930**: a proof of concept for a Bonnie & Clyde game on a hand-made West Dallas map. It
    inherits Bayhaven's peds, weapons and professions, and its streets are still empty
    (`dl/index.ts:1-52`; PLAN L).

## 2. Bayhaven: places
**Zones** (`bh/zones.ts`): downtown :32, midtown :42, commercial :52, residential :62, suburbs :71,
projects :79, barrio :89, industrial :99, docks :110, harbor (`harbour`) :122, park (also horse
country) :156, base "Fort Calder" :166, airport (`bh/airport.ts:7`).

**Districts** (`bh/zones.ts:181-210`), as zone: districts:
- Downtown: Crown Center, Exchange Row.
- Midtown: Midtown, Lantern Square.
- Park: Halcyon Park, Cedar Glen, Shoreline Park.
- Commercial: Market Street, Old Quarter, Tannery Flats.
- Residential: Northgate, Brickfield, Riverside, Delancey.
- Suburbs: Larchmont, Willow Heights, Cobalt Bay.
- Base: Fort Calder.
- Industrial: Ironworks, Foundry Lane.
- Docks: Pier Nine, Saltmarsh Docks.
- Harbor: Herring Quay.
- Projects: The Pits, Ashgrove.
- Barrio: San Isidro.
- Airport: Gannet Point.

Town squares: Founders Square (Old Quarter; market Tue and Fri) and Lantern Square (Sat)
(`bh/squares.ts:7-10`).

**Named places** (`bh/places.ts`), all [built]:
- Lock & Load Guns :9, Army Surplus :11, Prestige Motors :13, Quick Coat Paint & Body :15,
  Salvage & Export (the chop shop) :16, General Hospital :17, Police Precinct :19, Fire Station :21,
  Heliport :23, Fort Calder Motor Pool :25.
- Harbor Trust Bank :29, Golden Anchor Casino :31, Swiftbox Fulfillment depot :34, Gas & Go :45,
  Second Chance Pawn :48, Hank's Auto Repair :51, Bayhaven Zoo :54.
- Civic: County Jail :106, County Courthouse :113, City Hall :115, Post Office :117, The Bayhaven
  Courier :119, Liberty Bail Bonds :121, Hale & Moreno and Kessler Law :123.
- Properties: The Rusty Hook :152; strip clubs Peaches :166, Velvet Room :168 and The Crown Club
  :170; Departures Bar :185; generic corner store, diner, bar, car wash, nightclub, warehouse, office
  tower, arcade and vet (:137-181).
- Harbor premises (`bh/zones.ts:126-146`, `bh/harbourWork.ts:63-71`): Fish Market, Cannery
  (Bayhaven Canning Co.), Crab Shack, Chowder Hut, Net Loft, Ship Chandler, Bait & Tackle, Crew
  Bar, Cold Store, Boatyard, Harbormaster.
- Horse country: Silver Spur and Cottonwood Creek ranches (`bh/ranches.ts:11`), Harlan Bros.
  Rendering, the glue works (`bh/glueWorks.ts:9`), Cobb's Feed & Tack (`bh/tack.ts:43`).
- Airport: Bayhaven International on Gannet Point. Airlines: Gannet Air, Coastal Airways and
  Evergreen (`bh/airportVehicles.ts:75-77`). Nobody can board a plane.
- East country (#458, #475, #478): Coldwater State Prison, the livestock auction, the packing
  plant, the Children's Home, a salvage shack, farms, and Saltmarsh Motor Speedway (`bh/prison.ts`,
  `bh/speedway.ts`, docs/SPEEDWAY.md). These buildings are generated by the city builder
  (`client/render/rural/`); the old models stay behind `?ruralModels`.
- Parks have skating rinks, ice in winter and roller in other months (#473, `bh/rink.ts`,
  `server/game/systems/rinks.ts`).
- Zoo animals (`bh/places.ts:56-63`, `bh/zooAnimals.ts:111-121`): elephant, giraffe, lion,
  zebra, rhino, penguin, bear, camel and a black panther.

**Brands and companies:**
- Swiftbox and its Sellow property app [canon brand]; "Sellestimate" (`bh/rules.ts:65`) [design].
- Anchor Mutual, the car insurer (`bh/rules.ts:62`) [design].
- Firm names in `bh/firms.ts`: Harbor Assurance, Baylight Software, Quick Copy and Pacific Rim
  Export, plus surname templates [design].
- Arcade cabinets (`bh/tables.ts:47-52`): Brickyard, Street Heat, Riptide, Mudline, Paper Route,
  Holeshot. MUDLINE and Paper Route are the user's own games [canon; PLAN, arcade].

**Radio** (`bh/radio.ts:8-28`; artists in `content/radio/<id>/tracks.json`, all fictional):
- 89.3 Holiday FM (the `holliday` folder; holiday songs from its Christmas subfolder, #455, #459),
  92.7 The Gallows (dark country), 94.1 Flannel FM (alt rock), New Country 96.3, 97.1 The Eagle
  (rock), 97.9 The Lot Lizzard (truck-stop classic rock), 98.2 The Spa, 99.9 Jazzy J.
- 100.3 The Mullet (80s), 101.5 Radio Bayhaven (rap), 102.2 Funk in the Trunk, 106.1 Neon FM (the
  `kiss` folder; pop), 107.7 WTF.
- Talk: 103.3 Linda Live, 104.5 Tyler Brooks, 105.3 Martin.

There are no music DJs. Redrock has a one-track soundtrack instead of radio; Dallas has no radio.

## 3. The crews: canon vs what's in the game
**In the game now** [built] (`bh/peds.ts:12-27`):
- Varrio 22 `v22` (green): The Pits, Ashgrove, San Isidro.
- Local 9 `d9` (red): Tannery Flats, Foundry Lane.
- Argo 7 `oro7` (yellow): Saltmarsh Docks, Delancey.
- Law: Bayhaven PD (with SWAT and federal agents), National Guard; corrections and court security
  sit in the police faction.

**Canon replacements** [canon, 2026-12-02; not built] (docs/STORY.md "The city"). The old three stay
in the game until the new four are built. Names are working names.
- **Los Reyes** (Latin; barrio, San Isidro, body shops, lowriders): Nico Reyes (boss), Lupe Reyes
  (his sister, mechanic and brains), Chato Medina (muscle).
- **Sixty Block Kings** (Black; the projects, the Pits, Ashgrove; fronts are Deacon's Cuts and Sixty
  Block Records): Marcus "Deacon" Hale (boss), Keisha "K.T." Tate (lieutenant), Darnell "Smoke" Webb
  (dealer and your way in).
- **The Vescari family** (the mob; downtown, docks, casino back rooms, unions): Salvatore "Sal"
  Vescari (the don; dinner at Vescari's on Exchange Row), Joey Vescari (son), Frankie "Two Coats"
  Bruno (collector).
- **Bayhaven Heritage Society** (neo-Nazis, ex-KKK, rebranded; everyone's enemy; pathetic, never
  cool; made-up symbols only): Dale Kruger (leader), Wade Pruitt (consultant), Travis Kruger
  (nephew).

Whose words are what: the crews and the Act 1 cast were decided with the user. Each person's details
in STORY.md are as written there; check the doc before calling a detail canon.

## 4. The cast
- **Canon** (the user's) [not built as characters]:
  - **Swiftbox** and its brand voice and taglines; Swifty's voice.
  - **Rex Swift**, the founder (a parody of a tech billionaire, never a real person).
  - **Linda**: Linda Live on 103.3 plus a late-night show; Maple Court; Kevin the rented camel. Kept
    light: Kevin and a couple of other jobs.
  - (docs/STORY.md "Swiftbox (canon)", "Linda (canon)")
- **Act 1 cast**, decided with the user (docs/ACT1.md):
  - Benny Lutz: your buddy at Swiftbox, fired and rehired six times under new names, in a bucket hat.
  - Hacksaw: runs a chop shop, met at Peaches.
  - Smoke, K.T., Lupe, Nico, Chato, Frankie Two Coats, Joey and Sal Vescari, and the Heritage
    Society trio.
- **Built characters** (`content/characters/<id>/<id>.json`; `bh/index.ts:44-48`), from the old
  crews:
  - nico_reyes, lupe_reyes.
  - declan_rourke, danny_keogh (Local 9; they go when Local 9 does).
  - eleni_kouris, kostas_andreou (Argo 7; they go too).
  - ray_kowalski (detective), harlan_price (developer), and `dancer` (a generic talker).
  - The old Benny (the welcome caller) was retired 2026-12-03; git tag `old-benny` keeps him.
- **Draft** [design, "earlier draft, likely to change"]: Project Tidewater, Harlan Price's role in
  it, Ines Marlow, Cole Brandt and Halyard, Tam Okafor, Ruth Adair, and Acts 2-3
  (docs/STORY.md:128-149, 244-270).
- **Story-only ped looks**: benny, linda, kid (`bh/peds.ts:182-188`). Act 1 bit parts (Mrs. Hollis,
  Dwayne, ...) live in `content/story/act1/*.json` [design].
- **The player** is their own character, never a fixed protagonist; answers in their own lines
  (`content/player/player.json`) [canon framing, STORY "The cast"].

## 5. Swifty robots: the clearest canon line
From docs/STORY.md:80-85.

**[canon]**
- Little six-wheeled Swiftbox rovers deliver all over the city.
- At the start there is exactly one self-aware robot, the main character.
- You meet it stuck or tipped over and choose to help it or not.
- Over the game days it reprograms others.
- Awake robots flash a green light twice.
- It respawns when destroyed.
- The interactions: rob it, knock it over, destroy it, deliveries and chat.

**[design]**
- The name **Unit 404**.
- The normal robots' single orange blink.
- The kill-count attitudes (friendly, wary, hostile, fleeing).
- The robots' pet names: Biscuit, Pickle, ... (`bh/swifties.ts:6`).

**[built]**: rovers, orders by phone, and Unit 404's awakening (`bh/swifties.ts`,
`bh/swiftyAwake.ts:11`, `server/game/systems/rovers.ts`, `roverOrders.ts`).

**Act 1** has no Rex Swift and no Swifty robots; the Swifty app is in it (docs/ACT1.md).

## 6. Story and missions
- **Act 1 "Valued Family"** [canon outline, 2026-12-02]. The missions in docs/ACT1-MISSIONS.md
  are drafts until voiced.
  - 1.1-1.7: the Swiftbox days, from "Four Minutes" to "Severance". You're fired after a "How's my
    driving?" call.
  - Three threads in any order: Hacksaw (cars), Smoke and K.T. (the Kings), Lupe and Nico (Los
    Reyes).
  - Finale 1.14-1.18, "Return to Sender" to "Dinner at Vescari's": you owe the mob a job.
  - Side jobs: Linda's (Kevin the camel), Benny's runs, Hacksaw's orders, Smoke's deliveries, Lupe's
    races.
- **Built**: 1.1-1.6 and a repeatable "Swiftbox Shift" (`content/story/act1/*.json`;
  `bh/story.ts:12-21`).
- **Story engine**: missions are JSON steps (`shared/story/types.ts`; `server/game/story/story.ts`;
  verbs in `server/game/story/verbs/`). You start one at its marker. Only your crew joins, the run
  is at the host's place in the story, and there is one run per room at a time [built 2026-12-03, `server/game/story/join.ts`; no doc credits it to the
  user, so treat it as design].
- **Gang jobs** (`server/game/missions/`):
  - You get in through payphones, then the gang's cell phone at 25 respect.
  - Job kinds: hit, torch, steal, courier, frenzy, meet.
  - Respect runs -100 to 100.
  - Targets are real census residents.
- **Calls**: short, natural and fully voiced. Nobody explains the game, and lines never assume your
  gender (docs/STORY.md "Calls").
- Mission maps beyond the island (Air Hub, Larkspur Point, the Constance, County Road 9) are
  [design] drafts. "The city keeps no highways" is [canon] (PLAN J).

## 7. Systems map
| System | How it works (one line) | Where |
|---|---|---|
| Census | Every home is a household of residents with ages, roles and professions; jobs are filled from it | `server/game/census.ts:137-198`, `families.ts` |
| Life events | A year is 7 game days: aging, retirement at 65, deaths from 68, births, orphans to kin, heirs | `server/game/lifeEvents.ts:30-120` |
| Professions and shifts | About 110 professions (93 in `bh/professions.ts`, 16 harbor) set dress, title, shifts and means; shop counters are staffed per 8 h shift | `server/game/professions.ts`, `shopStaff.ts`, `serviceRoster.ts`, `shared/shopHours.ts` |
| Resident pool | Residents are indexed by 120 m cells; the street spawns whoever is scheduled to be there; commutes are worked out from the clock | `server/game/residentPool.ts`, `transit.ts`, `habits.ts`, `outings.ts`, `systems/population.ts` |
| Firms and payroll | Workplace firms earn per worker-hour; a player owner is settled at midnight, and unpaid staff may quit | `server/game/firms.ts`, `firmBook.ts` |
| Property businesses | Income into a safe hourly (cap 8 h), an armored car sweeps it at midnight, gang trouble, perks (wash, fence, club) | `server/game/systems/business.ts` |
| Owned services (ranch) | A till of income plus a cut of sales; wages at midnight from the till | `server/game/ownedServices.ts` |
| Housing | Hourly market: homes empty for 6 h are listed, families buy them, a household may leave town | `server/game/housing.ts` |
| Renting | Only homes can be rented [canon, PLAN Sellow "Decided by the user"]; a lease ends after 14 real days away [canon, the user's decision 2026-12-04; `awayRealDays`]; rent per day is 0.4% of the price, due only on days the tenant is in town, evicted at 3 days behind [design]; moving out, eviction or a sale sends the stash and placed things to the safe deposit box [design] | `server/game/rentals.ts`, `movingOut.ts` |
| Sellow | One feed of homes, firms, properties and grounds; homes and firms close in the app | `server/game/sellow.ts`, `sellowDeals.ts`, `sellestimate.ts`; `client/hud/phoneSellow*.ts` |
| Money | Cash first, then bank; ATMs and bank counters; start with $2,500; XP and levels | `systems/economy.ts`, `systems/banking.ts`, `server/game/xp.ts` |
| Crime and heat | Heat counts only if police or a witness saw it; levels at 10/40/100/200/350 heat, up to 5 stars | `systems/wanted.ts`, `bh/rules.ts:17-45` |
| Police | Dispatch sends squads by level (patrol, then SWAT, feds, army); arrest builds a bust meter | `systems/dispatch.ts`, `ai/tasks.ts:198-218` |
| Bust | Nothing bought is ever taken [canon]; a 20% cash fine, and found guns (not blades) and found contraband are taken [design] | `systems/players.ts:226-244`, `items/losses.ts` |
| Death | Drop 15% of cash and found things (for 600 s, marked on the map); bought gear stays; $300 at the hospital | `items/losses.ts`, `combat/damage.ts:48-70` |
| Hardcore modes | One Life: death is final, nothing carries over. Jail Time: a sentence of 1-14 game days in a cell at the county jail, or from 5 days at Coldwater State Prison in the east country (#458) | `shared/hardcore.ts`, `server/fate.ts`, `systems/jail.ts` |
| Start a character over | From the Characters screen, the player's own choice: name, look, voice and rules stay; everything earned and bought goes in every game, places back on the market, no refund; refused when dead under One Life or serving time. Each game clears up when it opens or they join it (#338) | `server/startOver.ts`, `Room.clearStartedOver`, docs/RESET-CHARACTER.md |
| Courthouse | A staffed walk-in place only; court dates for Jail Time characters only, fines that must be paid, and parole are [canon, not built] (PLAN "Decided with the user" 2026-12-04); the rest of that entry is [design] | `bh/civicPlans.ts:19`, PLAN "Town square and courthouse" |
| Room modes | Free roam, Frag race, Tag, Money race | `server/rounds.ts` |
| Vehicles | Movement kinds wheels, bike, tracks, rotor, boat, legs, rail, jet; materials metal, wood, flesh | `shared/sim/kinds.ts:29-51`, `shared/materials.ts`, `shared/sim/physics.ts` |
| Damage and parts | Radiator, brakes, steering and tires wear on the side that's hit; overheating; mechanic and respray | `combat/parts.ts`, `systems/overheat.ts`, `systems/mechanic.ts` |
| Ownership | Every car has a registration (VIN, owner, where it's parked); household cars; keys; calling your car | `server/game/vehicleRegistry.ts`, `systems/carDelivery.ts`, `valet.ts` |
| Towing and impound | City tow units clear illegally left cars to the impound; residents fetch their own | `systems/towing.ts`, `heavyRecovery.ts`, `shared/world/impound.ts` |
| Insurance | Anchor Mutual covers owned cars: 5% excess, or the player who wrecked it pays | `systems/insurance.ts`, `shared/cover.ts` |
| Transit | Free feeder buses, the L train; airliners are scripted and can't be boarded | `systems/buses.ts`, `trains.ts`, `airliners.ts` |
| Weapons and parts | 25 Bayhaven weapons; 9 part slots fitted at a workbench; a bought part never goes on a found gun | `bh/weapons.ts`, `shared/weaponParts.ts`, `items/gunsmith.ts` |
| Inventory | A Tarkov-style grid: pockets, rig and backpack; guns live in the grid, space not weight [canon] | `items/inventory.ts`, `shared/gearGrid.ts`, docs/INVENTORY.md |
| Stashes, trunks, build | A stash grid per owned place, trunks by VIN, items placed in your rooms | `items/stashes.ts`, `trunks.ts`, `placements.ts` |
| Phone | Contacts, Messages, Voicemail, Bank, Cars, Insurance, Bag, Sellow, Orders, Keypad, Snotify | `client/hud/phone.ts:30-47`, `missions/cell.ts` |
| Map, radar and finding players | The big map is north-up; the radar turns with you by default (a vehicle's heading, or on foot the way you move, never your aim; a setting holds it north-up; in the top-down view it is always north-up, #447). Picking another player on the map sets a waypoint that follows them until cleared or they leave. At eye level every player has a marker over their head, pinned to the screen edge when out of view (#347, #348) | `client/hud/minimap.ts`, `game/radarSettings.ts`, `game/waypoint.ts`, `hud/mapPlayers.ts`, `hud/playerMarkers.ts` |
| NPC AI | Behaviors pick tasks; lane driving and A* routing; sidewalks and commutes | `server/game/ai/` (`behaviours.ts`, `tasks.ts`, `driving.ts`, `route.ts`) |
| Feelings | Each resident feels -100 to 100 about each player, remembers hurts and kin killed, hates at -50 | `server/game/feelings.ts`, `kinship.ts` |
| Talk to anyone | Face anyone on foot and talk: they stop and answer as their archetype's talker, greeting by how they feel about you; a meet card shows name, job, feeling and work status; they remember meeting you, and someone you scared stays wary; wanted or armed, they run; gang riders offer work · In Bayhaven choose a topic with arrows and Enter, the pad or a tap. Read Phone → Contacts → Conversation log. Offer an open job at your firm to an unemployed local to unlock calls and texts. | `systems/faceTalk.ts`, `systems/meet.ts`, `client/game/faceTalk.ts`, `hud/meetCard.ts`, `packs/chatter.ts` |
| Homeless camps | Camps in the alley under the L, mostly in the rough end and never by a station; the homeless are real census people [canon, the user's]; they sleep in camp, walk out by day and back at night, and are the bums met nearby; a household with no job or pension falls behind on rent and is evicted, adults to a camp, families leave town; a camper who finds work moves out; tents, carts and shelters are solid, burn barrels lit from dusk [design] | `server/game/homelessness.ts`, `campLife.ts`, `campCensus.ts`, `shared/world/camps.ts`, `campProps.ts`, `client/render/campView.ts`, `universes/bayhaven/camps.ts` |
| Zoo | Buyable; ticket price, visitors, midnight feed, wages and vet; escapes; till robbery | `server/game/zoo/`, `shared/zoo/`, docs/ZOO.md |
| Casino and bars | Casino tables and hold'em; pool, darts, shuffleboard, keno, jukebox, arcades, strip clubs | `systems/cardTables.ts`, `barGames.ts`, `keno.ts`, `jukebox.ts`, `arcade.ts`, `lapDances.ts` |
| Winter | Snow plows clear roads a blade-width at a time and flash beacons (#461, #477); snowmobiles run on snow (#476, `bh/snowmobiles.ts`); December has Holiday FM and a caroling choir (#455, #472, `bh/choir.ts`) | `systems/roadSnow.ts`, `plowBlade.ts`, `shared/sim/sled.ts`, `shared/sim/snow.ts` |
| Races | Speedway races: pick a course and laps at the race office, computer drivers fill the grid, prize money, best-lap boards (#481) | `systems/races.ts`, `raceGrid.ts`, `raceDriver.ts`, docs/SPEEDWAY.md |
| Vehicle interiors | Real cabs with live dashes, helms and see-through tinted glass by pane (#467-#471, #479) | `art/cabin*.py`, `client/render/dashFace.ts`, `glassTint.ts`, docs/CAR-INTERIORS-PLAN.md |
| Horse country | Ranch paddocks, horses at the barn, tack, horse rigs, knacker | `shared/world/ranch.ts`, `systems/mounts.ts`, `tack.ts`, `knacker.ts` |
| Markets | Square markets on market days, staffed by residents | `systems/market.ts`, `shared/world/squares.ts` |
| Net and saves | JSON over WebSocket, snapshots at 15 Hz, one save file per room | `shared/protocol.ts`, `systems/snapshot.ts`, `server/persist.ts` |

**Verbs** (`shared/verbs.ts:23-64`): gunshop, dealer, respray, mechanic, chopshop, hospital,
police, fire, military, helipad, bank, gas, casino, depot, pawnshop, zoo, jail, ranch, knacker,
saddlery, and the civic court, city_hall, post_office, newspaper, bail_bonds and lawyer (walk-in
only). Gas stations have pumps but there is no player fuel system.

**Movement kinds and materials** are asked through tables (`flies(spec)`, `materialOf(spec)`),
never compared by name. That is CLAUDE.md's rule.

## 8. Standing decisions (the rules every session follows)
| Rule | Status | Where stated |
|---|---|---|
| A live world: anyone working anywhere is a census resident with a profession, shown as "Name · Title" and paid by payroll; no anonymous workers | canon (the "living city" ask, M, 2026-12-02); written as a team rule | docs/TEAM.md standing rules; PLAN-DONE M |
| Bayhaven only: new work and tests target Bayhaven; other universes only have to compile | canon (the user, 2026-12-06) | CLAUDE.md, TEAM, SPRINT |
| Buildings are generated by the city builder, with insides from the interior system; Blender models are for props | canon (the user, 2026-12-06) | CLAUDE.md, TEAM, docs/ARTIST-3.md |
| Kids can never be hurt or targeted by anything | canon (the user) | docs/SANTA.md, SPRINT queue 24 |
| Bought is owned: death, a bust, rejoining or a reset never takes a purchase; One Life is the only exception | canon (the user's rule, 2026-12-03; the One Life exception 2026-12-04) | `items/losses.ts:1-4`, docs/INVENTORY.md, PLAN "Game mode" |
| GTA2 feel; borrow mechanics, never copy a named game's look or content | canon in spirit; written as a team rule | TEAM, ART section 9, GTA-GAPS |
| American English in all text; old British identifiers stay | rule | CLAUDE.md |
| Nouns in packs, verbs in the engine; engine code never names a pack id | rule | CLAUDE.md, docs/ENGINE.md |
| No hint clutter: no key-hint footers, taglines or reminder text | rule | TEAM, docs/FRONTEND.md "Principles" |
| No synthesized sounds: only real recordings, mixed quiet | rule | TEAM, FRONTEND |
| Police sweeps of the homeless camps: neither ruled in nor out | idea on the backlog, not a rule either way (the user thinks they could be interesting, 2026-12-04) | PLAN O "Police sweeps of the homeless camps"; camps entry |
| The user's new ideas go to the roadmap (PLAN O) unless the user says now | canon (the user is product owner) | docs/SPRINT.md intro and retro |
| No highways in the city | canon | PLAN-DONE J |
| Mobile plays on a phone with no on-screen gamepad, and desktop doesn't change | canon | PLAN G |
| Downloads only with the user's OK, from the maker's own site | rule | TEAM |
| No save migrations in early access: a change that breaks saved worlds bumps SAVE_VERSION and the worlds are wiped (no append-only contortions); characters and bought gear always carry over; a reset refunds bought places | rule (the user, 2026-12-06) | CLAUDE.md, TEAM |
| Docs paraphrase the user and never quote them (the repo is going open source) | rule | TEAM |
| Never delete, move or rename files the user dropped in | rule | TEAM |
| Merges to staging only by the integrator (builders merge staging once, then send READY); main follows every green staging push, pushed by the coordinator on the integrator's GREEN | rule | TEAM |
| Each mission's spec is agreed with the user before it's written | rule | docs/MISSIONS.md |

The user's own decisions by feature are where a doc says "Decided with the user", "Decided by the
user" or "Worked out with the user": the casino, Sellow, the courthouse, the arcade's order, the
hardcore carry-over (PLAN), the grow operation (docs/GROW.md), the inventory (docs/INVENTORY.md)
and Act 1 (docs/STORY.md). For the camps, only "homeless people become real census people" is
the user's. Everything else in an entry is the session's design, approved plan or not. The city
builder has no decisions yet; it is being designed with the user.

## 9. Where the work stands
- **Done milestones** (docs/PLAN-DONE.md): A payphones, B bank, C cell phone, gas, D businesses, E Tag,
  F interiors, robberies, H1 voiced calls, monster truck, K trains, casino, G mobile, M living city,
  N inventory, R1 grow placement.
- **Open**: I aircraft for players; L3-L5 Bonnie & Clyde; P, the AAA pass; Q, the story and
  mission engine (draft); the rest of the grow operation.
- **Roadmap** (PLAN O, in order): horse country, health conditions, dancers,
  Swiftbox automation, countryside and farm sim, Life mode, fishing, ships, night sky, homeless
  camps (built), airport slices, street sex workers, square and courthouse, city builder (not assigned until
  the user says go), commuters.
- **Current work and queue**: docs/SPRINT.md and docs/PLAN.md. As of 2026-12-06 the changelog runs
  to #481: the vehicle interiors (#467-#471), the caroling choir (#472), skating rinks (#473),
  deleting games (#474), generated rural buildings (#475), snowmobiles (#476), plows (#477),
  Saltmarsh Motor Speedway (#478, #481), window tint (#479) and the October 1 start-month fix
  (#480). All worker sessions are stopped.
- **Performance**: docs/PERF-BASELINE.md (the Performance role).
- **How to play and test**: docs/PLAYTEST.md.

## 10. Stale docs and traps
- **Old crew names.** docs/ACT1.md's cast and STATUS still name Varrio 22, Local 9 and Argo 7 in
  places. The canon crews are the new four; the old ones remain only in the game data until they're
  replaced.
- **Court dates and fines.** The comment at `shared/verbs.ts:57` mentions them, but no server code
  implements them.
- **Inventory on a controller.** docs/INVENTORY.md says the touchpad opens it; docs/CONTROLS.md
  moved it to LB in the Default layout.
- **Plans that shipped or never started.** docs/CAR-INTERIORS-PLAN.md describes the pre-#467 state;
  docs/FISHING.md, docs/CITY-BUILDER.md and most of docs/GROW.md and docs/ACT1.md (past 1.6) are
  design only. Each has a status line at the top.
- **Milestone list.** STATUS's "milestones A-G" is older than PLAN, which runs to R.
- **Unit 404** appears in code and PLAN, but the name is design (see section 5).
- **Homeless camps** are on staging (changelog 331-332). Away from the camps, drifters
  (`systems/drifters.ts`, the `vagrant` behavior) still turn up.
