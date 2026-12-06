# WIP: street crowds back near players (queue 39, Worker A)

Branch `feature/street-crowds`, from origin/staging.

## Measured so far (seed 1337, the busy soak's three observers, 300 s)
| Commit | Peds total | On foot < 170 m | 170–210 m | > 210 m | In vehicles |
|---|---|---|---|---|---|
| before the wide map, 6de3e089 | 264 | 103 | 59 | 12 | 87 |
| wide map, ef75569f | 217 | 118 | 18 | 4 | 74 |
| staging now | 245 | 118 | 34 | 6 | 84 |

- `residents.nearby()` never came back empty for an ambient spawn (0 misses in about 850 asks).
- Ambient spawning tops up within 170 m to the zone's `pedDensity * 4.5`, as before.
- The drop is in the fade band and further out, not near players.

Scripts (throwaway, not committed): `.old/crowds.mts` and `.old/spots.mts`, run against `git archive` copies.
Logs: T:\Dev\gridlock-logs\2026-12-06\crowds-*.txt.

## Next
- Matched test: one player in the middle of each zone type, on foot within 40/80/120/170 m, old vs new.
