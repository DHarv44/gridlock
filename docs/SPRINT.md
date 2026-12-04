# Sprint board

The coordinator runs the team as scrum master. The user is the product owner: they set the
priorities, and new ideas go to the backlog (docs/PLAN.md section O) unless they say otherwise.
The coordinator keeps this board current at each hand-off and reports status to the user. Every issue the tester, QA/QC or
the performance agent finds comes to the coordinator, who puts it on this board or the backlog
for the agent that should fix it; the tester and QA/QC never write code. Roles and the workflow
are in docs/TEAM.md.

## Sprint 1 (started 2026-12-04)

**Goal:** fix what players see broken (the tire stripes), make the game faster (splash screen and
a performance baseline), ship the homeless camps and the first part of talk-to-anyone, and fix the
must-fix bugs QA/QC found in today's features.

**Milestone 1 (staging into main) at the end of the sprint:** staging is 120 commits ahead
of main (#298–#322). It can go to main as soon as the rent must-fixes and the camp fixes are on staging
and the tester's smoke test of staging passes (the bar is in docs/TEAM.md).

| Item | Owner | State |
|---|---|---|
| Striped tires after driving (art/tire-stripes) | Artist | Done #320 (tester checks it on staging) |
| American signs on models (art/american-signs) | Artist | QA passed; artist rebuilding park.glb on top of camp props |
| Camp props (art/camp-props) | Artist | Done (art, no changelog) |
| Worktree dev servers load models empty (feature/worktree-vite-models) | Worker A | Done (tooling, no changelog) |
| QA small fixes and spelling leftovers (qa/staging-pass-1) | QA/QC | Done #321 |
| Homeless camps, slices 1–3 with props, tents and burn barrels (feature/camps-look) | Worker B | Built; Worker B fixing the tester's camp bugs on it (after the rent away cap), then one test of the whole stack |
| Talk to anyone, slice 1: meet anyone (feature/talk-to-anyone) | Worker A | In test |
| Splash screen load time (feature/perf-splash) | Worker A | In QA (with a join-flow check) + perf agent re-measuring; skips the tester |
| Rent must-fixes: tenant's things kept; no rent while away (feature/rent-fixes) | Worker B | Back to Worker B: QA must-fix (lease ends after 7 game days away) |
| Keno nav wrap and lost mid-draw click (qa/keno-nav) | QA/QC | Done #322 |
| Map ring for owned services; objective box over the inspector (feature/hud-polish) | Worker A | To do (quick win, after front menus) |
| Performance deep dive (perf/baseline → docs/PERF-BASELINE.md) | Performance | In progress |
| Smoke test of today's features on staging | Tester | In progress |
| Game guide and lore expertise (docs/GAME-GUIDE.md) | Integrator | To do (after merges) |
| Front-menu once-over (feature/front-menus) | Worker A | In progress |
| Swiftbox and compass must-fixes (feature/fixes-compass-orders) | Worker A | To do |
| Tire fix tidy-up: per-frame arrays, wheel material disposal (art/tire-tidy) | Artist | In progress (quick win) |
| Offline seller keeps a sold property in their saved list? (feature/offline-sale-owned) | Worker B | In progress (quick win: verify, fix if real) |
| Tree variety: five new species, fixed species odds (art/trees) | Artist | Queued for QA (art; skips the tester) |
| Talk to anyone, slice 2: topics | Worker A | To do |

## Impediments

- **Testing is the bottleneck.** One tester has the smoke test plus four items queued. The
  smoke test is capped. Dev-tooling and art-only items skip the tester. Code-only items QA can
  judge from the code get their QA review while they wait for the tester. The tire fix
  ships on QA's pass and the tester checks it on staging.
- **Binary conflicts.** American signs and camp props both rebuild park.glb. Camp props merges first, then the artist rebuilds park.glb on top of it, never by picking one side.
- **Messages cross.** Messages queue until a session's current step ends, so reports and
  instructions sometimes pass each other. Agents start each report with a clear first line, and
  the coordinator checks this board at every hand-off so nothing gets lost.

- **Shared node_modules kept breaking.** It was emptied through a worktree junction twice. Fixed:
  every worktree gets its own install; the steps are in docs/TEAM.md.

## Retro notes (sprint 0, the nine-session day)

- Sessions pushing straight to main and picking their own changelog ids caused constant
  collisions. Fixed: feature branches, one integrator, ids at merge.
- Too many parallel sessions on one machine made testing noisy and merges race. Fixed: a smaller
  team with set roles and ports.
- Ideas the user mentioned went straight into production. Fixed: ideas go to the backlog unless
  the user says now.
