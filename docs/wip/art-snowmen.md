# WIP: art/snowmen (Artist)

Handoff for a fresh session ("continue art/snowmen"). Delete this file in the READY commit.

## Goal (from the coordinator, for Worker B's winter work)
Yard snowmen in the house style, a few kinds (sizes, hats, scarves, a lopsided one), cheap to instance:
they stand in many yards in the snowy months (placement is Worker B's, like the December lights).
Bayhaven only.

## Done
- art/snowmen.py: snowman (1.7 m, top hat, red scarf), snowman_small (1.0 m, blue beanie, green scarf),
  snowman_lopsided (1.5 m leaning, red pail, yellow scarf), snowman_big (2.1 m, cream cap, orange scarf).
  About 930 to 1,210 tris each, 6 to 7 materials; on the origin facing +X.
- Materials sm_* in art/materials.py; set `snowmen` in art/build.py; exported src/client/models/snowmen.glb.
- render/models.ts: `snowmanModel(id)`, loaded with the scenery.

## Next
- Look at them in the game (PropBatches with snowmanModel via a dynamic import in the browser), screenshot.
- tsc, READY to the integrator with a notes file (sizes and ids) in the notes folder; ids to Worker B.

## Commands
- Workbench: blender_run art/build.py --set snowmen [--export]; art/review.py --models snowman,... --name snowmen
- Headless: `npm run blender -- -b --factory-startup -P art/build.py -- --set snowmen --export`
- Logs: T:\Dev\gridlock-logs\2026-12-06\
