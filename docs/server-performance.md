# Bayhaven server performance audit

The room runs 30 ticks per second, so each tick has a 33.3 ms budget. The largest repeatable startup cost was finding parking destinations for residents. During play, NPC driving consumed the most time on average. A blocked flatbed could spend several ticks' worth of time searching for a single maneuver.

Status (2026-12-06): this is a record of a finished audit. The fixes it describes (sliced and capped
searches for parking, towing, walkers and population work) are merged; "previous" and "updated"
branch columns and the commit hashes refer to the audit's own runs, not to open branches. Numbers are
from the audit's date. To measure again, use "Repeating the audit" at the end (`npm run perf`,
`scripts/performance.ts`). The save-size overrun is tracked separately (docs/SPRINT.md queue 43).

## Measurements

These headless runs used Node 24 on Linux, city seed 1337 and a new temporary save for each room. The baseline was commit `25ba55d` with phase timers added. Each before/after pair used the same observer locations, initial game clock, random seed and vehicle ID sequence. The simulation uses wall-clock limits for some searches, so traffic and tow assignments can diverge between runs. Each tick included production snapshot serialization and periodic saves to local disk.

| Workload | Ticks | Mean before → after | Worst before → after | Ticks over 33.3 ms before → after |
| --- | ---: | ---: | ---: | ---: |
| One observer at the hospital | 7,200 | 1.83 → 1.55 ms | 177.0 → 110.9 ms | 3 → 3 |
| Three stationary observers | 10,800 | 6.17 → 5.94 ms | 306.1 → 97.3 ms | 10 → 17 |

In the three-observer run, NPC AI averaged 3.10 ms per tick after the changes. Towing accounted for 91.0 ms of the worst tick. Population also produced a 71.0 ms phase. Snapshot construction averaged 0.44 ms. Persistence peaked at 18.8 ms and was the largest phase on one over-budget tick. The busiest baseline minute ended with 297 vehicles. The two runs had different traffic by the end.

A separate six-minute run put one of three observers aboard a feeder bus. It traveled 1.81 km, so the room had to load and unload neighborhoods along its route. The slowest tick took 99.0 ms, including 79.7 ms in population updates. Eleven of 10,800 ticks exceeded budget.

A separate trace at 2:00 p.m. game time isolated one recurring population spike. One resident update called household parking 526 times. Those calls took 50.3 ms within a 93.0 ms population update. This identified the shift-change workload measured in the parking follow-up below.

Two clients also joined a room through the production WebSocket server on loopback. Over a 15-second sample, both received 15.0 snapshots/s and the worker reported 30.0 ticks/s. The Wi-Fi path and the original Windows room were outside this test.

## Full in-game day

Three stationary observers kept the room active for 43,200 ticks. It reached 301 active vehicles at a minute boundary. Mean tick time was 9.96 ms, but the slowdown accumulated late in the session. In the final two minutes, over 5% of ticks missed the 33.3 ms budget. NPC AI was the largest phase on 585 of the 629 over-budget ticks across the day. The heap measured after garbage collection ranged from 50 to 65 MiB and finished at 63 MiB. One day of measurements cannot establish a long-term memory trend. Other checks shared the Linux host during parts of this run.

A separate CPU profile on a reopened late-session save narrowed the driving cost further. Parking departures accounted for 45.6% of the sampled time in NPC AI. A single coupe's departure search took up to 40.9 ms, already longer than a whole tick. The parking follow-up below tests departures from crowded lots and curbs.

## Changes checked

- Resident destination lookups reuse the list of legal curb positions for the generated city. Computing destinations for all 3,175 lots took 311 ms, down from 2,366 ms. All selected pullovers, fallback curbs and street IDs matched the baseline.
- Drivers checking a route into a parking space filter distant vehicles and reservations once per approach. Each sampled position still checks nearby obstacles. A conservative distance check also avoids full collision tests for separated vehicles. A seeded comparison of 60,000 pairs of boxes produced identical contacts, depths and normals.
- A stopped flatbed can spread its pickup search across ticks. A moving truck still plans from its current speed to preserve its turning arc. In the blocked-junction fixture, seven tow updates exceeded budget before and one did afterward. The worst tow update went from 86.2 to 69.7 ms. Both runs delivered the vehicle to the impound.
- The live performance monitor identifies the most expensive phase of the slowest over-budget tick in the last minute. This is elapsed time inside a phase, which can include garbage collection or operating-system scheduling.

## Parking and shift-change follow-up

Ordinary NPC departures now retain their search between ticks. Each slice targets 2 ms and finishes the current expansion before yielding. The driver checks the next move against current traffic before accelerating. The household update walks the census over successive room ticks, with a 1.5 ms target per slice. It checks the current shift, driver, vehicle and player visibility when each resident's turn arrives. Impound pickups and service staffing keep their existing schedules.

The comparison used the audited revision `acc08cc`, the same three observer positions and seeded inputs in both versions. The late-session test reopened the same Bayhaven save. Both versions had roughly 300 active vehicles there. The fresh-room test ran across the 2 p.m. shift change.

| Workload | Mean tick before → after | Ticks over 33.3 ms before → after | Most household parking calls in one tick before → after |
| --- | ---: | ---: | ---: |
| Reopened late-session save, 5,400 ticks | 13.57 → 9.45 ms | 225 → 16 | 514 → 12 |
| Fresh room, 10,800 ticks | 4.50 → 5.13 ms | 11 → 12 | 536 → 11 |

In the fresh room, the largest amount of time spent inside household parking calls in any one tick fell from 51.7 to 1.4 ms. Across the run, the updated room made 1,195 parking calls, compared with 1,035 before. The last minute ended with 296 active vehicles in the updated room and 244 before. Wall-clock search budgets allow traffic patterns to diverge between runs.

A fresh full-day run completed 43,200 ticks. Compared with the original full-day audit, ticks over 33.3 ms fell from 629 to 111 and mean tick time fell from 9.96 to 5.98 ms. In the final two minutes, 15 ticks missed budget, compared with 215 previously. The room ended with 226 active vehicles versus 300 in the earlier run. Both runs shared the host with other checks for part of the day. The updated room still recorded a 147.6 ms tick, including 132.5 ms in NPC AI.

In the parking and shift-change follow-up, the largest hitch took 185.0 ms, including 168.2 ms in population updates. Towing accounted for 121.6 ms of another tick. An earlier development run of the same workload missed budget on 7 ticks and peaked at 137.6 ms, with towing responsible for 130.0 ms.

## Population and towing follow-up

A CPU trace on `8d12eb0` identified two different pauses in the reopened Bayhaven save. On the first tick, commute destination lookup accounted for about 66 ms of a 114 ms population update. Later, a moving flatbed spent about 108 ms testing pickup approaches in a 114 ms towing update.

Residents can now look up a doorway without choosing vehicle parking. Drivers try the nearest local bays first, with a citywide search when every local bay is unsuitable. The city map reuses nearby street and junction lists. Moving flatbeds try up to 90 search nodes per pickup approach. A stopped truck can search up to 440 across multiple ticks. Each search reuses predicted positions of surrounding traffic within the current tick and checks the next move against live obstacles.

Each run below reopened the same late-session save with the same three observers and simulated 5,400 ticks. All four runs finished with 300 or 301 active vehicles. The pairs ran sequentially on the same Linux host. The peaks are elapsed milliseconds. A phase can include garbage collection and host scheduling.

