# Bayhaven census and camera re-audit

December 13, 2026 · Update #598 · [Control build #597](https://github.com/TlKGames/gridlock/commit/9555f1417853008ad503e0c13375c8e6969515e4)

## Priority 7 — Long-running census

The ten-year test grew from 8,165 to 9,428 people. By the end, 8,848 were still living in town, 96 had moved away and 484 had died. The city retained those 580 former residents for family history. Neither build had obsolete commute routes or incorrect street locations at the checkpoints. [Update #596](BAYHAVEN-RESIDENT-INDEXES-596.md) had already addressed stale routes.

The remaining cost depended on time since the last restart. Each family lookup checked every arrival since startup. Every save immediately copied every new person and home. The city now registers births, arrivals, new hires, care placements and new homes as it creates them. Their records use the same household index and copy-on-write save tracking as older records. A raw append from outside these creation paths still takes the conservative copy path.

| Day 70, seed 1337 | #597 | #598 |
|---|---:|---:|
| Resident records | 9,428 | 9,428 |
| Household records | 4,126 | 4,126 |
| Rows copied eagerly per save | 1,581 | 0 |
| 1,000 household lookups | 8.320 ms | 0.086 ms |
| Save capture | 2.573 ms | 1.624 ms |
| Save size | 2,658 KiB | 2,658 KiB |

Each run advanced estimates, housing, family life and homelessness hourly for 70 days, equivalent to ten annual updates. These are simulated boundaries, with no intervening driving. Timings are medians of 21 measurements after four warm-ups per build. Capture excludes later encoding and disk I/O. Other processes were running, so timings are indicative. The row counts directly measure the work eliminated.

Both builds had 5,596 valid commuters before saving and 5,594 after reload. The difference predates this change. The checks verified each route against the current job and address on each side of the reload. Save size still grew from 2,330 to 2,658 KiB. This change preserves history and IDs and imposes no population or storage cap.

A repeat with the renderer warming up measured 0.131 ms for 1,000 lookups and 2.098 ms for capture. It again copied zero rows eagerly. All 9,428 IDs, household assignments, names, death flags and move-away flags matched after reload. The separate tests exercise changes to nested fields during two overlapping saves, a household move, and an untracked external append.

## Priority 8 — Browser rendering and cameras

The old guard could wait for a crashed renderer until its two-minute deadline. It also sent the teleport without checking the result. An early diagnostic run measured the spawn point at (1355, 1048). Those measurements were discarded. The guard now checks the server confirmation and location, reports crashes and dialogs, and rejects missing frames or a lost WebGL context.

The live software-rendered client disconnected during loading. The local snapshot option keeps the ordered messages through 40 snapshots after a confirmed teleport, then intentionally closes that disposable connection. The client continues to render the scene and switch cameras. This makes the drawing test independent of a live socket while the browser is busy. It does not test live multiplayer, traffic arriving later or sustained driving.

Both full measurements used headless Chromium with SwiftShader, High quality, 1024 × 768, noon and the Crown Center penthouse target at (900, 796). The client warmed up for 90 frames, then 30 frames per view and measured 10 frames per view. The baseline used the #597 renderer and the revised measuring script. Each run used a fresh room, so traffic can differ.

All three baseline views failed the 14,600 scene object limit. The renderer now groups roof and canopy parts in 240 m tiles like the static façades, up from 160 m. Detailed and distant levels still have separate groups, and the distance test uses the combined building footprint. A larger group can draw more geometry at its edge. The tests check that selecting or hiding one building does not affect its neighbors.

Each pair shows the baseline followed by the revised build.

| Camera | Draw calls | Triangles (thousands) | Scene objects (thousands) |
|---|---:|---:|---:|
| Top-down | 487 → 480 | 889 → 1108 | 14.9 → 14.4 |
| Chase | 1248 → 1168 | 1607 → 1674 | 14.9 → 14.4 |
| First person | 1190 → 1111 | 1593 → 1660 | 14.9 → 14.4 |

| Camera | First frame (ms) | Median (ms) | p95 (ms) | Browser FPS |
|---|---:|---:|---:|---:|
| Top-down | 58.7 → 86.8 | 28.6 → 23.8 | 34.0 → 107.1 | 1.99 → 1.48 |
| Chase | 18.8 → 19.0 | 55.5 → 45.0 | 95.9 → 55.6 | 0.35 → 0.36 |
| First person | 37.7 → 38.9 | 52.3 → 51.0 | 94.1 → 67.6 | 0.33 → 0.39 |

**All nine hard rendering limits passed on #598.** Draw calls and scene objects remain above the tighter targets. Larger batches reduced calls in every view, with about 25% more triangles overhead and 4% more in each street-level view. The top-down first frame and slowest frame got worse. Check that view first on a hardware GPU, especially when entering a dense block. If that cost repeats, compare smaller batches for dense blocks while keeping the larger groups elsewhere.

The timing columns measure time inside the client frame function. First frame is the first call after selecting the view, including any wait inside the renderer. With ten samples, p95 is the maximum. Browser FPS includes waiting for animation frames on the software renderer. These numbers cannot predict laptop FPS. The biggest draw group during the final warm-up frame consisted of instanced Lambert-shaded geometry, accounting for 150, 217 and 218 submissions in the baseline. A follow-up should profile those meshes and their shadow passes on hardware before changing draw distance.

## Verification

TypeScript, the production build and the core, socket and lobby audits passed. The renderer regression exercises picking and cutaways across a former tile boundary. Both 30-day resident scenarios passed their weekly and reload checks.

## Server checks

The six-player test with hosted metadata passed all hard limits. None of 600 steady ticks exceeded 33 ms. Steady p99 was 14.0 ms. The worst hourly window reached 48.5 ms and the worst midnight 18.0 ms. Peak save capture was 8.4 ms, encoding 4.0 ms and writing 2.0 ms. Two accelerated days in one run cannot establish a lasting change in peak latency. The 33 ms goal remains open.

The five-way test run passed 162 of 163 entries. The camp NPC test sampled a task one second after its expected end, leaving time for the NPC to choose the same activity again. The test now checks the first exit within the original deadline and still requires the correct follow-up task and cleared snapshot flag. It passed five consecutive standalone runs. This was a test-only change. No NPC behavior was altered for it.

## Reproduce

Use disposable rooms with the repository dependencies installed. For the census control, run the same #598 resident-indexes script with the decade flag on #597. The snapshot rendering test needs Chrome or Chromium. Set CHROME to the executable if needed. These runs used Chromium with software WebGL in a single process and a 20-minute deadline. The guard retains its usual live mode when the snapshot flag is absent.

```sh
npm run typecheck
npm run build
npm run test:audit
node scripts/test-all.mjs --jobs 5
node --import tsx scripts/resident-indexes.ts --decade
node --expose-gc --import tsx scripts/perf-guard.ts 2 --hosted
GUARD_TIMEOUT_MS=1200000 node --import tsx scripts/perf-guard-draws.ts --no-build --snapshot --profile
```

For playtesting, use a copy of a busy save. Inspect a newly arrived household before and after a reload. Drive from Crown Center to Market Street, switch between top-down, chase and first person, and compare the in-game frame counter and worst frame. Enter neighboring buildings and check that only the correct roof disappears.
