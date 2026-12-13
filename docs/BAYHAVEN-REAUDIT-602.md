# Bayhaven Swiftbox re-audit · Update #602

December 13, 2026 · Priority 6 · [Control build #601](https://github.com/TlKGames/gridlock/commit/955212ba8c1e82ac6568adf3bebb2b12d1335b33)

**Passed** · All 71 businesses and 60 of 60 sampled homes completed. TypeScript, the production build, npm run test:audit, the story script and six selected regression checks (deliveries, speedway, ranch-business, livestock, story-checkpoints and coop) passed. This re-audit covers Swiftbox and related systems.

## What changed

The original delivery check on #601 completed 0 of 71 business stops and 33 of 60 sampled homes in this run. It followed the destination while the pickup hint pointed to the van, then stopped at the outside marker. Those counts measure the old test's behavior. They cannot establish how many deliveries players could finish.

The ranch marker was at the tack room while the indoor route check started at the horse aisle. Both now use the tack-room door. The drive objective names the gate and the van stop follows the driveway. Horses still use the aisle. At Saltmarsh, the old street lookup selected a point 303 m from the office. The new stop uses the circuit's pit road and the drive objective says where to park.

| Delivery site | Straight-line distance from stop to entrance | Result |
| --- | ---: | --- |
| Silver Spur Ranch | 36.9 m | Delivered |
| Cottonwood Creek Ranch | 36.5 m | Delivered |
| Saltmarsh Motor Speedway | 9.1 m | Delivered |

## Test scope

The check starts a Swiftbox shift on Bayhaven seed 1337. It stages the van and driver at each stop. From there the courier uses normal exit and movement inputs, follows the cargo hint, walks through the marked entrance and approaches the counter. Each stop must register pickup, release the box and advance the route within 40 simulated seconds. Game interaction distances are unchanged.

An intermediate run stalled outside Hale & Moreno in Lantern Square. The walker alternated between two positions near the van when another vehicle was parked nearby. Its path search now centers the grid on the courier and accounts for a pedestrian's circular clearance around vehicle corners.

## How to repeat

- Run `node scripts/test-all.mjs deliveries` for the three large sites. This check is now in the automated test manifest.
- Run `node --import tsx scripts/deliveries.ts` for all business stops and 60 homes sampled from 707 eligible addresses.
- For a manual playtest, drive to each site from the public road, check the parking directions and marker visibility, then carry the box to the counter. The automated test covers the parked van through handoff. It skips driving between stops and does not render the HUD.