| Metric | First run before → after | Second run before → after |
| --- | ---: | ---: |
| Peak population update | 101.6 → 65.2 ms | 112.5 → 60.2 ms |
| Peak towing update | 131.0 → 20.9 ms | 67.9 → 26.1 ms |
| Slowest whole tick | 141.6 → 74.3 ms | 127.3 → 72.6 ms |
| Average whole tick | 9.47 → 8.40 ms | 8.45 → 8.32 ms |
| Ticks over 33.3 ms | 15 → 10 | 9 → 9 |

In the blocked-junction test, the same flatbed delivered the SUV and the worst tow update fell from 72.7 to 29.0 ms. Across three seeds in Bayhaven and Redrock, all 11,393 lot destinations matched the previous implementation, including fallback curbs and street IDs. All 65,651 sampled road, junction and segment queries also matched, including queries on elevated strips and outside the map.

A fresh full-day run gave a mixed result. Over 43,200 ticks the worst population update fell from 120.1 to 50.4 ms compared with the prior full-day run, but towing still produced a 108.5 ms update (previously 73.5 ms). The slowest whole tick fell from 147.6 to 130.6 ms. The average rose from 5.98 to 10.40 ms and 131 ticks missed budget, up from 111. End-of-day traffic differed, with 300 active vehicles this time and 226 previously. NPC AI led 77 of the 131 overruns. Both full-day runs shared the host with tests for part of the session.

Reopening one checkpoint from that busier day on both versions gave a second comparison with similar traffic. Over 1,800 ticks the worst population update fell from 118.2 to 51.2 ms, and mean tick time fell from 7.20 to 6.68 ms. Both versions missed budget four times and ended with 329 and 331 active vehicles respectively.

## NPC route planning

On `5decb54`, a CPU trace of the reopened busy save attributed about 65 ms of a 106.5 ms NPC update to pedestrian detours. During a fresh full-day run, the trace put about 52 ms of a 66.4 ms NPC update in the search for a clear turn at a blocked junction. Parking departures accounted for the largest share of NPC time across the four-minute saved-room trace.

Blocked walkers now take turns searching within a shared 1.5 ms allowance per room tick. Each expansion finishes before the clock is checked. Walkers recheck their next step against current obstacles. At a blocked junction, each driver tests one bend per update with up to three entry positions. While waiting to enter, the driver rechecks the last successful bend against the current signal, priority and traffic. Vehicle physics skips distant static shapes and ends collision resolution after a clear first pass.

In the diagonal SUV test, a sedan or courier van and a following driver crossed from each of the four compass directions. All eight encounters completed without contact. The combined driving AI work across the encounters fell from 569–572 ms to 193–198 ms in two runs of each version. The scenarios took 4,642 simulation ticks before and 4,748 after. That is about 0.44 seconds longer per encounter on average. Across 100,000 sampled vehicle poses per city in Bayhaven and Redrock, every collision result and final position matched the previous version, including 84,376 contacts.

Four further runs reopened the same busy checkpoint with three observers and ran for 3,600 ticks each. They ran one at a time without CPU profiling or the test suite, alternating which version ran first in each pair. Mean room tick time fell from 7.18 to 6.34 ms in the first pair and from 6.97 to 6.72 ms in the second. Over-budget ticks fell from 7 to 4 and from 8 to 7. All four runs ended with 316–320 active vehicles. Across three additional restarts per version, the worst NPC update in the first second fell from 30.5–32.7 ms to 20.0–22.0 ms.

Two fresh, profiled days ran for 43,200 ticks each, starting with the same city seed and observer locations. Tests shared the host during parts of both runs. By the end, the baseline had 215 people and 300 active vehicles, while the updated run had 235 people and 304 vehicles.

| Full-day metric | Before | After |
| --- | ---: | ---: |
| Mean room tick | 8.53 ms | 8.37 ms |
| Worst room tick | 115.2 ms | 147.2 ms |
| Ticks over 33.3 ms | 89 | 118 |
| Overruns led by NPC AI | 42 | 57 |
| Peak NPC AI update | 76.7 ms | 107.2 ms |

In the updated run, choosing curb parking accounted for about 30 ms of the 107 ms NPC update. Other slow ticks spent time checking head-on traffic and room in opposing lanes. Persistence led 24 overruns, up from 11. The full-day run still had longer and more frequent spikes.

## Curb parking

A fresh Bayhaven day on `b5683de` made 36,552 curb decisions, including 21,143 checks of the driving path into a space. A tick could contain as many as ten decisions. The longest timed path check took 22.9 ms for a pull-in that needed only two samples. The earlier CPU trace attributed about 30 ms to curb selection during one tick and about 1.4 seconds across the entire 43,200-tick day (0.033 ms per tick on average). The elapsed timings include runtime and host pauses.

The approach test now finds the vehicle bodies and reserved footprints that could intersect the whole pull-in. It constructs each of those footprints once per approach. When the area contains no possible obstacle, the driver can accept it immediately. Close calls still use the original clearance margins and one-meter sampling. Marked-bay indices and painted curb restrictions are cached by vehicle length. Occupancy, articulated trailer headings and reservations are read live.

We captured 443 approaches from the simulated day and a reopened busy room. Both versions accepted the same 377 and rejected the same 66. Each timed pass replayed all 443 approaches 36 times. Across six passes per version, the median time for those 15,948 checks fell from 286.4 to 224.9 ms (21%). A separate comparison of 30,000 placements per city in Bayhaven and Redrock also matched on every clearance result, including long pull-ins and moving another vehicle's reservation independently of its body.

In a separate 43,200-tick run, the old and new selectors evaluated the same live state on every call. The benchmark alternated which ran first and applied the updated selector's choice. All 59,841 decisions agreed, including 16,635 retained targets, 144 new choices and 43,062 decisions with no available target. Total elapsed time in the selector fell from 3.96 to 3.86 seconds. The median call fell from 66 to 63 microseconds and p99 from 232 to 227 microseconds. The maximum rose from 5.6 to 36.7 ms, exceeding the room’s 33.3 ms tick budget in the updated run.

Two pairs of ordinary three-observer runs used the same seed and fresh rooms, with 5,400 ticks per run. The first pair averaged 4.57 ms before and 4.30 ms after, with two and three ticks over budget respectively. The second pair averaged 3.88 ms on both versions, with two ticks over budget on each. Traffic diverged as the rooms ran. The curb improvement was measurable in isolation, while room-wide hitch counts showed no consistent reduction.

The initial capture also found a separate late-session towing problem. Towing led 97 over-budget ticks. Its peak in each of the final five simulated minutes exceeded 200 ms and the highest was 365 ms. The matched-choice run followed different traffic and peaked at 35.9 ms in towing.

## Long-session curb and wrecker stalls

The earlier 36.7 ms curb decision exceeded one 30 Hz tick. A separate 43,200-tick trace on `723c9bc` caught a taxi spending 27.4 ms choosing a curb late in the day. About 24 ms of CPU samples landed in the approach check. The garbage-collection observer recorded no overlap with that call. The same trace caught two heavy-wrecker updates of 50.5 and 53.1 ms. Replanning a road exit consumed about 47 ms in each.

