# Sprint board

The coordinator runs the team as scrum master. The user is the product owner: they set the
priorities, and new ideas go to the backlog (docs/PLAN.md section O) unless they say otherwise.
The coordinator keeps this board current at each hand-off and reports status to the user. Every
issue the tester, QA/QC or the performance agent finds comes to the coordinator, who puts it on
this board or the backlog for the agent that should fix it; the tester and QA/QC never write code.
Roles and the workflow are in docs/TEAM.md.

**Scope rule (from the user):** work goes on the sprint only if it's important to the sprint goal
and can't wait in the backlog. Everything else waits in "Parked for sprint 2" or the backlog, even
when it's small or already started.

## Queues (the source of truth for who does what next)

Each agent's next items, top first. Read it with `git fetch -q && git show origin/staging:docs/SPRINT.md`
before you report idle, and work the top item that isn't done. If a message and this list
disagree, the list wins; ask the coordinator. Rules in docs/TEAM.md "Agent queues".

- **Worker A:** 1. fixes/far-ground perf fixes (the user's urgent ask): evict/cap far chunks; draw the far ring as
  one mesh so the 12.5 K objects guard passes. 2. chase-zoom: the wheel never switches weapons (the user's call);
  chase = distance, top view = height, first person = nothing; merged up into view-settings (FOV slider + mouse
  sensitivity, READY b008b0b8), one READY. 3. bar-step-away fixes batch (QA's two must-fixes, the tester's two
  findings, card-table countdown). 4. fixes/stray-gamepads. 5. fixes/rover-unstick (a332caca).
- **Worker B:** 1. feature/find-players (Medium): larger player icons on the map; in-world markers for other
  players made for the chase and first-person views (readable at eye level and at range, no ground rings);
  click a player on the map to set a waypoint that follows them. 2. feature/minimap-heading (Small): the
  minimap turns with the player by default (heading up), with a setting for north-up. 3. feature/player-revive (Medium/Large; a short plan to the coordinator
  first): any player can revive another player, crewed or not. 4. feature/swifty-tracking (Small): a Swifty order shows its robot on the map and radar with the dotted route to you, like a vehicle delivery. 5. feature/sellow-pass (Medium): apartment listings show building, floor and unit; every listing can be bought from the phone; an obvious path to buy an apartment; Sellow listing homes not for sale. 6. (done) fixes/bought-flag (Small): a dropped
  bought item keeps "bought" when picked back up; check whether it's real first. Fold in the Swiftbox
  "pockets are full" wording ("you don't have room for it").
- **Artist:** 1. feature/messy-camps (Small): camps scattered and messy, nothing lined up (tents and tarps at
  odd angles and spacing, uneven clusters, clutter between). 2. fixes/traffic-popin (Medium): cars spawn sooner
  and further out so fast drivers don't see them appear beside or behind; check the server's spawn ring and
  the client's vehicle draw distance. 3. feature/tank-seats (Small): a tank seats six (driver plus five), riders shown, out by the hatches. 4. feature/radio-default (Small, from Worker A): a setting for the station a car plays when you get in, Off included.
- **Worker C (new, the on-foot combat pass; the user chose all four slices for sprint 3):** 1. fixes/molotov-fire
  (Small): one fire hit per person per pulse, armor takes part, an on-fire cue. 2. feature/grenades (C2, Medium):
  choose the distance, arc and landing preview, 35-45 degree launch, less wall bounce, friction, thrown from the hand,
  a real explosion, walls block blasts, cooking, HUD count. 3. feature/combat-feel (C1, Medium). 4. feature/fp-weapon
  (C3, Medium, blocky boxes). 5. feature/combat-ai (C4, Medium). Details in PLAN.md O "On-foot combat pass".
- **Tester:** plays each item when its builder is READY (Medium items in parallel with QA's code read).
  Combat assessment done (handed to Worker C). Play holds in a visible window.
- **QA:** code reads for the Medium items; a short look on staging for each Small item after merge.
- **Performance:** guard fixes/traffic-popin and feature/find-players (draw cost) when READY. Otherwise stand by.
- **Integrator:** fixes/phone-cursor first, the moment it is READY (patch to main). Merges on MERGE; tags rc-3 on the coordinator's go. The coordinator pushes main once,
  when sprint 3 is finished.

## Sprint 3 (started 2026-12-04)

**Goal:** playing together. Find each other in every view, play bar games at your own pace, and streets
that don't pop in around fast drivers. Ship it all to main as rc-3.

**Scope rule:** this board holds only these items. A bug in one of them goes back on that item, not a
new row. Anything else goes to the backlog unless the user says "this sprint".

| Item | Why it's in the sprint | Owner | State |
|---|---|---|---|
| Finding other players (map icons, chase/first-person markers, follow waypoint) | The user's ask; top of sprint 3 | Worker B | Fixed (fa605025), carried by minimap-heading 0c94000c; tester PASS, perf PASS; QA and tester re-look |
| Bar games: step away and come back, 60 s turn clock | The user's ask; high priority for sprint 3 | Worker A | READY 1d8ce9ad (card tables too; protocol 51); QA code read and tester in parallel |
| Traffic pops in beside and behind fast drivers | The user's ask; the user set it for sprint 3 | Artist | 89e2c32c: QA OK, tester PASS, perf FAIL with fast drivers (+5.4 ms tick, p99 51.5 ms, +60 cars). Back to the artist: trim behind, count against the per-player cap, no parking intent for ahead cars; side-gap bays folded in |
| Homeless camps too organized | The user's ask; the user set it for sprint 3 | Artist | #344 on main; leavers fix + more scatter READY 038c0a80 (winding alley way, 48/50 live, 8/8 deterministic); merge after the pause |
| The blue band at eye level (ground past 80 m) | The user's ask: "what is this blue?? fix it" | Worker A | Perf fixes READY 753ec466: the far ring is one mesh, far chunks evicted (no growth over a 60 s drive), guard within limits in all views (first person 12.5 K). Perf re-guard after the pause |
| Swiftbox robot stuck behind a crowd | Carry-over from sprint 2 (a delivery that never arrives) | Worker A | Queued |
| Stray gamepads drive the avatar | Players with extra devices can't play (walks and fires on its own) | Worker A | Queued |
| Minimap turns with the player (setting for north-up) | The user put it in this sprint | Worker B | READY 0c94000c (with find-players); QA and tester re-look |
| Any player can revive another player, crew or not | The user put it in this sprint | Worker B | 2bae5be9: QA CODE OK, tester PASS. Two fixes before merge: a frag on every down (credit at WASTED only) and the Down mark on top-view name tags. One Life still to test with a builder character |
| Default radio station setting (Off included) | The user put it in this sprint | Artist | Queued after tank seats (moved from Worker A to balance load) |
| Tanks seat six | The user put it in this sprint | Artist | Queued after traffic pop-in |
| On-foot combat pass, chase and first person (grenades too) | The user asked for it now; all four slices | Worker C | Assessment done; Worker C starts with the molotov bug, then grenades, feel, first-person gun, fights |
| Zoom in and out in the chase view | The user put it in this sprint | Worker A | READY inside view-settings 879af519: the wheel zooms (chase distance, top-view height with its own Settings row), never switches weapons; first person does nothing. QA and tester after the pause |
| First-person field of view slider and mouse sensitivity settings | The user put them in this sprint | Worker A | READY 879af519 (one READY with chase zoom). QA and tester after the pause |
| Track a Swifty delivery on the map (robot + dotted route) | The user put it in this sprint | Worker B | On staging as #349 (ed9e7a26): QA STAGING OK. Small follow-up on this item: the order route's lime is too close to the job route's yellow on the radar (colorblind too); a cooler green or a dotted dash. Main push after the pause |
| Sellow: floor shown, buy anything from the phone, an obvious way to buy an apartment | The user put it in this sprint | Worker B | Queued after Swifty tracking |
| A dropped bought item loses "bought" | Breaks the rule that bought gear is owned for good | Worker B | On staging as #343 (1b671ac0); QA staging look |
| rc-3 to main | Milestone 3 | Coordinator | When the sprint is finished |

## Sprint 2 (closed 2026-12-04: rc-2 on main b50ca8f8)

**Goal:** tests we can trust, and the user's own asks from sprint 1: the source-code link, the full
changelog history and the reset-a-character design. Finish street props, which is nearly done. Ship it
all to main as rc-2.

**Scope rule:** this board holds only these items. A bug in one of them goes back on that item, not a
new row. Anything else goes to the backlog unless the user says "this sprint".

| Item | Why it's in the sprint | Owner | State |
|---|---|---|---|
| Swiftbox and compass must-fixes (carry-over) | QA must-fixes; deliveries after a death | Worker A | Done: #336 on main; #340 "Swiftbox never drops your order" on staging, tester PASS. The stuck robot moved to sprint 3 |
| Smarter tests: what changed, nightly + RC full runs, parallel CI, first-run annotation, scripts out of ./data | The user's ask: stop running every test on every push; CI flakes block merges | Integrator | On staging (dbadd4de); the new workflow works (client-only pushes run 0 checks). Nightly starts once it's on main |
| Smarter tests: test-only deterministic AI | Ends the random-crowd flakes (burnout, stalker and an unnamed one) | Worker A | On staging (29d38984): perf PASS, QA CODE OK; burnout, stalker and determinism are back in the checks. coop.ts red 1 in 8 is a real bug (a phoned Sit-Down has no brief): Worker B fixes it on fixes/payphone-meet |
| Source-code link and full changelog history in the menus | The user's asks | Worker B | On main as #335 (99ad91fd). QA must-fix: choosing an update below an open one leaves the highlight on the wrong row (whatsNew.ts:31). Highlight fix on staging (f72afa53, folded into #335); goes to main with the next push |
| Reset a character's progress | The user's ask; the user chose sprint 2 | Worker B | On staging as #338 (d77c81c4). Follow-up: on a phone, the row must say it can't be undone |
| Perf fix 4: street props | Nearly done; the chase view is 0.8 ms faster | Artist | On staging as #337 (ec79f322); QA STAGING OK |
| Mouse cursor on foot so keyboard-and-mouse players can use the phone | The user put it in this sprint | Worker A | Done: #341 on main. The cursor is always shown on foot; a right-hold turns you without ever counting as aiming |
| Street door leaves swing out through solid walls | The user put it in this sprint | Artist | Done: #342 on main (front doors open inward) |
| rc-2 to main | Milestone 2 | Coordinator | Done: main fast-forwarded to b50ca8f8, tagged rc-2 (QA, tester, perf and CI passed) |

## Sprint 1 (closed 2026-12-04: rc-1 on main e8f2c77d, patch 92d8374b)

**Goal:** fix what players see broken, make the game faster (splash screen, a performance
baseline and the fixes for the stutter and the frame rate players feel most), ship the homeless
camps and the first part of talk-to-anyone, fix the must-fix bugs QA/QC found in today's features,
and get it all to main as milestone 1.

**Milestone 1 (staging into main):** staging is well ahead of main (#298 onward). Once the rent
must-fixes and the camp fixes are on staging, the coordinator tags a release candidate (`rc-1`).
The tester, QA/QC and the performance agent check that build, and it goes to main when it passes
(the steps are in docs/TEAM.md).

| Item | Why it's in the sprint | Owner | State |
|---|---|---|---|
| Striped tires after driving (art/tire-stripes) | Visible bug | Artist | Done #320, tester PASS on staging |
| Black squares on a wrecked vehicle's wheels (check) | Possible regression from #320 | Artist | Not from #320; moved to the backlog |
| Worktree dev servers load models empty (feature/worktree-vite-models) | Blocked testing | Worker A | Done (tooling) |
| QA small fixes and spelling leftovers (qa/staging-pass-1) | QA must-fixes | QA/QC | Done #321 |
| Camp props (art/camp-props) | Camps | Artist | Done (art) |
| Keno nav wrap and lost mid-draw click (qa/keno-nav) | Visible bug | QA/QC | Done #322 |
| American signs on models (art/american-signs) | Was in flight; signs players read | Artist | Done #323 |
| Performance baseline and ranked fixes (docs/PERF-BASELINE.md) | Goal | Performance | Done |
| Splash screen load time (feature/perf-splash) | Goal | Worker A | Done #324 |
| Tire fix tidy-up (art/tire-tidy) | Leak fix in the tire work | Artist | Done (no changelog) |
| Game guide (docs/GAME-GUIDE.md) | Team needs it | Integrator | Done |
| Rent must-fixes; lease ends after 14 real days away (feature/rent-fixes) | QA must-fix; can lose players' things; milestone gate | Worker B | Done: merged into #315 (c51d9027) |
| Homeless camps, slices 1–3 (feature/camps-look) | Goal | Worker B | Done #331 + #332 (36ef5b04, PROTOCOL 49, SAVE_VERSION 15). Tester STAGING OK (reset keeps cash and gear; sleepers bedded at night) |
| Talk to anyone, slice 1 (feature/talk-to-anyone) | Goal | Worker A | Done #327 (PROTOCOL 47; camps-look renumbers at merge) |
| Front-menu once-over (feature/front-menus) | The user's ask; labels cut off and Back broken on the pad | Worker A | Done #328 (2275d072, PROTOCOL 48). STAGING OK from QA and the tester. Goes to main with rc-1. Tester MINOR (credit height measured once) → fixes/front-credit merged 6e936068 (folded into #328, no new id), tester STAGING OK |
| Splash follow-ups: no hang if the game chunk is gone after a deploy (feature/splash-followups) | Bug the splash work exposes on every deploy | Worker A | Done #330 (f2dc00e0). Tester STAGING OK; QA's look folds into the rc-1 review |
| Swiftbox and compass must-fixes (feature/fixes-compass-orders) | QA must-fixes in today's features | Worker A | d834f7be: QA CODE OK on every delta. Waiting on the tester's re-check (death, bust, distance, an unreachable order). PROTOCOL 50 at merge |
| Offline seller keeps a sold property in their save? (feature/offline-sale-owned) | Possible progress bug | Worker B | Done: not a bug (rebuilt from econ.owners on join) |
| Controller fires while the game isn't focused (fixes/pad-focus) | A pad used in another app fired the player's gun: lost ammo, unreliable tests | Worker A | Done #329 (f416ba6d). Tester STAGING OK; QA's look folds into the rc-1 review |
| Perf fix 1: saves off the game tick (perf/saves-off-tick) | The hourly stutter every player feels; now also holds the save-wipe fix | Worker B | Done #333 (94cfb0a7). Guard on staging: save capture tick 29.6 ms (limit 33) |
| Server safety net (fixes/server-safety-net) | The user approved it before rc-1: one bad message, address or console word can crash the server or a room (code review 1a) | Worker A | Done #334 (05de4766) |
| Perf guard yields between ticks (perf/tools-yield) | rc-1's guard run gave invalid save numbers: the async save never landed | Performance | Merged (c879ccd2), tools only |
| Perf fix 4: street props tiled, lighter models (perf/street-props) | Frame rate | Artist | Moved to sprint 2 (the user cut sprint 1 to the release); A/B still slower at eye level |
| Perf fix 2: eye-level draw distance (perf/draw-distance) | Frame rate, the biggest single gain; takes back #325's cost | Artist | Done #326 (eye-level draws −38–40%, CPU about −7 ms) |
| Perf guard checks (perf/tools) | Needed for the release-candidate pass | Performance | Done; front-load.ts port and temp-folder fix in progress |
| Changelog fixes for rc-1: main's ids restored, wording fixed, no key names (chore/changelog-rc1) | QA must-fix; What's new breaks for main players | Integrator | Done; the rent lines fold into #315 when rent-fixes merges |
| Release-candidate pass on rc-1 (the tester also watches for pop-in while driving fast) | Milestone 1 | Tester, QA/QC, Performance | QA: holds together; perf PASS (save tick 22.5 ms); CI green. ON MAIN (e8f2c77d, pushed by the coordinator). Follow-up patch rc-1.1: What's new pane at 1280×800, one typo, compass/Swiftbox must-fixes |

## Parked for sprint 2

- Smarter tests (the user's call: after rc-1 ships): tests chosen by what changed, the full suite nightly
  and on release candidates, game time instead of the wall clock, parallel CI jobs. PLAN O.
- Full code review, section 5 (scripts): never sprint work; sections 1–4 are done and in PLAN O.
- Perf fix 4: street props. WIP 212beb8f on perf/street-props. The cause was Chrome's Direct3D path
  having no multi-draw (about 6,000 real draws a pass). Now one InstancedMesh per shape: chase -0.8 ms CPU
  / -0.7 GPU, first person level within noise. Left: the swapped control run, merge staging, draw guard.
  Notes in side-session-notes/street-props-perf-handover.md.

Started or asked for, but not important to this sprint's goal. Nobody works on these until sprint 2
is planned, except to finish a step already in progress.

- **Tree variety** (art/trees): built; QA's two must-fixes (the blush color, species per universe)
  are waiting. The branch stays as it is.
- **Industrial details**: QA had already passed it before the parking, so it merged as #325; no
  more work on it this sprint.
- **Source-code link and the full changelog history** in the front menus: the user's asks. If
  Worker A already built them on the front-menus branch, they ship with it; otherwise they wait.
- **HUD polish** (map ring for owned services; inspector below the job box): from QA's commit
  2bd4d1e.
- **Perf fixes 3 and 7** (hidden groups and door leaves; shaders compiled while joining) and
  **load-time fix L1** (compressed files).
- **Talk to anyone, slice 2.**
- **Reset a character's progress** (the user's ask; the user chose sprint 2): start over and keep
  the name and look. Needs a short design first: what goes, and owned places in others' games.

## Impediments

- **Testing is the bottleneck.** Dev-tooling and art-only items skip the tester. Code-only items
  QA can judge from the code get their QA review while they wait for the tester.
- **Messages cross.** Messages queue until a session's current step ends, so reports and
  instructions pass each other. It cost a repeat camps test and an art item started out of order.
  Fix: agents read every queued message before starting their next item; the coordinator re-sends
  one consolidated order when it sees an agent working from an old one.
- **Shared node_modules kept breaking.** It was emptied through a worktree junction twice. Fixed:
  every worktree gets its own install (all converted, 2026-12-04); the steps are in docs/TEAM.md.
- **A merge raised the frame cost.** #325 (industrial details) added 245 draws at eye level, found by
  the new draw guard after it merged. Fixed going forward: render and art branches get a guard run
  before MERGE; the eye-level draw distance (fix 2) takes the cost back.
- **Line endings flip.** Twice today a branch turned server/room.ts from CRLF to LF, so git showed
  every line changed. Fix now: a check before every READY (docs/TEAM.md). Lasting fix: the
  line-ending rule in the backlog, done when no branches are open.
- **Binary conflicts.** Two art branches rebuilding the same .glb conflict. The second rebuilds the
  file on top of the first, never by picking one side.

## Decided for sprint 2 (from the sprint 1 discussion)

- Sprint 2 doesn't start until the coordinator and the user have talked it through, after sprint 1
  closes (the user's decision).

- QA/QC's nice-to-haves go to the backlog by default; only must-fixes and bugs the branch itself
  caused go back to the branch (the user's decision).
- Items go to main as soon as the tester and QA/QC have cleared them on staging, without waiting
  for the end of the sprint (the user's decision). Steps in docs/TEAM.md.
- Smaller sprints, a written "done" checklist per item, QA's code read before the tester plays,
  a builder's checklist before READY, one slice per branch, load balanced across builders, and one
  consolidated order per agent (the coordinator's proposals).

## Retro notes (sprint 2)

- The scope rule held: the two items added mid-sprint (the foot cursor, street doors) were the user's
  own "this sprint"; every other ask went to the backlog, and follow-up bugs went back on their items.
- QA caught the first foot-cursor build turning "turn" into "aim" (hold-ups, scared people) before main.
- A test written off as flaky was a real bug (a phoned job nobody could brief); steady AI in tests exposed it.
- The changelog twice promised more than the code does; wording is checked against the code before merge.
- The shared dev server restarted once with no file change; not reproduced, and its output isn't
  captured (backlog).

## Retro notes (sprint 1)

- Scope crept from 17 planned items to 32: perf-dive fixes under a vague goal, a new row for every
  follow-up bug, agents' finds and idle-time work went onto the board. Fixed: the board holds only
  commitments; bugs go back on their parent item.
- Shipping waited on a second release candidate for small fixes. Fixed: a build that passes goes to main
  and small fixes follow as a patch. The coordinator pushes main.
- The coordinator's docs pushes raced the integrator's merges. Fixed: fewer, batched docs pushes.

## Retro notes (sprint 0, the nine-session day)

- Sessions pushing straight to main and picking their own changelog ids caused constant
  collisions. Fixed: feature branches, one integrator, ids at merge.
- Too many parallel sessions on one machine made testing noisy and merges race. Fixed: a smaller
  team with set roles and ports.
- Ideas the user mentioned went straight into production. Fixed: ideas go to the backlog unless
  the user says now.
- Sprint 1 is too big and is taking a long time (the user's note). From sprint 2 on, sprints are
  small: one focused goal, one or two items per builder (workers and artist), and a release to main
  at the end of each, so finished work reaches main sooner.
- Work outside the sprint goal crept in (trees, industrial details, quick wins). Fixed: the scope
  rule at the top of this board.
