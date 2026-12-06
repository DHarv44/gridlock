# feature/trailer-homes (Worker C, queue item 4)

Goal: draw Artist 3's trailer homes (rural.glb: trailer_single, _deck, _blocks, trailer_double, _deck)
on the trailer-park lots (Pine Acres, Shady Rest) instead of boxes (PLAN.md O quick wins).

Done:
- ZoneSpec.lot.models (types.ts): a zone's houses drawn as these models. Bayhaven's `trailers`
  zone (country.ts) lists the five trailer homes.
- render/houseModels.ts: picks the widest model that fits each house (SQUEEZE 0.8 m), seeded by
  the building index, centered, +X to lot.front, stretched to the depth. Kit.add has a new `out` scale.
- cityMeshes.ts: such a house skips its mass and detail (`homes.draw(...)` → continue).

Next: browser check at Pine Acres, changelog entry (id 0), merge staging, READY.

Gotchas: the models load before the city builds (same as farmView). The collision box is the rect.
A single-wide on a 6.2-7.4 m plot leaves its sides short of the box.

Commands: npx tsc --noEmit -p . ; npm run test:changed
