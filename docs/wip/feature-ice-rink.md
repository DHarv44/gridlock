# feature/ice-rink (Worker C) - handoff

SPRINT queue 14, PLAN "An ice rink". Art kit on staging: art/rink_pieces.py (park.glb): rink_board, rink_gate, rink_corner, rink_ice, rink_court, skate_hut, rink_bench.

Done:
- Pack: RinkSpec (types.ts), registry RINK (packs/index.ts), Bayhaven src/universes/bayhaven/rink.ts.
- shared/world/rinks.ts: deterministic placement (one per park quarter with room: lots 122, 1783, 2034), toWorld/toRink, onRink, rinkAt, rinkClear (trees), rinkObstacles (boards + hut solid, gate open; obstacle kind 'rink').

Next: render (rinkView.ts, ice/court by month), map pin, skates item + hut rent/buy, skating physics + pose (protocol), NPC skaters near players, rink music, rink check, changelog, READY.
