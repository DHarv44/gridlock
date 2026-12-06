# What GTA has that we don't

Asked 2026-12-02: which features, design and gameplay GTA has that we're missing. Measured
against the series (GTA 1 and 2, III, Vice City, San Andreas, IV, V and Online, and Chinatown Wars,
the other top-down one), for a game that keeps GTA2's top-down play and runs multiplayer. Borrow
the mechanic, never the names, places, characters or look (docs/ENGINE.md).

> **Status (2026-12-06):** this is the 2026-12-02 snapshot, kept as an idea list; the live backlog is
> docs/PLAN.md. Some of it has shipped since: scripted story missions with cutscenes and checkpoints
> (Act 1, 1.1 to 1.6), vehicle mods in the tuning garage (performance, tires, looks), and checkpoint races at Saltmarsh Motor Speedway (#481). Check the code
> and src/client/changelog.ts before treating any item below as missing.

What we already have, so it isn't listed below: three gangs with respect and hostility, payphone and
phone jobs, kill frenzies, five-star wanted up to the army, respray, mechanics, insurance and called
cars, property and businesses with income, homes as respawns, banks, the casino and poker, robbing
tills and the bank vault, trains, boats, helicopters, radio stations with ads, the cell phone with
texts, contacts and cheats, an inventory, weather and day and night, a living census, crews of
players, free roam, frag race, money race and tag, friendly fire as a server setting.

## 1. Story and how it's told (milestone Q; the user's ask)
The biggest gap. GTA is a story game with a sandbox around it; we're a sandbox with jobs.
- **Story missions from named contacts**, each a scripted mission with its own set-up, not a job
  kind with a target (III onwards). Our jobs are six fixed kinds.
- **Mission markers with the giver's mark** on the radar (III's letters, the later games' initials).
- **Cutscenes**: GTA2 told it in briefings; III onwards in-engine scenes; Chinatown Wars, top-down
  like us, in comic panels. We have voiced comic-bubble calls and nothing else.
- **Checkpoints and retry** (IV, V): a failed mission picks up partway, offered on the Wasted screen.
- **Mission-only places away from the map** (San Andreas' trip back east, V's prologue in the
  snow), and **unlocking the map** a part at a time (GTA2's three districts, III's islands).
- **The world reacting to the story**: radio news and talk shows about what you did (IV, V), a
  newspaper, news and email on the in-game device (Chinatown Wars).
- **Endings and choices** (IV's deal or revenge, V's three endings).

## 2. Things to do between missions
- **Vehicle side jobs** (III to SA): taxi fares, vigilante in a police car, paramedic in an
  ambulance, firefighter in a fire truck, each a rising chain that pays out at the end. We have the
  vehicles and AI for all four. Easy win.
- **Street races and checkpoint races** (SA, IV, V, Online): we have race rooms only as frag and
  money races.
- **Stunt jumps** (III to V), with a slow-motion camera: needs milestone I (getting airborne).
- **Hidden packages and collectibles** (III to V), with rewards at milestones.
- **Rampages** we have; GTA 1 and 2's **points multiplier** (it climbs with jobs done and resets
  when you die) we don't.
- **Import and export car lists** (III's and SA's import/export garages, Chinatown Wars' lists):
  a board of cars wanted, paid more for undamaged.
- **Dealing** (Chinatown Wars): goods bought low in one district and sold high in another, prices
  moving with the news and the gangs. Built for top-down; our inventory and fences are half of it.
- **Heists with prep** (V, Online): scope the place, steal the gear and the getaway car, pick a
  crew and an approach, then the job. We have the bank vault as a one-off.
- **Turf wars** (SA): take a gang's district block by block and hold it; your gang's color spreads.
  We have turf on the map but no way to change it.
- **Hobbies and minigames**: we have cards and craps, and (2026-12-02) pool and darts in the bars;
  GTA also has bowling, arcades, dates (SA, IV). Low priority.

## 3. The law and getting away
- **Bribes and police-badge pickups** that drop a star (GTA2, III, VC).
- **Wrecking pursuers to lose stars** (Chinatown Wars): each police car you take out shaves heat.
  Very top-down, very good.
- **A search area** you can leave (IV, V): stars flash while they're searching, not seeing you. We
  have sight and decay; the radar doesn't show it.
- **Bounties on players** and **paying to make the police look away** (Online): multiplayer spice.

## 4. Character and progression
- **Skills that grow with use** (SA, V): driving, shooting, stamina, lung capacity; we have none.
- **Clothes shops, barbers, tattoos** (SA onwards): we have a wardrobe and hairstyles in the
  creator only, not as shops in the city.
- **Rank and unlocks** (Online): an XP rank gating guns and cars, a reason to keep playing.
- **Completion stats**: a stats page and a 100% list (III to V).
- **Safehouses that save and pass time** (III onwards): we respawn at homes; sleeping to skip to
  morning we don't have.

## 5. Weapons, fighting, driving
- **Lock-on aim on a pad** (SA, IV, V): top-down GTA2 had auto-aim; we have it for melee only.
- **Weapon mods and tints** (V); scopes are in the roadmap (PLAN "Scopes decide the aim zoom").
- **Vehicle mods** (SA's garages, V's custom shops): engine, armor, bulletproof tires, looks. We
  have repair and respray.
- **Planes and parachutes** (SA, V): we have helicopters only.
- **Car theft that takes a moment**: smashing a window, hot-wiring (IV, Chinatown Wars' minigame).
- **Bigger traffic incidents**: car alarms, drivers fighting back, police chasing other criminals
  (IV, V's random events), random encounters with a reward (V's strangers and freaks).

## 6. Online
- **Contact missions and heists for a party** (Online): milestone Q5.
- **Player-made races and deathmatches** (Online's creator).
- **Passive mode** (no player damage for one player): friendly fire is the room-wide version.
- **Invites and a party that moves between modes**: we have crews of players and rooms.

## Order we'd take them in
1. Q (story, scripted missions, cutscenes, party missions, mission maps): what the user asked for.
2. Vehicle side jobs, races and import/export lists: quick, they reuse what's built.
3. The law: wreck-to-lose-stars, bribes, the searching state on the radar.
4. Heists with prep, built on Q's scripts and the bank and casino.
5. Turf wars and dealing.
6. Skills, rank and completion stats; city clothes shops and barbers.
7. Stunt jumps (with I), planes and parachutes, vehicle mods.
