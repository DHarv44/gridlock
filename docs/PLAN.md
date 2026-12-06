# Plan: from sandbox to a city you build a life in

Agreed with the user on 2026-11-23. Killing stays part of the game but isn't the main loop: the main
loop is building an empire (money, property, standing with the gangs). Work goes milestone by milestone;
each ends playable, tested and pushed. Ask the user before starting the next milestone.
Now (2026-12-06): who's building what, what waits to merge and the queue are on docs/SPRINT.md; what
has shipped is in docs/STATUS.md and the changelog (src/client/changelog.ts, up to #440 on staging).

## A. Find the work (small)
Jobs existed but nobody could find them: the "booths" were gang-colored boxes with a blinking lamp.
- A1. (done) Payphones look like payphones: a hooded phone on a pole with a PHONE sign readable from above;
  the gang's color is a sticker on it, not the whole booth.
- A2. (done) A phone rings only when there's work for you: one phone per gang at a time (the nearest), heard
  from the phone's spot, a pulsing phone icon on the radar and the city map (also from a car).
  Ring sound: CC0 Freesound, fetched after the user's OK.
- A3. (done) Radio: one quiet line at the bottom center while the radio's on in your vehicle: station,
  title, artist and a small equalizer that moves with the music; brightens on a new song or station,
  then settles dim. Replaces the top-left card.
Done when: a new player finds a ringing phone without being told; the radio line reads well and
doesn't distract.

## B. Money you can keep (medium)
Carried cash is at risk (15% dropped on death, 20% fine when busted); banked money isn't.
- B1. (done) A bank balance on the character (sent and saved like cash, checked by the server).
- B2. (done) ATMs on the walls of banks and of businesses flagged `atm` in the packs (shared/world/atms.ts,
  21 in the city): deposit / withdraw in the slide-in pane.
- B3. (done) Banks (Harbor Trust, 3, downtown / midtown / commercial): the same at the counter;
  business income is paid into the bank.
- B4. (done) Paying: shops, dealers and property take carried cash first, then the bank for the rest.
Done when: money survives death in the bank and purchases draw on it. `npx tsx scripts/bank.ts`.

## C. Cell phone (medium)
- C1. (done) A handset that slides up at the bottom right (P / LB; hud/phone.ts): Contacts, Messages,
  Bank, incoming calls with Answer / Decline; arrows + Enter work it while WASD still walks.
- C2. (done) A gang's first jobs come from its payphones; at RESPECT.cellAt it texts its number, then
  calls every 2-4 min while you're free (answer, decline, or miss it), and you can ring it for work
  (90 s before the same contact has more). Phone work pays x1.25 (server/game/missions/cell.ts).
- C3. (done for income) The bank texts business income. "Trouble" texts come with milestone D.
`npx tsx scripts/cell.ts` checks it.

## Gas stations (asked 2026-11-23; done)
Six "Gas & Go" forecourts (packs service `gas`; layout shared/world/gas.ts; render/gasStations.ts):
the building shrinks to a kiosk at the back (sign + ATM), two solid pump islands under a branded
canopy on pillars, a pole price sign at the street corner, canopy light pooling at night.
Not built (ask first): exploding pumps, a kiosk counter, a fuel gauge.

## D. Businesses that matter (medium)
- D1. (done) Income fills each business's safe (up to RULES.safeHours of it, a text when full); empty
  it at the door as cash, or the midnight armored car takes it to the bank less RULES.safeSweepFee.
- D2. (done) Each game hour a gang that respects you under RULES.troubleBelow may send a crew to the
  door of a business on its turf (text + red marker): kill them, pay them off at the door (respect
  up), or after RULES.troubleSeconds they empty the safe.
- D3. (done) Perks (packs `perk`): your car wash's bay takes the heat off, your warehouse's bay fences
  stolen cars at RULES.fenceMul x chop price, your nightclub's back room meets any gang that will work
  with you. ("Goods" have no system yet.)
server/game/systems/business.ts; `npx tsx scripts/business.ts`.

## E. Tag (small; done)
A room mode next to free roam, frag race and money race (server/rounds.ts): one player is "it" (red
ring, radar/map marker, "IT ·" off-screen); when "it" kills a player, that player is it; killing "it"
only slows them down. 10-minute rounds (while two or more play); least time "it" wins.
`npx tsx scripts/tag.ts`.

## F. Going into buildings, in place (large)
Walk through a door and the roof fades away: the floor plan shows from the same camera in the same
world, so friends see you inside and the city keeps running around you.
- F0. Design note (before code): docs/INTERIORS.md (written 2026-11-23; waiting on the user's two
  decisions: who sees inside, which buildings open).
- F1. (done) 30 walk-in ground floors (packs `interior`: gun shops, corner stores, gas kiosks, diners,
  clubs, warehouses; shared/world/interiors.ts): a room behind the storefront door, shell walls with a
  1.6 m door gap (people and bikes fit, cars don't), furniture by layout, the rest of the building
  solid; the building hides (render/hideable.ts) when you're at or in it on foot; a clerk behind
  each counter; business happens at the counter. Ground floor only, so no "floor" field yet: the
  walls are ordinary collision (bullets and sight stop at them). `npx tsx scripts/interiors.ts`.
  Police and gangs follow you in and out through the door gap, and patrol cars stop at the door and
  send their crew in (server/game/ai/doors.ts; 2026-11-23, `npx tsx scripts/indoors.ts`).
  2026-12-02: the car dealer is a walk-in showroom (layout `showroom`: sales floor, the sales office
  at the back with the dealership at its desk), and walk-in businesses with a back room keep the
  owner's books (safe, pay-off, club meetings) at a desk in it, the only place they open
  (Interior.desk, Place.desk; `npx tsx scripts/business.ts`, `scripts/interiors.ts`).
- F2. (done) Hand-made plans (packs/interiorPlans.ts) for the bank (lobby, tellers' counter, office,
  vault) and the police precinct (front desk with a desk sergeant, three barred cells, office). The
  bank job: the vault door is a collision gate; an explosion at it blows it open for everyone
  (`gates` message), six cash piles lie inside, the alarm goes out, the robber gets 4+ stars and a
  bank robbery on the record; it shuts and clears after RULES.vaultReset once nobody's inside
  (server/game/systems/vaults.ts). `npx tsx scripts/vault.ts`.
- F3. (done) Upper floors in the 3 office towers (elevator, offices off a corridor) and 12 apartment
  blocks (stairs, apartments with a bed and a booth): up to 5 floors by building height. Each floor lives
  on its own strip off the map (shared/world/levels.ts, x + f·2560), so collision, the spatial hash,
  bullets and sight need no floor field: different floors simply never meet. Stand at the elevator and
  press E for a floor list (server/game/systems/lifts.ts); AI chasing you walks to the door, the elevator,
  and comes up after you. The client maps strip positions back over the building at the floor's
  height: the building hides, only your floor is drawn (render/interiors.ts), people on other upper
  floors aren't drawn, and sounds muffle per floor between you. Upstairs, snapshots still carry the
  street around the building. `npx tsx scripts/floors.ts`.

## Shop robberies (asked 2026-11-23; done)
Hold up the counter of a walk-in place whose pack spec has `robbery` (gun shops, gas kiosks, corner
stores, diners, nightclubs): hold Aim with a gun on the clerk and their hands go up; the till comes
out a little at a time while you keep them covered (RULES.robSeconds empties it). A few seconds in,
the silent alarm puts you on RULES.robWanted stars and an armed robbery on the record. Look away
too long, shoot the clerk or leave and it's over; some clerks go for a gun (`fightBack`). Tills
refill over RULES.tillRefill; another player's business is robbed from its safe and they get a
text; your own staff won't play along. server/game/systems/robbery.ts; `npx tsx scripts/robbery.ts`.

## H. Jobs with teeth (started 2026-11-23; story and cast in docs/STORY.md)
H1 first pass done: voiced calls (packs/calls.ts; clips by `npx tsx scripts/voice-calls.ts` with the
workbench voice tools) played as comic bubbles beside you through a payphone or cell line
(hud/talk.ts, audio/phoneVoice.ts): Benny's welcome on a newcomer's cell, each boss's introduction,
briefs per job kind, done / blown calls, busy and nothing-on. H2-H4 next.
Goal: payphone jobs need richer interaction, such as comic-style speech bubbles and scripted,
crime-sandbox-style mission scenes.
Today a job is one of five fixed kinds with a one-line brief in a banner.
- H1. The call: answering a payphone (or the cell) plays a short scripted exchange in comic speech
  bubbles: the gang's boss (a named character per gang, their own voice in the writing) and your
  replies, typed out, Enter / E / A to move on. You can still move while it plays (shared world, no
  pause). Hanging up mid-call turns the job down.
- H2. Scripts: a job is a list of steps in packs/ (nouns), run by engine verbs: go to, collect,
  kill, steal, deliver, destroy, survive, wait, follow, escort, defend, and `say` (the boss rings
  mid-job, or a bubble over someone in the world: the mark taunting, a lookout yelling). Steps can
  branch on what happened (the mark got away, the car's damaged).
- H3. Teeth: twists the script can throw (an ambush, the mark bolts in a car, a cop tip-off with
  stars, the package is a bomb on a timer, a double-cross by the giver); failing costs respect, and
  blowing a job badly can get a crew sent after you.
- H4. Story chains: each gang has a run of scripted jobs that unlock as they respect you more and
  end in a big job with a payoff (cash, a perk, the gang's turf going friendly); random odd jobs
  stay in between.

## I. Getting airborne (asked 2026-11-26)
Vehicles can leave the ground when they hit the right thing at speed: a ramp, a curb or a car taken
at an angle, a raised road's edge, a bridge hump. Today car physics is flat (alt is helicopters only).
- I1. A vertical axis for wheeled vehicles in shared physics (height, vertical speed, gravity) with
  launch from sloped surfaces and hard hits, flight that keeps its heading and spin, and landings
  that hurt in proportion to the drop (damage, bounce, a lost wheel's worth of grip).
- I2. Things to launch off: ramps and jump spots as city props (packs: shapes and where they go),
  loading docks, parked trucks with lowered tailgates.
- I3. The view and sound: shadow left on the ground under a car in the air, the camera pulling out
  with height, a landing thump; other players see it (alt in the snapshot, as helicopters do).

## Monster truck (asked 2026-11-26; done)
The Earthshaker (packs `monster`, art/monster.py): a pickup shell on 1.7 m paddle tires, coil-overs,
roll bar; `crushes` like the tank (a sedan it rams is wrecked, it takes ~2%). Sold at the dealer,
now and then parked in industrial lots. `npx tsx scripts/monster.ts`. Still to come with I: big
launches and surviving landings, the body bouncing on its suspension.

## J. Highways (asked 2026-11-26; removed)
Built, reworked three times, and taken out at the user's word: the user didn't want them. The
engine has no highway code any more. Lessons, if they ever come back: never on a street line; a
city takes the land out of its blocks; level on the ground, bridging only main streets.

## K. Trains (asked 2026-11-26; Bayhaven done, Redrock nouns with the Old West session)
A railway along one line (WorldSpec.railway: RailSpec; world/railgen.ts, server
systems/trains.ts, render/railway.ts). 'elevated' (Bayhaven's L): a viaduct on its own corridor
through the middle of the blocks (world/corridors.ts: a line with no street, the blocks backing onto
it, an alley under the viaduct), on its own way strip, its columns in that strip; stations
mid-block every few blocks with side platforms, canopies and named stair towers in the alley.
'grade' (meant for Redrock): track on the ground beside (or down) a road, low platforms, crossbucks.
Each train runs its own track end to end and back, stopping at every station. Press Enter at a
stair tower's door to take the next train (you wait there); Enter at a station gets you off by the
nearest exit. Cars are `movement: 'rail'` vehicles laid along the track (no physics), never
boarded like a car. `npx tsx scripts/trains.ts`. Not yet: AI traffic stopping at grade crossings,
riders other than players.

## Casino (asked 2026-11-26)
A walk-in casino (world/interiors.ts layout): gaming floor, cashier cage, security; games to play with
your money (cards, wheel, slots, kept simple and readable from the top-down view), house edge in the
pack's numbers; a heist hook later (the cage and the vault, like the bank).
Built (2026-11-27): rules in shared/games (cards, poker + pokerAi, house), tables placed by
world/tables.ts from packs TABLES / VENUES / FRIENDS, run by server systems/cardTables.ts,
cardPoker.ts (seated NPC players, cheats, call-outs), cardInvites.ts (gang invites, friends), shown in
the pane by client hud/cardTable.ts. Bayhaven: the Golden Anchor (verb 'casino', plan 'casino'),
three gang back rooms, Walt / Dee / Lenny's yard games. `npx tsx scripts/cards.ts`, `scripts/tables.ts`.
Redrock's saloons get theirs from the Old West session (a VenueSpec on layout 'saloon', mix: true).
Decided with the user (2026-11-26):
- Games open in the slide-in pane, the same pattern as the shops.
- Bayhaven's casino: craps, slots, roulette, blackjack, Texas hold'em.
- Redrock's saloons (the casino of the western): 5-card draw, 5-card stud, twenty-one, faro,
  hazard; not every saloon has every game, a bigger saloon more of them (mix and match).
- Bayhaven: gang-run poker games, mob style, high stakes, invite only the first time.
- Bayhaven: house games with civilian friends (buddies in a garage, not gangsters): you meet them,
  call them up for a game, or they invite you.
- Poker AI gets better as the stakes rise: a garage game isn't hard but doesn't pay much.
- Cheating (a pack switch, on in the western, switchable in Bayhaven): slip in an ace, stack the
  deck on your own deal, peek at the cards of the players next to you. Caught: the man across stands,
  draws and shoots you dead. AI cheats too, rarely; call one out: right, you draw and kill him, no
  shootout; wrong, a shootout. Cheating mustn't be rampant.

## Scopes decide the aim zoom (asked 2026-11-26; done 2026-12-04 by "Weapon components and a gunsmith screen" below: an optic part's `zoom`)
Holding Aim zooms the camera in (render/camera.ts SCOPE_ZOOM, one fixed amount today). Make the zoom
come from the weapon in hand: a scope attachment (a pack noun: its magnification, the reticle it
shows) sets how far the view closes in and how far out you can aim; no scope, a small zoom or
none. Needs weapon attachments: which weapons take a scope, buying or finding one, fitting it, and
the scope showing on the weapon model and the HUD.

## G. Mobile (started 2026-11-29)
The user wants the game playable on a phone, using mobile best practice for this kind of game, without
a gamepad drawn on screen (a visible pad only ever as a testing aid) and without changing desktop play.
No app install or radio re-encodes unless asked.
- G1. (done) The lobby scrolls on phones.
- G2. (done) Touch play (client/game/touch.ts): an invisible floating twin-stick. The left half points
  where to go, on foot or driving (client/game/pointDrive.ts: steers toward it, gentler at speed with
  thumb wobble filtered; pointing behind on the move is a handbrake turn, long rigs brake; behind at a
  crawl backs up; letting go stops; a hard push runs or gallops). The right half aims where you drag
  and fires while held; a quick tap fires once; a still hold in a car is the handbrake. Merged into the
  pad's sticks by Input, so keyboard, mouse and controller are untouched; phones start in touch play,
  a key or the mouse switches it off. In touch play the camera keeps a vehicle centered.
- G3. (done) The phone HUD (client/game/touch.css, all under body.touch; desktop never sees it):
  sized for a 360 px screen, everything in a band along the top. Left: radar, a thin health line,
  pause and phone buttons (drawn SVG icons; the phone shows a dot for unread texts). Right: clock,
  cash, stars, a weapon pill (tap: next weapon), gang standing. Smaller notices, mission panel, feed,
  banners; one action chip when there's something to do. Thumbs keep working with the phone out; its
  home bar is Back. The pause menu lists the touch controls. Shops and the paint shop fill the screen
  with a swipeable card strip and Buy beside Walk out; tables' titles shorten. The city map: drag,
  pinch, tap for a waypoint (hud/mapTouch.ts), legend folded behind "Show". Upright, a once-a-visit
  note that sideways shows more. Fullscreen is asked on a finger lifting (browsers ignore it on landing).
- Next: pausing and reconnecting when the app is backgrounded; mobile graphics defaults; climb and
  descend for aircraft on touch.

## L. Bonnie & Clyde proof of concept (started 2026-11-29; branch bonnie-clyde-poc)

The Bonnie & Clyde game (design doc in Claude Docs) on this engine, as a new universe: Dallas 1930.
Built on its own branch, off main at `pre-bonnie-clyde`, so it can be dropped whole.
- L1. (done) Hand-made maps with roads and buildings at any angle: WorldSpec.map, world/mapTypes.ts,
  world/authored.ts; turned boxes in collision, drawing, radar and map; per-road surface (paved,
  brick, dirt). Generated cities unchanged (byte-identical against main).
- L2. (done) The Dallas 1930 universe (src/universes/dallas): West Dallas, the Trinity and downtown
  by hand (map.ts, laid out with mapKit.ts); period cars as box models; city police only; no phone.
  Everything else borrowed from Bayhaven for now. Play it with `?u=dallas`.
- L3. Traffic and pedestrians on angled roads: the driving AI's lanes and lights, sidewalks, spawns
  (all assume the grid today; Dallas runs with empty streets until then).
- L4. Art: lots of trees and foliage (DH: needs much more; brush, hedges, tall grass, not just
  trees), shacks' porches and fences, downtown cornices, signs, a period palette and look.
- L5. A first story mission: 1.1, the turkey truck.

## M. A living city: people with lives, buildings with owners (asked 2026-12-02)

Every NPC a resident with a home, a family and a job they travel to; every building a place you can
walk into, that someone owns, that can change hands. Started in TlKGames' fork (npc-life, merged
2026-12-02): server/game/census.ts (households with surnames in lots and units, residents with names,
gender, archetype, a job with a lot, shift start and length, role and title), familyNames.ts,
residentPool.ts (residents brought into the world near players, walking and driving between home and
work), householdParking.ts, commute.ts, shopStaff.ts (clerks hired from the census), serviceRoster.ts
(police and ambulance crews on shifts), vehicleRegistry.ts (cars registered to residents, reported
stolen), inspection.ts (click a building or a person to see who lives and works there).
All of M is done (2026-12-02); docs/STATUS.md "A living city" says what each became.
- M1. (done) Personal NPCs: habits (a place near home each resident stops by at their own hour,
  habits.ts) and feelings about players (hurt someone and they're wary or hate you; kill one and the
  family hates you; haters come at you or run on sight, feelings.ts). Not yet: a voice per resident
  (needs voiced civilian lines; there are no civilian talkers yet).
- M2. (done) Home and work: every resident commutes on their shift, positioned along the way from the
  clock alone off-screen (transit.ts), met on the way via a transit index; station riders only where
  the L beats walking.
- M3. (done) Families: couples, children, elders, flatmates, extended families in the census; a year
  passes every RULES.yearDays game days (aging, graduates, retirement, deaths, babies) and a
  death ripples (new head of household, orphans taken in, a firm to the next of kin, an empty home
  for sale; lifeEvents.ts). Not yet: an arrest ripple (NPCs aren't arrested).
- M4. (done) Every plain street-facing building has a generated ground floor (homes, apartments, offices,
  workshops; world/genericInteriors.ts, world/buildingUse.ts), built on the client the first time you
  step in. Places whose pack spec has no `interior` (respray, chop shop, hospital, fire station,
  heliport...) are still solid.
- M5. (done) Housing market: an empty home goes up for sale priced by district and floor area; a family
  buys it after a while; players buy and sell on the phone's Homes app.
- M6. (done) Firms (packs FIRMS) in workplaces, several to a building as suites, owned by a resident, a
  holding company, the turf's gang or a player; buy one on the phone's Business app and the staff
  stay on with wages and a midnight payroll; unpaid staff walk out.
- M7. (done) Professions (packs PROFESSIONS) dress their residents, set shifts and a household's means;
  inspection and the aim label say "Name · Title".
- M8. (done) Household and traffic cars follow means and trade (CARS_BY_MEANS, a cabbie's cab, an
  electrician's van); the poorest often have none.
- Bug (2026-12-02; fixed): red no-parking curb paint now runs unbroken across parking-lot driveway
  mouths (shared/world/driveway.ts paintedCurbs paints every no-parking zone; scripts/props.ts).

## N. Inventory (asked 2026-12-02; done)

Items you carry and keep, beyond weapons and cash: a bag with slots (weight or size limited), things
picked up, bought, stolen or looted (from bodies, cars' trunks, safes), used (food, medkits, tools,
keys, lockpicks), given to or traded with other players, stashed at a property, kept with the
character (saved like cash; lost or partly lost on death or arrest). Needs the item list as pack
nouns (packs hold the items, the engine the verbs), a protocol message, the HUD and phone screens.
- Done 2026-12-02: see docs/STATUS.md "Inventory". Death markers (asked the same day): what falls off
  you when you die lies there RULES.graveLife and shows as a headstone on your radar and map.
- Done 2026-12-02 (asked the same day, for a grid inventory like the looter-shooters'): the phone Bag became a grid inventory screen
  on I / the pad's touchpad, guns in it with equip slots, pockets + rig + backpack (docs/INVENTORY.md).
- Not yet: items for Redrock and Dallas (their packs have none: guns only there).

## Performance pass (asked 2026-12-04; started 2026-12-04, alongside feature work)

Order: Worker A takes the splash screen first. QA/QC measures a baseline of the running game
(numbers, no fixes) and ranks the hotspots. The hotspots then become items for the workers (code)
and the artist (glb sizes, triangle budgets, instancing), interleaved with feature work. Every perf
item reports before-and-after numbers measured the same way. The tester checks nothing regressed.

- **Splash screen load time.** The user wants the splash (front) screen to come up quickly. Measure
  cold and warm load to first interactive frame: bundle size and split, what the front loads
  before it can draw (models, the character's 3D figure, fonts, audio, room lists, /api calls),
  and lazy-load anything the menus don't need. Set a target and add a check that guards it.
- Then the game itself: frame time in the busiest districts in each view, server tick cost with
  6 players, memory, glb sizes and draw calls, snapshot size and bandwidth.
- Candidate (Perf, 2026-12-06): the client's per-frame matrix pass costs about 6 ms over about
  12K objects, on both maps. Not assigned.
- (done #435) Wide-map server tick (Perf, 2026-12-06): station traffic and Doorways.update fixes on
  perf/wide-map-tick (Perf); street crowds back to the old level is sprint queue 39.

## O. Roadmap (asked 2026-12-02; to pick up next, in this order)

- **Quick wins** (2026-12-04): when an agent finishes a big task, it takes the next of these
  small asks before starting another big one. The user's own requests come first:
  1. (done #328) The front-menu once-over (described below under "Returned to the backlog"): no truncated
     labels, the character beside every front menu, a Back row that works on the pad, and the
     per-character games list with Continue and game names.
  2. (done #322) Keno: pressing down from Buy wraps to "Step away", and a click on the board mid-draw can
     be lost (hud/tableRoom.ts).
  3. Map: owned services (a ranch, say) get the green "yours" ring (hud/placePins.ts).
  4. Repo: normalize server/game/room.ts to LF line endings.
  5. Swifty errand robots starting beyond their 60–110 m range (server/game/systems/rovers.ts).
  6. The objective box covers the inspector's name and Activity rows (found by the tester).
  - (Worker C's front-labels walk, 2026-12-06) Controls: the "Action: get in/out..." label is cut off
    at 1024x700.
  - (Worker C's front-labels walk, 2026-12-06) The title menu scrolls once an invite row shows.
  - (fixes/boom-sounds, 2026-12-06) The molotov's glass smash is made in code (src/client/audio/glass.ts).
    The fire whoosh is the recorded CC0 `flame` (Freesound 260554). The user dislikes code-made sounds,
    so swap the smash for one recorded CC0 glass-break (Freesound, id in ASSETS.md): make the `glass`
    voice load the file and delete glass.ts.
  - (Worker B and the integrator, 2026-12-06) CI-only flakes: scripts/bums.ts ("out of every camp's
    reach bums still turn up") and indoors ("the car stopped outside the door", 21.7 m) each fail now
    and then in CI and full runs but pass every time locally. Find the order or timing dependency.
    Until then, the coordinator counts a run whose only failure is one of these (passing locally on
    that sha) as green.
  - (Worker A, 2026-12-06) Trailer homes still draw as boxes in the east country: hook Artist 3's
    trailer_single and trailer_double models (ruralModel) into the house renderer for the trailer-park
    lots (feature/east-country placed the farm buildings already).
  - (the user, 2026-12-06) The driver's arm out of the window: "driver should only have his arm out the
    window if he is shooting. and it goes back in after the final shot .75 seconds to 1.5 random
    number". The driver's arm (and gun) only leans out while shooting, and pulls back in a random
    0.75-1.5 s after the last shot, seen by everyone (#421 lean-out and drivers' one-handed guns).
    Also the user: "the driver should be able to shoot in front of him and about 95 degrees behind
    him". The driver's firing arc runs from straight ahead around his window side to about 95 degrees
    behind (just past square to the car), through the open window.
  - (the user, 2026-12-06) "roadmap top down mini map should not rotate in the direction that the player
    is moving". In the top-down view the minimap stays north-up, whatever the heading-up setting. That
    setting (sprint 3, "Minimap turns with the player") still applies in the chase and first-person views.
  7. A person a paramedic revived still reads "killed by <player>" in the inspector.

- **Performance, sprint 2** (2026-12-04, from docs/PERF-BASELINE.md, which has the evidence and
  file:line for each): spread the hourly work over ticks (fix 6); prune the census at midnight so
  the save stops growing (fix 5); a cheaper shadow pass, re-measured after the draw-distance and
  street-prop fixes (fix 8); merge vehicles' static parts per material (fix 9); server NPC level
  of detail and no allocation in collision near() (fix 10); listing photos rendered small and graded
  in a worker (fix 11); compass skips unchanged frames (fix 12); tow-truck and transit markers sent
  only on change (fix 13). Load time (the perf agent's table L2–L5): generateCity plus ground, water
  and rail in a Web Worker (L2); the first frame's uploads and shadow programs warmed behind the
  veil (L3); the game chunk evaluated when idle or split (L4); three.js in a chunk of its own (L5).
  (Closed 2026-12-04: the warm menu's 50–110 ms "regression" was the previous page's unload in the
  measuring tool, not the game; front-load.ts now settles on about:blank.) The menus still hitch for
  260–440 ms a few times after the city appears: the unsliced pieces in render/cityScene.ts:78–97
  (StaticWorld, GameTables, Interiors, the view block) could get steps() too. (The GLBs are already Draco.)
- **Police sweeps of the homeless camps** (idea, 2026-12-04; the user thinks it could be
  interesting). From time to time the police clear a camp: residents scatter, their shelters are
  taken down, and the camp comes back over the following days. Open questions for the design:
  how often, whether the player can watch, help or hinder, what happens to residents' things, and
  how it ties to wanted level and district mood. Not started; needs a design round with the user.
- **Black squares on a badly damaged vehicle** (tester, 2026-12-04): a damaged (not wrecked)
  ambulance showed two large flat black squares at about wheel height, one floating off the body.
  Not caused by the tire fix (#320): the artist rebuilt the ambulance wrecked and intact and both
  draw clean. Likely a damage effect (under-hood smoke at damage 2+, rim sparks, tire fire) drawn
  without its soft texture. Needs a live, badly hurt ambulance to reproduce.
- **Full code review of the codebase** (asked 2026-12-04; the integrator does it; started 2026-12-04 in its idle time, findings in docs/CODE-REVIEW.md). A read of the whole
  code base against the team's standards: best practices; no monolith files (about 300 lines at
  most, the registry pattern for modes and kinds); no duplicated code, methods, classes or data;
  nouns and verbs (packs in src/universes/* hold names, numbers and looks, and the engine never names
  a pack's ids). Output: a ranked findings list with file:line, what's wrong and a suggested fix,
  grouped into work items. The integrator reports and doesn't fix; the coordinator turns the
  findings into backlog and sprint items for the workers and the artist. Already known: game.ts,
  room.ts and phone.ts are over the size limit (the split pass in "Returned to the backlog").
  Once this review is complete, the integrator also code-reviews every branch sent to it for merge,
  against the same standards (see docs/TEAM.md).
- **Industrial wall kit in one mesh per tile** (perf agent, 2026-12-04): #325's kit parts add an
  instanced mesh per tile per kind (+245 draws at eye level). Merging them per tile would cost about 50.
  Do it after the eye-level draw distance lands, if the guard still shows a cost.
- **Box-built low props cull at 240 m** (QA, 2026-12-04): stop signs, dumpsters and Redrock's barrels,
  crates and troughs get the 450 m pole distance because the near test only reads model pieces
  (breakables.ts:84). A small extra saving.
- **Line-ending rule for the repo** (QA, 2026-12-04): there's no .gitattributes and core.autocrlf is
  false, so an editor that saves a CRLF file as LF makes git show every line changed and every other
  branch conflict (it happened to server/room.ts on the rent fixes). Pick one rule and add a
  .gitattributes, renormalizing in one commit when no branches are open. Replaces the quick win
  "normalize room.ts to LF".
- **Talk polish from the tester** (2026-12-04): in first person within 1 m at 1024×768 the talk card
  sits on the hotbar (card 651–727, hotbar 686–750; keep it above .hud-hotbar as the prompt is); on
  desktop a bubble on the right covers the cash and level (DESK_TOP 64 clears only the compass; the
  right column runs to about y 140); the inspector doesn't say "Knows you" until a feeling exists.
- **Free GPU memory when a city build fails** (QA, 2026-12-04): Stage.dispose() calls
  renderer.dispose(), which in three 0.170 only drops bookkeeping; the partial city's buffers and
  textures stay on the shared context. Dispose each geometry, material and texture (and
  scene.environment) first. Only matters on the failure path.
- **Touch buttons over the compass** (tester, 2026-12-04, pre-existing): in touch play the round
  pause, phone and chat buttons and "LV 1" sit on top of the compass strip.
- **Talk checks skipped in Bayhaven** (QA, 2026-12-04): scripts/meet.ts (about line 125) needs a
  civilian archetype with `talker`, and Bayhaven has none, so the "talks their own lines" and
  "scared talker turns wary" checks are skipped silently. Pick any talker, or fail when none is found.
- **Game mode checked per universe** (QA, 2026-12-04): server/lobby.ts:200 checks a hello's mode
  against the lobby's installed universe's MODES, not the room's universe. The ids match today; a
  mode only Redrock has would become free roam. Use the room universe's modes.
- **Arcade games run slowly** (the user, 2026-12-04): play on the cabinets feels slow.
  The perf agent's profile (2026-12-04, notes: side-session-notes/perf-arcade.md): the slowness is
  the arcade room, not the cabinet games. Inside it the game runs at 14–16 fps (52–59 on the street);
  on a weak machine the game clock also slows. Causes, ranked: (1) render/arcadeFace.ts:110 redraws
  and re-uploads about 22 live cabinet screens 10 times a second (about 225 texture uploads a second,
  50–54 ms GPU a frame). Fix: tick only near, in-view screens a few at a time, one shared canvas per
  room, stop while a box is open. About 15 → 55 fps. (2) The city still renders behind the game box
  (12–14 ms CPU); render it once on open, then rarely. How it looks behind the box is the user's
  call. (3) arcade/screen.ts:132 clamps a frame at 0.1 s, so slow frames lose game time; clamp at
  0.25 s (one line). (4) Two-player lockstep runs at the slower machine's pace; 1–3 fix it. Low:
  cache Holeshot's per-frame rectangles (moto.ts:67). The cabinet games themselves cost under 1.2 ms.
- **Arcade screen too small** (the user, 2026-12-04): a cabinet's game opens in the bar games' box
  (hud/tableRoom.ts) and uses too little of the screen. Use the space: the game as large as the
  window allows, at its own aspect ratio, on desktop and phone.
- **Cabinets closer to the user's own games** (the user, 2026-12-04): the off-road racer cabinet
  is a lighter port of MUDLINE (about 1,700 of its 6,900 lines; the WebGL track renderer, the shop,
  garage and longer tracks were left out) and the delivery run is rebuilt in 2D from Paper Route's
  data (a Godot game, so no code carried over). How close each can get to its source game, and at
  what cost, is to be worked out first (the integrator compares them).
  The integrator's comparison (2026-12-04, notes: arcade-sources-research.md): the racer (about 930
  lines) is MUDLINE's sim, AI, painter and 4 of its 12 core tracks nearly line for line; the delivery
  run (about 640 lines) takes Paper Route's numbers, hazards and rules but no code. Proposed:
  MUDLINE closer in about 800 lines over 3 slices (cabinet sound plumbing with MUDLINE's sounds,
  which unblocks sound for every cabinet; 4 more tracks; a vehicle pick), then suspension and sand
  and an upgrade pick; skip the WebGL track, 3D models and seasons (a close clone is 2,500–3,000
  lines). Paper Route: bring its feel and screens (arcing papers, a real jump, analog speed, solid
  scenery, the week ending on Sunday, the results card, sound) in about 600 lines over 2 slices,
  keeping our own look and rules, because its route game is itself a tribute to a specific arcade
  game. A one-sided street and the angled look are the user's call.
- (done #338) **Reset a character's progress** (the user's ask, 2026-12-04; the user put it in sprint 2; DECIDED 2026-12-04: owned places in
  others' games go back on the market with no refund, dead or jailed characters can't reset, One Life /
  Jail Time rules carry over, the safe deposit box goes, the games list clears but play time stays, and
  callers re-introduce themselves; building in sprint 2): a player can start a character over
  and keep its name and look. Today the Characters screen only offers to delete a character
  (characters.ts:84, hold to delete). A reset would sit beside it: hold to confirm, with a card saying
  what goes. To settle in the design: what goes (cash, bank, cars, record, skills, wanted level,
  rented and bought homes, bought gear and the safe deposit box, games list), and what happens to
  places the character owns in games other people still play. It's the player's own choice, so
  bought things can go with it (the one exception to "bought is owned", stated plainly on the card).
- **Job titles don't match workplaces** (tester, 2026-12-04, pre-existing): for example a butcher at
  Northgate Threads (a clothes shop) and a social worker at a restaurant.
- (done) **A fresh join had a Pistol at 0/0** (tester, 2026-12-04, seen on the camps branch, not caused by
  it): not reproduced on staging; scripts/starter-kit.ts checks a new character and a new guest join with the pistol loaded (60 rounds).
- **Fire looks flat at eye level** (the artist, 2026-12-04): the particle layer (render/particles.ts)
  draws flat horizontal quads made for the top view, so in first person and chase view every fire,
  the camps' burn barrels included, shows flat orange discs instead of flames. Possible fix: a small
  additive flame mesh (crossed quads or a cone, flickered) shown at eye level only. About half a day.
- (done #334, except rate limits and the room cap) **Code review: no safety net at the server's edges** (the integrator's review, 2026-12-04, high; IN SPRINT 1 before rc-1 by the user's call, Worker A, except rate limits and the room cap;
  docs/CODE-REVIEW.md section 1): no try/catch at the socket, HTTP, worker dispatch or tick, and no
  process handler, so one bad input crashes the server or a room. Verified cases: a `null` message
  (lobby.ts:162), `GET /%` (main.ts:48), `constructor` typed at the console (console.ts:54),
  `{t:'in',i:5}` (room.ts:453). Also no rate limits and no cap on room creation.
- **Code review: a corrupt or older save loads as empty and is then overwritten** (the integrator's
  review, 2026-12-04, high, progress loss): persist.ts:78 and :104. The corrupt-save case is IN SPRINT 1
  before rc-1 by the user's call (Worker B, on perf/saves-off-tick); done #333 (the last good save opens
  and the damaged one is kept). The older-version case is intended:
  before release, a save version bump wipes saves. Stash and zoo changes also wait for the 30 s autosave.
- **Code review: progress comes from the browser** (the integrator's review, 2026-12-04): cash,
  garage, gear and fate ids are read from browser storage, so they can be edited; saveProgress drops
  tack (characterStore.ts:120).
- **Code review: copied money logic** (the integrator's review, 2026-12-04, should): "charge cash
  then bank" about 11 times, 4 payrolls, 3 ways to pay later; one money module would replace them.
  A reset loses held Sellow offers.
- **Code review: tow-truck ids in the engine** (the integrator's review, 2026-12-04, should):
  'towtruck', 'wrecker' and 'yardtractor' are named in 6 engine files, and about 1,000 lines of tow
  code sit in the generic driving AI (nouns and verbs).
- **Code review: the cheat console is open to every player** (the integrator's review, 2026-12-04,
  high): consoleAccess returns true (console.ts:15), and commands can target other players. Who
  should have it (host only, dev builds only) is the user's call. Since #391 its output is private and
  since #401 every cheat is announced and the game marked "Cheats used"; access is still open to all.
- **Code review: chopping another player's car is a money farm** (the integrator's review,
  2026-12-04, high): the chop pays out while the owner's garage still re-delivers the car
  (economy.ts:262).
- **Street props: piece looks** (QA, 2026-12-04, from perf/street-props): `vertexColored` and
  `PropPiece.material` are now only a lamp marker (breakables.ts:65). Possible fix: a
  `look: 'solid' | 'lamp'` field and drop the unused material.
- **Stop-sign face batch never culls** (QA, 2026-12-04): it spans the whole city, so it costs one
  draw in every shadow pass. Small; leave it unless profiling flags it.
- **Title menu at small windows** (tester, 2026-12-04, after #328): at 800×600 the cut rows are
  fixed by front-credit (tester, 2026-12-04); at 1280×800 What's new needs a scroll with no hint. Also to decide: the news card is hidden
  below 1100 px wide (and on phones); should it show there?
  Also (Worker A, 2026-12-04): at 375×812 the figure's head covers the Settings and What's new rows.
- **Create character is below the window on a laptop** (QA, 2026-12-04, from front-menus): at
  1280×800 the character builder (a new player's first screen) has 752 px of rows in a 532 px
  column, so "Create character" sits below the window with the scrollbar hidden. Possible fix: a
  fade or arrow at the column's bottom when it overflows, or tighter builder rows at max-height 880.
- **A Bayhaven word in an engine comment** (QA, 2026-12-04, from camps-look): ai/commute.ts:56 says
  "A camp under the L"; make it "A camp (world/camps.ts)".
- **Save capture tick on an aged room** (the perf agent, 2026-12-04, after saves-off-tick): the
  capture (roomSaver begin, room.ts:943) is now the worst save tick, 23–29 ms on an 8-day room (a729a856). Encode
  the rest in slices too and copy the census in slices: about 23 → 5 ms.
- **Saves follow-ups** (QA, 2026-12-04, from saves-off-tick): residentNow copies r.job but not r.side,
  so a second job's change during encoding can mix moments (rare, harmless); setHabits/setOutings walk
  all ~6,200 residents and spots(city) runs on each mid-game newcomer hire, on the tick; commitSave
  doesn't fsync the directory after the renames (.bak covers it).
- **The hourly hitch is now Activities and Population** (the perf agent, 2026-12-04): with saves off
  the tick, the hourly spikes are Activities (up to 128 ms) and Population (86 ms) on a fresh room.
  Needs its own profile first.
- **/evict and /layoff skip households with a car** (tester, 2026-12-04, from camps-look, dev tool
  only): housing.onTheMove counts occupiedLot, which is the home lot for car households
  (householdParking.ts:105), so they always read "out in the street just now". Possible fix: count
  occupiedLot only when it isn't their home lot.
- **Camp people walking home read "Walking to destination"** (tester, 2026-12-04, pre-existing): the
  camp's returning line only shows for someone brought in at the mouth. Give the returning commute
  the camp's says.returning.
- **Code review: the tack store's Feed & care rows can't be bought** (the integrator's review,
  2026-12-04, high, broken now): BuyKind has 'goods' twice (protocol.ts:41/43), so every 'goods'
  buy goes to the item shop (room.ts:469) and the tack store answers "Not sold here." Needs a
  protocol bump.
- **Code review: world generation uses cos/sin/hypot** (the integrator's review, 2026-12-04, high,
  found by reading): against the determinism rule; at lotgen.ts:400 parkClear decides whether the
  city's RNG draws a tree, so a Safari client could build a different city from the server's.
- **Code review: entity rows read by bare index** (the integrator's review, 2026-12-04, should):
  49 places in the client; a slot means different things per kind, and vehicle slot 13 holds two.
- **Swiftbox order polish** (QA, 2026-12-04, from compass-orders): `asked` is never cleared, so after
  stepping out and back in the robot doesn't text again before the 180 s refund; the 180 s in a
  vehicle starts while the robot is still far away, so a player driving to meet it may be refunded
  first (start it within 25 m instead).
  Also (Worker A, 2026-12-04): from some spots the robot stalls short of the player (38 m off behind lot
  buildings for 300+ s); fixed on fixes/compass-orders by a 10-minute / 3-minute-no-progress cap. Edge
  (QA): on the tick the cap hits, a robot already within handing distance refunds instead of handing
  over; check the handover before the give-up.
- **Server safety net follow-ups** (QA, 2026-12-04, from server-safety-net): a player whose own
  position becomes NaN stays stuck and the same system fails every tick (put them back at their last
  good spot or a spawn); during the 8 s of shutting down after a crash the lobby still accepts joins
  and can reopen a room (a `closing` flag answering "The server is restarting"); no script checks
  that a crash really saves every game first (a server-edges case for it).
- **Compass under the job card crowds the HUD** (tester, 2026-12-04, from compass-orders): at 375 wide
  it crosses "LV 1", the level bar and the stars; at 800 wide it meets the bank line. At 375 the job
  card also covers the clock and cash (probably pre-existing).
- **Order refunds go to the bank** (tester, 2026-12-04): Swiftbox orders are paid in cash but every
  refund lands in the bank, and leaving with an order out refunds silently (no text).
- **Code review: Bank screen loses mouse clicks** (the integrator's review section 3, 2026-12-04, must,
  found by reading): while the phone's Bank screen is open, draw() runs every frame and rebuilds the
  row buttons (hud/phone.ts:243, 373-380), so clicks are lost; keys and pad work. Redraw only when
  cash or bank changes.
- **Code review: GPU memory grows over a session** (the integrator's review, 2026-12-04, should):
  dropVehicle never frees the cargo-door and windscreen geometry; upper floors free only materials and
  dispose the shared GLASS material (interiors.ts:294); plain buildings' rooms are kept forever.
- **Code review: pack names in the client** (the integrator's review, 2026-12-04, should): about 35
  sites, e.g. 'wrecker' in vehicleMesh.ts:336 (other universes' tow trucks get no lift fork), and
  "Bayhaven Vehicle Impound", "Bayhaven Mobile" and "Harbor Trust" shown in every universe.
- **Code review: client clean-ups** (the integrator's review, 2026-12-04): unguarded server ids throw
  in the frame loop and inventory (weaponIndex); 13 copies of esc() and 12 money formatters that round
  differently. CLAUDE.md names src/client/lobby/whatsNew.ts, now front/screens/whatsNew.ts.
- **Zoo staff stick at the zoo's east fence** (tester, 2026-12-04, pre-existing, major): staff pin
  against the fence near x≈946 in the keepers' yard for hours, some "Walking to work" all shift and
  never home after it. Likely the walk heads for the lot's east street side, not the gate (874,1088);
  route zoo staff through grounds.gate. Repeat: cheat money 900000, time 10:00, tp 939 1009, buy the zoo.
- **Every newcomer hired at one place is the same person** (tester, 2026-12-04, pre-existing): same
  surname, age and sex (serviceRoster.hire() uses 20+lot%30 and lot%2). Draw them from the Rng.
- **A play link to a saved room that isn't open shows a black screen** (tester, 2026-12-04,
  pre-existing): "No room called X." goes to the hidden #fr-error; show it on the title or reopen
  the room as Continue does.
- **Sellow lists homes that aren't for sale** (tester, 2026-12-04, not yet checked on staging): buying
  home:2490 or home:2523 answers "That home isn't for sale."
- **Dallas can't start** (the integrator's review section 4, 2026-12-04, must, also on main): Dallas
  is in the lobby picker, but installUniverse throws "profession cabbie drives unknown vehicle taxi".
  Fix the pack, or hide it from the picker until it works.
- **Smarter tests** (the user, 2026-12-04; after rc-1 ships, the user's call): stop running every
  script on every push. (1) Each test script declares the code it covers (a manifest); CI and builders
  run only the scripts whose covered files changed. (2) The full suite runs nightly and on every
  release candidate before main. (3) Game code uses game time, never the wall clock (12 server game
  files read performance.now() or Date.now(), including the AI brain, foot navigation and manoeuvres),
  plus a check that keeps it out; that ends machine-speed flakes like burnout.ts and stalker.ts.
  (4) Split CI scripts across parallel jobs. Integrator builds 1, 2 and 4; Worker A does 3.
  Worker A's finding (2026-12-04): population think timers use Math.random (factory.ts:16) on top of the
  wall-clock AI budgets, so every script that depends on passers-by or traffic is nondeterministic; seed
  them from the room's Rng as part of (3). Another load-dependent flake is still in npm test: run 47464385284 on b46cee75
  failed, and the per-script rerun reproduced nothing, so no script is named. Annotate from the first run. Worker A's option: a test-only deterministic mode (fixed work
  counts instead of the wall-clock budgets, think timers from w.rng), set only by scripts; the perf
  agent should look at it. burnout.ts and stalker.ts were made deterministic on an empty street (b46cee75).
  Parts 1, 2 and 4 built (chore/smarter-tests): scripts/tests/manifest.mjs lists each CI check and the
  files it covers; scripts/test-all.mjs runs them (each in its own empty save folder, keeps going,
  annotates each failure from that run); CI plans the checks a push needs and splits them over up to
  four jobs; every check runs nightly on staging and on rc-* tags. There is no nightly run until
  checks.yml reaches main (GitHub runs schedules only from the default branch), so from rc-2 on. The
  coverage globs are hand-written: a file a room or the city reaches that no list names runs every
  engine check, so a gap costs time, not coverage; widen a list when a nightly run catches what a push
  missed.
- **Continue's pane names the owner twice** (QA, 2026-12-04): "Back into Madison Zhang's game (code
  KACC), where Madison Zhang left off" reads better as "where you left off".
- **Code review section 5, scripts and CI** (the integrator, 2026-12-04; docs/CODE-REVIEW.md §5, 3 must
  / 20 should / 10 nice): (1) service-shifts.ts runs its handoff block only in Bayhaven, and CI runs only
  redrock, so shift handoff, relief and the recovery operator's return have no CI coverage. (2) bums.ts:
  flagsOf returns -1 for a missing row, so "he's peeing" passes even when the bum is absent. (3) Fixed
  (chore/smarter-tests): persist.ts reads GRIDLOCK_DATA on each save, so scripts that set it after their
  static imports (smoke.ts and 12 others) no longer touch the real ./data, and the runner gives every
  check its own empty save folder. Also: the check helper is copied 106 times with no shared harness.
  Fold into Smarter tests.
- **What's new detail can't be scrolled with a controller** (Worker A, 2026-12-04): fixes/rc1-front made the
  detail pane scroll with the mouse wheel only; a pad player can't reach long entries' last lines.
- **Hospital ambulance parks across the front door** (tester, 2026-12-04): a player who respawns inside and
  waits for a Swiftbox order may get a refund because the robot can't get in.
- **Menu polish from #335** (QA and the integrator, 2026-12-04): Enter/A on an opened update line could
  close it; the "Every update" subtitle could read "335 updates since Dec 2"; with the mouse resting over a
  list, a key jump hands focus to the row that slides under the cursor (ignore hover until the mouse
  moves); the right-stick panel scroll speed depends on frame rate; text rows take focus but do nothing.
- **Reset follow-ups** (QA, 2026-12-04): move clearStartedOver's Holdings building out of room.ts into
  startOver.ts; at open, also collect keys from registry owners, firms, zoos and housing (a character with
  holdings but no profile is only cleared on next join); firms.release should call onChange so other
  phones update; zoo release keeps ticket/today/yesterday, so a new owner sees the old owner's numbers.
- **Voiced 'meet' briefs for the gang callers** (the integrator, 2026-12-04): no gang caller (Nico, Lupe,
  Declan, Danny, Eleni) has lines for the Sit-Down (kind 'meet'), so phones can't offer it until they do.
- **Red halo streak through lit signal lenses at night** (QA, 2026-12-04, pre-existing): a flat red halo
  disc shows as a thin horizontal streak from street level.
- **Tighten the draw guard's triangle limits** (perf agent, 2026-12-04): after street props, eye level draws
  about 2.5 M triangles against limits of 5.2 M (top) and 6.6 M (eye level); the agent offers about 10% over the
  new counts.
- **Hold-to-confirm runs on frame count** (tester, 2026-12-04, pre-existing, menu.ts): it adds 1/60 s per
  frame, so Delete and Start over take about 4.6 s at 20 fps and over 40 s in a busy tab. Count real time.
- **A dev cheat to skip or finish the Swifty story** (tester, 2026-12-04): a new character's "Four Minutes"
  blocks payphones, and every server restart resets the story, so payphone jobs can't be reached quickly in
  testing.
- **Capture the shared dev server's output** (coordinator, 2026-12-04): the :5228 tsx watch logs only to a
  detached console, so a crash's stack trace is lost. Log to a file the team can read.
- **input.ts is 438 lines** (Worker A, 2026-12-04): over the ~300-line ceiling; split it (pointer, keys,
  pad) when it's next touched.
- **Busts can't be tested in play** (tester, 2026-12-04): `cheat wanted 1` drops to 0 on the next tick unless
  police see you (level 1 is exactly heat 10), and a nearby officer never engaged. Set heat a little above the
  line and reset seenT; a bust/jail cheat would help.
- **Character card shows "One Lif"** (tester, 2026-12-04, pre-existing): the Rules value is cut off at 1280×800.
- **Start over gives no confirmation** (QA, 2026-12-04): for a character with little, the screen looks the
  same after the reset; a short line such as "<name> is starting over." would confirm it.
- (done #342) **Street door leaves swing out through solid walls** (the user saw it, 2026-12-04; the artist diagnosed it;
  on main too; the user put it in sprint 2): world/doors.ts gives each 1.6 m street gap two 0.8 m wooden leaves, but the building's outside
  only paints a door on a solid wall, so when someone walks out the leaves swing through the wall (the
  "Hogwarts doors" look), beside a house's painted door or in front of a flat's glass doors. Every street
  door does it. Fix ideas: draw a street door's leaves only while you're inside, or open street doors inward
  only. Notes: side-session-notes/doors-over-wall-diagnosis.md.
- (done #358, #361) **Traffic pops in beside and behind fast drivers** (the user's ask, 2026-12-04): driving fast, cars appear
  alongside or behind the player instead of further ahead. Spawn them sooner and further out (check the
  server's spawn ring and the client's vehicle draw distance after #326; both count).
- (done #356) **Stray gamepads drive the avatar** (Worker A, 2026-12-04): on a PC with a DualShock 4 plus flight-sim
  devices, the game read pad.rt = 1 and a left stick held fully right, so the avatar fired and walked on its
  own whenever the window had focus. Check gamepad.ts: read only the real pad (mapping 'standard'), and add a
  dead zone plus a "has this axis moved since connect" guard for triggers and sticks.
- (done #343) **A dropped bought item loses its "bought" flag when picked back up** (tester, 2026-12-04, possibly
  pre-existing): it then counts as found, not bought, against the rule that bought gear is owned for good.
  Check before sprint 3 work on items.
- (done #343) **Swiftbox "your pockets are full!" when they're empty** (tester, 2026-12-04, #340 wording): said when the
  item is just too big; "you don't have room for it" fits both.
- **Rounded character forms rolled back** (the user, 2026-12-04): the user didn't like the Blender body
  forms on people (b8f410ec, street audit P2) and asked for the blocky box pieces back. Don't reintroduce
  rounded body forms without asking. (Rolled back in #346.)
- (done: molotov bug #364, C3 #365, C1 #366, C2 #367, C4 #368) **On-foot combat pass, chase and first person** (the user's ask, 2026-12-05; sprint 3; the tester's assessment,
  notes tester-combat-pass-staging-2026-12-05.md). In slices:
  - **C1. Feel and feedback (client).** Recoil at eye level (a per-weapon kick that settles, spread growing with
    sustained fire and movement); explosion shake at eye level by distance; taking hits (a red edge scaled to
    damage, a direction arc, a flinch, a sound); landing hits (a crosshair tick, an X on a kill, a sound, the
    target flinches); a readable crosshair (sized to the screen, outlined, shown whenever a gun is out); the
    chase camera over the shoulder with a weapon out (a shoulder swap); your own health bar hidden at eye
    level; no talk prompt over hostiles or with a weapon out; switch lower-and-raise and a reload ring;
    kill notices keep names' capitals; a dropped gun isn't picked straight back up.
  - **C2. Grenades.** Choose the distance (camera pitch at eye level, the cursor's distance top-down; hold to
    aim, release to throw); a dotted arc and a landing ring with predicted bounces, red when you're inside;
    a higher launch (35–45°); less bounce off walls; rolling friction; thrown from the hand with a wind-up and
    a small spinning model; a proper explosion at eye level (shake, fireball, dust ring, debris, smoke,
    muffled sound close); blasts blocked by walls (doors and windows let through); cooking (the fuse starts
    when you aim, shown as a ring); the HUD shows a count, not a clip with "Reloading".
  - **C3. First-person weapon in view.** A box-model weapon per class with sway, kick, a reload dip, a switch,
    and an arm for throws and melee (blocky, to match the people).
  - **C4. Fights.** Enemy AI: bursts with gaps, a wind-up on first sight, sidesteps, cover at a car or corner,
    at most two firing at once; slower walking and tighter spread while aiming; light cover (aiming into a wall
    or car hugs it, aiming leans out); pad aim help that slows near a target (the mouse stays raw); heavier
    melee (a hit pause, a stronger flinch, an impact flash, a finisher); police at 2–3 stars fight rather than
    walk up and cuff.
  - **Bug (do first).** Molotov fire kills from full health in under a second through armor: six fire patches
    each hit every quarter second. One fire hit per person per pulse, armor takes part of it, a clear on-fire cue.
- **CI misses the delivery-robot checks** (the integrator, 2026-12-05): scripts/rover-orders.ts and scripts/rovers.ts
  aren't in scripts/tests/manifest.mjs, so CI never runs them (the #349 map checks included). Add both (rover-orders
  weight about 8, a longer timeout), covering the server's roverOrders, rovers and roverMinds systems.
- **Downed players and the ambulance** (the tester, 2026-12-05, from the revive test): a downed player's body never
  calls an ambulance (dispatch.ts:109), and station ambulances took 20–46 s or never came, so the 30 s down window
  usually runs out before a medic can revive. Options: let a downed player call one, or hold the count while one is
  on its way. The user's call. Done #397: an ambulance is called as soon as you go down, and the window is three
  minutes (Redrock's doctor is the item below).
- **Card-table run-out wording** (QA, 2026-12-05): the away run-out notice has two colons (cardAway.ts:95). Suggested:
  "Out of time at {table}. Your hand stands (Dealer wins). Miss 2 more and you're cashed out."
- **A click through a closing screen may fire a shot** (Worker A saw it, 2026-12-05; the tester couldn't repeat it):
  after clicking Cash out at blackjack the pistol showed 14/45. Suspect input.ts:116-118: a first-person canvas mousedown
  fires once pointer lock is retaken as a screen closes. Untested with the mouse locked.
- **Stray-pad help names** (QA, 2026-12-05): before any pad is touched, Pad.name comes from the first standard device,
  maybe a stray, so the help may show the wrong family's button names until the real pad is touched.
- **Top camera at Normal sees past the no-spawn ring at speed** (Worker A, 2026-12-05): above about 30 m/s on 16:9,
  and sooner on ultrawide, the top view's leading edge passes the 85 m spawn ring, so cars can appear on screen.
  High and Highest are capped (#363); Normal isn't, because that would change the GTA2 camera.
- **Redrock's doctor is too slow** (integrator, 2026-12-05, after #397 medics): in Redrock the doctor reaches a
  downed player at only 1 of 8 spots within the 3-minute window, and the stretcher run never happens (it
  couldn't make the old 30 s window either). Needs a faster way out for the western's doctor (a buggy or
  horse, posted nearer town, or more doctors) and the medics check run for Redrock too.
- **Parkour in Redrock** (integrator, 2026-12-05, after #389): `parkour` for Redrock fails its vault, fence, crate
  and too-high checks because it finds no matching wall, fence or crate in the western's town. Either the
  script needs Redrock targets (hitching rails, corral fences, barrels, porches), or Redrock has too
  little to climb and needs some. CI runs parkour in Bayhaven only.
- **Rain falls through things overhead** (the user's ask, 2026-12-05): rain comes straight through the
  elevated railroad tracks and anything else above the player (overpasses, awnings, bus shelters,
  roofs and canopies), so standing under cover still shows rain falling around you. Rain should stop
  at whatever is above: dry under the L and other cover, with the drops landing on top of it (and
  dripping off the edges, if cheap). Check which overhead pieces the rain needs to know about (a
  height map of cover per area is likely cheaper than per-drop tests) and the cost at eye level.
- (done #357) **Sellow needs work** (the user's ask, 2026-12-05): (1) a listing doesn't say which floor an apartment is
  on (show the floor and unit, and the building); (2) every listing can be bought from the phone, without
  having to go to the property (today door-bought places, ranches and zoos still close in person); (3) the
  user couldn't work out how to buy an apartment at all: make the path obvious (find it in Sellow, buy it
  there, "take me there" to your new door). Fold in the open bug "Sellow lists homes that aren't for sale".
- (done #349) **Track a Swifty delivery on the map** (the user's ask, 2026-12-05): like a vehicle delivery, a Swifty order
  shows its robot on the map and radar on the way to you, with the dotted route line from it to you, until
  it hands the order over.
- (done #352) **First-person field of view slider** (the user's ask, 2026-12-04): a slider in Settings (front Settings and
  the pause menu, in the settings registry, stored on the device) for the first-person field of view, with a
  sensible range and default. Applies on foot and in vehicles in first person.
- (done #352) **Mouse sensitivity settings** (the user's ask, 2026-12-04): sliders in Settings for mouse sensitivity
  (looking in the chase and first-person views, and aiming), with an invert-vertical option and a matching
  pad look sensitivity. In the settings registry, stored on the device.
- **Walk styles** (the user's ask, 2026-12-04): players choose how their character walks, about ten styles,
  and the character builder shows the walk as you pick it: some normal (casual, brisk, relaxed), some
  street (a gangster swagger, a slow roll), some silly (a strut, a waddle, a bounce), and a limp. Walk and
  run cycles both follow the style; it's part of the saved character and other players see it. Styles
  are pack nouns (a list of gait parameters), the engine poses them.
- (done #351) **Zoom in and out in the chase view** (the user's ask, 2026-12-04): the third-person camera's distance
  can be zoomed in and out (mouse wheel, a pad equivalent), within sensible limits, remembered per device.
  While the phone is open the wheel scrolls the phone instead.
- **Traffic fades in at the send edge** (artist, 2026-12-04, after traffic-popin): about 50 vehicles per 90 s
  still appear at the 250 m send range. A short client-side fade-in (or a longer send range along the view)
  would hide it.
- **Far ground chunks: small leftovers** (QA, 2026-12-04, far-ground): far chunks also build their brush
  (Redrock bush draws; skip it at FAR_PX, add on refine); eviction counts only texture bytes (add a chunk
  cap); the land plane has no wet sheen.
- (done #359) **Default radio station** (the user's ask, 2026-12-04): a setting for the station the radio plays when you
  get into a car, any station or Off. It lives in the settings registry (front Settings and the pause menu),
  stored on the device. A car someone already tuned keeps its station.
- (done #355) **Tanks seat six** (the user's ask, 2026-12-04): a tank holds six people (driver plus five). Check how
  riders show and get out (hatches), and that the seat count lives in the vehicle's pack entry.
- **Drive through fences** (the user's ask, 2026-12-04): players can drive through fences. A car hitting
  a fence at speed knocks that run down (panels and posts fall, with debris) instead of stopping dead, and
  the car loses some speed and takes a little damage. Check which fences are solid today (yards, the zoo,
  the airside fence, farm fences) and whether a few should stay solid (a prison or a heavy security fence).
- **Locked cars, lockpicking and hot-wiring** (the user's ask, 2026-12-04): parked and driven cars can be
  locked, and the dearer the car the likelier: the cheapest locked 35% of the time, the dearest 95%,
  scaled by value between. Players can learn to pick locks and to hot-wire (a skill learned, not just
  owned), and a lock pick gun is for sale. Today no car is ever locked. Open for planning: how a player
  learns each skill (practice, the XP unlocks in xp.ts, a teacher), how long picking and hot-wiring take
  and how they can fail, car alarms and witnesses calling the police, smashing a window as the crude way
  in, and keys (an owner's car, a stolen key fob).
- **O-Me: a cash-transfer app** (the user's ask, 2026-12-04): a phone app for sending money to other
  players, in the style of the peer-to-payment apps but our own name (O-Me) and look. Pay a player
  from your bank balance, request money from one, a feed of payments with a short note each. Today
  the phone has no way to send cash. Open for planning: whether residents can be paid with it too,
  limits, and whether the police can trace it (dirty money).
- (done) **First-person aim in any direction** (the user's ask, 2026-12-04): at eye level on foot (first
  person and the chase view) the gun points where the view's middle is, up and down too; the input carries
  the pitch (BTN.eye), the server's hit check follows it in 3D (shared/sim/aimRay.ts, combat/fire.ts) and
  the crosshair sits where that shot lands (client game/freeAim.ts). Top-down stays level.
- (done #354; reviving anyone #390) **Players revive players** (the user's ask, 2026-12-04; the user put it in sprint 3): any player can revive
  another player, whether they're in the same crew or not. Today only paramedics revive, and only residents.
  Decided by the user: a killed player goes down for a window before WASTED and is protected while down
  (no further hit finishes them); the reviver gets no reward; in One Life a revive in time keeps the life.
- (done #348) **Minimap turns with the player** (the user's ask, 2026-12-04): by default the minimap rotates as the
  player changes direction (heading up). Add a setting to switch it back to a fixed north-up map. The full
  map stays as it is unless the user says otherwise.
- **A speedway, after the east expansion** (the user's ask, 2026-12-05: "add a speed way once we finish the map
  expansion"). A motorsport complex out in the new rural east: a stock-car oval (banked turns, pit road,
  grandstands) combined with infield and outer road courses for open-wheel and GT-style racing, sharing
  the oval's straights the way real combined circuits do. Our own name and look, no real series or
  brands. Races players start and join, with lap timing and NPC fields; ties in with the tuning garage and
  street races. Start after Worker A's feature/east-country lands; needs a plot agreed with them.
  (East country, #436, reserves a plot for it.)
- **Big asks on the sprint board** (the user, 2026-12-05/06). Each has its detail in docs/SPRINT.md;
  these lines only point there so the backlog lists them:
  - (done #436) East country: the island's east from suburbs to farmland, plots for the prison, livestock auction,
    packing plant and speedway (feature/east-country, SPRINT Now, Worker A).
  - The prison, then a jail timeskip and a jailbreak (SPRINT queue 10 and 12).
  - Ranching, then the livestock auction and the slaughterhouse (SPRINT queue 13).
  - Nicky Claus: in December he and his reindeer fly over the city dropping gifts, chased (SPRINT
    queue 20; docs/SANTA.md).
  - El Gordo de Navidad, a December mission escorting Nicky Claus (SPRINT queue 25; docs/SANTA.md).
  - Kids in the city and the Bayhaven Children's Home; kids can never be hurt (SPRINT queue 24).
  - The Swift watch, a Swiftbox smartwatch that tracks you and talks (SPRINT queue 36).
  - (done #438, #439, #440) Trailer physics: realistic trucks and trailers, backing up included (SPRINT queue 31).
  - Crouching (SPRINT queue 32).
  - Blunt melee overhaul (SPRINT queue 37). Slices done: swings #423, animations #426, block and
    dodge #434; NPC and police melee still to do.
  - Working bay doors on the industrial roller shutters (SPRINT queue 33).
  - Fireworks on New Year's Eve and the Fourth of July (SPRINT queue 22).
  - Corn fields on the farms, and a scarecrow (SPRINT queue 23).
  - Snowmobiles: the model is in the pack (art/sled.py, no roles yet); the feature is SPRINT queue 11.
  - Horse-drawn sleighs and sleigh horses on snow (SPRINT queue 19).
  - An ice rink (SPRINT queue 14).
  - (done #415, #420, #425, #432) The tuning garage: paint finishes, tires, engines, suspension and
    nitrous, decals and armor.
- **Street races across the city** (the user's ask, 2026-12-04; backlog, not sprint 3): race routes laid
  through the city's streets, with start points scattered all over town, in the open-world style of big
  crime sandboxes. A player starts a race and invites the others; whoever accepts is brought to the start
  line. Open for planning: how a race is found and started in-world (no ground rings), checkpoints, cars
  (your own or provided), stakes or prizes, traffic and police during a race, and which universes get it.
- **Horses out of scale** (the user's ask, 2026-12-04): in Redrock the horses aren't in proportion to the
  people and the world around them. Size them against a rider and the doorways, hitching posts and wagons
  (check the horse model's scale and the rider's seat height in src/universes/redrock/vehicles.ts and client.ts).
- (done #344) **Homeless camps look too organized** (the user's ask, 2026-12-04): the camps under the L read as neat
  rows. Make them messy: tents and tarps at odd angles and spacing, uneven clusters, clutter spilling
  between them (carts, bags, crates, bedding), nothing lined up. Scatter them about a bit; today it's all
  too uniform. The user set it for sprint 3.
- (done #347) **Finding other players** (the user's ask, 2026-12-04; top of sprint 3): (1) player icons on the map
  should be larger. (2) In the chase (third-person) and first-person views, other players are hard to find:
  the markers still work the top-down way. They need markers made for those views, readable at eye level
  and at a distance (in-world, no ground rings). (3) Click a player on the map to set a waypoint that
  follows that player around.
- (done #341) **Mouse cursor on foot, so keyboard-and-mouse players can use the phone** (the user's ask, 2026-12-04;
  the user put it in sprint 2): today a keyboard-and-mouse player on foot can't work the phone because the cursor is
  locked away. Give the cursor back while running around so the phone can be clicked. Keep the GTA2 feel:
  no cursor aiming, right-mouse hold still turns the facing, left click still fires.
- (done #360) **Swiftbox robot stuck behind a crowd** (tester, 2026-12-04; sprint 3 candidate): a robot whose path is
  blocked by a parked car and a crowd stands still for 180 s and refunds. WIP on fixes/rover-unstick a332caca
  (Worker A): a repeatable case in rover-orders.ts (fails every time on the old code), a two-leg step aside
  written but untested, and a stuck clock that restarts after a way round without freeing a pinned robot.
- (done #353) **Bar games: step away and come back** (the user's ask, 2026-12-04): in pool, darts and shuffleboard a
  player can leave the table mid-match (to change the jukebox, say) and pick the match back up. Today
  walking away forfeits (barGames.ts). Instead each turn gets a 60-second clock; if it runs out while the
  player is away, that turn is skipped, not the match. Open for planning: whether the card tables work the
  same way, and whether many missed turns in a row should still end in a forfeit.
- **A fleeing animal tramples people** (Worker A, 2026-12-04): a fleeing panther's steer() avoids only
  cars and players, so it can trample its prey or passers-by.
- **Swifty mission banner covers the compass on phones** (QA, 2026-12-04, pre-existing): on a 375-wide
  phone, .hud-mission (18–82 px) draws over the compass, clock and cash.
- **Two rented homes in one zone read the same** (QA, 2026-12-04): the lease texts say "your rented
  home in Riverside" for both. Adding the street name would separate them. Rare.
- **Older What's new entries that name inputs** (the integrator, 2026-12-04): #322 ("Tap or click a
  number…") and an older one ("press Hitch"). Reword with the prompts clean-up.
- (done #431, unpinned) **Prompts clean-up, first: the pinned first-person entry** (QA, 2026-12-04): What's new #145
  ("First-person view (try it)") is pinned, so it's the first text every new player reads, and it
  names keys (backslash, W and S, A and D, the left button, Esc, the right stick). Do it first in the
  prompts clean-up, or unpin it once the first-person view is no longer news.
- **Characters on a phone shows no figure and no details** (tester, 2026-12-04): you can't see a
  character's look or record before picking one. Possibly a compact card for the one with focus.
- **Traffic lights glow into the haze at night** (the user's idea, 2026-12-04; not decided): past the
  450 m cull, from dusk, each signal's lit lens draws as one colored point (red, amber or green,
  following the light cycle) out to the fog's end, with no housing, like the lamp halos already do
  (lampLight.ts, one draw). By day the heads cull with their poles. The artist estimates half a day and
  one extra draw at eye level at night. Waits for the user's verdict on how the lamp halos look at dusk.
- **Chat box Escape error** (QA, 2026-12-04, pre-existing): closing the chat with Escape throws
  "NotFoundError: Failed to execute 'remove'" at hud/hud.ts:198 (from 205); close() runs twice, from
  keydown and blur. Check input.isConnected before remove().
- (done) **Rejoining hands out the starter kit again** (tester, 2026-12-04, pre-existing; confirmed again on
  the safety-net branch: every join adds 60 pistol rounds, 645 → 705 → 765 → 825, and the save keeps
  them; equipStart runs on every join (room.ts:370); sprint 2,
  high): equipStart (server/game/systems/players.ts:279) runs on every join, so stashing your pistol or
  keeping one holstered and rejoining gives a new pistol or doubles the ammo. Give the kit only to new
  profiles or to players with no sidearm. (Done on fixes/rejoin-starter-kit: room.ts join gives the kit only when no gear is saved
  for the character or guest, else arms them from their gear; scripts/starter-kit.ts checks three rejoins.)
- **Renting polish** (tester, 2026-12-04): you can't find your own home (homeDoor falls back to a road
  node 4–6 buildings share; a map marker or a real door per lot); the building inspector shows a
  rented unit as "No current residents"; Move out has no confirmation; a small lobby leaves almost no
  room to place things; the placement prompt starts lowercase; texts are stamped a day early at
  midnight (phone.ts:184); "Midtown / Midtown" with no photo; no For-rent filter; "Projects" vs
  "Ashgrove" for the same listing; at 800×600 the bag overflows when the box is open.
- **Prompts clean-up** (asked 2026-12-04). Go through every prompt and instruction a player reads:
  interaction prompts ("E Talk · Name", "Help · Unit 404"), HUD hints, phone and menu text, tutorial
  and mission texts, and changelog entries. For each one, decide whether it's needed at all (no
  hint clutter) and whether the wording makes sense to a new player. Never hard-code a key: when a
  prompt must name a control, it says "Press {action_button}" and the game fills in the right key
  or pad button for the player's current input (keyboard, mouse, gamepad, touch), from the controls
  table (client/game/controls.ts). The changelog needs the same token, filled in when it's shown.
  Unclear phrasing to fix includes "Look at one" (it means inspecting a person or place with a
  click) and "press E" across old changelog entries. Watch for controls that change with the view: inspecting
  with a click only works top-down, and the same click fires a weapon in first and third person, so
  a prompt must say which view it means. Output: a list of every prompt with keep,
  reword or remove, then one pass that applies it.
- **Lit windows read as white panels at night** (QA, 2026-12-04): every shed's lit clerestory
  and office panes, and lit doors, are flat, evenly bright rectangles (near-white, some bluish).
  Against dark brick they read as painted panels, not light behind glass. Suggested: dimmer, one
  warm fluorescent tint (about 0.75/0.72/0.6), a soft vertical gradient or slight noise per pane,
  and the same for lit doors. How many are lit is right.
- **Street trees** (note from QA, 2026-12-04): today no city tree stands within 4 m of a road. If
  sidewalk trees are added, use street species (no spruce in a tree pit).
- **Industrial yard dressing** (2026-12-04, the artist's proposal): the yards between warehouses
  are bare asphalt from above. Add pallet stacks, drum pallets, dumpsters, IBC totes, a propane
  cage and parked forklifts. These need a worker for placement and collision boxes (like the camp
  props) and the artist for models; drums, pallets and a skip already exist in the park set.
- **Talk to anyone, slice 2 additions** (from the slice 1 test): other players nearby see the
  reply bubble (the card stays private); in chase view up close, your own body hides the person.

- **Returned to the backlog by the wind-down** (2026-12-04). Started or planned,
  not finished. Each is described further down or in the notes named here:
  - (done #331, #332, #344) Homeless camps, slices 1–3: no code yet; the systems map is in side-session-notes/camps-systems-map.md.
  - Fishing boats and a fishing game: six slices planned further down.
  - Swiftbox stint easter egg (which residents worked for Swiftbox, and under what names).
  - Swifty robots leftovers (slice 5 ordering shipped, changelog 313):
    - Robot sounds: motor whirr, lid latch, wheel bumps, mixed quiet. Three CC0 Freesound
      candidates were picked (264592 servomotor, 381854 suitcase latch, 570095 trolley wheels);
      none are downloaded yet. A download needs the user's OK.
    - Ordering from shops: only the phone app orders. Shop counters can't send a robot.
    - Orders come to where you stand, not to your home's door. While you're in a vehicle the robot
      waits beside you and never hands over.
    - An order is lost without a refund if you leave the game before it arrives, or if the server
      restarts (the order book is in memory; server/game/systems/roverOrders.ts). (Leaving refunds
      it since #336; the restart case is unchecked.)
    - Errand robots sometimes start a little beyond the 60–110 m errand range (pedSpawn's radius;
      server/game/systems/rovers.ts `ERRAND`).
    - Pitched in docs/STORY.md, not built: awake robots swarming you, jamming your phone, Unit 404
      putting a bounty on you, and the uprising during a depot blackout.
    - Seen only headless: hostile awake robots attacking, and the fleeing attitude.
  - Blender dumpster model.
  - City stats checks: 6 buildings with no street front, and the dead end at 639,1499.
  - Failing checks (semi-recovery and stolen-vehicles were fixed in changelog 319). CI on staging
    6e936068 (run 47452766680) found six that fail. They are parked (`skip`) in
    scripts/tests/manifest.mjs until fixed, so CI stays green; remove the `skip` in the change that
    fixes each one.
    (persistence.ts was fixed by perf/saves-off-tick, changelog 333, and is back in `npm test`.)
    - scripts/burnout.ts and scripts/stalker.ts: deterministic now (5234ee4c); left out of
      every-push CI by the user's call; they join the AI set when the smarter-tests plan lands.
      (They had failed CI on b82570cb because of the random population: Math.random think timers
      and wall-clock AI budgets. They now run on an empty street.)
    - `scripts/universe.ts redrock shop-staff`: an `assert.strictEqual` expects 394, so the
      western's shop staff count or a hard-coded place id no longer matches its city.
    - scripts/heavy-tow.ts "inside of turn": the loaded bus swings into the queued sedan and the
      escape search (driving.ts clearTowRoad) wipes the route. Bisected to e365f17 (handbrake
      turn rate and scrub retuned); the wheel-lift rig needs retuning to the new handbrake.
      Now its own backlog item, "Heavy tow maneuvering since the handbrake change" (end of this
      section); the check's test-setup fixes are on fixes/towing-checks.
    - scripts/tow-yards.ts:232: a returning wrecker waits forever behind an occupied bus held in the
      middle of a junction. Now its own backlog item, "Tow trucks stuck at a held junction" (end of
      this section). (npc-tow is fixed and back in every run since fixes/towing-checks.)
    - scripts/service-shifts.ts:138: an outgoing recovery operator doesn't reach their next
      place in ten minutes. This is new on staging (it passed in changelog 276).
    - scripts/placing.ts (never in `npm test`): "a pot down (You can only put things down in a room of yours.)".
      Suspects: server/reset.ts settle clearing owners, owned places in Profile.places, the room.ts merge.
    - The tow scripts still hard-code places in some scenarios (heavy-tow's junction scenes,
      tow-yards). The next layout change will break them again unless they find their places by
      shape (heavy-tow's curb scenes now slide with the recorded curb space).
  - (done #328) Front-menu once-over, not started: no truncated labels on any front screen (the view rows
    in shared/roomSettings.ts), the selected character posed beside every front menu, a visible
    "‹ Back" row on every submenu that also works with a gamepad, and a per-character games list.
    That list covers saved history, Continue at the top of the main menu, "Your games" with
    last played and who's there, game names set by the host and shown in the browser, and a
    count of games on the character card. It replaces the code-only Recent list in
    front/rooms.ts.
  - Organic population, not started: local hiring first, and a post can stay vacant (the place
    runs thin). Out-of-town commuters fill open jobs (see "Out-of-town commuters" below).
    Migration ticks over game days: people move in for open jobs and affordable homes, leave
    after long joblessness, unpaid rent or a rough city, and the broke can end up in the
    homeless camps. The levers are pack RULES (job pull, rent pressure, crime push), not targets.
    Inspection adds "Moved here <date>" and "Commutes from <Town>". Checks: population drifts
    plausibly over N days on two seeds, unemployment is above zero, and commuters appear when
    labor runs short. Today the census has no jobless working-age adults at all (assignJobs
    plus room-load hiring take everyone).
  - Bug: characterStore.saveProgress never saves `tack`/`groom` to the browser.
  - Horse country leftovers (horse trailers shipped, changelog 311):
    - Horses aren't drawn inside a trailer: they're kept in the registry while boxed
      (server/game/systems/horseboxes.ts), and the client draws an empty box.
    - AI drivers never load horses: ranch hands don't trailer stock, and `horse_rig` traffic runs empty.
    - Trailers are sold only on the back of a dually (Prestige Motors `horse_rig` / `goose_rig`), not
      on their own. None stand parked at the ranches, because the yard pad is where bought horses
      are delivered (shared/world/ranch.ts).
    - Only your own registered horse can be loaded, so a stolen horse can't be trailered to the glue works.
    - A trailer only jackknifes while reversing (server/game/systems/trailers.ts). A crash at speed
      doesn't fold it. (Part of trailer physics, SPRINT queue 31.)
    - If a trailer is destroyed with horses in it, they reappear where they were loaded, unhurt.
    - In-game, only seen spawned by cheat: horse_rig AI traffic, the gooseneck's turning, and
      unloading on the client.
    - The ranch's Blender art borrows the zoo's `zoo_brick` and `zoo_hay` materials
      (art/ranch_buildings.py, art/ranch_pieces.py). Recoloring the zoo would recolor the ranch.
    - Walk-in barn leftovers (slice 1, walking in, shipped; described under horse country below):
      - Slice 2, horses in stalls: stable your horse at the tack room in a stall of its own (saved)
        until you whistle it out, and the ranch's own horses fill the empty stalls at night.
      - Never seen in the browser: the barn model's three parts (art/horse_barn.py), the roof and loft
        cutaway (render/groundsCutaway.ts), the tack room's door leaves, the ladder's floor menu.
        Checked headless only (scripts/barn.ts) and by the Blender export. The worktree three.js
        issue below applies.
      - render/interiors.ts now keys rooms by interior index, not building, so grounds rooms fit.
        Street buildings' cutaway after that change is type-checked only.
      - The feed rooms at the aisle's ends are empty and closed off. Only the ranch barn has an
        interior; the hay shed and the zoo's buildings are still solid (world/grounds.ts `rooms`).
  - Town square and courthouse, slice 4 (court dates, fines, parole; described in full under
    Town square and courthouse, further down). Slices 1–3 shipped (#292 the squares, #302 civic
    buildings, #304 their staff, #314 market days). Bail for Jail Time sentences shipped on its own
    (#408: from your bank in the cell, a friend at the Bail bonds office or the Bail app, or a bondsman),
    and checking out early (#410); court dates, fines and parole are still to do.
    - Court dates and bail, plea and trial, and bench warrants, for Jail Time characters only.
    - A fine for every other bust, which the player has to pay. What they can't cover is owed and
      paid at the courthouse clerk's window. Unpaid past its due date, it becomes a warrant. The
      owed amount shows on the card and HUD. Bought gear is never taken for it.
    - Early release for good behavior, less likely the more times the character has been jailed.
    - Parole after early release: check-ins with a parole officer at the courthouse. A missed
      check-in or a new arrest sends them back. Kept in the fate file (server/fate.ts) and shown on
      the card.
  - Town square and courthouse rough edges:
    - Never seen in the browser: the porticos (render/civicView.ts), the civic staff at their posts,
      the market stalls (render/marketView.ts) and their traders. Checked headless only
      (scripts/courthouse.ts, scripts/market.ts) and in Blender renders. A Vite server started
      from a second worktree loads three.js twice, so models came up empty there.
    - The civic places have no gameplay yet: pressing E at the court, city hall, post office,
      Courier, bail bonds or lawyers opens nothing. (The Bail bonds office takes bail since #408.) The judge, parole officers, bondsmen and
      lawyers are people at posts with no role until slice 4.
    - Market stalls sell nothing. There's no stall interaction or shop (server/game/systems/market.ts).
    - Market traders are hired fresh each market day and let go at closing (roster addPost and
      dropPost). Someone with no other job goes back to unemployed between markets. Their wages and
      their reaction to robbery or gunfire at the stall are untested.
    - Stall collision assumes stalls face along the axes (shared/world/stalls.ts `stallBox`), which
      holds while squares are axis-aligned.
    - More townsfolk on the squares in fine weather (the slice 3 plan) isn't done. Square outings
      depend on distance only (server/game/outings.ts `SQUARE_REACH`).
    - The arcade's change-counter strip was widened to 0.9 m (shared/world/arcadeLayout.ts) after
      an interiors check failed on seed 606. Worth a look in-game.
  - Airport slices 4–6 (see Airport, further down). Slice 3, the airliners, shipped as #305
    (scripts/airliners.ts).
    - Slice 4, airport people: tower controllers, gate agents, screeners, baggage and ramp crew,
      marshallers, fuelers, mechanics, and shop and bar staff as census professions on shifts.
      Pilots and cabin crew come and go with the flights. Today the tugs, baggage tractors and
      fuel trucks drive themselves (systems/groundCrew.ts), with nobody in them.
    - Slice 5, small planes: buy one, keep it in a hangar, and fly it, with takeoff, landing and
      crashes.
    - Slice 6, player work: baggage and fuel runs on the apron, and charter and cargo flights.
    - Airport markers on the compass bar and the map, following the map's PLACE_ICON pattern.
  - Airport rough edges:
    - Airliners give way only to each other (`blocked` in systems/airliners.ts). Players, cars and
      people on the runway, taxiway or apron get driven through. The ground crew
      (systems/groundCrew.ts) has the same problem.
    - Untested: players or NPC cars colliding with an airliner (scripted, armored, 100000 hp), and
      airliners at a second airport or in another universe's pack.
    - Departing airliners carry nobody: travelers in the terminal (systems/airportTravellers.ts)
      never board.
    - Arriving visitors spawn only with a player within 300 m of the terminal doors.
    - The jet bridges (render/airportView.ts) were checked in the browser only once, with one
      airliner on a stand at a time.
    - In one test worktree, every Blender vehicle glb loaded with no parts and crashed
      mergeGeometries. Not seen yet on the shared server; check it there.
  - Keno:
    - Ball-drop and ticket-print sounds, once suitable CC0 recordings are found (client/audio/sound.ts VOICES).
    - Untested: buying a real ticket in a bar through the new screen. Only a staged draw was
      checked, because the server sells tickets only inside the bar (server/game/systems/keno.ts near()).
    - (done #322) A click on the board mid-draw can be lost, because the felt is rebuilt with each ball (hud/tableRoom.ts refresh).
    - (done #322) Pressing down from Buy wraps around to "Step away" and leaves the table (tableRoom.ts nav).
    - The wall monitor (render/kenoFace.ts) doesn't match the new screen: no progress, no rack, no player spots.
    - On a landscape phone the ticket strip is hidden, and at 1440x900 the top-prizes list scrolls (hud/keno.css).
  - Sellow leftovers (all five slices shipped: #296, #307, #310, #312, #315; buying anything in the app #357):
    - Things a seller placed in a place they sold stay theirs but out of reach. Things a tenant
      placed stay behind when they leave. Move them to the safe deposit box, or let them go with the sale.
    - (done #331, game/homelessness.ts) Census families who can't pay aren't evicted yet. When the homeless camps land, hook into housing.ts moveOut.
    - Listing photos (render/listingPhotos.ts) are type-checked only and need a browser look.
  - Zoo leftovers:
    - Street crowds near the zoo run at 71–98 against the per-player cap of 55. Zoo visitors skip
      that cap and count only against the global one (server/game/zoo/zooVisitors.ts, population.ts).
    - Nobody sits. Visitors ignore the viewing-bay benches, NPCs ignore park benches, and bus-shelter
      benches can't be sat on (parks-zoo-audit.md).
    - On a seed whose biggest park is under about 150 m, the zoo still gets fewer pens than exhibits.
      zoo-staff only tests the default seed (world/grounds.ts groundsRoom).
    - Zoo wages come from the zoo's own book at midnight, not firm payroll, because firms don't own
      service lots. The same gap applies to every service lot (zooNight.ts, ZOO.md).
    - Animal models: the zebra is heavy (5.2k triangles), legs are rigid tubes, the lion is slim, and
      the elephant's ears look flat up close.
    - Zoo animals only appear while a player is 60–240 m away, so the pens look empty from further off (population.ts).
    - Zoo visitors in the world weren't checked by screenshot.
    - art/review.py always renders its first row blank.
  - Herring Quay staffing leftovers:
    - Fish buyers live farthest away and arrive after their 4:00 shift starts. Lengthen their hours,
      or hire nearer residents for short posts (harbourWork.ts, serviceRoster.ts).
    - Boat crews wait at their berth even when no boat is moored (shared/world/harbourCrew.ts).
    - The shack cooks' spot hasn't been checked against the picnic tables at eye level.
    - Premises job counts are guesses: cannery 22, cold store 8, fish market 6 (bayhaven/zones.ts).
    - NPC-owned firms pay wages only on paper, like every firm (firmBook).
    - Staffing labels weren't seen on screen.
  - Compass leftovers (#309):
    - Untested: player markers in real multiplayer, the settings rows with a pad or touch, phone
      widths (560 px canvas), and overlap with the wanted stars and notifications.
    - Place markers show straight-line distance; only the waypoint and objective use road distance.
    - A story start that's also a job blip is de-duplicated by position (hud/compassMarks.ts).
  - Street audit leftovers (docs/STREET-AUDIT.md; check which are already fixed):
    - Teleporting into a vehicle gives a black screen.
    - The waterfront teleport at (1972, 1880) drops you in the sea.
    - A teleport into a container has no collision.
    - Fog clamps camera height to 26 m, so it sits wrong at eye level.
    - Traffic and pedestrians visibly pop in ahead at eye level. (Traffic: #358, #361.)
    - The fade stipple dithers tree crowns and the station.
    - Street lamps don't light the ground.
    - Every tree is the same lollipop. (Reworked: #192, #407, #413.)
    - Industrial blocks have no windows.
    - Suburban houses have no front doors.
    - Containers are plain boxes.
    - Walk-in doorways show the solid facade through the frame.
  - Map: owned services (a ranch, say) could get the green "yours" ring (hud/placePins.ts, Profile.places).
  - Failing check scripts (failing before the wind-down): service-shifts, shop-staff and
    npc-driving. The tow scripts are listed above.
  - Repo: server/game/room.ts has CRLF line endings; normalize them. If the user deletes
    radio.local.json, drop its .gitignore line.
  - Performance pass: watch the roughly 1,800 instanced park benches.
  - Split pass (QA/QC, staging pass 1): client game.ts (about 1,130 lines), server room.ts (about
    930) and hud/phone.ts (about 460) are far over the ~300-line ceiling. Split them by
    responsibility, at a quiet time when no feature branch is touching them.
  - Nouns and verbs (QA/QC): the phone's protocol message type is the pack's app name, 'sellow'
    (hud/phone.ts, server/room.ts, protocol.ts). Rename it to a generic engine name such as 'listings'.
  - Failing check script found on plain staging: scripts/rovers.ts ("it stops to talk").
    (persistence.ts was fixed in changelog 333.)

- **Health conditions for every resident** (asked 2026-12-04; roadmap, not started). The user's
  idea: residents can be diagnosed with mental disorders and physical ailments, such as mild
  depression, anxiety or schizophrenia, or a missing toe or one blind eye.
  - **Data (pack nouns):** a registry of conditions, each with a display name, a kind (mental,
    physical, addiction), a severity range, and a realistic base prevalence by age and sex. Starting
    set:
    - mental: mild and major depression, anxiety, panic disorder, PTSD, bipolar, schizophrenia,
      ADHD, OCD, dementia in the elderly;
    - addiction: alcohol, opioids, meth, gambling;
    - physical: a missing finger or toe, blind in one eye, deaf or hard of hearing, a bad knee or
      limp, a bad back, asthma, diabetes, a missing hand, scars.
    A resident can have none, one or a few.
  - **Homelessness:** the homeless have much higher odds of addiction and serious mental illness,
    as in real life. Losing a home and traumatic life events can add a condition. The rates are
    RULES numbers.
  - **Effects, small and only where you'd notice:** erratic behavior in an untreated psychotic
    episode (talking to no one, pacing, outbursts); addicts seeking a fix, nodding off and
    hustling; depression or anxiety changing talk lines and outings; a limp slowing the walk; a
    line or two of dialogue for being deaf or blind in one eye. Visible ones (eye patch, missing
    hand, limp) are listed for the artist.
  - **Shown:** on inspection and through the talk-to-anyone card and topics, in plain and
    respectful wording.
  - Drawn at census creation and on life events; saved with the census (SAVE_VERSION bump).
    No treatment, doctors or medication yet; note where they would hook in.

- **NEXT FREE SESSION: walk up and talk to anyone** (asked 2026-12-04; replaces click-to-inspect,
  which only works top-down with a mouse). The user's design: walk up to a person and press the
  action button to see who they are and talk to them. Everyone can be talked to.
  - **Meeting.** Close to a person and facing them, the action button (E, the pad's interact,
    a tap on the person) opens the conversation: their name and title, how they feel about you,
    and their state (on shift, off work, out of work, homeless, wanted), shown as in-world
    speech bubbles and a small clean card, not a web panel. Other interactables (doors, counters,
    cars) keep priority when you're facing those.
  - **Talking.** Short exchanges built from their real census life: a greeting that follows
    their feelings, small talk about their job, family and what happened to them lately, and
    questions (what's around here, who lives here, any work going, rumors). The pack supplies
    the lines; the engine picks by context.
  - **The log.** Everyone you've talked to goes into a log you can read (on the phone, or the
    pause menu): who, where and when, what you learned, and how they feel about you now. Logged
    people are not contacts.
  - **Becoming a contact.** Some conversations add the person to your phone contacts, which you
    can then call or text: offering them a job at a business you own (they're hired from the
    census), selling them drugs (a regular customer, tied to the weed side hustle), and any
    similar deal. The pack lists the kinds of deal; the engine handles the offer and the contact.
  - **Multiplayer.** Your log and contacts are yours; other players can't be "talked to" this way.
  - **Retire** the click inspection panel for players (keep it as a dev tool).
  - Slices (Worker A, `feature/talk-to-anyone`; each one tested on its own):
    - S1. (done #327; with a gun in hand #371, hold for the info card #385) Meeting anyone: close to and facing anyone who isn't a player, the
      action key gets their answer, a line picked by how they feel about you (frightened if you're
      wanted or aiming). A small card beside them shows name, title, feeling and state (census:
      on shift, off work, out of work, retired; non-residents: on duty, homeless). The lines are the
      pack's (Universe.chatter), the picking is server systems/meet.ts, and the card is hud/meetCard.ts.
      A door you're facing comes first.
    - S2. Talking: a few topics on the card (their work, family, what happened lately, what's
      around here, who lives here, any work going, rumors), answered from their census life through
      pack line templates; picked with keys, the pad or a tap.
    - S3. The log: everyone you've talked to is kept with your character (who, where, when, what
      you learned, how they feel now) and read on a phone screen. Logged people are not contacts.
    - S4. Deals that make contacts: the pack lists the kinds of deal and the engine makes the offer.
      First, a job at a business you own (hired from the census), after which you can call and
      text them. Selling drugs is wired as a deal kind for the grow feature (section R) to switch on.
    - S5. Retire the click-to-inspect panel and the reticle for players (kept behind the dev
      console); tapping or clicking a person talks to them.
    - Not covered yet: NPCs have no "wanted" flag for the card to show, and Bayhaven's player has
      no voiced hello (Redrock's does).
- **A compass bar** (asked 2026-12-04; done #309: client hud/compass.ts, compassMarks.ts,
  game/compassSettings.ts; room setting `compassPlayers`). The user asked for a AAA-style tick-bar
  compass along the top of the screen in first and third person (not top-down), to show which
  way you're heading.
  - **The bar.** A horizontal strip centered on your heading: degree ticks, the N/NE/E/... letters,
    and the heading in degrees under a center notch. It scrolls smoothly as you turn, fades at the
    ends, and is readable over sky and street. It follows the camera's facing on foot and the
    vehicle's in a car.
  - **Markers.** Icons sit at their bearing on the bar, with distance shown when one is near the
    center: your own map waypoint, mission objectives and story starts, other players (their
    color or name), and optionally nearby POIs using the map's own icons (mapLegend /
    PLACE_ICON), so the two stay in step. Markers behind you clamp to the bar's ends as arrows.
  - **Settings.** On/off, and which marker kinds show (waypoint, mission, players, each POI
    group), in the client settings like the other HUD options and remembered per device. The host
    can turn off other players on the compass with a room setting (shared/roomSettings.ts) for
    hide-and-seek play.
  Engine only: the bar reads the same marker data the maps use. No hint text on the bar.
- **NEXT (top priority, asked 2026-12-04): horse country, a glue factory, dually trucks and horse
  trailers.** Bayhaven gets horses, reusing Redrock's horse vehicles, mounts, grazing and pens
  (server/game/systems/mounts.ts, graze.ts):
  - **Horse farms and ranches.** On the edge of town (and later the countryside), each one has:
    - a farmhouse, a big barn with stalls, a tack room and a hay loft;
    - a riding arena, round pens, and post-and-rail or white board fencing around paddocks;
    - horses grazing and moving about in them.
    Ranch hands work there. Horses can be bought and are owned for good: you ride one, and it comes
    to your whistle as Redrock's do. A ranch can be bought as a property, like the bars.
  - **The glue factory.** An old brick rendering works on the industrial edge with tall stacks,
    steam and loading bays. A fenced horse pasture is attached to it with horses grazing in it: the
    ones waiting their turn. You can sell a horse at the gate, a dark-humoured payout, and a stolen
    horse is worth more there than it should be.
  - **Dually trucks.** Heavy-duty crew-cab pickups with dual rear wheels: a new vehicle with a model
    through the Blender pipeline, in traffic around the ranches and for sale. It has a gooseneck or
    hitch for towing.
  - **Horse trailers.** A towed trailer (two-horse bumper-pull and a big gooseneck). This brings
    trailer towing into the engine: hitch to a truck, it follows and swings on turns, can jackknife
    in a crash, and is unhitched where you leave it. Walk a horse in and out at the back ramp; the
    horses ride inside, and trailers can be stolen with the horses in them.
  Nouns (ranches, the glue works, horse breeds, the dually, trailers, prices) in Bayhaven's pack;
  the verbs (towing, loading animals, selling stock) in the engine.
  Built so far: ranches with staff, ownership and a vet; the glue works and its pasture; tack and
  Cobb's Feed & Tack (changelogs 256, 277, 288); the dually (306); horse trailers that hitch, swing,
  jackknife backing up and carry your horses (311); the walk-in barn (317); riding bareback and
  leading on foot (403); stored horses and trailers called to you from anywhere (424). Still to do (see the wind-down list above):
  - **Walk-in barn (interiors work).** The ranch barn is a solid Blender model on a grounds lot.
    Interiors (world/interiors.ts) lay out a lot's street building, so a barn you walk into needs
    the interior system to take a building that stands inside grounds: stalls with horses in them,
    the tack room (swapping tack there today is a menu at the barn door) and a ladder to the hay loft.
    Slices (designer session, 2026-12-04):
    1. Walk in. A grounds building with an interior spec gets an Interior like a street building's,
       drawn by its own model rather than plain boxes: the barn's aisle open at both ends, the
       stalls closed along it, the tack room off the aisle with the tack counter, the ladder up to the
       loft (a floor above, by the lift's floor menu), ranch hands at work inside. The model's roof,
       and its loft over the ground floor, are cut away when you're inside. **Done #317:** Grounds.rooms
       (world/grounds.ts) → world/barnLayout.ts; the model in three parts (art/horse_barn.py: body,
       loft, roof) cut by render/groundsCutaway.ts; `npx tsx scripts/barn.ts`.
    2. Horses in stalls. Stable the horse you've brought at the tack room: it waits in a stall of
       its own (saved) until you whistle it out. The ranch's own horses fill the rest at night.
- **Dancers' numbers.** Making it rain on a dancer and buying her lap dances gives a chance of
  getting her number, added to your phone contacts. Never certain: the more you've spent on her, the
  better the odds, capped at 70%, and not too easy to reach.
- **Stripper animations, another pass.** The floor, pole and lap-dance moves (client render/pedPoses.ts).
- **Chairs and couches.** Seats you can sit on (strip clubs get both). Tables, stages and other
  furniture get real depth, so a seated player's legs don't show through or above them.
- (done #27; seasons #382, snow #387, #399, weather by the month #412, deep snow #433) **Weather.** Weather and weather
  events (rain, storms, fog...), with lighting to match.
- (done) **Indoor and upstairs missions.** Jobs that send you into buildings and up the stairs: a
  hit on someone on an upper floor, a meeting, a pickup. Built: the upstairs hit (House Call: a
  lobby lookout who radios up, guards, a mark who runs for the street, missions/watch.ts); the back
  way in (fire escapes up to the roof door, world/fireEscapes.ts); the meeting (Sit-Down: the
  rival's man in an upstairs office under a truce, missions/sitDown.ts); the pickup (The Stash: a
  sitter who runs with the package, neighbors at their doors, missions/stash.ts). Checked by
  scripts/indoor-jobs.ts, sit-down.ts and stash.ts.
- (done) **Easter egg: a bum attacked by a panther** (asked 2026-12-02; after the zoo, which brings the
  animals). One of the city's bums gets jumped by a panther: it comes out of nowhere, pounces and
  mauls him. Rare enough to be a surprise when a player sees it. Built: the black panther (art/
  animals.py, zooAnimals.ts `stalks`), server systems/stalker.ts (about once in 30 min spent with a
  bum in sight, 10 min rest after), `scripts/stalker.ts`, the phone cheat command `stalk`.
- (done 2026-12-04, changelog #246) **Bug: buildings with no street** (asked 2026-12-03). About a fifth of the city's buildings
  (400-530 of ~2,500 across seeds 1, 7, 99, 12345) stand on lots that touch no street (`front -1`):
  no door, no interior, no shop or property, unreachable. Mostly in residential, commercial, projects and barrio
  blocks. Cause: `lotgen.ts` `splitRect` cuts a block in half along its longer side again and again
  until the pieces fit `lot.max`, so a block more than two lots deep gets middle cells walled in by
  their neighbors. A lot whose only open side backs onto the railway corridor is landlocked the same way.
  Fix, in `lotgen.ts` (shared, so arithmetic and `Rng` only):
  - Replace `splitRect` for the building layouts with a frontage layout. Every lot runs from a
    street back to the block's middle line: two back-to-back rows along the block's long axis,
    meeting at a line picked between 40% and 60% of the depth. Each row is cut along its street
    into widths in `lot.min..lot.max`. The end lots also take the short-side street (corner lots).
  - A block with a corridor behind one long side gets one row the full depth, facing the street.
    A block whose long sides are both corridors turns its rows to face the short ends.
  - Deep lots keep their building at the front: depth capped at about `lot.max` behind the
    setback, the rest a back yard, loading court or rear parking lot (painted, no building).
  - Parking and plaza rolls, docks' container lots and the `houses` rows stay as they are.
  - Fort Calder is the one exception: its hangars stand inside the walled compound and face its
    yard through the gates (`compound()`), as a base's should.
  - A check in `scripts/citystats.ts` fails if any building outside a compound has `front -1`.
  The city is laid out differently afterwards, so property ids move: bump `SAVE_VERSION` (saved rooms
  reset, no migration). Every building then gets a door and a walk-in ground floor.
- (done 2026-12-03, changelog #120) **Jukeboxes in bars** (asked 2026-12-03). Today a bar's radio shuffles between The Eagle, The
  Lot Lizzard, Flannel FM and The Mullet (places.ts `BAR_MUSIC`, shared/radioMix.ts). Give each bar a jukebox
  you can see against a wall (render/interiorDressing.ts already draws one in diners) and walk up
  to: drop a coin, pick a song from its list, and it plays next for everyone in the bar, a queue if
  others have picked too; nothing queued, it falls back to the radio. Songs come from the radio
  library (content/radio), so no new audio.
- (done 2026-12-04: AR1 #236, AR4 #239, AR2 #244 and two players #248, AR3 #255, AR5 #261; the attendant #264: a census hire per shift, ProfessionSpec.counter, wages at the night pickup; up to six seats #270: MUDLINE and HOLESHOT, MAX_SEATS, a seat index through the relay and the link. Brickyard, Street Heat and Riptide stay one player: each is built round one paddle, car or ship on one shared screen, where more players would crowd it rather than race) **An arcade** (asked 2026-12-03). A walk-in amusement arcade (a business you can also buy, like
  the bars): a row of cabinets you see against the walls, glowing in the dark room, with their
  attract screens running. Walk up to one, feed it a quarter and it fills the screen the way the
  bar tables do (hud/barTables.ts), each cabinet a small game of our own in a classic genre (no
  copies of real games): a shooter, a maze chase, a racer, a brick-breaker. Each cabinet keeps a
  high-score table of three-letter initials for the whole server (saved with the room), shown on
  its attract screen and on a board by the door; beating the top score pays a little and is news
  on the phone. Two-player cabinets take a second player standing beside you. Every cabinet in the
  registry pattern (shared rules, a client canvas), so adding one is a new file.
  Worked out with the user after the jukebox (2026-12-03), in order:
  - **AR1. The venue and the cabinet frame.** A few arcades placed on the map (shared/world, like
    the bars; buyable). Cabinets modeled in Blender (art/), lit screens running each game's attract
    mode on a canvas texture. The cabinet's screen opens in the bar games' box (hud/tableRoom.ts),
    a coin a play, the server's high-score table (initials, saved with the room, a board by the
    door, news on the phone for a new top score). A cabinet registry: `shared/arcade/<game>.ts`
    rules, `client/arcade/<game>.ts` canvas, one file each.
  - **AR2. Off-road racer cabinet, ported from MUDLINE** (the user's own
    TypeScript game in the Super Off Road genre). A lighter version: keep the sim (src/sim/truck.ts,
    race.ts, ai.ts, particles.ts, fixed 1/120 s step, seeded rng), the track builder
    (src/track/build.ts, course.ts), 3–4 single-screen tracks of 2–3 laps, one truck, the retro
    painter, sprites, HUD; 1–2 players against 2–3 computer trucks, nitro and cash pickups as score,
    a few fixed upgrades instead of the shop. Drop the garage, shop, season, saved championship,
    online rooms and server, Electron, the WebGL track renderer, bridges and long tracks, and its
    four-device input hub (fed from GRIDLOCK's input while the cabinet's open). Draws into one
    canvas in the box, not the whole window; the track painted once and cached. About 1,700 of its
    6,900 lines. Being deterministic, the server can re-run a race from its inputs to check a score;
    two players send inputs, not mudline's heavy snapshot stream.
  - **AR3. Delivery-run cabinet, rebuilt from Paper Route** (the user's Godot
    game; GDScript and 3D, so no code carries over). Its data does: games/route `street.json`,
    `days.json` (Monday to Sunday spawn tables, bundle pickups), `scoring.json`, the hazards'
    behaviors (hazard.gd). A 2D canvas run in our own look and with our own twist on the rules,
    not a copy of the original arcade game. About 500–800 new lines. Done 2026-12-04 (changelog
    #255): shared/arcade/route (data, street, hazards, demo, index) and client/arcade/route.ts, seen
    from above, houses both sides with A throwing left and B right, a perfect day winning a
    subscriber, the training course past the finish.
  - **AR4. More cabinets of our own** in classic genres (a brick-breaker, a maze chase, a
    shooter). Done 2026-12-04 (changelog #239): Brickyard (bricks.ts), Street Heat (chase.ts, maze
    chase) and Riptide (shooter.ts), kept as they are. Reshaping Paper Route's 2D games (dock,
    pipes, range) was dropped by the user (2026-12-04).
  - **AR5. Motocross side-scroller cabinet** (the third of the requested cabinets, after the
    off-road racer and the delivery run: a side-on motocross racer), in that genre but our own design, names and look: HOLESHOT
    (shared/arcade/moto: track, rider, ai, index; client/arcade/moto.ts). Side-on, four lanes of
    one dirt profile (kickers, tabletops, doubles, whoops) with mud, puddles and hay bales in single
    lanes; A throttle, B turbo against an engine heat gauge (overheat cuts the engine, puddles cool
    it); stick for lanes and the bike's angle, wheelies over whoops, landings judged against the
    ground's angle; crashes throw the rider, who runs back to the bike. Three computer riders; make
    the qualifying time or it's over; four tracks that come round again tighter. No track editor
    (not worth it on a coin-op). Done 2026-12-04 (changelog #261).
- **Own the zoo** (asked 2026-12-04; after the parks and zoo design pass; in progress: the design
  and its four slices in [ZOO.md](ZOO.md), slice 1 done, slice 2 done: the pens run from the
  office and the world draws them as the book has them; slice 3 done: staff, wages,
  sickness, escapes and the till held up, the staff census residents on shifts; slice 4 done:
  stands along the promenade with census vendors, and visitors walking the zoo: residents on
  their day out, then out-of-towners). The zoo is a property you
  can buy, like the bars and the casino. Its owner runs it as a light zoo-management game, in the
  genre of the zoo tycoon games but our own design and look, with no copied names, art or rules:
  - **The office.** A screen in the zoo office (the bar games' box) shows the grounds as a plan:
    the enclosures, paths, stands and gates, visitors walking them, money coming in.
  - **Animals and enclosures.** Buy animals from the species the zoo pack has. Each wants its own
    habitat (ground, water, shelter, space, how many together) and food. A happy one is a draw; an
    unhappy one paces, gets sick and can escape into the city (ties in with the panther easter egg).
  - **Staff.** Keepers feed and clean, a vet keeps animals well, guards stop escapes and vandals.
    Wages come out of the zoo's takings (the businesses' payroll, section D).
  - **Visitors.** Census residents and tourists come by day. Ticket price, attractions, food stands,
    restrooms and benches decide how many come, how long they stay and what they spend. The takings
    go in the business safe, which can be robbed.
  - **Seen in the city.** What the owner builds is the real zoo you walk round: new enclosures,
    animals and stands appear in the world for every player.
  Nouns (species, habitats, stands, prices) in the pack; the verbs (happiness, visitors, escapes) in
  the engine, so another universe could own a wildlife park or a circus menagerie.
  - **Vet's offices** (asked 2026-12-04; done 2026-12-04). Three in Bayhaven (PROPERTIES
    `vet_office`, placed last so nothing else moves), a business you can buy. Inside (interiorPlans.ts
    `vet`): a waiting room, the front desk and a consulting room. A vet and a vet nurse (plan spots
    with a PlanJob profession, hired by the roster on the day shift) and a receptionist (a counter trade)
    are census residents, paid by the owner at the night pickup. The zoo's vet is a census vet too
    (the `vet` profession). Not yet: anything to do at the desk (bring an animal in, buy pet food).
- **Weapon components and a gunsmith screen** (asked 2026-12-04; done 2026-12-04, #237, #252, #259, #262: parts as items
  with their numbers; the workbench and gunsmith screen; fitted parts on the gun in hand and in its
  pictures; an optic sets the aim zoom, top-down and in first person. Not done: parts on a gun slung
  on your back, as no slung-gun model exists yet). Guns are built from parts you can
  swap, worked on in a full-screen weapon-modification view in the genre of the big military
  shooters' gunsmith screens, but our own design and look:
  - **Components.** A new item kind: parts that fit a weapon's slots (optic, muzzle, barrel,
    underbarrel, magazine, stock, grip, laser/light, skin). Each weapon in the pack lists the slots it
    has and which parts fit each. A part changes the gun's numbers (damage falloff, range, spread,
    recoil, aim zoom, handling, magazine size, noise: a suppressor makes shots quieter to the police
    and NPCs) with a trade-off, never a straight upgrade. Parts are items in the inventory grid
    (section N), bought at the gun shop counter, looted, stolen from trunks, or sold on the black
    market. Fitted parts stay on the gun; bought guns and parts are owned for good.
  - **The screen.** Opened at a gun shop's workbench or your own place's (not anywhere in the street):
    the gun turned side-on, large, in the middle on a dark backdrop; each slot a marker on the model,
    picking one lists what you have that fits with the stat bars showing the change before you fit
    it. Fitting or removing a part takes a moment. Pad and mouse both drive it; touch too.
  - **Seen everywhere.** Fitted parts show on the weapon model in your hands, on your back and in the
    hotbar picture; an optic sets the aim zoom (this replaces "Scopes decide the aim zoom" above).
  Nouns (parts, slots, stat changes, prices) in each universe's pack (Redrock's are period: a longer
  barrel, a scope on a rifle, no suppressors); the verbs (fitting, stats, the screen) in the engine.
- **Automating the Swiftbox warehouse** (asked 2026-12-04; how you get to run it still to decide: a
  job track at Swiftbox, or the warehouse as a property). A light factory-automation game, in the
  genre of the conveyor-and-machines builders (Satisfactory and the like) but our own design and
  look, played in the real Swiftbox depot warehouse:
  - **The floor.** Inbound trucks back up to the dock doors and unload pallets. You lay belts,
    splitters and merges on the warehouse floor's grid, and place machines: depalletizers, scanners,
    sorters by route, packing and labeling stations, and van-loading chutes at the outbound doors.
  - **The flow.** Parcels are real things moving along the belts, visible from the floor and the
    mezzanine. Bottlenecks back up; a jam stops the line until someone clears it. Power and upkeep
    cost money; faster belts and better machines are unlocked as the depot's throughput grows.
  - **Goals.** Each shift has a parcel target and a deadline (the morning vans leave on time or the
    routes run late). Hitting targets raises pay and unlocks kit; the depot's numbers feed the Swiftbox
    story (the delivery routes, Act 1).
  - **Seen in the city.** What you build is the warehouse every player walks into, and the parcels it
    sorts are the ones in the vans and trucks outside (the trucks Benny teaches you to rob, too).
  Nouns (machines, belts, parcel kinds, targets) in the pack; the verbs (belts, routing, jams,
  throughput) in the engine.
- **The countryside: rural land and farms** (asked 2026-12-04; before the farm game below; the land
  done #414 and #436: country houses, two trailer parks, farms with their farmhouses, barns and silos,
  the junkyard; not yet: the feed store, the equipment dealer, the grain elevator, the village and
  the sheriff). Past the
  suburbs, a rural district: farmland in fields with hedgerows and fences, farmhouses with yards,
  barns, machine sheds, silos and grain bins, a feed store and a farm-equipment dealer, a grain
  elevator by the rail line, country roads and dirt tracks between them, and a small village. Slower
  traffic (pickups, tractors on the road, a combine on a trailer), fewer people, a sheriff's car
  instead of city patrols. The world generator lays it out like the other zones; the nouns (crops,
  buildings, vehicles) in the pack.
- **A light farm sim** (asked 2026-12-04; after the countryside). Buy or rent a farm and work it, in
  the genre of the farming simulators but our own design and look:
  - **Machines.** Tractors in a few sizes, and attachments that hitch to them: plow, cultivator,
    seeder, sprayer, fertilizer spreader, mower, baler, trailer, and a combine with swappable headers.
    Each attachment does one job to the ground it passes over; a bigger tractor pulls a wider one.
    Bought at the dealer (or stolen: they're vehicles like any other, with keys and trunks), owned for
    good, kept in your shed.
  - **Fields.** Each field remembers its state cell by cell: plowed, sown with what, fertilized,
    growing, ready, harvested, and you see it on the ground. Crops grow over game days through the
    seasons; weeds and a missed spray cost yield.
  - **Selling.** The harvest goes in a trailer to the grain elevator or the feed store, at prices that
    move; bales and produce to buyers in town. Hired hands can drive a machine down a field for a wage.
  - **Later.** Livestock (cows, sheep, chickens; feed and muck out), and the grow operation (section R)
    hidden among the crops. (Ranching and the livestock auction are queued: SPRINT queue 13.)
  Nouns (crops, machines, attachments, prices) in the pack; the verbs (hitching, field cells, growth,
  selling) in the engine, so Redrock could farm with horses and a plow.
- **Game modes: One Life and Jail Time** (asked 2026-12-04) (done: shared/hardcore.ts, server/fate.ts,
  `npx tsx scripts/hardcore.ts`, `scripts/jail.ts`; sentence = 1 day + 1 a star + 1 per 3
  felonies, 14 at most). Hardcore rules picked when you create a character (shown on its card), on
  top of the normal game:
  - **One Life.** Die and that character is gone for good: its card stays as a memorial (name, days
    lived, cash, record, how they died) and you make a new character to carry on. Nothing carries
    over to the next one: no cash, cars or bought gear (the user's decision, 2026-12-04; hardcore.ts
    `inheritance`), the one exception to bought gear being owned for good.
  - **Jail Time.** Get busted and the character serves a sentence of game days, longer for a bigger
    wanted level and a longer felony record (the record already kept with the character). They
    serve it in a locked cell of the nearest jail (a service with `jail` and plan `cells`:
    Bayhaven's county jail, Redrock's sheriff; server/game/systems/jail.ts), in its uniform, with
    what they carried held at the desk. They can still be played: they come back to the same cell
    (kept in the character's fate file) until the release date, then the cell lets them out at the
    jail's gate in their own clothes with their things. Served while away: they start at the gate.
    Their card says when they're out. What's owned stays owned (bought gear is never lost); the
    police still keep what busting takes today. On the title screen a jailed character stands
    behind a cell's bars in the uniform, arms hanging out through them, passing the time
    (front/builder/idle.ts BAR_ACTS, Stage.bars). The jail's people are the town's: the desk
    sergeant, the corrections officers and the warden are census residents in those trades
    (PROFESSIONS), hired onto shifts by serviceRoster.ts and commuting home after (the yard isn't
    kept at night, the warden works days); its two prisoners are residents held there round the
    clock, each with a sentence (InteriorPlan `PlanJob`).
  - The two can be combined. A server's host can also make one a rule for everyone on it.
  - Since: the sentence survives restarts and updates, with a booking slip and a charge sheet (#400);
    bail, which the host can turn off (#408); checking out early, which ends the character (#410);
    starting a character over, not open to the dead or jailed (#338). A prison, a timeskip and a
    jailbreak are queued (SPRINT queue 10 and 12).
- **Game mode: Life** (asked 2026-12-04). A role-play server mode, in the genre of the life
  role-play servers on the big military and crime sandboxes, but our own design and rules. A whole
  server runs as Life; it's a slower, persistent city where players live a life in it:
  - **Player jobs and factions.** Players take the city's jobs instead of NPCs doing them: police
    (patrol, pull over, search, cuff, fine, arrest, the station's cells), paramedics (revive the
    downed, drive the ambulance), mechanics and tow trucks, taxi and delivery drivers, shop and bar
    owners, farmers, and the criminal side (gangs, the grow operation, robberies). Police and
    paramedics are roles the host grants (whitelisted), with ranks; NPC police only step in when no
    players are on duty.
  - **Downed, not dead.** Shot or crashed, you go down and bleed out over a few minutes unless a
    paramedic (or a friend with a medkit) gets to you; dead, you wake at the hospital without what you
    were carrying and without memory of how it happened (a role-play rule).
  - **Laws and paperwork.** Licenses (driving, gun, hunting, business), fines and tickets, a criminal
    record, bail, and a court where a player judge can sentence (ties in with Jail Time).
  - **A player economy.** Wages from jobs, shop prices players set, things players make or grow and
    sell to each other, rent, taxes and insurance. Owned things stay owned.
  - **Talking.** Proximity text (and voice, later) so you speak to who's near you; phone calls and
    texts between players; a police and EMS radio for their channel.
  - **Running it.** The host's tools: grant roles, warn, jail, kick and ban, see a log of who did what;
    the server's own rules shown on joining.
  Nouns (jobs, ranks, licenses, fines, laws) in the pack; the verbs (roles, downed state, arrests,
  courts, economy) in the engine, so a Redrock Life server has a marshal, a judge and a doctor.
- **The fishing district** (asked 2026-12-04; before the fishing game below) (done #251, #267, #274, #287, #298: Herring Quay;
  world/harbour.ts, harbourLots.ts, fishMarket.ts; art/harbour.py, fishing.py, workboat.py, gull.py;
  render/harbourView.ts, harbourPremises.ts, gulls.ts; server systems/moorings.ts, fishMarket.ts;
  `npx tsx scripts/harbour.ts`, `scripts/boats.ts`). A working waterfront
  district on the coast: fishing piers and wooden wharves on piles, a breakwater with a light at its
  end, slipways and a boatyard with hulls up on stands, a fish market hall (stalls, ice, scales,
  buyers at dawn), a cannery and cold store, chandlers and bait-and-tackle shops, a harbormaster's
  office, net lofts, seafood shacks and a bar for the crews. Trawlers and lobster boats moored along
  the wharves, crates and pots stacked on them, gulls, and early-morning trade. Its own zone in the
  world generator; the nouns (buildings, boats, stalls) in the pack.
- **Fishing boats and a fishing game** (asked 2026-12-04; after the district). Fishing as a hobby and
  a trade, in the genre of the realistic angling sims (Call of the Wild: The Angler and the like) but
  our own design and look:
  - **Angling.** Rods, reels, line weights, hooks, lures and baits as items, each suited to some fish.
    Cast from the shore, a pier or a boat; the bite comes from what's there, the bait, the depth, the
    time of day and the weather. Playing the fish: line tension, drag, reeling against its runs, the
    line snapping if you overdo it, landing it with a net. Each catch has a species, a weight and a
    length, kept in your log with records and trophies.
  - **Where the fish are.** Species live in their own waters (river, ponds, harbor, the reef, deep
    sea), move with the time of day and season; a fish finder on a boat shows depth and shoals.
  - **Fishing boats.** From a dinghy and a bass boat to a sport-fishing boat and a trawler, bought at
    the boatyard (owned for good) and moored at your berth. Commercial fishing: nets, longlines and
    lobster pots worked from the bigger boats, the hold filling, back to sell at the fish market at
    the day's prices. Crews of players can work one boat together.
  - **Shrimp boats** (the user's ask, 2026-12-04). Shrimp trawlers you can buy and shrimp for a living:
    outrigger booms, nets dragged on the shrimp grounds, the catch sorted and iced in the hold, sold at
    the dock by the pound. A boat of its own in slice 4 and a trade of its own in slice 5.
  - **Selling.** Fish to the market, the cannery or a restaurant; licenses and size limits (a
    warden checks), with illegal catches sold on the side.
  Nouns (species, gear, boats, waters, prices) in the pack; the verbs (bites, the fight, the hold,
  selling) in the engine, so Redrock fishes a river with a cane pole.
  **Slices (planned 2026-12-04):**
  1. **Fish and their waters.** Pack FISH: species, the waters each lives in, its depth band, hours,
     seasons, weight range and length-for-weight, fight, price a kilo and legal minimum. Engine
     shared/world/waters.ts: what water a point is (river, pond, the harbor basin, inshore, deep sea
     by distance off the coast, a reef where the pack places one) and its depth. A catch is an item
     with its species, weight and length; the profile keeps a log with records. A headless script
     checks which fish bite where and when.
  2. **Angling.** Rods, reels, lines, hooks, lures and baits as items, sold at the Bait & Tackle and
     the chandlery. Cast from the shore, a pier or a boat: the float or lure lands where you aim and
     how hard you throw. The bite comes from the water, the bait, the depth, the hour and the
     weather. The fight shows on the rod's bend and the line, in-world (no web panel): the fish runs,
     you reel against it under the drag, and too much tension snaps the line. Land it with a net.
     Catches go in your bag and the log.
  3. **Selling and the rules.** The fish market, the cannery and the seafood shacks buy at the day's
     price, which drifts day to day. A fishing license from the harbormaster's office, with size
     and bag limits. A fisheries warden (a census profession on shifts) checks catches, and
     undersized or unlicensed fish are a crime. They sell on the side at a back door for less.
  4. **Boats of your own.** A dinghy, a bass boat and a sport-fishing boat, modeled through the Blender
     pipeline, alongside the trawler and lobster boat. They're bought at the boatyard, owned for good,
     and moored at a berth of yours. A fish finder in the wheelhouse shows depth and shoals.
  5. **Commercial fishing.** Lobster pots set with a buoy, left to soak and hauled; longlines; the
     trawler's net. The catch fills the hold (crates aboard), and you sell it at the market at the
     day's prices. A crew of players works one boat: the skipper at the wheel, the rest on deck gear.
  6. **Redrock.** Its river fished with a cane pole and worms: pack nouns only, proving the split.
- **Cruise ships and cargo ships** (asked 2026-12-04). Big ships that come into port on a schedule and
  sail out to sea: a cruise liner at a cruise terminal, container ships at the docks' cranes, a tanker
  offshore. Players can take jobs on them and go to sea for a while:
  - **Cargo ships.** Deckhand, crane and lashing work loading in port, the engine room and the bridge
    at sea; a voyage takes a set stretch of game time and pays on arrival, with storms, breakdowns,
    stowaways, smuggling in a container, and pirates or a boarding to deal with on the way.
  - **Cruise ships.** Crew jobs (bar, kitchen, security, the casino, entertainment, the bridge) or
    sailing as a passenger; the ship is a walkable place with its decks, cabins, restaurants, pool and
    casino, and other players aboard. Cons, thefts and a missing passenger as work for the criminal side.
  - **At sea.** While a ship is out it's its own small world (the open sea, the ship, ports of call as
    short stops), and the character comes back to the city when it docks. You can leave on the next
    sailing or go back to the city at the next port.
  Nouns (ships, routes, jobs, cargo, pay) in the pack; the verbs (schedules, voyages, shipboard work,
  events at sea) in the engine.
- (stars done #369, #379: render/starMap.ts; the Moon, Milky Way and planets are under "Night sky
  follow-ups" below) **A real night sky** (asked 2026-12-04). Today's stars are hashed noise in the sky dome's shader
  (render/skyDome.ts). Replace them with the real sky, the way FIRST LIGHT (the user's
  telescope sim) does it:
  - **Stars from a catalog.** FIRST LIGHT's baked naked-eye Hipparcos catalog (ESA, via CDS
    VizieR: `tools/bake/stars_bright.py` → `data/stars_bright.bin`, positions, V magnitude and B−V
    color) cut to what the eye sees from a city (about magnitude 6, fewer under light pollution). Each
    star at its true place for the city's latitude and the game clock (sidereal time), so the sky turns
    through the night and the constellations rise and set; brightness from magnitude, color from
    B−V (blue-white Rigel, orange Betelgeuse), a faint twinkle near the horizon.
  - **The Milky Way** as a faint band where the city's glow allows (NASA SVS Deep Star Maps, the
    layer FIRST LIGHT uses: `tools/bake/milkyway.py`), shown out on the edge of town, the parks, the
    countryside and at sea, washed out downtown.
  - **The Moon and planets** at their real positions and phase (FIRST LIGHT's ephemeris: Astronomy
    Engine), the Moon lighting the night a little when it's up and full.
  - **Light pollution and weather.** Downtown's sky glow hides all but the brightest stars; cloud and
    fog hide them all (as today); the countryside and open sea are darkest.
  The data is baked once into a small binary under content (no download at runtime), read by the sky
  shader; in the engine, with each universe's pack giving its latitude and year (Redrock's 1880s sky
  has no light pollution at all).
- **Telescopes you can buy** (asked 2026-12-04; after the real night sky). A telescope is an item
  you buy and own for good:
  - **Where to buy.** A camera and optics shop, plus pawn shops and stolen ones on the side. The
    range runs from a small refractor and binoculars to a big Dobsonian and a computerized one on a
    tripod. Invented maker names, as in FIRST LIGHT.
  - **Using one.** Set it up anywhere: your yard, a roof, a park, out in the countryside. Look
    through it in a first-person eyepiece view of the real sky: the Moon's craters and phase,
    Jupiter's moons, Saturn's rings, double stars, the brighter nebulae and galaxies. What you see
    depends on aperture, eyepiece magnification, light pollution and the weather. The computerized
    one finds a named target for you.
  - **Into the city.** Pointed down a street instead, it's a spyglass: zoom in on windows,
    rooftops and people far off. That's handy for a heist, and nosy neighbors call the police if
    they catch you at it.
  - **Owned.** It's kept in your place, or placed there like other furniture (grow slice 1's
    placing). It sells second-hand.
  Nouns (telescopes, eyepieces, targets, prices) in the pack; the verbs (the eyepiece view,
  magnification, seeing) in the engine, sharing the night sky's catalog.
- **Sellow, a property app on the phone** (asked 2026-12-04). A phone app for browsing and buying
  property, in the style of the big real-estate listing sites. It's our own parody app, with no copied names, logos or look.
  - **Browse.** Every property for sale or to rent in the city: houses, apartments, shops, bars, the zoo,
    arcades, ranches and other businesses.
  - **Listings.** Each has a picture, price, size and rooms, district, a map pin and a price
    history. A business's listing shows its takings.
  - **Finding.** Filters, saved favorites, and "take me there", which sets the GPS route.
  - **Sellestimate.** A value for every property, including ones not for sale. It moves with the
    district, its crime and what's been done to the place.
  - **Owners.** Players can list their own property for sale or rent to other players at their
    own price. They take offers and accept or turn them down in the app.
  - **Closing.** Buying still closes in person at the property, or through the app's "make an
    offer" for a player's listing. Rent is collected automatically. (Since #357 everything for sale
    is bought in the app.)
  - **Decided by the user (2026-12-04).**
    - Sellow is the phone's one property app, replacing the Homes and Business apps and taking over
      all they did.
    - Only homes can be rented; businesses are for sale only.
    - Each listing's picture is the real building, made to look like a real estate agent's photo:
      - bright daytime or golden-hour light whatever the clock says;
      - a three-quarter view from the street, slightly wide;
      - no people or traffic in the shot;
      - warm color, a light vignette and a little sharpening;
      - premium listings get a dusk shot with lit windows.
      Pictures are made once per property and kept, so the phone never renders live.
  - **Slices.**
    1. The app and one listing feed over every kind of property. **Done #296** (server game/sellow.ts,
       client hud/phoneSellow.ts, scripts/sellow.ts). Homes and firms are bought and sold in the
       app. Door-bought properties, ranches and zoos still close at the property; the app routes
       you there. Saved listings are kept on the device.
       - The market doesn't open empty, as the coordinator asked. About 4% of homes stand empty and
         listed in a new city. While listings are thin, families sell up slower and now and then
         one moves out of town (RULES.homeVacancy and the rules after it).
    2. Sellestimate and price history. **Done #307** (server game/sellestimate.ts).
       - Each district has a market that drifts daily and a crime discount that fades. A new city
         is given a made-up past.
       - Estimate = price × factor + items put down + a business's days of takings.
       - Home asking prices and sell-backs follow it. Building inspection shows it.
       - The app charts the days kept from the district trends sent with the list.
    4. (done early, before 3) Player listings and offers. **Done #310** (server game/sellowDeals.ts,
       client hud/phoneSellowActions.ts, scripts/sellow-deals.ts).
       - An owner lists anything of theirs (home, firm, property, ranch, zoo) at a price set a
         step at a time; others make offers.
       - Offer money is held from the buyer at once. It comes back on decline, withdrawal, expiry
         (RULES.listings.offerHours) or the listing coming down. Money owed to a player who's away
         waits till they're back.
       - Accepting hands it over through each source's `transfer`.
       - Known limit: things the seller put down in a sold home or property stay there, still
         theirs, so they can't reach them.
    3. Pictures. **Done #312** (client render/listingPhotos.ts, photoGrade.ts).
       - The real building from across the street: a three-quarter angle, a slightly wide lens,
         nobody about. Day or golden hour with the sun on its front, whatever the clock says; a
         dusk shot with the windows lit for the top price band.
       - Graded warm, sharpened, a soft vignette. Shot one at a time between frames with the
         ground there brought up to full detail, and kept per listing for the session.
    5. Renting homes. **Done #315** (server game/rentals.ts, scripts/sellow-rent.ts). Homes only.
       - About a third of the market's empty homes are up for rent rather than sale
         (RULES.listings.rent), from the start and as homes come empty; families take them the
         same way. An owner lets theirs at a rent a day, set a step at a time.
       - Renting takes the first day from the bank. The tenant spawns there and uses its stash and
         room (housing.ts homesOf) but can't sell it; the owner can't use it while it's let.
       - Each midnight the day's rent is due from the tenant's bank, paid to the owner (or when
         they're next in town). Behind with it, a text; `evictDays` behind, evicted, and it's up for
         rent again. Moving out of a market home puts it back on the market.
       - Known limit: a tenant's things put down in the home stay there after they leave.
       - For the homeless camps: census families aren't evicted yet. When camps land, housing.ts
         moveOut is where a family could go to a camp instead of out of town. (Done with the camps, #331.)
  Nouns (listing kinds, districts, price factors) in the pack; the verbs (valuation, listings,
  offers) in the engine.
- (done #331, #332, #344; police sweeps still an idea) **Homeless camps under the train tracks** (asked 2026-12-04). One or more homeless
  camps under the elevated train tracks, in some places.
  - **Where.** In some stretches of the elevated line's corridor (world/corridors.ts, the alley
    under the viaduct), not everywhere. Seeded, more in rough districts, none by stations.
  - **What's there.** Tents, tarps on shopping carts, cardboard and pallet shelters, a burn barrel
    lit at night, mattresses, bags and bottles. Made with the Blender pipeline, our own design.
  - **Who lives there.** Today's bums (systems/drifters.ts) are nobody's resident and spawn near
    players. Make the camp's people named people of no fixed address, each with a spot in a camp:
    they sleep there at night, drift out by day (panhandling, trash cans, the pee behavior) and come
    back. Inspection shows "Name · No fixed address". A resident who loses their job and can't
    pay (lifeEvents, housing) can end up there, and one who finds work can move out. (The user
    confirmed 2026-12-04: homeless people become real census people.)
  - **Police sweeps (idea, not decided).** The camps plan left sweeps out, but that was a
    session's choice, not the user's. The user thinks police sweeps of the camps could be
    interesting (2026-12-04); it's on the backlog under "Police sweeps of the homeless camps".
  Nouns (camp props, how many per district) in the pack; the verbs (camp spots, sleeping) in the
  engine.
- **Airport** (asked 2026-12-04). An airport with airplanes and airliners, the jobs that go
  with them, and a bar styled as a proper airport bar.
  - **The airport.** A district at the map's edge: runway(s) with lights and markings, taxiways,
    an apron with gates and jet bridges, a terminal you can walk through (check-in, security,
    departure lounge, gates), a control tower, hangars, a fuel farm, cargo sheds and a parking lot.
    The runway runs off the map so airliners can come and go.
  - **Airplanes.** Small planes players can buy, keep in a hangar and fly (take-off, landing,
    crashes), building on helicopter flight (alt in the snapshot) and section I.
  - **Airliners.** Scheduled arrivals and departures on a timetable: taxiing, take-off, landing,
    parked at gates with ground vehicles round them. Arrivals can bring out-of-town visitors.
  - **Jobs.** Census residents with PROFESSIONS on shifts: pilots, cabin crew, air traffic
    controllers, gate agents, security screeners, baggage handlers, ramp crew and marshallers,
    fuelers, aircraft mechanics, terminal shop and bar staff. Player jobs too: baggage and fuel
    runs on the apron, charter and cargo flights in a small plane.
  - **The airport bar.** Airside past security and styled as an airport bar: departure boards,
    a window onto the apron, wheeled carry-ons by the stools, steep prices and travelers killing
    time before their flight.
  Nouns (planes, airlines, routes, the timetable, terminal shops) in the pack; the verbs (flight,
  the schedule, ground handling) in the engine.
  - **Slices.**
    1. (done 2026-12-04, #280: Bayhaven International on Gannet Point, scripts/airport-site.ts) *The site.* A zone with layout 'airport' and its AirportSpec (runway, apron, stands,
       buildings). roadgen gives it one block in a map corner, cutting the arterials and the coast
       road on its sea sides, so the runway reaches the sea wall and the approach is over the water.
       In the block: the runway with its markings, a parallel taxiway and links, the apron with
       numbered stands, and the terminal facing a landside forecourt and parking lot. Also the control
       tower, hangars and cargo sheds, and an airside fence. The minimap draws the runway. No shops
       or homes are placed on airport lots.
    2. (done 2026-12-04, #291: world/terminalLayout.ts, the Departures Bar property, systems/airportTravellers.ts, scripts/airport-terminal.ts) *The terminal inside.* Walk through it: check-in, security, the departure lounge and the
       gates, with the airport bar airside (departure boards, apron window, carry-ons, steep
       prices).
    3. (done 2026-12-04, #305: AirportSpec.traffic, movement 'jet', systems/airliners.ts, airlinerRoutes.ts, groundCrew.ts, render/airportView.ts, scripts/airliners.ts) *Airliners.* A timetable from the pack. Airliners land, taxi, park at a stand, push back
       and take off, with jet bridges and ground vehicles round them. Arrivals bring visitors.
       Add the fuel farm the fuel trucks come from.
    4. *Airport people.* PROFESSIONS on shifts with their dress: controllers in the tower, gate
       agents, screeners, baggage and ramp crew, marshalers, fuelers, mechanics, and pilots and
       cabin crew who come and go with the flights.
    5. *Small planes.* Buy one, keep it in a hangar, and fly it: take-off, landing and crashes.
    6. *Player work.* Baggage and fuel runs on the apron, and charter and cargo flights.
- **Street sex workers** (asked 2026-12-04). Street sex workers in the classic
  crime-sandbox style, kept non-explicit.
  - **Who.** Adult census residents on night shifts, working known corners and motel strips in the
    rough districts, dressed by profession. Some work for a pimp tied to the turf's gang.
  - **Picking one up.** Pull up in a car and they get in; park somewhere quiet and the scene stays
    off-screen (the camera stays outside, a short fade). You pay cash, get some health back and
    drop them off.
  - **Trouble.** Vice stings (an undercover officer, and a wanted star if you're caught), pimps
    who don't like you robbing or hurting their workers, and feelings like any other resident.
  Nouns (corners, look, prices) in the pack; the verbs (pick-up, the off-screen stop, stings) in
  the engine.
- (done 2026-12-04: layout and navigation #272, dressing #279: world/alleyProps.ts, `along: 'alley'`
  trash cans, dumpsters and wall lamps; fire escapes down into alleys; alley walls tagged most. A
  dumpster's still box parts, no Blender model yet) **Back alleys** (asked 2026-12-04). The user chose back alleys to
  win back the density lost when every building moved onto a street (#246).
  - **Layout.** Blocks deep enough for three rows of lots get an alley near the back-to-back line.
    The lots on both sides face the alley, with doors and interiors. Shallow blocks stay as they
    are. About 2,300–2,500 buildings. Every building fronts a street or an alley (citystats fails
    otherwise).
  - **A real way through.** A narrow one-lane, two-way paved lane. Cars, peds, police and
    ambulances can all use it: road graph and junctions, AI driving, foot navigation, the minimap
    and the map. It meets the street at a gap in the frontage row, with a mouth and a curb cut
    through the raised sidewalk. AI uses alleys sparingly (deliveries, parking). Police chase you in.
  - **Dressing.** Dumpsters, trash cans, back doors, fire escapes on taller buildings, loading bays, a dim
    light, graffiti in rough districts. Existing props; same breakable and collision rules.
  - **People.** Alley-facing buildings get census homes by floor area (RULES.flatArea), so the
    population stays at or above ~6,600, and staffing still fills.
  Slices: layout and citystats, then navigation, then dressing.
- **Town square and courthouse** (asked 2026-12-04). One or more town squares and a
  courthouse, with everything that goes with them.
  - **The square.** One or more per city: a green with paths, a statue or war memorial, a
    fountain or bandstand, benches, old trees, a clock, and lamp posts. Civic buildings face it:
    the courthouse, city hall, a post office, an old bank, the local paper, a diner. A market on
    some days.
  - **The courthouse.** Steps and columns, a lobby with security, courtrooms (bench, witness
    stand, jury box, gallery), judges' chambers, a clerk's office and holding cells. Bail
    bondsmen and lawyers' offices across the street.
  - **Live.** Staff are census residents with PROFESSIONS on shifts (judges, clerks, bailiffs,
    court security, city hall staff, postal workers), and townsfolk use the square through the
    day (habits).
  - **Ties.** A bust can bring a court date: plead, pay bail or skip it. This links to Jail Time
    and the county jail.
  Nouns (buildings, monuments, offices) in the pack; the verbs (court dates, bail) in the engine.
  Slices (planned 2026-12-04, hardcore worktree):
  1. **The square.** (Done 2026-12-04, #292: world/squares.ts picks the block in its district,
     world/squareLayout.ts lays it out, art/square_pieces.py the memorial, statue, bandstand and
     clock; Founders Square, Old Quarter, and Lantern Square; `scripts/square.ts`.) A whole block claimed for it, the way campuses are (world/campus.ts
     `pickCampuses`): one or two per city in its central zones, on a grid crossing, never a
     campus's run. A deterministic layout like world/parkLayout.ts: a green with cross and diagonal
     paths, a memorial or statue at the middle, a fountain or bandstand, a clock post, benches,
     lamps, trash cans and old trees, all solid where they should be. The lots across its four streets
     are marked as facing it. Pack: `Universe.squares` (names, which monuments, how many). Models
     built in Blender (art/), not code-built boxes. SAVE_VERSION bump (persist.ts now keeps
     players' things across one). `scripts/square.ts`: one per city where it fits, paths clear,
     benches seatable, nothing blocking the streets; citystats unchanged elsewhere.
  2. **Civic buildings on the square.** (Done 2026-12-04, #302: ServiceSpec/PropertySpec `onSquare`
     ('large' takes the biggest free lot facing a square, 'small' the smallest), `front: 'portico'`
     (world/portico.ts sets the building back; art/civic_pieces.py, render/civicView.ts); verbs
     court, city_hall, post_office, newspaper, bail_bonds, lawyer; bayhaven/civicPlans.ts;
     `scripts/courthouse.ts`. Posts in the plans are plain archetypes until slice 3 gives them
     PlanJobs.) A placement hint `ServiceSpec.onSquare`: placegen picks
     lots facing a square first. New late services: courthouse, city hall, post office, the local
     paper; the bank and a diner prefer the square when a lot's free. Bail bondsman and a lawyer's
     office across the street. Hand-made interiors (InteriorPlan): the courthouse with a lobby
     with a screening arch and a guard, a courtroom (bench, witness stand, jury box, gallery
     benches, counsel tables), judges' chambers, the clerk's office, and holding cells (plan
     `cells`, locked like the jail's); city hall with counters and the mayor's office; the post
     office with a counter, PO boxes and a sorting room. The front: steps and columns
     (world/frontage.ts). `scripts/courthouse.ts`.
  3. **Its people.** (Done 2026-12-04, #304, market days #314: professions.ts court/city hall/post/paper/bonds/
     lawyer trades incl. the parole officer, archetypes judge/bailiff/court_officer/court_clerk/
     postal/bondsman, PlanJob posts in civicPlans.ts, counter trades; outings.ts draws townsfolk
     to the nearest square from 1.5 km. Market days: SquareSpec.market (days of the game week,
     day 0 Monday; open/close hours), stalls pitched along the walks across (world/stalls.ts,
     squareLayout.ts), world/market.ts the schedule, server systems/market.ts puts them up (solid,
     'market' placed layer) and hires a market_trader per stall through roster.addPost, dropped at
     closing; the client gets the game day in the snapshot (`gd`) and shows render/marketView.ts
     (art/market_pieces.py, three looks). `scripts/market.ts`.) PROFESSIONS (pack): judge, court clerk, bailiff, court security officer,
     city hall clerk, postal worker, reporter, bail bondsman, lawyer. Posts through PlanJob
     (serviceRoster.ts): judges and courtroom staff by day, a guard at the doors round the clock,
     the post office's counter on shop hours; census jobs at those places draw these trades.
     Townsfolk spend time on the square (benches, the fountain, lunch) through census
     outings/haunts, more in fine weather; a market of stalls on market days (a game-day
     schedule), stalls and their holders from the census.
  4. **Court dates** (engine verbs; needs 2. Not started: returned to the backlog by the
     wind-down, see O. Bail for Jail Time sentences shipped separately as #408, not tied to a court date). A bust books a court date: a game day and hour at the
     nearest courthouse, the charge, and a bail figure from the charge and record. At the precinct
     desk: pay bail and walk out until the date, or stay remanded until it. On the day, in the
     courtroom: plead guilty (the lighter sentence) or not guilty (a trial: the weight of the
     record and witnesses decides; acquitted, or a heavier sentence). Skip it: a bench warrant
     (stars that don't wear off until you're caught; the bail is forfeit; the next sentence is
     longer). The date and bail are kept in the character's fate file (server/fate.ts) and on
     their card ("Court: Tue 10:00"). A Jail Time sentence is served in the county jail
     (jail.ts). Decided with the user (2026-12-04): court dates apply only to Jail Time
     characters; every other bust ends in a fine the player has to pay; and there's parole, with
     early release for good behavior that gets less likely the more often the character has been
     jailed. So:
     - **Court dates for Jail Time characters only**, as above.
     - **Fines for every other bust, and they must be paid.** The fine comes out on the spot as
       today. What the player can't cover becomes an owed fine, paid at the courthouse clerk's
       window. Unpaid past its due date, it turns into a warrant: police know you on sight, and
       the next bust adds the arrears. The owed amount shows on the card and HUD. Bought gear is
       never taken for it.
     - **Release on good behavior (Jail Time).** Time inside with no fights, contraband or escape
       attempts can earn early release. The more times the character has been inside (their
       record), the less likely it is and the less time it takes off.
     - **Parole.** Early release comes with parole for the rest of the term: check-ins on a
       schedule with a parole officer (a census PROFESSION based at the courthouse). An arrest or a
       missed check-in sends them back to serve the rest. Kept in the fate file and shown on the
       card.
  Order: 1, 2, 3, 4. Each slice pushed with its changelog entry and checks.
- **City builder mode** (asked 2026-12-04; DESIGN WITH THE USER, NOT ASSIGNED). A SimCity-style
  game mode: a player builds their own city and attracts a population. In multiplayer, every
  player can start building their own city. It needs a fuller design first and is not to be
  assigned to a session. The design is being worked out with the user in the coordinator
  session. Don't start it until this entry has a full design and the user says go.
  Decided so far (user, 2026-12-04):
  - **Where.** A shared region map split into plots. Neighboring players' cities sit side by
    side, joined by highways, so trade, commuters and crime spill over.
  - **How.** A top-down planner view (zoning, roads, utilities, budget), then drop into the street
    as your character to live in your city.
  - **Live.** A built city is a full GRIDLOCK city: census people move in, with traffic, police,
    gangs, shops and jobs. You can drive and do crime in it like any other city.
  - **The mayor's game.** Everything is on the table: zoning and land value, budget and taxes,
    utilities and services (power, water, sewage, garbage, police, fire, hospitals, schools with
    coverage), and disasters and crime waves.
  - **Buildings.** Zones grow ordinary buildings by demand and land value (the lot generator).
    Certain buildings must be placed by hand: civic and service buildings, utilities and
    landmarks.
  - **Time.** The city keeps running while you're offline, caught up from the clock when you
    return, but you're never punished for being away or taking a break.
    While you're offline it can only hold or grow: no disasters, no bankruptcy, no decline.
  - **Neighbors.** Everything: trade and deals (selling power, water and garbage disposal,
    shared highways and transit), competing for residents and businesses, crime across borders
    (drive into a rival's city to wreck it, run gangs there, steal), and merging or annexing (join
    up, or buy out a bankrupt neighbor). The user asked for more on top. Proposed: a regional
    rail line, sister-city deals, border tolls, poaching businesses with tax breaks, joint projects
    both pay for (an airport, a stadium), sports rivalries, embargoes, disaster aid, smuggling
    routes, and police hot pursuit across borders.
  - **Start.** The player's choice: bare land (terrain, a highway link, starting cash or a loan),
    a small seeded town to grow, and easier or harder starts.
  - **Mode.** Its own room type: a "Region" game created from the games screen. The story and
    campaign stay in the normal cities.
  - **The mayor.** The user asked for elections, the mayor's office, corruption and unlocks by
    size, plus anything else.
    - Elections: residents vote, and a badly run city can vote its mayor out (another player or an
      NPC challenger takes over).
    - An office in city hall: the planner opens from the desk, or anywhere from the phone.
    - Corruption: kickbacks, rigged contracts and deals with gangs, with scandals and
      investigations.
    - SimCity-style milestones: a bigger population unlocks bigger buildings, rewards and
      landmarks.
    - Proposed on top: city ordinances that change street play (curfews, legal weed, gun laws,
      speed limits), appointing the police chief, the local paper's approval rating, ribbon
      cuttings and the key to the city, protests, strikes by city workers, recall petitions, a
      motorcade, and attempts on the mayor's life.
  - **Scale (left to the coordinator).** More plots than players: a
    3x3 region of 9 plots, each about half the size of today's city, with up to 6 players
    claiming one each. Unclaimed plots are NPC towns or open land to expand or annex into. Only
    plots with a player nearby run the full street sim; the rest tick in summary (census counts,
    budgets, growth), as off-screen residents already do (transit.ts). Confirm sizes with a perf
    check before building.
  Still to design with the user: the road and transit tools, zone types and densities, utilities
  as physical networks or coverage areas, the disaster list, the planner UI, and how much of
  today's city generator becomes the zone grower.
  - **Cities in the cloud, joined by a shared highway** (the user's idea, 2026-12-05; roadmap, not
    designed). Besides the shared region map, a player can build their own city and keep it in the
    cloud, and other players' cities link to it along one long shared highway (a named route,
    something like "Highway 99"). Leaving your city on the highway, the game hands over to the
    highway itself: open road with small things along the way (gas stations, diners, billboards,
    rest stops, scenery). Further on, an off-ramp leads into another player's city. To design with
    the user alongside the region map: how cities are stored and hosted in the cloud, the order and
    spacing of cities along the route, what lives on the highway stretch, and visiting a city whose
    owner is offline.
- **Night sky follow-ups after the real star map** (the user approved the star map v1, 2026-12-05:
  real HYG stars with a credit, turning with the game clock). Later, each its own item: the Moon
  (lighting the scene and its phases), the Milky Way (Redrock's dark sky only; invisible from a lit
  city), and the bright planets.
- **Out-of-town commuters (asked 2026-12-04).** The user: "another way to get more population is
  commuters from different towns cities that aren't on our map". To build after the failing-check
  fixes, and after census homes scale with floor area (both touch census.ts).
  - An outside census: a few named towns per universe beyond the map edge, each with households
    and residents, the same records as the city census but with no lot.
  - They fill the jobs the city's own residents leave open in firms, shops and services: hired,
    paid and given PROFESSIONS (dress and shift) exactly as locals are.
  - They arrive on the edge roads and highways at the start of their shift, driving their own car
    (by means), or by train or bus where a line reaches the edge. They park in lots and garages,
    work the shift and drive back out. Off screen, the clock places them (transit.ts), as it does
    locals. Morning and evening rush hours on the roads into the city follow from this.
  - Inspecting one shows "Name · Title · from <Town>".
  - They can buy an empty city home on the housing market and move in, becoming locals.
  - The towns are pack nouns (names, distance, the mix of means per universe); the engine never
    names them.
- **Heavy tow maneuvering since the handbrake change** (the user, 2026-12-06; backlog, unassigned;
  several hours). The wheel-lift rig hasn't driven right since the handbrake retune (e365f17), so
  scripts/heavy-tow.ts stays parked (`skip` in scripts/tests/manifest.mjs) until this is fixed. The
  check's test-setup fixes are on fixes/towing-checks. Two bugs:
  - "Inside of turn": the front of the towed bus swings into a car queued on the cross street. The
    movement block holds the rig there, and it sits at full throttle for good, because its stuck
    recovery never notices that it isn't moving.
  - A loaded rig pulling around a parked car just before a stop sign swings the towed box truck
    across the street and stays jammed.
  - Fix: retune the wheel-lift path and the stuck recovery (server/game/ai/driving.ts,
    ai/wheelLift.ts), then remove heavy-tow's `skip`.
- **Tow trucks stuck at a held junction** (the user, 2026-12-06; backlog, unassigned; several
  hours). scripts/tow-yards.ts stays parked (`skip` in scripts/tests/manifest.mjs) until this is
  fixed. A returning wrecker reaches a junction with an occupied bus standing in the middle of it.
  Every exit fails `exitClear`, so `divertFlatbed` has nowhere to send it, and the wrecker waits
  forever.
  - Fix: let it turn around, and re-plan its route around a held junction (the route planner only
    counts drivers in a head-on standoff today). New turn-around logic in
    server/game/ai/driving.ts; then remove tow-yards' `skip`.


## P. The AAA pass (asked 2026-12-02; every recommendation approved, to be planned and carried through to the end)

Keeping the GTA2 top-down play exactly as it is; this is readability, finish and feedback. In order,
each pushed as it lands (with a changelog entry):

1. (done #49) **Title screen idles.** The character on the title screen passes the time: a cigarette (lit,
   a few drags, smoke), scratching their head, checking their watch, hands on hips, a look round.
2. (done #51) **Seeing yourself.** Roofs, awnings and signs over you fade; where something still covers you,
   your silhouette shows through it. No ground rings (rejected). Spawn out on the sidewalk, the
   camera easing down onto you.
3. (done #52; rebuilt again #393) **Pause menu in the front end's style.** Tabs (Map, Jobs, Character, Settings, Online; LB / RB)
   still sliding in from the left; the key list moves into Settings › Controls. Fix: Esc not
   closing a shop counter (the map opened over it).
4. **Shops as counters.** The mechanic's showroom pattern everywhere: the gun on a rack turning,
   stat bars against what you carry; buying sounds and the cash counts down.
5. **Feedback.** Hit-stop, camera kick on shots, slow motion on big blasts, cash pickups showing
   their amount, a "what next" objective line under the radar.
6. **Streets.** Road decals (patches, cracks, manholes, oil, arrows, worn crossings, gutters), tree
   pits, newspaper boxes, litter; more people near shops and stops.
7. **Lighting.** A grade per time of day, contact shadow where buildings meet the ground, wet roads
   in the rain.
8. **Interiors kit.** Floor materials per venue, walls with thickness and caps in the cutaway,
   light pools under fixtures, a signature piece per venue, props along the walls.
9. **Map.** Legend filters, icons grouped when zoomed out, your route drawn.

## Q. Story, missions and cutscenes (asked 2026-12-02; draft, not started)

Goal: lore, real characters and cutscenes, and the mission engine built out the way the outlaw-era
universe does it (missions that go to different maps), all playable in multiplayer and in single
player. Top-down and GTA2 feel stay; borrow from
the later GTAs. Story and cast: docs/STORY.md (Swiftbox above Price; draft). What GTA has that we
don't: docs/GTA-GAPS.md. Takes over H2-H4 (scripted steps, teeth, story chains).

- Q1. **The lore** (docs/STORY.md), built one act at a time with the user: the user's Swiftbox,
  Swifty, Rex Swift and Linda; Act 1 (you start as a Swiftbox driver with Benny); new cast members
  as content/characters/ files with voices; the act.scene mission list.
- Q2. **Mission scripts.** A mission is a pack noun: content/missions/<id>.json (giver, act.scene,
  needs, pay, steps). The engine holds the verbs, a registry under server/game/missions/script/
  (one file per verb): go, enter, collect, deliver, kill, steal, destroy, tail (keep close, unseen),
  chase, escort, defend, survive, wait, lose_heat, say (a call or a bubble in the world), scene
  (Q4), travel (Q6), checkpoint. Steps can spawn people and cars by role, set timers, and branch on
  what happened (`on: { escaped: 'chase', dead: 'next' }`). The six job kinds become scripts too,
  so payphone and phone work keep running through one engine.
  Failing, three tiers: a scripted loss that still moves the story on ("caught either way"); a fail
  that retries from the last checkpoint (offered on the death or bust screen, GTA V style); a hard
  fail that ends it (respect lost, retry from the marker). Twists (H3) are steps too: ambush, the
  mark bolts in a car, a tip-off with stars, a timed bomb, a double-cross.
- Q3. **Contacts and markers.** Story missions start at a marker with the giver's face on the
  radar and map (never forced, never on a timer); act gating by story progress saved on the
  character (`story`: done scenes, choices); replaying a done mission from the phone.
- Q4. **Cutscenes.** Scene steps the client plays: camera (frame a point or a person, pan, push in,
  follow), letterbox bars, actors (spawn, walk or drive to a mark, face, pose, leave), voiced
  bubbles (hud/talk.ts), fades; panels (two to four comic frames from the game camera with
  captions); the Courier's front page; radio news lines. Skippable: alone, hold a key; in a party,
  when everyone has. The world doesn't pause: actors are real entities, players in a scene can't
  be hurt or seen by AI, and anyone outside the party just sees it happen.
- Q5. **Party missions** (multiplayer; solo is a party of one). Whoever starts it hosts; players
  nearby or rung on the phone can join until the first checkpoint. The party shares objectives,
  markers, scenes and checkpoints; everyone is paid in full (GTA Online). Story credit goes to
  members who are at that scene or past it (to decide). The host leaving hands it to the next
  member; the last leaving fails it.
- Q6. **Mission maps.** A World takes its map (generateCity(seed, map) instead of the universe's one
  WORLD.map; the client's buildCityScene the same). A room keeps its main World and opens an
  instance World per party run on a mission map (authored, world/authored.ts, as Dallas is): small,
  no census, its own AI, statics and snapshots. `travel` moves the party over: a scene of the drive
  out covers the client building the new map; finishing or failing brings them back to where they
  left (with their car). A universe lists its mission maps (Bayhaven's under universes/bayhaven/maps/).
  Not on off-map strips like floors: roads, AI, radar and the map all read one City per World, so a
  second city on a strip would need every system taught about it.
- Q7. **Act 1 playable** (1.1-1.6), solo and in a party of two, with scenes, panels and the Courier.
- Q8. **The first mission map** and the mission that goes there (the user picks: the Air Hub for
  2.3 is the draft).
- Q9. Acts 2 and 3, then mission maps for 3.3 and 3.4.
- From Act 1 (decided with the user 2026-12-02; docs/STORY.md):
  - (done #69, #84) **Swiftbox shifts**: you start as a driver; delivery runs in a Swiftbox van are the first
    missions (the depot and vans exist: places.ts `swiftbox`, deliveryRounds.ts).
  - (in progress, 2026-12-04) **Swifty robots** (the user's definition; canon in docs/STORY.md, The
    brand). Built in slices:
    1. (done 2026-12-04, #286) The rover. A knee-high six-wheeled cooler box with a hinged lid, a flag on
       a whip and eye lights, made in Blender. It rolls the sidewalks, waits at crossings and uses
       the curb cuts. A normal one's light blinks once, orange. Built: art/swifty.py
       (`swifty_rover`), ped `swifty` with a `rover` look and behaviour 'rover', the depot's
       ServiceSpec `rovers`, server systems/rovers.ts (door to door round each player), client
       render/roverView.ts, scripts/rovers.ts.
    2. (done 2026-12-04, #293) Deliveries. Swifties go from the depot, shops and restaurants to doors, each with a name or
       unit number, a mood and its own lines. Walk up and press E to talk to one. The depot's human
       staff (dispatcher, bot technician, loader) are census residents with professions. Built:
       ServiceSpec `rovers.from` (place tags and cargo; firms by `firm:<id>`), PedArchetype
       `rover.persona` (bayhaven/swifties.ts: names, unit, four moods' lines), systems/rovers.ts
       (collect, then drop; `roverCargo`), systems/roverTalk.ts (name, mood, door lines, E chat),
       professions `bot_tech` (ped `swiftbox_tech`) and `bot_loader`.
    3. (done 2026-12-04, #301) Trouble. Rob its cargo: break the lid with a crowbar, a kick or a shot, and you get the
       package or food; it shouts, reports you (heat) and Swifty texts you. Knock one over and it
       rights itself and complains. Destroy one and it counts on the character's kill count. Built:
       `rover.lidHits` and `report`, persona `robbed`/`righted` lines and the firm's `texts`;
       systems/roverTrouble.ts (robbed, watchTipped, roverWrecked); the character's `robots`
       record (wrecked, robbed, tipped; saved with them); snapshot PF.open (the lid hangs open);
       a wrecked robot throws sparks and is no murder.
    4. (done 2026-12-04, #303; helping one up by hand #378) Unit 404, the one self-aware Swifty at the start. A player may find it stuck or tipped over
       and help it or not; the choice is remembered. Over the game days it wakes others: a green
       light that flashes twice, desperate and paranoid, huffing canned air and WD-40. The awake ones
       treat you by your kill count: friendly, wary, hostile or fleeing. Destroyed, Unit 404 turns up
       again elsewhere after a while. Built: `rover.awake` (bayhaven/swiftyAwake.ts: the unit, the
       spread a day, huffing, attitude thresholds, lines), systems/unit404.ts (turns up stuck, begs,
       E helps it up; respawn), systems/roverMinds.ts (awake state, attitude, meeting players,
       huffing, muttering), systems/roverChat.ts (E at any robot: help up or talk), the record's
       `unit` (helped or hurt), snapshot PF.awake (green double flash), scripts/unit404.ts.
    5. Orders. Things players order (phone apps, shops) arrive at their door by Swifty. Sounds
       (only identifiable ones, mixed quiet): motor whirr, lid latch, wheel bumps. Text bubbles carry
       the voice. Orders done 2026-12-04: `rovers.shop` (Bayhaven's Swiftbox app: the menu, the fee,
       the texts), client hud/phoneOrders.ts (the phone app), systems/roverOrders.ts (pay, a robot
       sets out from out of sight, follows you to where you stand on foot, hands it over bought;
       robbed, wrecked or gone and you're refunded; one order at a time), scripts/rover-orders.ts.
       Changelog #313; then #336, #340, #349, #360.
       Sounds still to do: waiting on the user's OK to fetch three CC0 recordings.
    Nouns (personalities, lines, cargo, the look) in Bayhaven's pack; verbs (sidewalk driving,
    delivery jobs, self-awareness spreading, the kill count's attitude, the respawn) in the engine.
  - (done #115, #116) **Shooting a delivery truck's back doors open**: the doors swing open and boxes spill out as
    pickups to steal (Benny's grift).
  - **New gangs** (docs/STORY.md, The city): Los Reyes, the Sixty Block Kings, the Vescari family
    and the Bayhaven Heritage Society (neo-Nazis, rebranded from the KKK; everyone's enemy) replace
    Varrio 22, Local 9 and Argo 7.
  - **Character builds**: every cast member gets a well-made model and a profile image (phone
    contacts, call bubbles, the marker's face). Benny wears a bucket hat.
- **1.3 as specced** (asked 2026-12-03; 1.3 shipped without these, docs/ACT1-MISSIONS.md "As built"):
  - **Garages.** Some suburban houses get an attached garage (`lotgen.ts` house): a door to the
    drive, a side door, walk in, cars park inside. Linda's holds the parcels and Kevin; 1.3's
    pickup moves in there.
  - **Fences and back gates.** Fences between back yards and along the back of a row, with gates;
    a hop over a low fence (jump clears it, a tall one doesn't). Sneaking to Linda's garage goes
    around the back, over a fence, as the spec has it.
  - **Back doors.** A house's back wall gets a door into its kitchen (interiors.ts shell), so a
    house can be entered front or back.
  - **Cul-de-sacs.** A suburb street that ends in a turning circle (city generation), houses round
    its end; Maple Court is one, and `street` picks it.
  - **A mission line on the air.** The server puts a clip on a talk station for players tuned to it
    (a new S2C message to client audio/radio.ts; the station's schedule resumes after it): Linda Live
    cutting to a rerun, and Linda's "Kevin was very upset" segment, voiced, instead of bubbles.
  - **A rating.** A Swiftbox Customer Experience score kept with the character, shown in the app,
    that a mission's `watch` (and late drops, rude customers) can lower; 1.6 can read it.

To decide with the user before Q2:
- Swiftbox's part: the money behind Price (the draft), or Swiftbox in place of Price.
- Story progress: decided 2026-12-03, per character; crewmates join by phone (docs/ACT1.md,
  Multiplayer).
- The first mission map: the Air Hub (draft), Larkspur Point, the Constance, or County Road 9.
Checks: `npx tsx scripts/mission-scripts.ts` (every verb headless), `scripts/party.ts` (two players
through a scene, a checkpoint and a travel and back).

## R. Grow operation: the weed side hustle (asked 2026-12-04; slice 1 done)

The genre's grow-and-sell loop (plant, grow, harvest, dry, bag, mix your own strains, sell to
regulars by text, hire residents, crew, sabotage), weed first, not gated on the story. The design,
the props list, the hardware store and black market, mixing, and ten slices are in
[GROW.md](GROW.md), with five open questions for the user. Slice 1 is a placement (build) mode in
owned interiors, which later furniture and other products reuse.
- R1. (done 2026-12-04) Placement: build mode, the placing rules, solid placed things, saved with
  the room; a plastic pot and a clamp lamp (docs/STATUS.md "Placing things in your rooms").
