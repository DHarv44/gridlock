# Full code review of the codebase

The integrator's review (PLAN O, "Full code review of the codebase"). It reports findings only and changes no code. The coordinator
turns the findings into backlog items for builders.

**Standards.**
- Best practices.
- No monolith files: about 300 lines each, with a registry for modes and kinds.
- No duplicated code, methods, classes or data.
- Nouns and verbs: packs in `src/universes` hold the nouns, and the engine never names a pack's ids.
- Also: dead code, error handling, anything unsafe with player input on the server, and save or persistence risks.

**Severity.**
- **must:** can crash the server, corrupt or lose a player's things, or let a player cheat or grief others.
- **should:** a real correctness or maintainability risk.
- **nice:** polish.

**How.** Area by area, highest risk first:
1. the server's room, persistence and economy;
2. the rest of the server;
3. shared;
4. the client;
5. universes;
6. scripts.

Each area's table lists `file:line`, the finding, its category, its severity and a possible fix. The line numbers are from
the staging commit named in each area's heading.

## Summary of the worst patterns

(Filled in as areas finish.)

## Measured across the codebase (staging `1f4728a5`)

The codebase has 1,036 TypeScript files and about 114,000 lines:

| Area | Files | Lines | Over 300 lines | Over 500 lines |
|---|---|---|---|---|
| src/server | 220 | 30,858 | 13 | 6 |
| src/shared | 190 | 18,564 | 6 | 2 |
| src/client | 387 | 40,619 | 9 | 3 |
| src/universes | 76 | 5,195 | 0 | 0 |
| scripts | 163 | 18,744 | 6 | 2 |

### Files over 300 lines in src

`changelog.ts` and `packs/types.ts` are data and type lists, and splitting them is optional.

| Lines | File |
|---|---|
| 1,910 | src/server/game/ai/manoeuvres.ts |
| 1,647 | src/client/changelog.ts (data; fine as one list) |
| 1,400 | src/server/game/ai/driving.ts |
| 1,276 | src/shared/packs/types.ts (types only) |
| 1,117 | src/client/game/game.ts |
| 915 | src/server/room.ts |
| 672 | src/server/game/residentPool.ts |
| 596 | src/client/render/worldView.ts |
| 587 | src/server/game/systems/towing.ts |
| 527 | src/shared/protocol.ts |
| 514 | src/server/game/systems/population.ts |
| 477 | src/server/game/vehicleRegistry.ts |
| 434 | src/client/render/vehicleMesh.ts |
| 428 | src/server/game/systems/cardTables.ts |
| 425 | src/client/hud/phone.ts |
| 413 | src/server/game/systems/heavyRecovery.ts |
| 405 | src/server/game/serviceRoster.ts |
| 387 | src/server/game/entities.ts |
| 384 | src/shared/world/lotgen.ts |
| 377 | src/client/render/pedMesh.ts |
| 360 | src/client/game/input.ts |
| 357 | src/client/audio/radio.ts |
| 346 | src/shared/world/interiors.ts |
| 342 | src/client/render/interiors.ts |
| 312 | src/shared/sim/physics.ts |
| 310 | src/shared/world/collision.ts |
| 307 | src/server/game/systems/economy.ts |
| 304 | src/server/game/ai/brain.ts |

### Copied blocks (a 4-line window, after normalizing; comments and imports ignored)

Copy-pasted code is rare: 23 blocks repeat across files. Repeats that a scan finds are mostly small helpers written again
in each file, which belong in one shared module:

| Where | What's repeated | Possible fix |
|---|---|---|
| client/render/buildingDetail.ts:27, canopies.ts:13, containerModels.ts:21, shopAwnings.ts:41, shared/world/massing.ts:16 | The same `shade(hex, k)` color helper, five times | One `shade` in a shared color module |
| client/hud/dartsScene.ts:36, poolScene.ts:21, shuffleScene.ts:33 | The same three.js stage set-up (renderer, PMREM, lights); each makes its own WebGL renderer | One bar-game stage helper that shares a renderer |
| client/render/faceThumbs.ts:51, vehicleThumbs.ts:16; weaponStage.ts:104, vehicleThumbs.ts:11 | The thumbnail renderer set-up and queue | One thumbnail service |
| client/hud/phoneCover.ts:52, phoneCrew.ts:57, phoneOrders.ts:39 | The same list-selection up/down wrap | A shared phone list helper |
| client/hud/gunsmith.ts:68, showroom.ts:77; paintGarage.ts:115, showroom.ts:145 | The same pane keyboard capture | A shared pane-keys helper |
| server/game/systems/jukebox.ts:58, keno.ts:43 | `near(player, spot)` | One helper in the table-spot module |
| server/game/systems/dancerChats.ts:75, lapDances.ts:105 | `inRoom(room, keep)` | One helper on interiors |
| server/game/ownedServices.ts:42, zoo/zooBook.ts:121 | `ownerOf(book)` | One helper for owned places |
| shared/world/knacker.ts:49, ranch.ts:58; client/render/wallDetails.ts:44, shared/world/doors.ts:45 | Segment direction and wall-axis math | Shared geometry helpers |
| universes/bayhaven/gunParts.ts:55, redrock/gunParts.ts:31 | `gunSlots(gun)` in two universes | An engine helper the packs call with their own data |
