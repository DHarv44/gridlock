# Bayhaven server performance audit

The room runs 30 ticks per second, so each tick has a 33.3 ms budget. The largest repeatable startup cost was finding parking destinations for residents. During play, NPC driving consumed the most time on average. A blocked flatbed could spend several ticks' worth of time searching for a single maneuver.

## Measurements

These headless runs used Node 24 on Linux, city seed 1337 and a new temporary save for each room. The baseline was commit `25ba55d` with phase timers added. Each before/after pair used the same observer locations, initial game clock, random seed and vehicle ID sequence. The simulation uses wall-clock limits for some searches, so traffic and tow assignments can diverge between runs. Each tick included production snapshot serialization and periodic saves to local disk.

| Workload | Ticks | Mean before → after | Worst before → after | Ticks over 33.3 ms before → after |
| --- | ---: | ---: | ---: | ---: |
| One observer at the hospital | 7,200 | 1.83 → 1.55 ms | 177.0 → 110.9 ms | 3 → 3 |
| Three stationary observers | 10,800 | 6.17 → 5.94 ms | 306.1 → 97.3 ms | 10 → 17 |

In the three-observer run, NPC AI averaged 3.10 ms per tick after the changes. Towing accounted for 91.0 ms of the worst tick. Population also produced a 71.0 ms phase. Snapshot construction averaged 0.44 ms. Persistence peaked at 18.8 ms and was the largest phase on one over-budget tick. The busiest baseline minute ended with 297 vehicles. The two runs had different traffic by the end.

A separate six-minute run put one of three observers aboard a feeder bus. It traveled 1.81 km, so the room had to load and unload neighborhoods along its route. The slowest tick took 99.0 ms, including 79.7 ms in population updates. Eleven of 10,800 ticks exceeded budget.

A separate trace at 2:00 p.m. game time isolated one recurring population spike. One resident update called household parking 526 times. Those calls took 50.3 ms within a 93.0 ms population update. This is a candidate for spreading off-screen car assignments across ticks at shift changes.

Two clients also joined a room through the production WebSocket server on loopback. Over a 15-second sample, both received 15.0 snapshots/s and the worker reported 30.0 ticks/s. The Wi-Fi path and the original Windows room were outside this test.

## Full in-game day

Three stationary observers kept the room active for 43,200 ticks. It reached 301 active vehicles at a minute boundary. Mean tick time was 9.96 ms, but the slowdown accumulated late in the session. In the final two minutes, over 5% of ticks missed the 33.3 ms budget. NPC AI was the largest phase on 585 of the 629 over-budget ticks across the day. The heap measured after garbage collection ranged from 50 to 65 MiB and finished at 63 MiB. One day of measurements cannot establish a long-term memory trend. Other checks shared the Linux host during parts of this run.

A separate CPU profile on a reopened late-session save narrowed the driving cost further. Parking departures accounted for 45.6% of the sampled time in NPC AI. A single coupe's departure search took up to 40.9 ms, already longer than a whole tick. Moving a car safely out of a tight space is the first traffic scenario to reproduce for the next pass.

## Changes checked

- Resident destination lookups reuse the list of legal curb positions for the generated city. Computing destinations for all 3,175 lots took 311 ms, down from 2,366 ms. All selected pullovers, fallback curbs and street IDs matched the baseline.
- Drivers checking a route into a parking space filter distant vehicles and reservations once per approach. Each sampled position still checks nearby obstacles. A conservative distance check also avoids full collision tests for separated vehicles. A seeded comparison of 60,000 pairs of boxes produced identical contacts, depths and normals.
- A stopped flatbed can spread its pickup search across ticks. A moving truck still plans from its current speed to preserve its turning arc. In the blocked-junction fixture, seven tow updates exceeded budget before and one did afterward. The worst tow update went from 86.2 to 69.7 ms. Both runs delivered the vehicle to the impound.
- The live performance monitor identifies the most expensive phase of the slowest over-budget tick in the last minute. This is elapsed time inside a phase, which can include garbage collection or operating-system scheduling.

## Repeating the audit

Use `npm run perf -- 4 quiet`, `npm run perf -- 6 busy` or `npm run perf -- 6 ride`. The last two use three observers. Output includes per-minute p95 and p99 tick duration, post-collection heap and the subsystem leading each minute's worst tick. The phase summary also counts which subsystem led each over-budget tick. The registered-vehicle count and on-disk save size help explain growth in rooms with persistent household vehicles.

For the next pass, prioritize repeated parking-departure searches under **NPC AI**, then the burst of household parking assignments under **Population**. On the host, **Esc → Graphics → Performance monitor** identifies which phase dominated a hitch. Repeated **Towing** spikes warrant profiling the moving flatbed alignment and road recovery searches. A shift-change fix should spread off-screen assignments while keeping player-visible pickups and on-duty emergency crews responsive.