Drivers now check the walls and trees near an entire pull-in once, reuse the tractor and trailer footprints along the path, and reacquire a marked space when a displacement puts their target beyond the 55 m approach radius. After an unsuccessful search, a nearly stationary driver schedules its next search five to seven ticks ahead. Moving 0.75 m, turning 0.08 radians or changing destinations triggers a fresh search. Drivers recheck a reserved approach against live traffic as they steer into the space. Room construction prepares the parking-coordinate and curb-restriction indexes ahead of the first driver.

A wrecker can suspend a road-exit search, hold the brakes and resume with current traffic on the next tick. The initial search shares a 4 ms allowance across possible lanes. Replanning and flatbed realignment use 2 ms slices. A slice finishes its current expansion before yielding. A loaded truck also has time to finish a moving turn that temporarily takes it farther from its exit. Drivers considering an opposing-lane pass now check whether the pass is feasible before projecting oncoming traffic. Vehicles far outside that lane can be discarded before computing their rotated footprint.

Both clearance implementations gave the same answer for all 443 recorded pull-ins and all 60,000 additional placements across Bayhaven and Redrock. When selecting a bay in 443 fixed traffic states built from those recordings, both selectors retained 182 targets, chose 191 new ones and found no target in 70. Opposing-lane decisions also agreed on 1,772 fixed traffic cases, including traffic approaching from outside the immediate neighborhood. In six alternating timed passes of 21,264 gap checks, median elapsed time fell from 329 to 131 ms.

In two reproductions per build, each with a flatbed boxed in during pickup and on its way back to standby, all four baseline encounters spent more than a tick in a single driving update (35.2–54.9 ms). The revised peaks were 4.1–8.5 ms and all four trucks realigned without touching the stopped cars. The extra planning frames cost 0.6–0.9 seconds of simulated time. For a loaded flatbed angled across a street, both waiting queues cleared and the load reached the yard. In the pedestrian variant, the flatbed needed three gear changes instead of five.

Blocked-junction checks also skip path segments whose entire swept cab stays outside both the obstacle and its trailer. Wheel-lift turns still advance the suspended load at every sample. In 32,000 generated junction encounters across the two cities, contact decisions agreed with the previous implementation in every case.

The following two profiled runs each covered 43,200 ticks with three observers and seeded vehicle IDs. Some verification work shared the host during both runs. Traffic evolved separately.

| Full-day measurement | Previous branch | Updated branch |
| --- | ---: | ---: |
| Curb selections | 40,559 | 22,290 |
| 99th-percentile curb selection | 0.206 ms | 0.153 ms |
| 99.9th-percentile curb selection | 0.598 ms | 0.906 ms |
| Worst curb selection | 27.4 ms | 18.9 ms |
| Worst towing update | 53.1 ms | 42.2 ms |
| Mean room tick | 6.82 ms | 5.13 ms |
| Worst room tick | 121.8 ms | 149.6 ms |
| Ticks over 33.3 ms | 49 | 65 |
| People / active vehicles at finish | 223 / 300 | 184 / 225 |

The five to seven tick retry applies only to misses. The slowest updated decision here took 18.9 ms while a taxi retained its bay, with no recorded garbage collection during the call. Another run of the final code, interrupted in its eighth simulated minute, had already seen a 17.8 ms selection.

Intermediate builds showed why the traffic mix matters. One profiled day ended with 147 vehicles and 40 over-budget ticks. Another ended with 300 vehicles and 81 misses, including a 220.6 ms tick with 211.9 ms in NPC AI. Sampled slow AI work included neighborhood traffic queries and blocked-junction planning. The original 36.7 ms event had no CPU trace.

Four further runs reopened the same busy checkpoint with three observers, using ordinary room ticks without CPU profiling. Each covered 3,600 ticks. They ran one at a time, with the updated version first in the second pair.

| Saved-room run | Mean tick | 99th percentile | Worst tick | Over 33.3 ms | Over 50 ms | Vehicles at finish |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pair 1, previous | 6.37 ms | 14.63 ms | 110.7 ms | 5 | 3 | 317 |
| Pair 1, updated | 6.31 ms | 14.78 ms | 68.6 ms | 4 | 2 | 317 |
| Pair 2, previous | 6.74 ms | 15.79 ms | 82.9 ms | 8 | 4 | 317 |
| Pair 2, updated | 6.43 ms | 15.52 ms | 68.0 ms | 4 | 2 | 318 |

In a separate 5,400-tick replay from the same save, both selectors evaluated the same live state on every attempted search. They agreed on all 331 choices, including 272 retained targets. The worst calls measured 0.71 ms before and 0.80 ms after. Across six warmed world constructions per build, median startup rose from 55 to 87 ms on this host with the parking indexes prepared up front.

## Blocked intersections and room streaming

A flatbed approaching a signalized four-way junction could wait on an occupied car anywhere in the crossing. The controller now supplies its intended turn and receiving lane to the same priority check used by civilian traffic. After a sustained physical obstruction it can take a checked side street to its original pickup. In the Bayhaven regression, a second driver queues behind the dispatched flatbed and two occupied sedans remain wedged at the junction.

| Traffic fixture | Previous branch | Updated pickup | Updated delivery |
| --- | --- | ---: | ---: |
| Angled cars clear of the truck's lane | Call expired at 304 s | 25 s | 46 s |
| Angled cars across the receiving lane | Call expired at 304 s | 71 s | 109 s |

Times are simulated seconds from staging the assigned truck upstream. The updated flatbed delivered the same VIN to its reserved bay. The following driver cleared the junction in both cases, without the truck or its follower touching one another or either blocker. A third regression holds both side streets and the intended exit closed for 42 seconds. The truck waits behind the line and finishes the call after the intended lane opens.

For ordinary traffic, a straight segment of a cab's swept path is one oriented rectangle. Articulated wheel-lift loads still track the axle around each bend. Drivers recheck an exhausted optional passing search after six to ten ticks while their normal crossing and signal checks continue. Twelve stopped approaches with every receiving lane blocked and 300 vehicles in the world took 0.161 ms per tick to check before and 0.017 ms after. The 99th percentile fell from 0.459 to 0.136 ms over 3,600 measured ticks following 300 warm-up ticks. The largest single measurement rose from 2.6 to 9.9 ms.

Reopening the busy checkpoint also exposed a burst of resident streaming. A first-tick sweep across roughly 2,900 building occupants took 42 ms. Across the population update, the server bound 164 residents to live pedestrians. When a room reopens with saved occupants or walkers, those two groups now resume in batches with a 1.5 ms target per group per tick. A resident already bound elsewhere or removed since the batch began is checked against live state before spawning. One resident's route calculation can run past the slice target. A separate cold trace caught 240 vehicle registrations becoming live in the first tick. Saved parking now restores up to 16 vehicles per tick, nearest to the current observers first, and skips clearance tests when the fleet is full and nothing can be unloaded. On two timed reopens of the same checkpoint, this reduced the first parked-vehicle update from 55.4 to 2.8 ms.

A curb approach now checks the union of overlapping cab and trailer positions along the straight part of a pull-in. The turning entry and the final bay orientation keep their individual checks. Both implementations agreed on 30,000 seeded placements in each city, including independent reservations, nearby vehicles and trailers. The 99th-percentile approach check fell from 0.044 to 0.036 ms in Bayhaven and from 0.083 to 0.066 ms in Redrock. These are fixed-work measurements of clearance alone.

