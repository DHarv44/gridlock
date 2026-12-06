# WIP: medics broken by street crowds (#449), Worker A

Branch `fixes/street-crowds-medics`, from origin/staging b43673c1. The street-crowds change shifted traffic and the random draws, which exposed three older bugs:
1. `CityMap.nearestSegment` (shared/world/city.ts) searched only streets within two hops of the nearest junction.
   - Beside an alley's mouth on a long street, it snapped to the street 44 m away, across a block.
   - The ambulance for spot 5 replanned from there and drove into the block.
   - It now searches every street meeting a junction up to two away.
2. `routeTo` (ai/driving.ts): the final direct approach needed a clear line all the way to the target.
   - For a victim behind a curbside hedge, the ambulance drove past at full speed and looped at the next junction.
   - Now anything beyond where it would stop (`stopAt`) doesn't count, except for tow trucks.
3. `sidewalkPoint` (systems/spawnPoints.ts) could put its point in a yard behind a hedge.
   - The medics victim lay there, and the crew couldn't reach them.
   - It now retries (up to 3 more) for a point with a clear line out to its street.

medics: all checks pass, 8 of 8 spots, slowest 84 s. Checks running: see T:\Dev\gridlock-logs\2026-12-06\medicsfix-tests.txt.
