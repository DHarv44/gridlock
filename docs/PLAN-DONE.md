# PLAN archive: done and parked

This holds the finished and parked roadmap items moved out of docs/PLAN.md on 2026-12-06, verbatim, under
the headings they had there. Anything finished or removed before that is in git history.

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

## Scopes decide the aim zoom (asked 2026-11-26; done 2026-12-04 by "Weapon components and a gunsmith screen" below: an optic part's `zoom`)
Holding Aim zooms the camera in (render/camera.ts SCOPE_ZOOM, one fixed amount today). Make the zoom
come from the weapon in hand: a scope attachment (a pack noun: its magnification, the reticle it
shows) sets how far the view closes in and how far out you can aim; no scope, a small zoom or
none. Needs weapon attachments: which weapons take a scope, buying or finding one, fitting it, and
the scope showing on the weapon model and the HUD.

## G. Mobile (started 2026-11-29)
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

- (done #435) Wide-map server tick (Perf, 2026-12-06): station traffic and Doorways.update fixes on
  perf/wide-map-tick (Perf); street crowds back to the old level is sprint queue 39.

## O. Roadmap (asked 2026-12-02; to pick up next, in this order)

### From "Quick wins" (2026-12-04)
  1. (done #328) The front-menu once-over (described below under "Returned to the backlog"): no truncated
     labels, the character beside every front menu, a Back row that works on the pad, and the
     per-character games list with Continue and game names.
  2. (done #322) Keno: pressing down from Buy wraps to "Step away", and a click on the board mid-draw can
     be lost (hud/tableRoom.ts).
  - (done #446) (the user, 2026-12-06) The driver's arm out of the window: "driver should only have his arm out the
    window if he is shooting. and it goes back in after the final shot .75 seconds to 1.5 random
    number". The driver's arm (and gun) only leans out while shooting, and pulls back in a random
    0.75-1.5 s after the last shot, seen by everyone (#421 lean-out and drivers' one-handed guns).
    Also the user: "the driver should be able to shoot in front of him and about 95 degrees behind
    him". The driver's firing arc runs from straight ahead around his window side to about 95 degrees
    behind (just past square to the car), through the open window.
  - (done #447) (the user, 2026-12-06) "roadmap top down mini map should not rotate in the direction that the player
    is moving". In the top-down view the minimap stays north-up, whatever the heading-up setting. That
    setting (sprint 3, "Minimap turns with the player") still applies in the chase and first-person views.
  - (done #453) (Worker A, 2026-12-06) Trailer homes still draw as boxes in the east country: hook Artist 3's
    trailer_single and trailer_double models (ruralModel) into the house renderer for the trailer-park
    lots (feature/east-country placed the farm buildings already).

### Items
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
- (done #334, except rate limits and the room cap) **Code review: no safety net at the server's edges** (the integrator's review, 2026-12-04, high; IN SPRINT 1 before rc-1 by the user's call, Worker A, except rate limits and the room cap;
  docs/CODE-REVIEW.md section 1): no try/catch at the socket, HTTP, worker dispatch or tick, and no
  process handler, so one bad input crashes the server or a room. Verified cases: a `null` message
  (lobby.ts:162), `GET /%` (main.ts:48), `constructor` typed at the console (console.ts:54),
  `{t:'in',i:5}` (room.ts:453). Also no rate limits and no cap on room creation.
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
- **Downed players and the ambulance** (the tester, 2026-12-05, from the revive test): a downed player's body never
  calls an ambulance (dispatch.ts:109), and station ambulances took 20–46 s or never came, so the 30 s down window
  usually runs out before a medic can revive. Options: let a downed player call one, or hold the count while one is
  on its way. The user's call. Done #397: an ambulance is called as soon as you go down, and the window is three
  minutes (Redrock's doctor is the item below).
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
- (done #351) **Zoom in and out in the chase view** (the user's ask, 2026-12-04): the third-person camera's distance
  can be zoomed in and out (mouse wheel, a pad equivalent), within sensible limits, remembered per device.
  While the phone is open the wheel scrolls the phone instead.
- (done #359) **Default radio station** (the user's ask, 2026-12-04): a setting for the station the radio plays when you
  get into a car, any station or Off. It lives in the settings registry (front Settings and the pause menu),
  stored on the device. A car someone already tuned keeps its station.
- (done #355) **Tanks seat six** (the user's ask, 2026-12-04): a tank holds six people (driver plus five). Check how
  riders show and get out (hatches), and that the seat count lives in the vehicle's pack entry.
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

### From "Big asks on the sprint board" (the user, 2026-12-05/06)
  - (done #436) East country: the island's east from suburbs to farmland, plots for the prison, livestock auction,
    packing plant and speedway (feature/east-country, SPRINT Now, Worker A).
  - (done #438, #439, #440) Trailer physics: realistic trucks and trailers, backing up included (SPRINT queue 31).
  - (done #415, #420, #425, #432) The tuning garage: paint finishes, tires, engines, suspension and
    nitrous, decals and armor.
  - (done #458, PROTOCOL 80) The prison: Coldwater State Prison in the east country (SPRINT queue 10).
    The jail timeskip and jailbreak (queue 12) stay in PLAN.md.

### Items (moved 2026-12-06, second pass)
- (done) **A fresh join had a Pistol at 0/0** (tester, 2026-12-04, seen on the camps branch, not caused by
  it): not reproduced on staging; scripts/starter-kit.ts checks a new character and a new guest join
  with the pistol loaded (60 rounds).
- (done #456) **Rejoining hands out the starter kit again** (checked out 2026-12-06: fixes/rejoin-starter-kit, Worker F.
  Tester, 2026-12-04, pre-existing; confirmed again on
  the safety-net branch: every join adds 60 pistol rounds, 645 → 705 → 765 → 825, and the save keeps
  them; equipStart runs on every join (room.ts:370); sprint 2,
  high): equipStart (server/game/systems/players.ts:279) runs on every join, so stashing your pistol or
  keeping one holstered and rejoining gives a new pistol or doubles the ammo. Give the kit only to new
  profiles or to players with no sidearm. Done: room.ts join gives the kit only when no gear is saved for
  the character or guest, else arms them from their gear; scripts/starter-kit.ts checks three rejoins.

### Items (continued)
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
- (done #431, unpinned) **Prompts clean-up, first: the pinned first-person entry** (QA, 2026-12-04): What's new #145
  ("First-person view (try it)") is pinned, so it's the first text every new player reads, and it
  names keys (backslash, W and S, A and D, the left button, Esc, the right stick). Do it first in the
  prompts clean-up, or unpin it once the first-person view is no longer news.

### From "Returned to the backlog by the wind-down" (2026-12-04)
  - (done #331, #332, #344) Homeless camps, slices 1–3: no code yet; the systems map is in side-session-notes/camps-systems-map.md.
  - (done #328) Front-menu once-over, not started: no truncated labels on any front screen (the view rows
    in shared/roomSettings.ts), the selected character posed beside every front menu, a visible
    "‹ Back" row on every submenu that also works with a gamepad, and a per-character games list.
    That list covers saved history, Continue at the top of the main menu, "Your games" with
    last played and who's there, game names set by the host and shown in the browser, and a
    count of games on the character card. It replaces the code-only Recent list in
    front/rooms.ts.
  - Keno:
    - (done #322) A click on the board mid-draw can be lost, because the felt is rebuilt with each ball (hud/tableRoom.ts refresh).
    - (done #322) Pressing down from Buy wraps around to "Step away" and leaves the table (tableRoom.ts nav).
  - Sellow leftovers (all five slices shipped: #296, #307, #310, #312, #315; buying anything in the app #357):
    - (done #331, game/homelessness.ts) Census families who can't pay aren't evicted yet. When the homeless camps land, hook into housing.ts moveOut.

### From "NEXT FREE SESSION: walk up and talk to anyone" (asked 2026-12-04), slices
    - S1. (done #327; with a gun in hand #371, hold for the info card #385) Meeting anyone: close to and facing anyone who isn't a player, the
      action key gets their answer, a line picked by how they feel about you (frightened if you're
      wanted or aiming). A small card beside them shows name, title, feeling and state (census:
      on shift, off work, out of work, retired; non-residents: on duty, homeless). The lines are the
      pack's (Universe.chatter), the picking is server systems/meet.ts, and the card is hud/meetCard.ts.
      A door you're facing comes first.

### Items (continued)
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
- (done #296, #307, #310, #312, #315) **Sellow, a property app on the phone** (asked 2026-12-04). A phone app for browsing and buying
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

### From "Airport" (asked 2026-12-04), slices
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

### Items (continued)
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

## P. The AAA pass (asked 2026-12-02; every recommendation approved, to be planned and carried through to the end)

1. (done #49) **Title screen idles.** The character on the title screen passes the time: a cigarette (lit,
   a few drags, smoke), scratching their head, checking their watch, hands on hips, a look round.
2. (done #51) **Seeing yourself.** Roofs, awnings and signs over you fade; where something still covers you,
   your silhouette shows through it. No ground rings (rejected). Spawn out on the sidewalk, the
   camera easing down onto you.
3. (done #52; rebuilt again #393) **Pause menu in the front end's style.** Tabs (Map, Jobs, Character, Settings, Online; LB / RB)
   still sliding in from the left; the key list moves into Settings › Controls. Fix: Esc not
   closing a shop counter (the map opened over it).

## Q. Story, missions and cutscenes (asked 2026-12-02; draft, not started)

From Act 1 (decided with the user 2026-12-02; docs/STORY.md):
  - (done #69, #84) **Swiftbox shifts**: you start as a driver; delivery runs in a Swiftbox van are the first
    missions (the depot and vans exist: places.ts `swiftbox`, deliveryRounds.ts).
  - From "Swifty robots", slices:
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
  - (done #115, #116) **Shooting a delivery truck's back doors open**: the doors swing open and boxes spill out as
    pickups to steal (Benny's grift).

## R. Grow operation: the weed side hustle (asked 2026-12-04; slice 1 done)

- R1. (done 2026-12-04) Placement: build mode, the placing rules, solid placed things, saved with
  the room; a plastic pot and a clamp lamp (docs/STATUS.md "Placing things in your rooms").

## Parked: other universes (Bayhaven only from 2026-12-06)

The user, 2026-12-06: "we don't care about redrock or the other universes, just Bayhaven". These are
the items that were only about Redrock or Dallas.

### L. Bonnie & Clyde proof of concept (started 2026-11-29; branch bonnie-clyde-poc)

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

### From O. Roadmap
- **Dallas can't start** (the integrator's review section 4, 2026-12-04, must, also on main): Dallas
  is in the lobby picker, but installUniverse throws "profession cabbie drives unknown vehicle taxi".
  Fix the pack, or hide it from the picker until it works.
- **Redrock's doctor is too slow** (integrator, 2026-12-05, after #397 medics): in Redrock the doctor reaches a
  downed player at only 1 of 8 spots within the 3-minute window, and the stretcher run never happens (it
  couldn't make the old 30 s window either). Needs a faster way out for the western's doctor (a buggy or
  horse, posted nearer town, or more doctors) and the medics check run for Redrock too.
- **Parkour in Redrock** (integrator, 2026-12-05, after #389): `parkour` for Redrock fails its vault, fence, crate
  and too-high checks because it finds no matching wall, fence or crate in the western's town. Either the
  script needs Redrock targets (hitching rails, corral fences, barrels, porches), or Redrock has too
  little to climb and needs some. CI runs parkour in Bayhaven only.
- **Horses out of scale** (the user's ask, 2026-12-04): in Redrock the horses aren't in proportion to the
  people and the world around them. Size them against a rider and the doorways, hitching posts and wagons
  (check the horse model's scale and the rider's seat height in src/universes/redrock/vehicles.ts and client.ts).
- From "Returned to the backlog by the wind-down", failing checks:
    - `scripts/universe.ts redrock shop-staff`: an `assert.strictEqual` expects 394, so the
      western's shop staff count or a hard-coded place id no longer matches its city.
