# Bayhaven stabilization and re-audit

December 13, 2026 · Update #594 · Compared with [TlKGames main at #593](https://github.com/TlKGames/gridlock/commit/6a60e252a199d01636e870c2458f8f8af58f090d)

See the [follow-up performance audit for #595](BAYHAVEN-PERFORMANCE-595.md) for current timing and regression results.

## What changed for players

| Finding on #593 | Verification on this branch |
|---|---|
| Picking up the last pot before leaving a rental left one worker on payroll. The next midnight cost $60. | In a disposable room, the same $100 rental yielded one buildable room. Leaving with an empty floor left zero rooms, zero employees and the full $120 after midnight. A second player bought the empty warehouse through Sellow. Both jobs ended and the seller retained $120 through midnight. Reload kept legitimate staff and released workers in a simulated stale save. |
| Some listings had a room count but no usable interior. | Sellow gets a **Can place gear** filter and an Equipment field derived from the actual room list. The rental test compares each available home for sale or rent against its interior. A room still has to fit the individual item. Homes without one remain available for other uses. |
| Service hires moved into empty homes as roommates. | Across seeds 1337, 1, 42, 2026 and 1234, households missing a head went from 1, 5, 2, 2 and 4 respectively to zero on each. Seed 1337 retains 8,158 residents in the census check. Reopening a simulated older save promoted lone service hire 8141 in household 1126 and preserved the surname. |
| A camp resident doubled back after fleeing. | Resident 8096 resumed the alley route and was home at 11:06 PM, nine game minutes after the scheduled return. The regression checks each living identity once, verifies that deceased residents stay absent and tests a separate death explicitly. |
| A transit update label overflowed its Roadmap row. | The progress link uses a shorter label. Its detail page retains the original title. Chromium found no clipping on the focused Roadmap and What’s New walk at 1280×800, 1366×768, 1024×700, 800×600 and 390×844. |

## Release checks

**161 of 161 scheduled checks passed** in 8.8 minutes with four concurrent jobs and five checks run separately. Five additional consecutive card-table runs passed. The expanded two-player Grow sale check also passed separately after the suite had run its Grow entry.

TypeScript, the production build, and the core, socket and lobby audits passed. Additional housing, eviction, listing, player sale, airport site and terminal tests passed. Airport separation reached a minimum of 70 m off the stands, above the 40 m requirement. Ranch professions passed.

The previous run had 148 passing entries out of 154, including two duplicate commands. The manifest now actually runs calendar and revive-memory in Redrock as well as Bayhaven, restores Bayhaven service shifts and adds census, airliners, ranch-business, sellow-rent, placing and front-budget. NPC driving runs alone to avoid memory contention. The previously parked Redrock shop staffing check stays outside the count.

- **Offscreen bus** runs the full simulation with an observer over 500 m from every stop. It requires a named passenger to board within 120 simulated seconds and verifies the passenger count with and without the observer aboard.
- **Speedway and prison** compare historical maps without Clover Bend on either side. The comparisons preserved 30,389 and 30,332 indexed entries respectively. The tests restore modern services and village data even on failure. The current East Bayhaven check still covers the full map.
- **Card tables** advance a frame after the last move before checking the next turn. The seat and wait-for-input assertions remain in place.
- **Browser startup** loads only the chosen city. The initial script fell from 287 to 27 KiB against a 280 KiB limit. Bayhaven still needs its city pack. Counting the pack, its client module, boot and menu dependencies together gives 1,473 KiB against 1,900 KiB. The 755 KiB gameplay chunk remains on demand. These figures measure minified JavaScript before compression. The old menu figure omitted the separately loaded asset module. I opened all three title menus in Chromium to check city selection. Dallas shares Bayhaven assets and remains a parked prototype.

## Performance

The save encoder now joins rows in bounded groups and the in-memory store avoids a final full-size join. Live workers still use their existing storage path. The profiler reports save capture, encoding and write peaks separately. It separates spatial indexing, contacts, furniture, hedges and trailers, and measures recorded garbage collection overlap on slow ticks. No population cap, timing limit or save format changed. In the separate incremental save test the largest contribution to a tick was 3.4 ms, compared with 7.6 ms for saving at once.

Two isolated runs per revision used six players spread across Bayhaven, seed 1337, 40 seconds of warm-up, 600 steady ticks per run and two accelerated game days. The paired values below are independent observations. Times are milliseconds.

| Metric | #593 runs | #594 runs | Target |
|---|---:|---:|---:|
| New room | 3,995 / 3,523 | 4,341 / 3,562 | 3,000 |
| Mean CPU, cheapest segment | 7.3 / 8.1 | 8.7 / 8.1 | 12 |
| Steady p99 | 19.2 / 13.5 | 15.4 / 14.4 | 30 |
| Steady ticks over 33 ms | 6 / 0 | 0 / 0 | 0 |
| Worst ordinary hour window | 192 / 92.4 | 99.9 / 139 | 33 |
| Worst midnight window | 21.2 / 18.7 | 109 / 37.6 | 33 |
| Worst total save work in one tick | 27.7 / 28.5 | 7.7 / 8.1 | 16 |
| Save size in KiB | 2,425 / 2,426 | 2,424 / 2,423 | 3,800 |
| Census records added per day | 22 / 22 | 23 / 21 | 0 |

**Both runs passed the hard regression limits. The 33 ms goal remains open.** Save capture peaked at 7.7 and 8.1 ms, encoding at 3.0 and 3.5 ms and writing at 1.8 and 2.3 ms. The old guard called total save time “save capture tick” even when writing was the expensive phase.

The largest ordinary-hour phases were snapshots (75.3 ms) and population (84.1 ms, including 62.2 ms in household parking). Both midnight peaks were worse than the previous measurements. NPC AI led those ticks at 79.5 and 20.9 ms. The observer recorded zero GC overlap on those four ticks. A window samples 30 ticks and cannot establish that the clock transition caused its peak. These observations do not rule out GC elsewhere.

### Eight accelerated days

A stationary player sampled 30 ticks at each hourly boundary, skipping the intervening play. The slowest ordinary-hour tick was 44 ms (previously 52). The slowest midnight tick was 51 ms (previously 41), including 45 ms of life events on day seven when the simulation ages its population. That annual update is a specific candidate for the next performance pass.

| Measure | Start | Day 8 | Change |
|---|---:|---:|---:|
| Resident records | 8,165 | 8,363 | +198 |
| Living residents | 8,165 | 8,258 | +93 |
| Households | 3,852 | 3,911 | +59 |
| Save in KiB | 2,352 | 2,427 | +75 |
| Heap after forced collection in MiB | 175 | 197 | +22 |

The previous run added 80 KiB to the save and 21 MiB to the heap. These endpoints include persistent population growth. They cannot establish or exclude a memory leak.

### CPU follow-up

A third run sampled Node's per-thread CPU clock around each tick. One of 600 steady ticks took 47.3 ms. The worst accelerated hour tick took 124.0 ms of elapsed time with 99.1 ms of thread CPU and 98.6 ms in the NPC AI timing interval. No GC overlap was recorded there. Scheduling delay alone cannot explain that tick. Next, profile individual AI decisions on slow ticks and the annual life update with a populated save. Keep the resident count intact.

## Reproduction and playtest

Use Node 24.24.0 and the locked dependencies. Run the timing commands separately after the other work finishes.

```sh
npm ci
npm run typecheck
npm run build
npm run test:audit
node scripts/test-all.mjs --jobs 4
for seed in 1337 1 42 2026 1234; do node --import tsx scripts/census.ts "$seed"; done
for check in housing evictions sellow sellow-deals airport-site airport-terminal; do node --import tsx "scripts/$check.ts"; done
node --expose-gc --import tsx scripts/perf-guard.ts 2
node --expose-gc --import tsx scripts/perf-guard.ts 2
node --expose-gc --import tsx scripts/perf-days.ts 8
```

**Playtest first.** Filter Sellow by Can place gear and rent a marked home. Hire a worker, fund payroll, pick up the last item, then leave the lease. Check the staff list immediately and the balance after midnight and rejoining. Try a second location to verify its staff remain employed.

All save checks used disposable worlds. The manual lease and legacy-household probes, Chromium walk and thread timing were supplemental diagnostics outside the standard suite. Client GPU performance, real network latency and an existing player's database remain unverified. The [roadmap ledger](ROADMAP-HEALTH.md) stays at 20 delivered and 36 open, including the parked Dallas prototype.
