# Returned to the backlog by the wind-down

> **Status (2026-12-06):** nothing here is being worked on. It is a snapshot from 2026-12-04 and
> is still the list of open leftovers; docs/PLAN.md section O points here and docs/SPRINT.md holds
> the queue. Several items may have been fixed since (the street audit list in particular: check the
> code and src/client/changelog.ts, #466-#481, before starting one). Checks parked with `skip` in
> scripts/tests/manifest.mjs are the "Failing checks" below. All worker sessions are stopped, so
> references to branches such as fixes/towing-checks or perf/saves-off-tick are history.

Moved verbatim out of docs/PLAN.md section O on 2026-12-06; PLAN.md keeps a one-line pointer in its
place. Its done sub-items are in docs/PLAN-DONE.md. "Further down" and "below" mean PLAN.md section O.

- **Returned to the backlog by the wind-down** (2026-12-04). Started or planned,
  not finished. Each is described further down or in the notes named here:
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
    - scripts/heavy-tow.ts "inside of turn": the loaded bus swings into the queued sedan and the
      escape search (driving.ts clearTowRoad) wipes the route. Bisected to e365f17 (handbrake
      turn rate and scrub retuned); the wheel-lift rig needs retuning to the new handbrake.
      Now its own backlog item, "Heavy tow maneuvering since the handbrake change" (end of this
      section); the check's test-setup fixes landed with fixes/towing-checks.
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
    - (done #439) A trailer used to jackknife only while reversing. With trailer physics, hard
      braking in a bend on a wet or snowy road jackknifes the rig too (shared/sim/trailerBody.ts).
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
    - The wall monitor (render/kenoFace.ts) doesn't match the new screen: no progress, no rack, no player spots.
    - On a landscape phone the ticket strip is hidden, and at 1440x900 the top-prizes list scrolls (hud/keno.css).
  - Sellow leftovers (all five slices shipped: #296, #307, #310, #312, #315; buying anything in the app #357):
    - Things a seller placed in a place they sold stay theirs but out of reach. Things a tenant
      placed stay behind when they leave. Move them to the safe deposit box, or let them go with the sale.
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
