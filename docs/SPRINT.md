# Sprint board

The coordinator runs the team as scrum master. The user is the product owner: they set the
priorities, and new ideas go to the backlog (docs/PLAN.md section O) unless they say otherwise.
The coordinator keeps this board current at each hand-off and reports status to the user. Roles
and the workflow are in docs/TEAM.md.

## Sprint 1 (started 2026-12-04)

**Goal:** fix what players see broken (the tire stripes), make the game faster (splash screen and
a performance baseline), ship the homeless camps and the first part of talk-to-anyone, and fix the
must-fix bugs QA/QC found in today's features.

| Item | Owner | State |
|---|---|---|
| Striped tires after driving (art/tire-stripes) | Artist | In test + QA (priority) |
| American signs on models (art/american-signs) | Artist | In QA |
| Camp props (art/camp-props) | Artist | Ready to merge |
| Worktree dev servers load models empty (feature/worktree-vite-models) | Worker A | Ready to merge |
| QA small fixes and spelling leftovers (qa/staging-pass-1) | QA/QC | Ready to merge |
| Homeless camps, slices 1 and 3 (feature/homeless-camps-3) | Worker B | In test (queued) |
| Talk to anyone, slice 1: meet anyone (feature/talk-to-anyone) | Worker A | In test (queued) |
| Splash screen load time (feature/perf-splash) | Worker A | In progress |
| Rent must-fixes: tenant's things kept; no rent while away (feature/rent-fixes) | Worker B | In progress |
| Performance deep dive (perf/baseline → docs/PERF-BASELINE.md) | Performance | In progress |
| Smoke test of today's features on staging | Tester | In progress |
| Game guide and lore expertise (docs/GAME-GUIDE.md) | Integrator | To do (after merges) |
| Front-menu once-over (feature/front-menus) | Worker A | To do |
| Swiftbox and compass must-fixes (feature/fixes-compass-orders) | Worker A | To do |
| Camps slice 2: props placed, barrel fire (feature/camps-look) | Worker B | To do (needs camp props merged) |
| Tree variety | Artist | To do |
| Talk to anyone, slice 2: topics | Worker A | To do |

## Impediments

- **Testing is the bottleneck.** One tester has the smoke test plus three items queued. The
  smoke test is capped, the tire stripes jump the queue, and dev-tooling and art-only items skip
  the tester.
- **Merges are queued.** The integrator has three merges waiting. Merges come before its guide work.
- **Messages cross.** Messages queue until a session's current step ends, so reports and
  instructions sometimes pass each other. Agents start each report with a clear first line, and
  the coordinator checks this board at every hand-off so nothing gets lost.

## Retro notes (sprint 0, the nine-session day)

- Sessions pushing straight to main and picking their own changelog ids caused constant
  collisions. Fixed: feature branches, one integrator, ids at merge.
- Too many parallel sessions on one machine made testing noisy and merges race. Fixed: a smaller
  team with set roles and ports.
- Ideas the user mentioned went straight into production. Fixed: ideas go to the backlog unless
  the user says now.
