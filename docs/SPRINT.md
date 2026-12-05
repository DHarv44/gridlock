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

- **Worker A:** stand by for QA and the tester on fixes/compass-orders d834f7be; fix only what
  comes back. Nothing else until sprint 2.
- **Worker B:** stand by for the tester and QA on perf/saves-off-tick 70942c55; fix only what
  comes back. Nothing else until sprint 2.
- **Artist:** perf/street-props: bring eye-level CPU and GPU to or below its parent 1f4728a5
  (leads: BatchedMesh walks every instance per pass; check cullDetail). Not in rc-1.
- **Tester:** 1. perf/saves-off-tick 70942c55 (quits, kills, a save cut in half, `npm start`,
  one mid-game hire). 2. fixes/server-safety-net 8f4be5f7 (happy path, server-edges.ts).
  3. fixes/compass-orders d834f7be (death, bust, compass vs badge distance, an unreachable
  order refunds). 4. Staging check of the camps (#331, #332). 5. The rc-1 pass when tagged.
- **QA:** 1. fixes/compass-orders delta 04f3f4bd..d834f7be (the order cap). 2. perf/saves-off-tick
  70942c55 after the tester (Large). 3. The rc-1 whole-build review when tagged.
- **Performance:** 1. Both guards on rc-1 when tagged (save capture tick 33 ms; if 33–40 on a
  busy machine, rerun once on a quiet one and report both). 2. The street-props A/B when the
  artist sends READY.
- **Integrator:** 1. On MERGE: perf/saves-off-tick, then perf/tools-yield ab69619c, then
  fixes/server-safety-net (QA's 4 merge points); put persistence.ts back into npm test.
  fixes/compass-orders takes PROTOCOL 50. 2. Tag rc-1 when the coordinator says. 3. Between
  merges: the code review (universes area).

## Sprint 1 (started 2026-12-04)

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
| Homeless camps, slices 1–3 (feature/camps-look) | Goal | Worker B | Done #331 + #332 (36ef5b04, PROTOCOL 49, SAVE_VERSION 15). Tester staging check queued after compass-orders |
| Talk to anyone, slice 1 (feature/talk-to-anyone) | Goal | Worker A | Done #327 (PROTOCOL 47; camps-look renumbers at merge) |
| Front-menu once-over (feature/front-menus) | The user's ask; labels cut off and Back broken on the pad | Worker A | Done #328 (2275d072, PROTOCOL 48). STAGING OK from QA and the tester. Goes to main with rc-1. Tester MINOR (credit height measured once) → fixes/front-credit merged 6e936068 (folded into #328, no new id), tester STAGING OK |
| Splash follow-ups: no hang if the game chunk is gone after a deploy (feature/splash-followups) | Bug the splash work exposes on every deploy | Worker A | Done #330 (f2dc00e0). Tester STAGING OK; QA's look folds into the rc-1 review |
| Swiftbox and compass must-fixes (feature/fixes-compass-orders) | QA must-fixes in today's features | Worker A | d834f7be: all fixes in (respawn, distance, a cap on unreachable orders: 10 min total or 3 min with no progress). QA reads the last delta; the tester re-checks after the rc-1 items. PROTOCOL 50 at merge |
| Offline seller keeps a sold property in their save? (feature/offline-sale-owned) | Possible progress bug | Worker B | Done: not a bug (rebuilt from econ.owners on join) |
| Controller fires while the game isn't focused (fixes/pad-focus) | A pad used in another app fired the player's gun: lost ammo, unreliable tests | Worker A | Done #329 (f416ba6d). Tester STAGING OK; QA's look folds into the rc-1 review |
| Perf fix 1: saves off the game tick (perf/saves-off-tick) | The hourly stutter every player feels; now also holds the save-wipe fix | Worker B | READY 70942c55 (QA's 5 must-fixes, persist→saveSoon, corrupt-save fix, direct node start, drainingSeconds 15, and the persistence.ts root cause: mid-game hires now get habits and their home indexed live; persistence.ts passes and returns to npm test at merge). Perf PASS on a729a856. Tester re-check, then QA (Large). Gates rc-1 |
| Server safety net (fixes/server-safety-net) | The user approved it before rc-1: one bad message, address or console word can crash the server or a room (code review 1a) | Worker A | READY 8f4be5f7. QA CODE OK; perf PASS (tick CPU +0.15 ms, worst ticks flat). Waiting on the tester. Merges after saves-off-tick and tools-yield (QA's 4 merge points). Gates rc-1 |
| Perf guard yields between ticks (perf/tools-yield) | rc-1's guard run gave invalid save numbers: the async save never landed | Performance | READY ab69619c. Merges right after saves-off-tick (on today's staging it rightly fails at 55 ms). saves-off-tick 70942c55 passes at 31.5–31.8 ms against 33; limit kept at 33 |
| Perf fix 4: street props tiled, lighter models (perf/street-props) | Frame rate | Artist | QA PASS but perf A/B FAIL on 7d1f3cd: eye level still +1.3 ms CPU / +0.9 ms GPU vs its parent (half the old cost). Back to the artist (BatchedMesh walks every instance per pass; check cullDetail). No longer in rc-1; if not solved by the tag, moves to sprint 2. Draw-distance limits merged separately (perf/limits-draw-distance) |
| Perf fix 2: eye-level draw distance (perf/draw-distance) | Frame rate, the biggest single gain; takes back #325's cost | Artist | Done #326 (eye-level draws −38–40%, CPU about −7 ms) |
| Perf guard checks (perf/tools) | Needed for the release-candidate pass | Performance | Done; front-load.ts port and temp-folder fix in progress |
| Changelog fixes for rc-1: main's ids restored, wording fixed, no key names (chore/changelog-rc1) | QA must-fix; What's new breaks for main players | Integrator | Done; the rent lines fold into #315 when rent-fixes merges |
| Release-candidate pass on rc-1 (the tester also watches for pop-in while driving fast) | Milestone 1 | Tester, QA/QC, Performance | To do, once camps-look, server-safety-net and saves-off-tick land |

## Parked for sprint 2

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
