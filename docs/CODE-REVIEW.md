# Full code review of the codebase

The integrator's review (PLAN O, "Full code review of the codebase"). It reports findings only and changes no code. The coordinator
turns the findings into backlog items for builders.

**Standards.**
- Best practices.
- No monolith files: about 300 lines each, with a registry for modes and kinds.
- No duplicated code, methods, classes or data.
- Nouns and verbs: packs in `src/universes` hold the nouns, and the engine never names a pack's ids.
- Also: dead code, error handling, anything unsafe with player input on the server, and save or persistence risks.

**Severity.**
- **must:** can crash the server, corrupt or lose a player's things, let a player cheat or grief others, leave a feature
  broken for players now, or let a client's city differ from the server's.
- **should:** a real correctness or maintainability risk.
- **nice:** polish.

**How.** Area by area, highest risk first:
1. the server's room, persistence and economy;
2. the rest of the server;
3. shared;
4. the client;
5. universes;
6. scripts.

Each area's table lists `file:line`, the finding, its category, its severity and a possible fix. The line numbers are from
the staging commit named in each area's heading.

## Summary of the worst patterns

So far, from the server. Later areas add to this list.

1. **No safety net at any edge.** There's no try/catch at the WebSocket listener, the HTTP handler, the room worker's message
   dispatch or the tick, and no process-level handler. One malformed message crashes the whole server, and one bad entity
   crashes a room. Examples: a `null` message, `GET /%`, the word `constructor` typed at the console, or a non-array input list.
2. **Plain objects used as lookup tables for client strings.** These are the console and cheat commands and the radio
   folders, keyed by whatever the client sends. That is the prototype-key class of bug. `room.ts` shows the safe way, with
   `Object.create(null)` for its profiles.
3. **The browser is the authority for progress.** Cash, bank, garage, gear, skills and fate identity come from browser storage
   with only range clamps, and ids are chosen by the client. Anyone who edits their browser save can cheat. The server should
   keep the record and treat the browser copy as a cache.
4. **Saves can be lost.**
   - A corrupt or older save loads as "no save" and is then overwritten.
   - Stash, trunk and zoo changes wait for the 30-second autosave.
   - Several restore paths drop bought things.
   - The room save is serialized synchronously on the tick, on every placement, so a client can spam it.
5. **Money logic is copied, not shared.** Each of these exists 4 to 11 times, with different rules:
   - charging cash then bank;
   - finding the owner;
   - paying later;
   - the midnight payroll.

   That is how reset lost money held in offers, and why payroll shortfalls are handled four ways. One copy also mints money:
   chopping another player's car.
6. **Pack ids and verb names in the engine.**
   - Tow units are named by pack id (`'towtruck'`, `'wrecker'`, `'yardtractor'`) in 6 files.
   - Systems compare verb, material and movement names (42 raw `movement ===` comparisons) instead of asking the tables.
7. **Giant functions.** Examples: the 446-line `towing.updateUnit`, the 385-line `cruise`, the 225-line switch in
   `room.onMessage` and a 135-line `buy` switch. About 1,000 lines of tow-only code sit inside the generic driving AI.

## Measured across the codebase (staging `1f4728a5`)

The codebase has 1,036 TypeScript files and about 114,000 lines:

| Area | Files | Lines | Over 300 lines | Over 500 lines |
|---|---|---|---|---|
| src/server | 220 | 30,858 | 13 | 6 |
| src/shared | 190 | 18,564 | 6 | 2 |
| src/client | 387 | 40,619 | 9 | 3 |
| src/universes | 76 | 5,195 | 0 | 0 |
| scripts | 163 | 18,744 | 6 | 2 |

### Files over 300 lines in src

`changelog.ts` and `packs/types.ts` are data and type lists, and splitting them is optional.

| Lines | File |
|---|---|
| 1,910 | src/server/game/ai/manoeuvres.ts |
| 1,647 | src/client/changelog.ts (data; fine as one list) |
| 1,400 | src/server/game/ai/driving.ts |
| 1,276 | src/shared/packs/types.ts (types only) |
| 1,117 | src/client/game/game.ts |
| 915 | src/server/room.ts |
| 672 | src/server/game/residentPool.ts |
| 596 | src/client/render/worldView.ts |
| 587 | src/server/game/systems/towing.ts |
| 527 | src/shared/protocol.ts |
| 514 | src/server/game/systems/population.ts |
| 477 | src/server/game/vehicleRegistry.ts |
| 434 | src/client/render/vehicleMesh.ts |
| 428 | src/server/game/systems/cardTables.ts |
| 425 | src/client/hud/phone.ts |
| 413 | src/server/game/systems/heavyRecovery.ts |
| 405 | src/server/game/serviceRoster.ts |
| 387 | src/server/game/entities.ts |
| 384 | src/shared/world/lotgen.ts |
| 377 | src/client/render/pedMesh.ts |
| 360 | src/client/game/input.ts |
| 357 | src/client/audio/radio.ts |
| 346 | src/shared/world/interiors.ts |
| 342 | src/client/render/interiors.ts |
| 312 | src/shared/sim/physics.ts |
| 310 | src/shared/world/collision.ts |
| 307 | src/server/game/systems/economy.ts |
| 304 | src/server/game/ai/brain.ts |

