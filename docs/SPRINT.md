# Sprint board

The coordinator runs the team as scrum master. The user is the product owner: they set the
priorities, and new ideas go to the backlog (docs/PLAN.md section O) unless they say otherwise.
The coordinator keeps this board current at each hand-off and reports status to the user. Every issue the tester, QA/QC or
the performance agent finds comes to the coordinator, who puts it on this board or the backlog
for the agent that should fix it; the tester and QA/QC never write code. Roles and the workflow
are in docs/TEAM.md.

## Sprint 1 (started 2026-12-04)

**Goal:** fix what players see broken (the tire stripes), make the game faster (splash screen,
a performance baseline and its top fixes), ship the homeless camps and the first part of talk-to-anyone, and fix the
must-fix bugs QA/QC found in today's features.

**Milestone 1 (staging into main) at the end of the sprint:** staging is 120 commits ahead
of main (#298–#322). Once the rent must-fixes and the camp fixes are on staging, the coordinator
tags a release candidate (`rc-1`). The tester, QA/QC and the performance agent check that build, and
it goes to main when it passes (the steps are in docs/TEAM.md).

| Item | Owner | State |
|---|---|---|
| Striped tires after driving (art/tire-stripes) | Artist | Done #320, tester PASS on staging (artist checking black squares seen on one wreck) |
| Worktree dev servers load models empty (feature/worktree-vite-models) | Worker A | Done (tooling, no changelog) |
| QA small fixes and spelling leftovers (qa/staging-pass-1) | QA/QC | Done #321 |
| Camp props (art/camp-props) | Artist | Done (art, no changelog) |
| Keno nav wrap and lost mid-draw click (qa/keno-nav) | QA/QC | Done #322 |
| American signs on models (art/american-signs) | Artist | Done #323 |
| Performance baseline and ranked fixes (perf/baseline, docs/PERF-BASELINE.md) | Performance | Done (docs and tools) |
| Rent must-fixes: things kept, no rent while away, lease ends after 14 real days away (user's call) (feature/rent-fixes) | Worker B | QA PASS; in test; Worker B switching the cap to 14 real days (milestone gate) |
| Splash screen load time (feature/perf-splash) | Worker A | Done #324 |
| Tree variety: five new species, fixed species odds (art/trees) | Artist | Back to the artist: QA must-fix (blush too pale; species must be per universe, Redrock keeps its own) |
| Tire fix tidy-up: per-frame arrays, wheel material disposal (art/tire-tidy) | Artist | Queued for QA (code only) |
| Release-candidate pass on rc-1: tester smoke, QA review, perf guard checks | Tester, QA/QC, Performance | To do, once rent and camp fixes land |
| Talk to anyone, slice 1: meet anyone (feature/talk-to-anyone) | Worker A | Back to Worker A: 3 minor, 3 polish from test; QA re-checks the fixes |
| Homeless camps, slices 1–3 with props, tents and burn barrels (feature/camps-look) | Worker B | Worker B fixing the tester's camp bugs, then one test of the whole stack |
| Front-menu once-over, plus a link to the source code on GitHub and the full changelog history, loaded as you scroll (feature/front-menus) | Worker A | In progress |
| Splash follow-ups: loading never hangs if the game chunk is gone after a deploy; a failed city build cleans up (feature/splash-followups) | Worker A | To do (after front menus) |
| Map ring for owned services; inspector below the job box (feature/hud-polish) | Worker A | To do (from QA's commit 2bd4d1e) |
| Swiftbox and compass must-fixes (feature/fixes-compass-orders) | Worker A | To do |
| Offline seller keeps a sold property in their saved list? (feature/offline-sale-owned) | Worker B | To do (verify, fix if real) |
| Perf fix 1: saves off the game tick (perf/saves-off-tick) | Worker B | To do |
| Load-time fix L1: serve compressed files, brotli and gzip (perf/compression) | Worker B | To do (after saves off the tick) |
| Industrial details: office bays, downspouts, fans and louvers (art/industrial-details) | Artist | Queued for QA (art; skips the tester) |
| Perf fix 4: street props tiled, lighter lamp/bin/hydrant (perf/street-props) | Artist | To do (next) |
| Perf fix 2: eye-level draw distance for small detail (perf/draw-distance) | Artist | To do |
| Perf fix 3: hidden groups out of the matrix walk, free far door leaves (perf/hidden-groups) | Worker A | To do |
| Perf fix 7: compile shaders while joining (perf/join-shaders) | Worker A | To do |
| Perf guard checks from the budgets (perf/tools) | Performance | To do |
| Game guide and lore expertise (docs/GAME-GUIDE.md) | Integrator | Done (docs) |

## Impediments

- **Testing is the bottleneck.** One tester has the smoke test plus four items queued. The
  smoke test is capped. Dev-tooling and art-only items skip the tester. Code-only items QA can
  judge from the code get their QA review while they wait for the tester. The tire fix
  ships on QA's pass and the tester checks it on staging.
- **Binary conflicts.** American signs and camp props both rebuild park.glb. Camp props merges first, then the artist rebuilds park.glb on top of it, never by picking one side.
- **Messages cross.** Messages queue until a session's current step ends, so reports and
  instructions pass each other. It cost a repeat camps test and an art item started out of order.
  Fix: agents read every queued message before starting their next item; the coordinator re-sends
  one consolidated order when it sees an agent working from an old one, and checks this board at
  every hand-off.

- **Shared node_modules kept breaking.** It was emptied through a worktree junction twice. Fixed:
  every worktree gets its own install; the steps are in docs/TEAM.md.

## Retro notes (sprint 0, the nine-session day)

- Sessions pushing straight to main and picking their own changelog ids caused constant
  collisions. Fixed: feature branches, one integrator, ids at merge.
- Too many parallel sessions on one machine made testing noisy and merges race. Fixed: a smaller
  team with set roles and ports.
- Ideas the user mentioned went straight into production. Fixed: ideas go to the backlog unless
  the user says now.
