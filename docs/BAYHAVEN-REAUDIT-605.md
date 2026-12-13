# Bayhaven regression coverage · Update #605

December 13, 2026 · Priority 9 · [Branch base #604](https://github.com/TlKGames/gridlock/commit/09b0967bd48e67493252a7ae959dd3e967e480b1)

## Economy regressions

All three new checks failed for the expected reason on [#598](https://github.com/TlKGames/gridlock/commit/146095c475924b0288540a7e4a613d36affab5b9) and passed on this branch. The original repairs landed in [#599](BAYHAVEN-REAUDIT-599.md). The new checks reproduce the original scenarios alongside the existing migration and ownership tests in `economy-continuity`.

| Scheduled check | Failure on #598 | Result on #605 |
|---|---|---|
| `economy-speedway` | Sealed buildings were listed for housing. | All four sites on seed 1337 had no housing listings, households or workers, both before and after a save and reload. |
| `economy-inspection` | Looking at a building changed employer assignments. | On seeds 1337 and 1338, looking at a building after 30 days left jobs unchanged. The next day's jobs also matched an uninspected city. |
| `economy-payroll` | Following a day 70 purchase, employee 137 disappeared on reload and projected daily net rose from $48 to $80. | Firm 1139 on seed 1337 retained its owner, all three employee IDs and $120 daily net across reload. The comparison is within each build because city rosters differ. |

The clock advances in hourly steps for estimates, housing, life events and homelessness. Each scenario uses a disposable city. Run `node scripts/test-all.mjs economy-speedway economy-inspection economy-payroll economy-continuity` to repeat them. The CI selector schedules all four for changes to inspection, firm management and housing.

## Gameplay issues caught by the tests

- The updated `drive` test on #604 recorded no marks or squeal when stopping straight from 20 m/s on the handbrake. The local driver's handbrake state now informs tire effects. The test checks a straight stop, a turning slide and ordinary driving independently. Vehicle physics are unchanged. Engine damage and steering damage have separate assertions.
- On #604 a lamp on seed 1345 and a planter on seed 4242 occupied walking paths. Rectangular squares now move obstructed decorations within their sector and skip a lamp or planter if no clear position exists. The revised frontage test compares facing lot IDs against the geometry across each street. Lantern Square legitimately has three facing lots on seed 1345. All 22 squares on seeds 1337–1346 and 4242 passed.

## Repaired fixtures

- Phone tests distinguish incoming contact texts from Swiftbox messages and test both the urgent story hold and free play. Hardcore rejoining waits for saved writes and loads the server's stored admission record.
- Interior tests resolve the building and entrance for each structure, aggregate home capacity across a farm and exclude sealed speedway scenery. Seed 606 passed all 2,532 entrances and counter routes. Both barn ladders worked in both directions. The conventional walk covered 1,734 buildings, 4,127 upper floors and 22,791 rooms.
- The zoo check locates the office. The sit-down check preserves exact job titles while allowing capitalization in the combined title. The terrain fixture supplies empty hedge, doorway and stair interactions.
- Swiftbox 1.3 allows bounded travel time for the dog and Linda while retaining their arrival distances, the $200 payout and the alternate caught outcome. The driving test resolves Vite asset URLs in Node.

## Verification

On Node 24.24.0 the production build, TypeScript and all ten server audit checks passed. The full local run of `node scripts/test-all.mjs --jobs 4` passed **182 of 182 scheduled checks** in 8.1 minutes. The handbrake test recorded 28 marks and a peak squeal of 0.35, compared with zero for both on #604. The added tests run through the existing manifest. This branch adds 14 scheduled checks to the previous 168. The previously scheduled harbor, semi and delivery checks also passed.

The local CI selection plan included all 182 checks in four jobs. Hosted GitHub Actions and a manual playtest have not been verified. For a playtest, brake straight on a dry road at speed, then compare a gentle turn. Visit Lantern Square on seed 4242 and follow the diagonal paths around the central plaza.