### Copied blocks (a 4-line window, after normalizing; comments and imports ignored)

Copy-pasted code is rare: 23 blocks repeat across files. Repeats that a scan finds are mostly small helpers written again
in each file, which belong in one shared module:

| Where | What's repeated | Possible fix |
|---|---|---|
| client/render/buildingDetail.ts:27, canopies.ts:13, containerModels.ts:21, shopAwnings.ts:41, shared/world/massing.ts:16 | The same `shade(hex, k)` color helper, five times | One `shade` in a shared color module |
| client/hud/dartsScene.ts:36, poolScene.ts:21, shuffleScene.ts:33 | The same three.js stage set-up (renderer, PMREM, lights); each makes its own WebGL renderer | One bar-game stage helper that shares a renderer |
| client/render/faceThumbs.ts:51, vehicleThumbs.ts:16; weaponStage.ts:104, vehicleThumbs.ts:11 | The thumbnail renderer set-up and queue | One thumbnail service |
| client/hud/phoneCover.ts:52, phoneCrew.ts:57, phoneOrders.ts:39 | The same list-selection up/down wrap | A shared phone list helper |
| client/hud/gunsmith.ts:68, showroom.ts:77; paintGarage.ts:115, showroom.ts:145 | The same pane keyboard capture | A shared pane-keys helper |
| server/game/systems/jukebox.ts:58, keno.ts:43 | `near(player, spot)` | One helper in the table-spot module |
| server/game/systems/dancerChats.ts:75, lapDances.ts:105 | `inRoom(room, keep)` | One helper on interiors |
| server/game/ownedServices.ts:42, zoo/zooBook.ts:121 | `ownerOf(book)` | One helper for owned places |
| shared/world/knacker.ts:49, ranch.ts:58; client/render/wallDetails.ts:44, shared/world/doors.ts:45 | Segment direction and wall-axis math | Shared geometry helpers |
| universes/bayhaven/gunParts.ts:55, redrock/gunParts.ts:31 | `gunSlots(gun)` in two universes | An engine helper the packs call with their own data |

## 1. The server (staging `1f4728a5`–`2275d072`)

Four reviewers worked through the server, one sub-area each, reading every cited line. The integrator rechecked the worst
findings in the code (marked ✔). Paths under `game/` mean `src/server/game/`.

**Counts.**

| Sub-area | must | should | nice |
|---|---|---|---|
| Room and network edge | 10 | 7 | 6 |
| Persistence and saves | 4 | 12 | 8 |
| Economy | 2 | 13 | 9 |
| AI and big systems | 3 | 14 | 4 |
| **The server** | **19** | **46** | **27** |

### 1a. Room and network edge

