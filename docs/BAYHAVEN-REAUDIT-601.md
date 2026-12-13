# Bayhaven traffic re-audit · Update #601

December 13, 2026 · Priority 5 · [Control build #600](https://github.com/TlKGames/gridlock/commit/518f0f58649b2625c33953287b86c06110de4887)

## Opposing traffic

The original report recorded vehicle positions and stop lengths, with no saved frame of the queue. I reconstructed it on seed 1337, street segment 804. The southbound sedan at (1124, 706) was aiming for (1120.86, 776.53) at junction 225. The northbound sedan at (1124, 711) was aiming for (1124.46, 684.30) at junction 191. The southbound car was in the opposing lane. The northbound car had the lower ID.

The old controller waited for one of the lead drivers to have a clear stretch behind it. Each follower could occupy that stretch indefinitely or drive into it while the leader was trying to turn. The new controller prefers the driver on the wrong side to move first when both have room. It holds a gap in the queue and can ask a stopped NPC behind either driver to reverse after checking the path. It rechecks for obstacles as the car backs up. Once the cars clear one another, the waiting driver can resume even if the mover missed its target point.

### Reconstructed queue results

The replay uses 30 ticks per second, deterministic AI, stationary starts and a follower on each side at the indicated center spacing. The timer ends when the lead cars have crossed by five metres. Times are seconds. The control ran with the new deadline and right-of-way assertions disabled.

| Follower spacing | #600 time to pass | #601 time to pass | #601 longest continuous stop |
|---|---:|---:|---:|
| No followers | 14.60 | 9.00 | 9.00 |
| 6 m | Still stopped at 70 | 11.00 | 11.00 |
| 7 m | Still stopped at 70 | 11.70 | 11.70 |
| 9 m | 11.13 | 9.13 | 9.13 |
| 12 m | 14.60 | 9.13 | 9.13 |

No vehicle boxes overlapped before collision resolution in the five branch replays. A separate six-second test placed pedestrians behind both followers. All four cars held position. Deeper queues and blocked streets can still require a longer wait. The controller asks only the immediate follower to reverse.

## Semi turns

The attached rig loses speed at hard steering lock when above its tightest sustainable cornering speed. The shared simulation applies the same handling to server and client prediction. The test speed is the approach speed. A driver should expect to slow during the turn.

| Approach | #600 full lock | #601 full lock | #601 separate clearance test |
|---|---:|---:|---:|
| 5 m/s | 6/6 | 6/6 | 6/6 |
| 8 m/s | 6/6 | 6/6 | 6/6 |
| 10 m/s | 6/6 | 6/6 | 6/6 |
| 12 m/s | 1/6 | 6/6 | 6/6 |
| 17 m/s | 0/6 | 0/6 expected | Outside test range |

The original full-lock test searches turn-in points one metre apart. The additional clearance check searches at half-metre intervals, using 90% steering for 5 and 8 m/s to avoid folding the trailer against its stop. It rejects cab impacts, trailer wall corrections and lost vehicle health. Each result counts junctions with at least one successful turn-in point. These are empty intersections. The test does not establish that every point on the trailer stays in its lane or that a turn is clear of moving traffic.

## Citywide check

The traffic script now accepts `--deterministic` for a repeatable AI work budget and random stream. It also tracks the longest continuous stop observed while the controller reported a head-on standoff, including time stopped immediately before that reason was assigned. This measure includes queued followers and can exceed the time spent in the maneuver itself.

I ran the updated script on both builds for 180 simulated seconds with four stationary observers on seed 1337. Different driving decisions can change later encounters. The population cap remained 140.

| Measure | #600 | #601 |
|---|---:|---:|
| Longest stop observed in a head-on standoff | 164.23 s | 32.73 s |
| Mean share stopped for over 12 seconds | 7% | 4% |
| Largest cluster of stopped vehicles | 5 | 4 |
| Large AI vehicle damage events | 1 | 0 |

The long-stop share includes legitimate waits at lights and crossings. Damage events count individual health drops over 15 points, so one collision may register several times. This is a single matched scenario. The reported queue now clears, but citywide waits remain possible. In particular, two sweepers met in traffic near (1476, 448) and the passing route had to clear pedestrians and nearby vehicles.

## Verification

TypeScript, the production build, core audits and all 15 focused checks passed on the final revision. The full suite and a human driving playtest were outside this run.

An initial change shortened the pause for all opposing vehicles. The NPC driving test caught the change in centerline behavior. The final controller waits three seconds when the right of way is ambiguous and starts planning after one second for a clear wrong-lane encounter. A separate experiment measuring progress only by distance to the passing point increased the longest stop to 60.90 seconds and was discarded.

### Reproduction

```sh
npm run typecheck
npm run build
npm run test:audit
node --import tsx scripts/traffic.ts 180 --deterministic
node scripts/test-all.mjs --jobs 4 head-on-queue semi npc-driving npc-tow tow-yards semi-recovery trailer-backing trailer-weight horse-trailers collision-chain snow-driving multiplayer-motion netcode npc-commute ped-crossings
```