| Room run | Mean tick | 99th percentile | Worst tick | Ticks over 33.3 ms | People / vehicles at finish |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full day, previous | 5.36 ms | 16.71 ms | 70.1 ms | 26 | 239 / 302 |
| Full day, updated | 5.93 ms | 17.54 ms | 147.7 ms | 47 | 215 / 300 |
| Save pair 1, previous | 7.00 ms | 17.17 ms | 85.5 ms | 6 | 260 / 316 |
| Save pair 1, updated | 7.18 ms | 18.21 ms | 54.2 ms | 5 | 259 / 312 |
| Save pair 2, previous | 6.90 ms | 18.13 ms | 73.1 ms | 6 | 260 / 317 |
| Save pair 2, updated | 7.17 ms | 16.23 ms | 87.4 ms | 9 | 260 / 313 |

Both builds used Node 24 on Linux, Bayhaven seed 1337, three stationary observers and seeded random values and VINs. The full day covered 43,200 ticks and recorded individual NPC decisions on both builds. The save replays timed whole ticks and phases without those probes. Each save replay ran 3,600 ticks from the same mid-day checkpoint. The updated build ran first in pair 1 and second in pair 2. Traffic and population evolve as drivers clear intersections and residents stream in, so final workloads differ.

The full-day runs timed each decision with a microsecond histogram. Counts include early returns.

| Decision | Build | Calls | 99th percentile | Worst | Calls over 33.3 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Curb selection | Previous | 32,190 | 0.146 ms | 4.77 ms | 0 |
| Curb selection | Updated | 23,570 | 0.175 ms | 2.38 ms | 0 |
| Junction pass planning | Previous | 2,041,486 | 0.136 ms | 8.74 ms | 0 |
| Junction pass planning | Updated | 2,107,285 | 0.095 ms | 5.29 ms | 0 |

An intermediate build also sliced occupant and walker updates during ordinary play. One unprofiled full day on that version recorded 39 late ticks and a 172.8 ms worst tick, including 158.4 ms in NPC AI. The final build limits the resident scheduling change to the saved batch on reopen.

On the final full day, NPC AI accounted for 108.5 ms of the slowest 147.7 ms tick. The timer around one pedestrian's update recorded 106.2 ms with its task set to `wander`. That timer includes perception, task execution and any runtime pause during the call. In the two saved-room pairs, deadline misses changed from 6 to 5 and from 6 to 9. The remaining room-wide stutters are visible in both sets of measurements.

## Pedestrian stalls during a full day

Bayhaven commuters now wait four to seven ticks between denied crossing checks, staggered by pedestrian ID. The decision to step into the road checks the current signal, vehicle positions, speeds and planned turns. Door routing looks up ground-floor rooms by cell. Walkers skip exact contact tests for distant vehicles, and a blocked walker yields between pairs of candidate edges while sharing the existing 1.5 ms detour budget.

The earlier 106.2 ms walker update did not recur during the two detailed traces. Before this change, the slowest walker took 12.4 ms. Two commuters spent about 11 ms each checking traffic during the same tick. On the updated build the slowest walker took 51.9 ms. The maximum crossing check went from 11.20 to 0.40 ms and the number of crossing checks during traced walker updates went from 147,408 to 16,435. Actors, traffic and the timing of a shared search budget vary across runs. The original spike predates the nested timings and garbage collection observer. The updated trace’s 51.9 ms outlier was inside the check for a vehicle covering a pavement waypoint. The CPU profiler had a single 52.4 ms sampling gap at that function and V8 reported zero overlapping garbage collection. That gap leaves the cause of the elapsed time unresolved. With detailed CPU and pedestrian probes active, whole-room deadline misses rose from 15 to 62 across the two full-day runs.

| Room run | Mean tick | 99th percentile | Worst tick | Ticks over 33.3 ms | People / vehicles at finish |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full day, previous | 4.87 ms | 15.55 ms | 108.4 ms | 49 | 217 / 300 |
| Full day, updated | 4.22 ms | 13.37 ms | 188.9 ms | 37 | 165 / 195 |
| Checkpoint 1, previous | 7.08 ms | 16.59 ms | 58.8 ms | 5 | 261 / 318 |
| Checkpoint 1, updated | 7.47 ms | 17.94 ms | 69.1 ms | 5 | 260 / 314 |
| Checkpoint 2, previous | 7.47 ms | 17.51 ms | 54.8 ms | 5 | 260 / 313 |
| Checkpoint 2, updated | 6.99 ms | 15.72 ms | 44.0 ms | 5 | 260 / 316 |

Whole-room timings used three stationary observers, Bayhaven seed 1337 and seeded VIN generation. The full-day runs covered 43,200 ticks each with pedestrian and CPU profiling disabled. Each checkpoint replay covered 3,600 ticks from the same mid-day save, with the build order reversed in pair two. These accelerated simulations discard the serialized snapshots before transport. The unprofiled day had fewer deadline misses and fewer active vehicles on the updated build. Its worst tick still took 188.9 ms, including 97.0 ms in snapshots. Each crowded-save pair recorded five late ticks on each build.

The fixed-work checks compared both implementations on identical input in Bayhaven and Redrock. In each city 60,000 path-clearance decisions and 30,000 crossing decisions agreed. Ground-floor room lookups also agreed across the sampled routes and on the edges of every walk-in room. The traffic regressions cover a new vehicle arriving during a commuter’s wait, a red signal, and finishing an already committed crossing after the light changes.

## What happened inside the slow ticks

In a 184.05 ms tick from the busy Bayhaven checkpoint, the yard tractor spent 88.18 ms in its local maneuver search. Movement and transit used 63.12 ms and NPC AI used 18.17 ms in the same tick. The room thread used 184.05 ms of CPU, with zero reported garbage collection overlap. The local planner checked its 2 ms target between search nodes. A single node could try several complete curves and reversing arcs before returning to that deadline.

The heavy wrecker and yard tractor now retain the partial candidate and check the deadline between simulated poses. They still check the truck and its load against current traffic before each actual movement step. A controlled straight-line yard tractor test charged one millisecond per vehicle clearance probe. The previous planner made 42 probes in its first update. The revised planner made the same 42 probes over 21 updates. Both completed the path, and the regression verifies that a newly arrived blocker stops the truck. A single collision check or runtime pause can still take a slice past its target.

| Workload | Planner | Ticks | Over 33.3 ms | Over 50 ms | Over 100 ms | Worst tick |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Three crowded-save replays, traced | Previous | 10,800 | 15 | 6 | 1 | 184.05 ms |
| Three crowded-save replays, traced | Updated | 10,800 | 13 | 3 | 0 | 56.66 ms |
| Two crowded-save replays, untraced | Previous | 7,200 | 11 | 6 | 0 | 89.5 ms |
| Two crowded-save replays, untraced | Updated | 7,200 | 14 | 4 | 0 | 83.6 ms |
| Fresh full day, traced | Previous | 43,200 | 25 | 9 | 3 | 134.26 ms |
| Fresh full day, traced | Updated | 43,200 | 26 | 6 | 1 | 144.40 ms |

Each checkpoint replay started from the same mid-day save and ran for 3,600 ticks. All runs used three observers, seed 1337 and seeded VINs. The full days evolved independently, finishing with 174 people and 200 vehicles before and 232 people and 300 vehicles after. The earlier experiments used coarser labels for movement, contacts and population. The top-level phase boundaries and the tractor search boundary are common to both builds.

