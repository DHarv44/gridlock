# WIP: street crowds back near players (queue 39, Worker A)

Branch `feature/street-crowds`, from origin/staging.

## What it was
- The spawn rules didn't change with the wide map, and `residents.nearby()` never came back empty.
- Walkers near a player were held down by the walking budget, `min(pedCap, 55 × players)`, which counted every ped in the world.
  - That included drivers, cops on patrol and staff at their posts: 40–80 of them around a lone player.
  - Only 14–36 walkers were left, on both maps.
  - The wide map's lower total came from the 170–210 m fade band and from fewer cars, not from near players.

## The change
- New `src/server/game/walkers.ts`: `roomToWalk(w)` counts only walkers against the per-player budget (not players, persistent peds, people in vehicles, the dead or rovers).
  - The count is cached per tick and peds size.
  - `pedCap` 260 still bounds everyone.
- It's used by `Population.ambientPeds` and by the two places ResidentPool lets residents out on foot.

## Measured (seed 1337; logs in T:\Dev\gridlock-logs\2026-12-06\crowds-*.txt and soak-*.txt)
| Run | Before | After |
|---|---|---|
| Lone player downtown, walkers within 170 m | 36 | 52 |
| Lone player midtown | ~30 | 50 |
| Lone player residential | 13 | 26 |
| Busy soak (3 observers), peds total | 245 (264 before the wide map) | 262 |
| Busy soak, on foot within 170 m | 118 (103 before the wide map) | 138 |

Scripts (throwaway, not committed): `.old/crowds.mts` and `.old/spots.mts`, run against `git archive` copies.

## Next
- Busy soak ABBA against staging (soak-*.txt), then census, npc-walking and npc-commute, merge staging, READY.