| file:line | Finding | Category | Severity | Possible fix |
|---|---|---|---|---|
| src/server/lobby.ts:162-164 ✔ | A WebSocket message of literal `null` parses, then `msg.t` throws inside the listener. Nothing catches it, so the whole server process goes down. | input safety | must | Require an object with a string `t`; wrap the listener in try/catch |
| src/server/main.ts:48 | `decodeURIComponent(pathname)` throws on `GET /%` inside the HTTP handler, which crashes the process | errors | must | Wrap the handler in try/catch and answer 400 |
| src/server/radio.ts:98-101; src/server/soundtrack.ts:168 | A client key is read from a plain object: a station named `constructor` makes `join()` throw. A bad `%` throws too. | input safety | must | Use a `Map` or `Object.hasOwn`, and decode inside a try |
| game/systems/console.ts:54-56 ✔; game/systems/cheats.ts:113 | `COMMANDS[word]` on a plain object: typing `constructor` makes `cmd.run` throw | input safety | must | Use `Object.hasOwn`, a null-prototype object or a `Map` |
| game/systems/console.ts:15 ✔ | `consoleAccess` returns true for everyone, so any player in any game can run cheats on another player. The lobby passes `host`, but nothing reads it. | input safety | must | Return `c.host` (or put it behind dev mode); only the host may target others |
| src/server/roomWorker.ts:146-161 | The worker's `handle` has no try/catch. One handler bug kills the room thread, drops every player and loses up to 30 s of state. | errors | must | try/catch per message; drop only the offending connection |
| src/server/room.ts:453 | `for (const i of msg.i)` doesn't check that `msg.i` is an array, so `{t:'in',i:5}` crashes the room | input safety | must | `Array.isArray` plus a length cap |
| src/server/room.ts:774, 834-912 | The tick runs with no try/catch. One throw from any system or entity kills the room. | errors | must | A guard per system that logs, drops the entity and keeps the loop |
| src/server/lobby.ts:116-230 | No rate limits anywhere. Chat broadcast (room.ts:540), Sellow list rebuilds (:657) and inspect (:555) run once per message. | input safety | must | A per-socket token bucket before forwarding to the room |
| src/server/lobby.ts:197-198 | `create` spawns a worker that generates a city, with no cap on rooms in total or per IP; empty rooms live 10 minutes | input safety | must | Cap rooms in total and creations per IP per minute |
| src/server/lobby.ts:197 | `create` with a chosen code checks only `rooms.has`, not `codeTaken`, so a stranger can reopen a saved private game as its host | input safety | should | Also require `!codeTaken(code)` |
| src/server/main.ts:37 | `/api/rooms?codes=` lists any 20 games per request, private ones included, with player names; the code space is about 330k | input safety | should | Rate-limit, or list only the requester's own signed codes |
| src/server/resume.ts:114-121 | A client-supplied vehicle type with no VIN spawns any vehicle at all | input safety | should | Require the type to be in the player's garage |
| src/server/lobby.ts:220 | `res.then(settle)` has no catch and no timeout; a stuck worker leaves a half-joined socket and a leaked pending entry | errors | should | `.catch` plus a join timeout |
| src/server/radio.ts:89 | `/api/radio` reads and stats directories synchronously on the main thread for every request | other | should | Cache the listing |
| src/server/room.ts (945 lines) | The constructor is about 120 lines (133-255); `onMessage` is a 225-line switch (450-674); `tick` is about 105 lines; the save is a one-line literal (764) | monolith | should | A handler table keyed by message type, a system list for the tick, a wiring module |
| src/server/room.ts:476-542 | About 65 lines of dev slash commands inside the chat handler, while console.ts already has a command registry | duplication | should | Move them into the console's commands, dev-gated |
| src/server/room.ts:410, 414 | `verb === 'home'` and `verb === 'hospital'` compared in the engine | nouns and verbs | nice | Respawn and home traits in `shared/verbs.ts` |
| src/server/room.ts:459, 464, 472, 546, … | `if (err) pl.send({t:'msg', …})` is repeated about 12 times | duplication | nice | A `warn(pl, err)` helper |
| src/server/room.ts:478 | `/tow` isn't dev-gated | other | nice | Gate it like the others |
| src/server/room.ts:633 | `msg.ts` is echoed back unvalidated | input safety | nice | `Number(msg.ts) \|\| 0` |
| src/server/main.ts:49 | `startsWith(DIST)` has no trailing separator, so sibling `dist*` folders are reachable | input safety | nice | Compare against `DIST + sep` |
| src/server/lobby.ts:188 | Anyone who knows a character id can take over and kick that player (ids aren't sent in snapshots) | input safety | nice | A takeover token |

### 1b. Persistence and saves

| file:line | Finding | Category | Severity | Possible fix |
|---|---|---|---|---|
| src/server/persist.ts:78 + room.ts:141-142 | A corrupt or cut-short save loads as "no save", the room starts empty, and its first save overwrites the file: every owner, stash and profile is lost | persistence | must | Rename an unreadable file to `.corrupt` (or keep a `.bak`); never overwrite silently |
| src/server/room.ts:162, 174 | Stash, trunk and zoo changes aren't saved until the 30-second autosave; a crash duplicates or loses items | persistence | must | Save (debounced) from `items.onChange` and `zoos.onChange` |
| src/server/room.ts:343 + characters.ts:45 | Cash, bank, garage, gear, XP and skills come from the browser's storage, clamped only to $1B and 60 cars | cheating | must | A server-side character record; the browser copy is a cache |
| src/client/lobby/characterStore.ts:120 | `saveProgress` drops `tack` and `groom`, so spare tack is missing in every other room | persistence | must | Copy them (and see the profile duplication below) |
| src/server/persist.ts:119-120 | A fixed `.tmp` name and no fsync before rename: overlapping writers during a redeploy, or a power loss, can leave a zero-length save | persistence | should | A unique temp name plus fsync |
| src/server/persist.ts:104 + lobby.ts:100 | `savedUniverse` ignores older-version saves, so the room opens in the joiner's universe and its empty save overwrites the old one | persistence | should → intended | Left as is, by the user's rule: before release the version is bumped and older saves are wiped (coordinator, 2026-12-04). Line 78's corrupt-save fix goes into perf/saves-off-tick |
| src/server/room.ts:761-767 | The whole save is serialized synchronously on the tick, on every placement, zoo message, purchase and crew change, so a client can spam it | persistence | should | Mark dirty, save within N seconds, write asynchronously |
| src/server/game/items/placements.ts:34, 37 | Placed things whose room or base is gone vanish without a word, bought ones included | persistence | should | Send bought things to the safe deposit box |
| src/server/game/vehicleRegistry.ts:273 | Only cars with hp > 0 are saved, so a wrecked owned car's trunk is dropped, bought items included (reachability unconfirmed) | persistence | should | Move the trunk to the deposit box |
| src/server/game/vehicleRegistry.ts:275-429 | `load` is about 155 lines of save migrations, against TEAM.md's no-migrations rule | monolith | should | Bump `SAVE_VERSION` and delete them |
| src/server/characters.ts:41 | The craps wallet counts only if the client sends its receipt, so leaving it out skips the anti-rollback | cheating | should | Prefer the server wallet whenever one exists |
| src/server/fate.ts:23-24; room.ts:331 | Fate and profiles are keyed by a client-chosen id: dead or jailed characters come back under a new id, and guests keyed by name share cash and places | cheating | should | A server-issued id with a secret token |
| src/server/persist.ts:162 | A corrupt craps wallet file throws outside a try and blocks that character's every join | errors | should | Catch, log, return nothing |
| src/server/fate.ts:27, 31, 48, 55, 73 | Character file writes aren't wrapped, and `endLife` runs in the tick, so a full disk kills the room | errors | should | Wrap and log |
| room.ts:343, :720; characters.ts:104-106; reset.ts:35 | The profile field list is written three times (that's how tack got lost), and the default profile twice | duplication | should | One `profileOf` and one `defaultProfile` |
| src/server/game/vehicleRegistry.ts:279 | `vehicle('towtruck')`, a pack id in the engine | nouns and verbs | should | See 1d |
| src/server/room.ts:377-380 | A reset refund is paid in memory only, and paid again after a crash | persistence | nice | Save right after paying |
| src/server/fate.ts:31 | Fate and craps files are never pruned, and a client can create new ids at will | persistence | nice | Write only on change; prune |
| src/server/game/items/gearSave.ts:11, 84 | Grids load at most 300 things, but a deposit box can grow 64 times over (reachability unconfirmed) | persistence | nice | Scale the cap with the grid's area |
| src/server/room.ts:330-339 | A migration of name-keyed profiles runs on every join | dead code | nice | Remove it |
| src/server/room.ts:350 | `SavedProfile.owned` is saved but rebuilt from the owners list on join | dead code | nice | Drop the field |
| src/server/persist.ts:131, 146, 152 | The hashed file-path code is written three times | duplication | nice | One `charPath(kind, id)` |
| src/server/reset.ts:98 vs game/items/stashes.ts:83-88 | The deposit box's grow-and-place loop is copied, and reset drops overflow without a word | duplication | nice | Build the box with `Stashes.deposit` |
| src/client/lobby/characterStore.ts:52 | A failed browser-storage write is swallowed, so a full store loses progress silently | errors | nice | Tell the player |

### 1c. Economy

| file:line | Finding | Category | Severity | Possible fix |
|---|---|---|---|---|
| game/systems/economy.ts:262-267 ✔ (+ business.ts:196-202, knacker.ts:27-38) | Chop, fence and knacker refuse only your own car. A second player can chop yours: the registration is deleted, but your garage keeps it and delivers it again, so two players can farm money. | exploit | must | Treat it like a wreck (out of the garage, an insurance claim, bill the chopper), or pay nothing for player cars |
| src/server/reset.ts:32-105 | A reset never reads the Sellow deals, so money held in offers and money due is lost | money | must | Refund each held offer and due amount |
| src/server/reset.ts:67-69 | A zoo is refunded at the dearest zoo's price plus every animal at full price, free starter animals included, which mints money | money | should | Save what was paid; refund only animals bought |
| game/systems/insurance.ts:37-38 | When the owner of a wrecked car is offline: no excess, no bill for the culprit, and the car comes back free | money | should | Record the claim on the saved profile |
| game/systems/economy.ts:209 | The ranch's 35% cut is paid even when the buyer owns the ranch | money | should | Skip it for the owner |
| game/rentals.ts:72-73; game/sellowDeals.ts:70-74 | `Math.round(Number(amount))` accepts Infinity, which saves as null, so the rent becomes 0 | exploit | should | `Number.isFinite` plus a cap (zooBook.ts:155 does this) |
| business.ts:99-125, firmBook.ts:54-73, ownedServices.ts:120-131, zoo/zooBook.ts:282-287 | Four midnight payrolls, each with a different rule for a shortfall | duplication | should | One `settleDay(owner, takings, wages, policy)` |
| economy.ts:159, insurance.ts:22, business.ts:171, ownedServices.ts:84, zooBook.ts:112, items/shop.ts:33, items/trade.ts:117, barSeats.ts:50; firmBook.ts:124, housing.ts:234, sellowDeals.ts:93 | About 11 copies of "charge cash, then bank", in two different orders | duplication | should | One `wallet.ts` (`canAfford`, `charge`, `credit`) |
| business.ts:40, firmBook.ts:28, ownedServices.ts:42, rentals.ts:45, movingOut.ts:22, sellowDeals.ts:44, zooBook.ts:121, insurance.ts:37 | "The online player with this owner key" is written 8 times | duplication | should | `w.playerByKey(key)` |
| sellowDeals.ts:49, movingOut.ts:25-36, room.ts:377 | Three different ways to pay or tell a player "when they're next in town" | duplication | should | One mailbox on the profile |
| game/zoo/zooTill.ts:26-104 | Re-implements the hold-up state machine from systems/robbery.ts | duplication | should | A shared hold-up core with a till adapter |
| game/systems/economy.ts:140-274 | `buy()` is a 135-line switch over 15 purchase kinds | monolith | should | A registry of purchase handlers |
| game/systems/economy.ts:78, 177, 191, 196, 202, 242, 261 | Compares verb names (`chopshop`, `gunshop`, `hospital`, `dealer`, `ranch`, `respray`) inside a system | nouns and verbs | should | Traits in `VERBS` |
| game/systems/economy.ts:216 | `material !== 'flesh'` instead of asking `materialOf` | nouns and verbs | should | A material trait such as `insurable` |
| game/systems/business.ts:120 | The Bayhaven bank's name, Harbor Trust, is hard-coded in the engine | nouns and verbs | should | `RULES.bank.name` |
| game/systems/business.ts:110-114 | `owed.clear()` throws away wages for owners not online at midnight | money | nice | Keep them |
| game/systems/business.ts:118 | A shortfall is forgiven, but the text says it was all paid | money | nice | The shared payroll policy |
| business, firmBook, ownedServices, zooBook, housing, rentals `update()` | Six private "has the hour changed?" trackers, computing the hour differently | duplication | nice | A shared hourly event from the room |
| game/ownedServices.ts:62 | Re-implements `wageOf` (firms.ts:88-89) | duplication | nice | Reuse it |
| game/zoo/zooBook.ts (314 lines) | `handle()` mixes buying, tickets, till, animals, staff and stands | monolith | nice | Move the office ops to `zooOffice.ts` |
| economy.ts:82; business.ts:179, 191, 195 | Perk strings (`club`, `wash`, `fence`) are hard-coded behaviors | nouns and verbs | nice | A perk table |
| economy.ts:247; housing.ts:38-39 | Hard-coded prices: respray 500, $300 a square meter, a $5,000 home floor | nouns and verbs | nice | Move them to `RULES` |
| insurance.ts:58-61; business.ts:20 | The cover `buy` op does nothing, and `Trouble.owner` is never read | dead code | nice | Remove both |
| game/firms.ts:67-84 | `staffOf` changes job firms and is called from read paths | errors | nice | Assign firms once an hour |

### 1d. AI and the big systems

| file:line | Finding | Category | Severity | Possible fix |
|---|---|---|---|---|
| game/systems/towing.ts:42, 46, 148, 255 | The engine names the pack ids `yardtractor`, `wrecker` and `towtruck`, and `vehicleIndex` throws on an unknown id | nouns and verbs | must | The impound service spec names its unit vehicles |
| game/ai/manoeuvres.ts:46, 1655; game/ai/driving.ts:1044, 1133 | `v.spec.id === 'towtruck'` decides behavior inside the generic AI | nouns and verbs | must | A spec field or recovery-role trait |
| game/ai/parkingFootprint.ts:51, 55; vehicleRegistry.ts:279 | `vehicle('towtruck')` is the flatbed size reference, so a universe with an impound but no tow truck throws | nouns and verbs | must | Read it from the impound's service spec |
| game/systems/population.ts:107, 133; serviceRoster.ts:73-74, 288 | Compares `spec.verb` with `military`, `police`, `hospital` and `fire` | nouns and verbs | should | `managed` and `patrols` traits in `verbs.ts` |
| driving.ts:664, 694, 778, 796; towing.ts:254; vehicleRegistry.ts:180, 207, 392, 433; manoeuvres.ts:418 | "wheels or bike" (a road vehicle) is repeated 9 times; 42 raw `movement ===` comparisons across server and shared | nouns and verbs | should | A `roads` trait in `MOVEMENTS` and `drivesRoads(spec)` |
| game/ai/manoeuvres.ts (1,910 lines) | Five jobs in one file: lattice search (19-316), curb parking (331-475), lots and aisles (480-736), departures (738-1023), about 700 lines of flatbed-only moves (1027-1540, 1688-1863) | monolith | should | Six files: search, arrive, aisles, depart, tow maneuvers, standoff |
| game/ai/driving.ts:491-875 | `cruise` is one 385-line function (parking hand-off, standoffs, lights, curb pass, siren pull-over, horn, overtaking, unstick, buses) | monolith | should | Pull out signals, curb pass, siren yield and horn; `cruise` orchestrates |
| game/ai/driving.ts:878-1418 | About 290 lines of tow-only driving in the generic driver, and a 253-line `routeTo` full of recovery branches | monolith | should | `ai/towDriving.ts` behind one hook |
| game/systems/towing.ts:147-592 | `updateUnit` is one 446-line function covering every tow phase | monolith | should | Phase functions behind a phase table |
| game/ai/manoeuvres.ts:236-282 vs game/ai/wreckerManoeuvre.ts:29-180 | Two separate lattice pose planners | duplication | should | One planner with pluggable motions and collision checks |
| towing.ts:191-194, 566-570 vs heavyRecovery.ts:38-44 | "The curb point in front of the yard gate" is written inline twice, though `street()` exists | duplication | should | Export and reuse `street()` |
| towing.ts:195-196, 311-321, 392, 438, 536-539 vs heavyRecovery.ts:57-60 | The "on the lot or its apron" test is copied about 5 times | duplication | should | A shared `onLotOrApron` |
| game/systems/cardTables.ts:266-378 | `houseOp` is an if-chain over six games, and only craps rolls back on a failed checkpoint | monolith | should | A house-games registry with shared stake and rollback handling |
| game/residentPool.ts (672 lines) | One class holds the spatial index, sweeps, walks, impound retrieval, counter staff, household parking and station traffic | monolith | should | Split it into four |
| game/ai/driving.ts:322-346 | `opposingLaneClear` scans every vehicle, every tick, for each driver waiting to pass | tick cost | should | `w.vehiclesNear` along the pass |
| game/ai/manoeuvres.ts:512, 528 | `aisleTurn` scans every vehicle twice per car per tick while it waits | tick cost | should | `vehiclesNear` around the lot mouth |
| game/ai/parking.ts:130 | `parkingFits` scans every vehicle, and towing calls it inside its winch loop and once per bay | tick cost | should | Prefilter with `vehiclesNear` |
| heavyRecovery.ts:126-142 vs 157-165 | The junction-exit poses are worked out twice | duplication | nice | One helper |
| game/ai/brain.ts:51; game/ai/crossings.ts:15, 27 | `movement === 'rail'` though `onRails(spec)` exists | nouns and verbs | nice | `onRails` |
| game/ai/manoeuvres.ts:307, 314; brain.ts:41 | Planning budgets use the wall clock, so AI depends on CPU speed and runs can't be reproduced | other | nice | Budget by expansion count |
| game/ai/commute.ts:172-173 | `props.find(bar)!.rect` throws for any new layout without a bar | errors | nice | Return nothing when there's no bar |

## 2. Shared code (staging `e1201470`)

Two reviewers covered `src/shared`: one did world/ and sim/ (determinism, purity, nouns and verbs), the other the
packs registry, the protocol and the rest. The integrator rechecked the worst findings (✔). Two packs findings that land
in server code (the `null` packet at lobby.ts:163, the non-array `msg.i` at room.ts:453) are already in 1a, so they are
not counted again. Paths are relative to `src/shared/`.

**Counts.**

| Sub-area | must | should | nice |
|---|---|---|---|
| World generation and sim | 2 | 9 | 6 |
| Packs registry, protocol and the rest | 1 | 11 | 8 |
| **Shared code** | **3** | **20** | **14** |

**Worst patterns here.**
1. **Generation breaks its own determinism rule.** CLAUDE.md says city generation uses only `Rng` and arithmetic, but
   about 40 files in world/ call `cos`, `sin`, `atan2` or `hypot`. Most only set a facing angle. Some, though, shape
   solid collision or decide whether the shared RNG is drawn, so one rounding difference between browser engines (V8 and
   SpiderMonkey use fdlibm, Safari's JavaScriptCore the system libm; `hypot` isn't required to be correctly rounded)
   could give a client a city that differs from the server's. Not seen in play; found by reading.
2. **Positional wire data with no named layout.** Entity rows are read by bare index about 49 times across the client.
   A slot means different things per entity kind, and vehicle slot 13 holds two different things. The duplicate
   `'goods'` buy kind is the same mistake in a string union, and it already breaks a shop.
3. **The registry trusts universe data.** Install checks cover two cross-references; other bad ids throw later, mid-tick.
   Rules merge shallowly, so a universe copies a whole default object to change two strings. Movement kinds are still
   compared by name in sim/ (as in the server, 1d).

### 2a. World generation and sim

| file:line | Finding | Category | Severity | Possible fix |
|---|---|---|---|---|
| world/parkLayout.ts:62-83, 114-117 ✔; world/squareLayout.ts:54-156 | Park and square pieces are placed with `cos`/`sin`, then `parkClear` and `busy` test them with `hypot`. lotgen.ts:400 uses `parkClear` to decide whether line 405 draws `rng.range` for a tree, so one flipped test shifts every later draw in the whole city | determinism | must | Exact diagonal offsets (`r * SQRT1_2`) and squared-distance tests |
| world/beaches.ts:85-86 ✔; world/harbour.ts:162; world/ranch.ts:93-97 | Rock OBBs (groynes, breakwaters) and the round-pen fence become solid collision from `cos`/`sin` of a random angle | determinism | must | Draw a unit vector with arithmetic (`ux = rng.range(-1,1)`, `uy = Math.sqrt(1 - ux*ux)`); a fixed table for the pen |
| world/terrainGen.ts:90, 98; fixtures.ts:111, 134; barnLayout.ts:82; busRoute.ts:49-54; curbFurniture.ts:39; doors.ts:88; fireEscapes.ts:61-67; harbourCrew.ts:31, 74; impound.ts:86; squares.ts:35 | Other generation decisions (which rocks are cleared, which lot is the depot, where stops and fire escapes go) compare `Math.hypot` against a threshold | determinism | should | `dist2` from math.ts against `r*r`; `Math.sqrt` where a length is needed (it is correctly rounded) |
| world/airportLots.ts:34, 103, 134; interiors.ts:134, 197, 294; tables.ts:94-136; grounds.ts:99; seats.ts; and others | `atan2` only sets stored facing angles, not decisions | determinism | nice | Accept and document the exception next to `Rng`, or use quarter-turn tables |
| sim/physics.ts:216, 329 ✔; sim/dynamic.ts:89; sim/wear.ts:22; sim/kinds.ts:42 | Burnout, rebound, contact impulse, wear and `isJet` compare `movement` with `'wheels'`, `'bike'` or `'jet'` instead of asking `MOVEMENTS` | nouns and verbs | should | `burnsOut`, `rebounds`, `tires` and `jet` traits in kinds.ts |
| world/placegen.ts:256 ✔ | A district with no name falls back to the universe name `'Bayhaven'` | nouns and verbs | should | Fall back to a universe or `WORLD` name field |
| world/ranch.ts:80-87; world/knacker.ts | Engine layout code names model ids (`'horse_barn'`, `'farmhouse'`, `'gate_hut'`) | nouns and verbs | should | Put the model ids on the ServiceSpec |
| sim/physics.ts:88 | `stepFoot` writes `world.doors` (swing, held, rattled), so the shared step has side effects and the client's prediction replays touch doors | purity | should | Return the doors touched and let the caller apply them, or skip during replay |
| world/busRoute.ts:51 ✔ | `t.exits[0]` with no guard; line 49 copes with a station that has no exits, line 51 throws | errors | should | Skip stations with no exits, as city.ts:74 does |
| world/lotgen.ts (408), interiors.ts (352; `buildRoom` about 170 lines), sim/physics.ts (339), world/collision.ts (328), world/city.ts (322) | Over the ~300-line limit; `buildRoom` and `generateCity` each do several jobs | monolith | should | `buildRoom` as a table keyed by layout (like `GROUNDS_KINDS`); heli and burnout out of physics.ts |
| world/ranch.ts:49-67 vs world/knacker.ts:40-58 | The fence helpers `prop`, `seg`, `run` and `along` are copied nearly line for line | duplication | should | One `fenceRun` helper in grounds.ts |
| world/beaches.ts:82-90 vs world/harbour.ts:157-165 | The rock-OBB code is copied, and harbour.ts adds its own LCG instead of `Rng` | duplication | should | One helper on `new Rng(seed ^ k)` |
| world/seats.ts:182-195 ✔ | `seatHeightAt` caches by x,y only, not per city. Each server room has its own worker, so nothing leaks between rooms there; a client that changes rooms without a reload keeps the old city's heights | purity | nice | Key the cache by city (`WeakMap<City, Map>`) |
| world/interiors.ts:184, 303 | `layout === 'casino'` gets special alignment; shelf goods map to a shop style through an inline if-chain | nouns and verbs | nice | An `anchor` field on the plan; a goods-to-style table |
| world/city.ts:125-128 | `CityMap` is built before harbours and beaches are set, so its docks and decks are stale while terrain and tables are placed | other | nice | Build the map after them |
| world/collision.ts:129 vs 35, 165 | Roof cells use stride `N` but a range clamped to `NX-1`; it only works because buildings stay inside the map | errors | nice | Roofs get their own clamp |
| seats.ts:162 = tables.ts:36 (`POKER`); parkLayout.ts:38-39 = squareLayout.ts:24-25; terrainGen.ts:113; fixtures.ts:39-41; deskChair.ts:17 | Small helpers copied, or redoing `clamp`, `insetRect` and `rectsOverlap` from math.ts | duplication | nice | Import them |

### 2b. Packs registry, protocol and the rest

| file:line | Finding | Category | Severity | Possible fix |
|---|---|---|---|---|
| protocol.ts:41, 43 ✔; server/room.ts:469 | `BuyKind` lists `'goods'` twice: a horse-goods id at a feed and tack store, and a property counter's item. The room sends every `'goods'` to the item shop, so the tack store's case (server tackStore.ts:79) never runs and the Feed & care rows (client hud/tackRows.ts:47) can't be bought | protocol | must | Rename one (`'horseGoods'`) on both ends and bump `PROTOCOL_VERSION` |
| protocol.ts:322 | Entity rows (`e: number[][]`) have no named indices; the client reads `.data[N]` 49 times in 11 files, and a slot means different things per kind (data[6] is ped flags but vehicle paint, client game.ts:1124) | protocol | should | Per-kind index constants used on both ends |
| server snapshot.ts:156; client render/worldView.ts:470, 511 | Vehicle slot 13 is fork reach or tack code depending on the vehicle; only the client's mesh type tells them apart | protocol | should | Its own slot, or a flag bit |
| client audio/ambience.ts:101; client game/ambient.ts:31 | Bare `kind !== 0` and `data[6] & 1` instead of `EK.Ped` and `PF.dead` | protocol | should | The named constants |
| tack.ts:43 | `tackCode` masks to 5 and 4 bits, so more than 30 tack entries or 16 colors silently show the wrong tack; nothing checks at install | protocol | should | Check the limits in `installUniverse` |
| protocol.ts:120 | The C2S `table` message is a catch-all (`op: string`, `k[]`, `bets[]`, `f[]`) unchecked per game; the only limit is the 64 KB payload | input safety | should | Cap array lengths and check each op per game on the server |
| packs/index.ts:147-151 vs 109-113, 195 | Install checks cover only professions and `carsByMeans`; ped `faction`, `hostile` and `startWeapons` ids throw on lookup at runtime (`hostile()` runs every tick, server ai/behaviours.ts:129). Consistent today | registry | should | Check every cross-reference id at install |
| packs/index.ts:127; universes/bayhaven/rules.ts:65-67 | Rules merge shallowly, so Bayhaven copies all of `listings` from defaults.ts:88-104 to change two strings | registry, duplication | should | Deep-merge plain objects |
| packs/index.ts:5, 199 | The registry imports the universes module and installs Bayhaven on import: a layering cycle, and every worker and page installs Bayhaven before its real universe | registry | should | Entry points install the default explicitly |
| hardcore.ts:59 | `GAME_DAY_MS` reads `RULES` at module load, the only such read here; stale if imported before `installUniverse` | registry | should | A function |
| hardcore.ts:70, 95 | Player-facing dates use the `'en-GB'` locale ("4 Dec", 24-hour clock), against the American English rule | other | should | `'en-US'` |
| packs/types.ts (1,354 lines) | About 4.5 times the line limit, covering a dozen domains | monolith | should | Split by domain, as partTypes, tackTypes and zooTypes already are |
| protocol.ts:446-555 (566 lines) | Card, pool, darts and shuffleboard views plus listings are about 40% of the wire file | monolith | nice | Move them beside games/ and re-export |
| protocol.ts:439, 444 | `FirmListing` and `HomeListing` never go on the wire; only the server uses them | dead code | nice | Move them to the server |
| cover.ts:6; packs/defaults.ts:16; protocol.ts:91; client phoneCover.ts:8 | `premiumOf` is unused, the premium is documented as no longer charged, the `cover` op `'buy'` is never sent, and the client redefines the message shape | dead code, duplication | nice | Delete; use `Extract<C2S, {t:'cover'}>` |
| hardcore.ts:87 | Hex-to-RGB parsing here and in about 9 client files (render/canopies.ts:14, buildingDetail.ts:28, rooftops.ts:19, ...) | duplication | nice | One shared color helper |
| gearGrid.ts:39, 42 vs math.ts:35; packs/calls.ts:65 vs packs/index.ts:99 | Two unrelated `Rect` shapes and `clear` helpers; `refillObj` written twice | duplication | nice | `GridRect`/`fitsAt`; one helper |
| packs/index.ts:154 | `UNARMED` is "the first melee weapon priced 0", so a free knife listed first would become fists | nouns and verbs | nice | An explicit `unarmed` flag |
| protocol.ts:35-37, 51-53, 151-169 | Doc comments detached from what they describe | other | nice | Move each onto its declaration |
| packs/calls.ts:55 | A localStorage key (`MENTOR_REMINDER_DISMISSED`) lives in the pack registry, under another constant's doc | other | nice | Move it to the client |
