# WIP: feature/speedway (Worker E)

Design and slices: docs/SPEEDWAY.md.

## Slice 1: the site, drivable
- Done: circuit layout (world/circuit.ts, circuitTrack.ts), Bayhaven content (universes/bayhaven/speedway.ts),
  race office interior, pin, ground and map paint (render/speedwayPaint.ts), banked turns, catch fence,
  canopies and pylon (render/speedwayView.ts), banking in physics (bankAt) and drawn lift (circuitLift),
  SAVE_VERSION 19, roadmap In progress, changelog id 0, check scripts/speedway.ts (16 ok) + manifest.
- Looked at in the browser: screenshots in T:/Dev/gridlock-logs/2026-12-06/speedway-*.jpg.
- Next: merge origin/staging once, tsc, build, test:changed, READY.

## Slice 2: races (next)
## Slice 3: garage and street-race tie-ins
