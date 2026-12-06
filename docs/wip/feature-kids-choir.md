# feature/kids-choir (Worker A, queue 49)

The Bayhaven Children's Home Choir out caroling in December.

## Done so far
- Pack noun `ChoirSpec` (`Universe.choir`, Bayhaven's in `src/universes/bayhaven/choir.ts`).
- Server `src/server/game/kids/choir.ts`: outings near a player in residential/suburbs in the
  afternoon while the choir's songs are in season, door to door, one song per door, home after.
  Songs read from the station's tracks.json by artist. A player on foot within 14 m: the feature
  (El Gordo) next; `Choir.onFeature` hook after it (no ask yet: mission 25).
- Kid mode `choir` (kidMinds.ts); trouble sends everyone home with the grown-up.
- Wire: `PF.candle`, snapshot `ch` (ChoirSong) within 90 m; PROTOCOL 82.

## Still to do
- Client: song from the grown-up (audio), candle prop + pose, a few lights.
- `scripts/choir.ts` check; changelog `id: 0`; test:changed, kids, determinism.
