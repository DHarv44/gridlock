# WIP: fixes/snow-plows-finish (Worker B)

Goal (coordinator, from the user: "finish any snow plow work"): close every gap between #461 and SPRINT
queue 5 (utilities depot, 8 plows, main roads first; "utility vehicles should be placed on the map as
they drive around"). Play a December game; list the gaps in READY and fix them. Out of scope: bridges
(30), snow that stays (16), ambulances/fire on the map (48): note, don't build. READY to the
integrator, then stop. Merge staging once. Remove T:\Dev\gl-plow afterwards.

## Gaps found
- FIXED Plows couldn't keep up (game time runs 60x: mains rose 3.0 -> 5.7 in of a 6 in cap in steady
  snow). `pace` 9: out of players' sight (140 m) a truck banks 8x its distance as streets done
  (roadCrew unseenWork). Mains now hold ~3.1 in in steady snow; the blizzard still beats them.
- FIXED Yard showed a fixed 4 decor trucks of the load-time season type whatever was out. Now each
  truck has its bay (8): stands on the apron while its crew's home, the season's kind, gone while out.
- FIXED A player's plow with its blade down didn't plow. Now clears the street like a crew's (playerPlows).
- FIXED No visible lane while plowing (street flipped at 80%). The blade scrapes a lane its width
  into the client's snow tracks.
- NOTED refuel: the game has no fuel system. Trucks launch/vanish at the curb by the gate (the depot
  convention). One pass clears both directions of a street (per-lane snow would need protocol work).
  Side streets wait until mains are done (steady snow: never; after it stops: all cleared in 2.5 h).
- Out of scope: bridges (30), snow that stays (16), ambulances/fire on the map (48).
- Checked fine: blades/beacons/spinners, sweepers in summer, map + minimap icons and legend toggle,
  crews' shifts and return, 0 stuck > 45 s, 0 duplicate streets, yard on lot 687 from above.

## Done
- Branch off origin/staging c8aee8fd. All the above, WIP pushed.

## Commands
- `npx tsc --noEmit`; `npm run build`; `npm run test:changed`; `npx tsx scripts/snow-plows.ts`; determinism.
- Logs: T:\Dev\gridlock-logs\2026-12-06\
- Browser look: scratchpad dev5246.mjs (server 5246, Vite 5247), `?mute`.
