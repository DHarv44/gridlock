# Bayhaven economy re-audit · Update #599

December 13, 2026 · [Baseline #598](https://github.com/TlKGames/gridlock/commit/146095c475924b0288540a7e4a613d36affab5b9)

## What changed

1. **Speedway housing and workplaces.** A closed track building still has an entry in the city index, with zero capacity. New and restored cities use the same relocation pass before the simulation builds its indexes. It fills unused apartment numbers on habitable floors, adds office suites and updates affected commutes. The speedway office remains available. Generic properties now use their actual entrance for the map pin when there is no separate lot door.
2. **Business inspection.** Hiring and roster setup assign employers. Building inspection, the phone and payroll calculations only read those assignments. This keeps UI actions from changing the next day's turnover decisions.
3. **Payroll continuity.** Reopening an established roster leaves open shifts for the simulation to fill. Clerks cannot be recruited from player-owned firms. Older cities without rosters still get initial staff.

## Existing saves

I generated five disposable #598 saves. In each, I bought or rented every available speedway home, put an item in each stash, and bought one affected business. I then opened each save on the new code, saved it and opened it again.

| Seed | Homes moved | Residents in those homes before relocation | Player purchases | Leases | Workers on closed lots |
|---:|---:|---:|---:|---:|---:|
| 1337 | 113 | 218 | 6 | 2 | 15 |
| 1338 | 77 | 139 | 2 | 2 | 12 |
| 1339 | 0 | 0 | 0 | 0 | 20 |
| 1340 | 113 | 225 | 3 | 2 | 7 |
| 1341 | 0 | 0 | 0 | 0 | 16 |

All 17 contracts and stashes survived both loads. The tests compared resident IDs, ownership, purchase amounts, lease details, stash contents, firm ledgers, employee IDs and projected earnings. No two active households shared the same lot and unit. Addresses and suite assignments stayed stable on the second load.

This is a relocation. Owners keep the home, the price they paid and the household ID used by the stash. They receive no cash payment. A new district or floor area can change the home's current market estimate. A player should check the property app for the new address. No live player saves were modified.

## Hiring and payroll

| Controlled test | #598 | #599 |
|---|---:|---:|
| Firm IDs changed by one warehouse inspection, seed 1337 | 808 | 0 |
| Different job outcomes next day, seed 1337 | 17 | 0 |
| Firm IDs changed by one warehouse inspection, seed 1338 | 844 | 0 |
| Different job outcomes next day, seed 1338 | 11 | 0 |
| Mama Allen's employees after reopening the old three-person payroll | 2 | 3 |
| Projected daily net after reopening that payroll | $80 | $48 |

The paired inspection runs advance housing, life, homelessness and estimates hourly for 30 days, inspect lot 6 in one room and compare jobs 24 hours later. The payroll test uses a separate ten-year #598 save. Employees 137, 2864 and 5445 remained on the original $48 payroll across both reloads on #599.

A fresh ten-year simulation on #599 reached 9,387 resident records and 5,550 commuters. All 5,550 routes remained after reload. Individual jobs, shifts and employer IDs matched. The save measured 2,665 KiB with zero eager census row copies. The city's history can develop differently from the previous version because new hires now enter the turnover pool on schedule.

## Coverage and playtest

The fresh-city check covered seeds 1337 through 1356 plus 1, 42, 606, 4242 and 91234. All 25 had unique active household addresses, no closed speedway residences or businesses, and zero home and job capacity on the closed structures.

The new scheduled test stages an old owner and tenant contract with a stash, an occupied firm and a vacant clerk shift. It checks both opening the city and letting the simulation run. The resident index test now compares individual jobs, employer IDs and shifts through reload.

To reproduce the automated checks from the repository root with dependencies installed, use disposable test rooms.

```sh
node scripts/test-all.mjs --jobs 2 resident-indexes economy-continuity census service-shifts shop-staff sellow-rent migration building-inspection
node --import tsx scripts/resident-indexes.ts --decade
node --import tsx scripts/firms.ts
node --expose-gc --import tsx scripts/perf-guard.ts 2 --hosted
```

### Manual playtest still needed

- Open a copy of a pre-update city. Check the property app, follow a relocated home's pin, enter the building and retrieve a stored item. Check that the speedway office still works.
- Inspect a business several times and browse the phone listings. Record a purchased firm's employees and daily net. Reopen the city and compare before time advances.
- Visit a shop with a vacant shift and let time advance. Confirm that a replacement arrives and the purchased firm retains its employees.

### Validation notes

TypeScript, production build, core audits and all eight focused tests passed. The first broad run passed 160 of 163. The census check required a record for every building, including scenery. After retaining the closed lots with zero capacity, the census check passed. The transfer process was killed during the parallel run. The incremental save check measured 3.6 ms against half of 7.0 ms while other diagnostics were running. Its data comparison passed.

The transfer and incremental save checks both passed in isolation. The latter measured 3.6 ms against a full save of 8.8 ms. Across the original suite, focused reruns and the new economy test, all 164 scheduled checks have a passing result. These were separate runs. No thresholds were relaxed.

The first two-day hosted-metadata run with six simulated players passed the hard limits. Steady p99 was 23.5 ms. Three of 600 steady ticks exceeded 33 ms. The worst hourly window reached 308 ms, including 184 ms marked as snapshots with no recorded garbage collection overlap. Save capture peaked at 6.3 ms. The 33 ms performance goal remains open.

The repeat measured 13.8 ms steady p99, one steady tick over budget and an 83.6 ms hourly peak with 67.7 ms in snapshots. Both runs used local synthetic clients. They justify profiling snapshots alongside NPC work in priority 4. They cannot isolate a change in latency caused by this patch.