Among late ticks in the checkpoint replays, the largest single tractor search interval fell from 88.18 to 2.03 ms. On the updated full day, population took 136.69 ms of the worst 144.40 ms tick. The worst snapshot phase was 40.39 ms. Comparing entity changes for one observer used 20.74 ms of that phase, while JSON encoding across all three observers used 0.58 ms. The earlier 97 ms snapshot phase predates these operation timers.

Ticks over 50 ms became less frequent in all three comparisons. The count over the 33.3 ms room budget still varied in both directions. In a separate 7,200-tick follow-up with population operations timed individually, the largest population phase among late ticks was 28.2 ms as the save loaded. Resident routines used 10.8 ms and streaming parked vehicles used 9.8 ms. The 136.69 ms population spike has yet to recur with these timers enabled.

## Population and snapshot comparisons

On the `7327d8f` baseline, a 50.15 ms population update included 33.38 ms resuming offscreen walkers. On a separate tick household parking took 49.87 ms. Neither interval overlapped a reported garbage collection. The earlier 136.69 ms population update was recorded before its individual operations were timed, so its cause remains open.

The occupant and walker sweeps now use the same 1.5 ms target during play and on reload. Each sweep resumes at the next resident and checks that the resident still belongs to the batch. A single resident's visit can exceed the target. Household parking remembers which bays are physically close enough to obstruct a curb space. It reads current occupancy for every decision and skips occupied or visible spaces before checking vehicle clearance.

Each observer keeps the numeric rows from the last snapshot and compares the fields directly. Leaving the observer's view expires the row. Returning to view and periodic full snapshots resend the complete row. Vehicle driver labels read the driver field directly, including when the wheel lift adds two fields to the end of the row.

In a fixed scene with three observers, 140 added vehicles and 110 added pedestrians, one car moved 0.25 m per update. Both builds sent 37,164 changed rows and 949,536 unchanged ids over 3,900 measured snapshots per run. The first 300 measured messages matched byte for byte. In two runs per build, total comparison time fell from 420–448 ms to 56–65 ms. In the same seeded city, moving 320 household vehicles among 12 destinations produced identical results for all 960 requests, including the 121 accepted moves, chosen bays and headings. Total parking-decision time fell from 36.2–39.4 ms to 16.5–19.0 ms. These timings isolate the two operations. They exclude JSON encoding and the rest of the room tick.

| Workload, previous → updated | Over 33.3 ms | Over 50 ms | Over 100 ms | Worst tick (ms) | Worst population (ms) | Mean snapshot (ms/tick) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Full day, traced | 28 → 35 | 8 → 22 | 1 → 2 | 329.7 → 209.7 | 50.2 → 28.1 | 0.505 → 0.350 |
| Full day, untraced | 36 → 32 | 11 → 13 | 1 → 0 | 132.5 → 77.6 | 44.6 → 43.6 | 0.501 → 0.338 |
| Crowded save, traced | 1 → 5 | 0 → 0 | 0 → 0 | 37.2 → 49.3 | 17.9 → 19.4 | 0.519 → 0.370 |
| Two replays of the crowded save, untraced | 11 → 14 | 1 → 4 | 0 → 0 | 52.2 → 56.9 | 20.9 → 43.0 | 0.537 → 0.367 |

Each full day ran 43,200 ticks and each checkpoint replay ran 3,600 ticks from the same save. Both builds used three observers, Bayhaven seed 1337, seeded VINs and Node 24 on Linux. Full days ran with the previous build first when tracing, then the updated build first without tracing. The untraced checkpoint replays alternated previous, updated, updated, previous. Wall-clock budgets affect when residents and traffic advance, so live room workloads can diverge even with the same seed.

The traced full days ended at 225 people and 301 vehicles before, and 207 people and 300 vehicles after. Without tracing, the final counts were 220 people and 300 vehicles before and 173 people and 217 vehicles after. The updated traced room's worst tick spent 118.04 ms in NPC AI and 83.13 ms routing the regular flatbed to its pickup. The largest updated snapshot phase included 30.26 ms collecting vehicles and riders for one observer. The isolated gains and lower average snapshot time have yet to produce consistently fewer room deadlines missed.

## Regular flatbed routing and NPC driving stalls

In a queued-driveway test, one flatbed update ran 19,042 physics collision checks when the receiving lane opened. The turn search could expand 440 steering nodes in a single update. The 83.13 ms flatbed interval from the preceding audit predates the individual routing timers, so its exact cause remains open.

The regular flatbed now retains the current turn search across ticks, including when choosing an alternative exit. It holds the brakes while planning and checks current traffic before it moves. It abandons a pending detour when its intended lane opens. The planner aims for 2 ms per slice and checks the time between simulated steering choices. Individual physics rollouts and runtime pauses can exceed the target.

A deterministic test charging 0.01 ms per physics check reduced the maximum checks in a single alternate-turn update from 5,991 to 234. The simulated time to complete that turn increased from 26.4 to 29.3 seconds. Another test clears the intended lane while a detour is being planned and follows the flatbed until it has driven into the reopened lane.

In two paired runs using the real clock, the slowest update planning the pickup-street turn fell from 41.6 and 44.0 ms to 8.6 and 5.8 ms. The peak physics checks per update fell from 19,042 in both baseline runs to 3,131 and 3,164. The truck cleared the intersection after 25.0 simulated seconds in all four runs. In separate service tests, both runs on the final build delivered the original vehicle to its reserved bay with a clear exit, a blocked exit requiring a side street, and all exits blocked for 42 seconds before reopening. The following civilian cleared the junction, and neither vehicle touched the wedged cars.

Replaying a generated Bayhaven room with active recovery calls exposed three traffic conditions.

- **A clear driveway.** Civilian AI runs before municipal services. The flatbed lost 1,133 consecutive requests for the shared search in a 60-second replay. It was assigned the call 22.2 seconds into the replay. A flatbed that misses a search now reserves the existing slot for the following tick. A regression verifies that civilian searches run on the ticks immediately before and after. The truck left the driveway and was on the road within 38 simulated seconds of dispatch in the replay.
- **A sideways sedan before a stop sign.** A stationary sedan held the truck 35.9 m behind the stop line. The sign controller kept braking for the sedan and prevented the passing controller from taking over. The truck can now work around an obstruction on approach while it still has braking room and continues to yield to a queue. In a reconstruction of the same street it cleared the sedan without contact, held at the line for 0.9 seconds and reached within 10 m of the pickup.
- **An occupied junction.** In a seven-minute replay of that room, the flatbed left the yard for a van, then yielded to a stationary heavy wrecker in the intersection. The van was still awaiting pickup at the end of the replay. The saved-room workload and the controlled delivery tests exercise different traffic conditions.

Whole-room runs use three observers, Bayhaven seed 1337 and seeded VINs. Each full day covers 43,200 ticks and each traced checkpoint replay covers 3,600. Both builds carry the same optional trace labels. The simulations can produce different traffic and calls despite starting with the same seed.

