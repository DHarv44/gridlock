# feature/ice-rink (Worker C) - handoff

SPRINT queue 14, PLAN "An ice rink". Art kit on staging: art/rink_pieces.py (park.glb).

Done (all pushed):
- Pack RINK (types.ts RinkSpec, packs registry, src/universes/bayhaven/rink.ts); skates item (items.ts, one cell).
- shared/world/rinks.ts placement (3 rinks), solid boards with the gate open; render/rinkView.ts ice or court by month.
- shared/sim/skate.ts (glide, carve, hard stop, jolt); server movement.ts spill (kids never); client predict.ts.
- server systems/rinks.ts (hut rent/buy/return, who's skating), rinkSkaters.ts (NPCs and kids, near players only).
- PF.skate (after PF.candle), YouState sk/skr, C2S 'rink'; PROTOCOL 83 (staging 82).
- render/skatePose.ts; hud/rinkHut.ts + interact.ts; map pin and legend row (placePins, mapGlyphs 'skate'); audio/rinkMusic.ts.
- scripts/rinks.ts + manifest; changelog id 0; rinks off the roadmap. Staging merged once (54c6c9f0).

Left: test results, READY.
Art to note: a skates item model/icon; skates on the feet.