| Workload, baseline → final | Ticks per build | Over 33.3 ms | Over 50 ms | Over 100 ms | Worst tick (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full day, tracing off | 43,200 | 27 → 48 | 9 → 20 | 0 → 0 | 68.4 → 74.6 |
| Full day, tracing on | 43,200 | 54 → 57 | 18 → 32 | 1 → 8 | 137.6 → 212.2 |
| Crowded save, tracing on | 3,600 | 5 → 6 | 1 → 3 | 0 → 0 | 55.1 → 61.2 |

The two untraced days averaged 5.36 and 5.51 ms per tick, including 0.48 and 1.30 ms in towing. Their worst towing phase fell from 45.7 to 21.6 ms. Towing led six late ticks on the baseline and two on the final build. On the final build NPC AI led 14 late ticks, persistence led 11, population led nine and movement/transit led eight. They ended with 218 and 229 people respectively, both with 300 vehicles. The two traced days ended with 244 people and 300 vehicles on the baseline, and 173 people and 217 vehicles on the final build. Shorter turn-planning stalls did not produce fewer room deadlines missed in these pairs.

The slowest traced full-day tick on the final build took 212.2 ms, including 190.5 ms in NPC AI. Three drivers accounted for 52.7, 38.4 and 24.7 ms. All towing combined used 0.8 ms. The room thread used 193.8 ms of CPU and the trace recorded zero overlapping garbage collection. The updated crowded-save replay had a different slowest tick. Of its 61.2 ms, the regular flatbed spent 37.1 ms scanning active vehicles for a call.

A separate diagnostic run on the final build timed individual driving operations. In one 114.8 ms tick, NPC AI used 106.2 ms and towing used 3.4 ms. A muscle car spent 26.2 ms selecting a curb space and a station wagon spent 11.3 ms checking how to avoid an oncoming vehicle in that same tick. The trace reported zero overlapping garbage collection. These were part of longer driving decisions. The original 118.0 ms of NPC AI was recorded without individual driver timers.

A further 43,200-tick run with those individual driving timers had 44 late ticks and a 68.75 ms maximum. Population used 55.77 ms of that tick. Separate ticks caught a taxi spending 12.24 ms planning a junction pass, a pickup spending 20.66 ms leaving parking, and a taxi spending 19.28 ms getting around an obstruction. The regular flatbed also spent 35.04 ms aligning with a pickup after arrival. These measurements give distinct targets for investigating the remaining stalls.

## Wrecker junction and full-day driver follow-up

The flatbed was obeying the stop line. The heavy wrecker was already diagonally across the junction, close enough to its own pickup to use its local approach controller. Once an assigned flatbed has stopped for it, the unloaded heavy wrecker can take a clear receiving lane and give the flatbed time to cross. The planner checks traffic and pedestrians as the truck moves. Both jobs retain their reservations. The regular flatbed can also take a checked side street with a vehicle on its deck. A truck planning its route upstream accounts for junctions held by a sustained head-on standoff.

In the Bayhaven junction regression both trucks leave with real assignments before being placed in the reported positions. On `65c8629` the isolated regression remained blocked at its 40-second check. An early seeded reload reused saved VINs and assigned the heavy unit a spurious ambulance call. The regression gives each vehicle its own registration. In the updated regression the flatbed cleared the junction in 8.3 simulated seconds, picked up the van in 62.5 seconds and delivered it in 204.6 seconds from staging. The test checks the two truck bodies before collision resolution. A separate replay started from the crowded room without staging any vehicles and allocated new VINs outside the saved sequence. On the final build, the flatbed picked up the original household van in 165.1 simulated seconds from reload and put it in reserved bay 1617 at 324.7 seconds. A separate run also completed delivery after encountering the heavy wrecker while loaded.

The spatial grid skips empty columns while preserving vehicle visitation order. A curb decision collects live obstructions and claims once across its candidate bays. The local maneuver search uses a priority queue and retains its previous tie order. A civilian at rest entering or leaving parking can hold the brake and resume on a later tick when AI work exceeds 5 ms. Moving drivers and service crews keep their usual update cadence. The room trace now labels curb selection and oncoming checks by driver.

| Fixed workload | Baseline | Updated |
| --- | ---: | ---: |
| Mean time for 300 oncoming decisions | 1.167 ms | 0.375 ms |
| 99th percentile for 300 oncoming decisions | 3.487 ms | 0.870 ms |
| Mean time per curb decision | 0.0235 ms | 0.0198 ms |
| 99th percentile per curb decision | 0.1040 ms | 0.0804 ms |

The 81,000 oncoming decisions included 4,161 evasions. Every decision and control value agreed. The curb test compared 30,000 decisions with 300 vehicles, including remote claims and articulated traffic. All 8,855 successful choices and 21,145 misses agreed. Its single largest measurement went from 1.52 to 4.94 ms. Another 7,200 spatial queries verified ordering across boundaries and after grid rebuilds.

An initial full-day trace found a van spending 144.1 ms choosing a passing curve at a junction. The optional search previously tried up to three entry positions for one bend in a tick. It now checks a 0.75 ms target between entry positions and small groups of pavement samples. It resumes checks for matching waypoints, tests the current approach from the vehicle, and rechecks traffic and right of way before committing. A van passing a stationary bus used at most 44 pavement probes in an update, down from 184 in a test charging 0.03 ms per probe. The van still rejected its approved curve when new opposing traffic arrived.

Each full day used 43,200 ticks and three observers. The shorter replay used 3,600 ticks from the crowded save. The builds ran sequentially within each comparison. The untraced full-day pair used one CPU core. The separately instrumented full-day pair also timed individual driving operations and overlapped the untraced benchmark on this host. Time-limited path searches allow the traffic in repeated rooms to diverge.

| Workload, before → final | Mean tick (ms) | Over 33.3 ms | Over 50 ms | Over 100 ms | Worst tick (ms) | Worst NPC AI (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Full day | 8.05 → 7.68 | 183 → 165 | 77 → 61 | 10 → 15 | 177.7 → 188.6 | 109.8 → 178.3 |
| Full day with driver timers | 6.99 → 6.34 | 115 → 76 | 54 → 31 | 10 → 6 | 179.6 → 195.2 | 133.0 → 173.7 |
| Crowded save with room trace | 6.62 → 6.14 | 7 → 6 | 2 → 2 | 1 → 0 | 115.2 → 67.2 | 43.9 → 56.0 |

The largest individual curb decision in the traced pair went from 24.8 ms to 3.3 ms and the largest oncoming check went from 13.6 ms to 21.5 ms. The largest junction-pass search went from 144.1 ms to 22.1 ms after the pavement change. The full-day trace ended with 217 people and 300 vehicles before and 195 people and 291 vehicles after. The slowest updated tick took 195.2 ms, including 162.7 ms in Towing and 29.1 ms in Contacts and trailers. It had 0.0 ms of recorded garbage collection overlap. The heavy wrecker spent 162.2 ms in its loaded haul operation. That interval preceded the signal and junction checks. The shipping trace adds markers for loaded-junction exit checks, locating the yard approach and starting the loaded road route.

## Loaded wrecker and head-on traffic

The previous 162.2 ms haul interval ended when the wrecker began checking signals. It included the loaded-junction check, locating the yard and entering the road controller. In a replay with both yards working, the bus spent 1,468 updates in the haul phase on each build. The approach to the reserved bay now stays with the job. The controller checks the truck’s current street when it gets close enough to enter the yard, including the neighboring-street approach used by a trailer.

| Bus haul to reserved bay 1148 | Before | Updated |
| --- | ---: | ---: |
| Street lookups to locate the yard approach | 2,936 | 2 |
| Yard approach time, 99th percentile | 0.0133 ms | 0.0015 ms |
| Delivery time from start of both calls | 165.7 s | 165.8 s |

A second problem appeared in the crowded Bayhaven save. A minivan, hatchback and SUV left space for the wheel lift to reach the front of a box truck at an angle between two of the driver’s usual approaches. The driver now checks intermediate angles when all the usual approaches are blocked. If no opening is clear, the driver waits half a second before checking again. After a tight curb pickup, the local planner checks the cab and trailing load as they merge into the travel lane before the stop line. The pickup regression also puts a pedestrian in the only opening, checks that the operator waits, and checks both bodies against the neighboring vehicles on the way to the bay.

In the reconstructed curb scene the previous build spent all 350 simulated seconds in the approach phase. With all eight surrounding vehicles in place, the updated wrecker hooked the box truck at 12.2 s and stored it at 114.0 s without touching a neighbor.

Two intermediate replays of the actual save showed a loaded rig waiting far upstream of a stop sign. An occupied compact held the first queue. On the other run a stationary obstruction controlled the truck’s braking nearly 39 m before the line, preventing its loaded escape planner from running. Dispatch now shows the vehicle holding an upstream queue. The loaded rig can check a path around a stationary obstruction when its full length plus 3 m fits before the line. The planner checks both bodies and the driver continues to yield to occupied queues. In the signed-street regression, the old truck waited the full 70 s. The updated rig passed the parked compact in 11.6 s without contact and waited behind an occupied compact.

In a seven-minute replay from the original crowded save, the heavy wrecker delivered the original box truck to reserved bay 1143 after 259.3 s. The flatbed picked up the original household van at 187.2 s and delivered it to reserved bay 1617 after 347.8 s. The slowest of 2,461 recorded loaded-haul updates took 2.2 ms. With profiling off, a second replay delivered the van to the same bay at 324.9 s. The heavy wrecker hooked the box truck but was still waiting for space behind an occupied station wagon at seven minutes. The separate staged two-wrecker junction regression also delivered its assigned van.

An eight-minute diagnostic on the previous build recorded 120 head-on recovery searches longer than 1 ms. The largest took 18.0 ms. Another 49 searches over 1 ms came from parking-lot entries, with an 8.5 ms maximum. Both now use the resumable 2 ms search that checks current traffic before executing each move. In a controlled head-on test charging 0.01 ms per collision probe, one driver's peak fell from 1,166 to 208 probes with a clear retreat, and from 1,355 to 208 with a car behind the first driver. Both drivers passed without contact in all four runs.

Each build ran a full day of 43,200 ticks with the same seed, initial observers and deterministic vehicle ID sequence, pinned to the same CPU core. The four runs were sequential. Time-sliced decisions can change the traffic that develops during the day.

| Before → updated | Mean tick (ms) | Over 33.3 ms | Over 50 ms | Over 100 ms | Worst tick (ms) | Worst NPC AI (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Full day | 5.30 → 5.69 | 110 → 97 | 54 → 47 | 17 → 11 | 217.4 → 205.3 | 162.5 → 137.7 |
| Full day with driver timers | 7.42 → 4.35 | 63 → 21 | 31 → 10 | 1 → 2 | 105.5 → 138.8 | 71.0 → 123.9 |

The untraced run missed 13 fewer deadlines and had six fewer ticks over 100 ms. Its mean tick rose by 0.39 ms. Contacts and trailers took 106.4 ms of its worst 205.3 ms tick. NPC AI still led 41 of its 97 late ticks. In the second half of the day, misses fell from 29 to 20 while the worst tick rose from 79.5 to 99.9 ms. The runs ended with 214 people and 301 vehicles before and 166 people and 271 vehicles after.

With driver timers, the largest curb decision captured on a late tick fell from 20.4 to 1.0 ms. The largest oncoming check went from 16.1 to 15.0 ms. The most expensive updated tick came four seconds into the run. NPC AI used 123.9 of its 138.8 ms, including 50.9 ms for a driver following its road route. The other tick above 100 ms spent 86.1 ms in persistence. In the second half of this pair, misses fell from 30 to five and the worst tick from 105.5 to 63.9 ms. The earlier 162.2 ms loaded haul did not recur in the controlled bus run or the instrumented save replay. The yard lookup timings alone cannot explain that historical spike.

The controlled tow and traffic checks run with `node --import tsx scripts/heavy-tow.ts`, `node --import tsx scripts/tow-yards.ts` and `node --import tsx scripts/npc-driving.ts`.

## Driver route decisions and the Bayhaven station wagon

On `8c66705`, the loaded heavy wrecker stopped behind a station wagon halfway out of curb space 10251. The driver still had the curb departure assigned. The wrecker's road escape aimed a short distance ahead of the cab, leaving the box truck alongside the obstruction. The new approach aims down the same travel lane, far enough for the entire load to clear the wagon. It requires a stationary, angled departure, room before the stop line and a gap in opposing traffic. The local planner checks the moving cab and trailing load against live obstacles. At the pickup itself, a driver who exhausts the usual approaches now tries the intermediate angles even when the original staging poses are clear but cannot be reached. If traffic blocks every two-meter run-up at the curb, the driver can try a one-meter final reverse under the same axle alignment, pavement and vehicle-clearance checks.

In the reconstructed queue, the old rig waited throughout the 60-second test. The updated rig yielded to an approaching sedan, then cleared the wagon with the rear of the box truck at 26.2 s. The test checks both bodies against the parked vehicles before collision resolution. A separate reconstruction placed the stopped taxi alongside the pickup. The old truck found no staging pose in 120 s. The updated operator hooked the box truck in 2.1 s without touching its neighbors.

Each replay started from a fresh copy of the original Bayhaven room, joined the same three observers and ran for 420 seconds. The check followed the original household van and box truck by VIN and verified the impound slot against each vehicle’s reservation.

| Saved room | Flatbed delivered van to bay 1617 | Heavy wrecker delivered box truck to bay 1143 |
| --- | ---: | ---: |
| Before | 318.0 s | Still hauling at 420 s |
| Updated, first run | 348.1 s | 348.8 s |
| Updated, second run | 328.9 s | 264.2 s |
| Updated, third run | 323.5 s | 260.3 s |

The old “Follow drive route” timer included junction decisions, lane clearance and choosing a detour. A four-minute diagnostic on the old behavior measured up to 24.1 ms in junction priority, 17.2 ms in lane clearance and 18.4 ms in the interval covering obstruction response and steering. A driver negotiating a detour with a second driver could search an entire set of paths before yielding. That search now resumes across ticks. The second driver only grants priority once a path is available and its first movement has passed a fresh collision check. At 0.01 ms of test time per collision probe, the maximum in one planning update fell from 4,031 to 207. Both drivers cleared without contact.

A driver now computes its upcoming road segments once per clearance decision. Junction exit checks use the shared overlap test for rotated vehicle bodies and trailers. A comparison across 600 seeded scenes returned the same blocker, speed cap, traffic classifications and exit decisions for all 2,400 paired checks. Across three repetitions, the median 95th-percentile time for 150 lane-clearance calls fell from 0.328 to 0.263 ms. For 150 junction exit checks it fell from 0.622 to 0.318 ms. The 99th percentiles rose from 0.614 to 2.601 ms for lane clearance and from 0.744 to 1.036 ms for junction exits. These wall-clock batches still include occasional stalls.

The full-day comparisons used three observers, seed 1337, a repeatable sequence of new VINs, and 43,200 ticks per build. Each before-and-after pair used the same CPU core. The second untraced pair ran back to back after the dispatch replays and other full-day benchmarks finished. Each timing-bounded planner can change the traffic that develops over the day. The updated diagnostic trace also splits the former route-following interval into smaller operations.

| Full day, before → updated | Mean tick (ms) | Over 33.3 ms | Over 50 ms | Over 100 ms | Worst tick (ms) | Worst NPC AI (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Untraced, first pair | 6.03 → 5.38 | 41 → 47 | 11 → 6 | 0 → 0 | 92.4 → 70.8 | 89.2 → 54.9 |
| Untraced, second pair | 5.61 → 6.29 | 39 → 50 | 7 → 15 | 0 → 1 | 74.5 → 108.2 | 62.5 → 48.4 |
| With driver tracing | 8.04 → 5.51 | 81 → 34 | 31 → 6 | 5 → 0 | 165.5 → 56.2 | 116.6 → 39.9 |

Both untraced comparisons missed more deadlines on the updated branch. Across the two pairs, ticks over 33.3 ms rose from 80 to 97 across 86,400 ticks per build. Peak NPC AI time fell in both. In the second run, the worst whole tick rose to 108.2 ms, with NPC AI accounting for 41.4 ms of that tick. The first run ended with 212 people and 300 vehicles on the updated branch. Traffic populations vary between runs.

With detailed tracing, the worst updated tick took 56.2 ms, including 49.5 ms in persistence. The largest updated intervals on over-budget ticks included 16.5 ms tracking the lane and signals, 16.4 ms checking lane clearance and 16.4 ms planning junction passage. One wandering pedestrian used 30.9 ms. The earlier 50.9 ms route-following interval cannot be assigned retrospectively to any one operation. Full-day stutters remain despite the reduction in worst NPC AI time.

## Full-day phase accounting and vehicle contacts

The previous operation trace attributed 98 ms of late-tick time to entity collisions, the largest accumulated individual operation in that run. The updated vehicle overlap test checks the same four axes in the same order without allocating an array of axes for every pair. Vehicle–pedestrian checks reuse the vehicle heading, reject distant pedestrians, and query the water surface only when the footprints actually overlap.

Across 25,000 seeded box pairs, the old and new implementations returned identical collision normals, depths and misses. Four alternating batches of 375,000 checks per build took a median of 54.7 ms of room-thread CPU before and 40.0 ms after. A separate parking-clearance experiment gave mixed timings across 351 positions from the saved room and was dropped.

The full-day comparison used seed 1337, repeatable VINs, three observers and 43,200 ticks per run. Each pair used the same CPU core and the same phase instrumentation. The detailed driver trace was disabled. Other tests ran on separate cores on the same host. Time-limited searches can change traffic between runs.

| Full day | Mean tick (ms) | Over 33.3 ms | Over 50 ms | Over 100 ms | Worst tick (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pair 1, before | 5.02 | 83 | 36 | 3 | 151.5 |
| Pair 1, updated | 6.66 | 122 | 38 | 9 | 157.3 |
| Pair 2, before | 5.86 | 104 | 43 | 8 | 171.4 |
| Pair 2, updated | 5.27 | 48 | 19 | 0 | 92.7 |

The updated branch missed 170 deadlines across 86,400 ticks, compared with 187 before. The pairs moved in opposite directions. NPC AI led 70 of the 170 updated misses, including 154.1 ms of a 157.3 ms tick. In the other updated day, the worst tick took 92.7 ms, including 56.2 ms in population and 27.5 ms in movement and transit. An additional baseline day recorded 53 misses and a 128.7 ms worst tick.

Fourteen updated misses occurred on autosaves. JSON encoding led all fourteen and peaked at 48.8 ms. The largest save capture and write intervals across the two updated days were 5.4 and 16.0 ms respectively. The saved Bayhaven fixture also passed a checkpoint write and reload comparison.

A separate four-minute run with individual operation timers caught a 33.7 ms tick that used 4.0 ms of room-thread CPU and an 80.3 ms tick that used 72.6 ms. Neither had recorded garbage collection overlap. In the first tick the siren and obstruction check covered 28.1 ms of wall time. Eight of 18 late ticks had a wall-time to thread-CPU gap exceeding 15 ms. A phase duration alone cannot identify what kept the thread off CPU.

Three seven-minute replays of the same crowded save on each build tracked the original household van to bay 1617 and box truck to bay 1143. Both arrived in all three baseline runs. The updated flatbed delivered the van in 314.0, 315.2 and 344.7 seconds. The heavy wrecker delivered in 262.2 and 260.3 seconds in the latter two runs. In the first, it stopped during pickup staging and had gone 268 seconds without moving a meter when the replay ended. The van had already reached its bay. A separate two-call semi-recovery suite assertion failed once, then passed twice in isolation and in a repeat of the full suite.

## Repeating the audit

Run the regular flatbed service and turn regressions with `node --import tsx scripts/npc-tow.ts`.

Use `npm run perf -- 4 quiet`, `npm run perf -- 6 busy` or `npm run perf -- 6 ride`. The last two use three observers. Output includes per-minute p95 and p99 tick duration, post-collection heap and the subsystem leading each minute's worst tick. The phase summary also counts which subsystem led each over-budget tick. The registered-vehicle count and on-disk save size help explain growth in rooms with persistent household vehicles.

To replay a saved room, run `npm run perf -- 2 busy "path/to/room-TFNK.json"`. The benchmark copies the checkpoint to a temporary directory, loads its universe and seed, and uses the same observer positions as a fresh benchmark. Supply a save from the current save version.

The normal benchmark emits one `LATE` JSON line for each tick over 33.3 ms. It records the tick number, elapsed milliseconds, and time in each room phase. On autosave ticks, `Save capture` covers resident, vehicle and player checkpoint collection, `Save encoding` covers JSON serialization, and `Save write` covers the temporary file and rename. `Persistence` covers the remaining work, including browser progress messages. `Tail` measures the time from the last phase marker until the tick returns.

To collect the same phase breakdown while hosting on Windows, run the following in the PowerShell window used to start the host, then start Gridlock as usual. Room workers include their room code in each `LATE` line and print the records after the simulation ticks. The setting lasts for that terminal session.

```powershell
$env:GRIDLOCK_LOG_LATE_TICKS = '1'
```

For timings of individual NPC decisions and other operations, add `--trace-stalls`. This PowerShell command traces a saved room on Windows and keeps the complete output.

```powershell
npm.cmd run perf -- 2 busy "path/to/room-TFNK.json" --trace-stalls > gridlock-stalls.log
```

Each line beginning with `STALL ` contains one JSON object, including the entity counts and every room phase in execution order. Towing operations identify the unit and distinguish graph search, junction clearance, pickup-street turns, passing and steering. NPC AI operations identify the pedestrian and distinguish perception, the current task, bus duty and freight collection. Snapshot operations identify the observer and separate entity collection, change comparison, player state, JSON encoding and transport. The benchmark discards packets at transport. Movement, contacts and population also identify the operation in progress. `Other` accounts for the part of a phase before its first operation marker. `After final phase` closes the interval between the last phase marker and returning from the tick.

Wall time, room-thread CPU time (when available), and garbage collection overlap are in milliseconds. Each operation is part of its enclosing phase. Garbage collection overlaps those intervals, so adding it again would double-count it. Individual CPU readings can be coarse on short operations. The final tables count all deadlines missed, ticks over 50 and 100 ms, and list the ten slowest late ticks. The slowest on-foot pedestrian starting in `wander` is also identified. Operation timers run only with tracing enabled.

On the host, **Esc → Graphics → Performance monitor** identifies the phase that dominated the slowest recent tick.
