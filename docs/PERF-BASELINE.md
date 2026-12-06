# Performance baseline

The measured baseline of GRIDLOCK, 2026-12-04, on `origin/staging` (first pass at 5e803a7; the
findings re-measured at 4dd4987). Every number has a method below that you can repeat. Verify each
fix with the same method, before and after.

Status (2026-12-06): this is a snapshot from 2026-12-04. Some fixes have landed since (saves off the
tick, #333; lighter street props; the front-screen splash), so the numbers and the verdict are old:
re-measure before trusting them. The open performance work is in docs/PLAN.md ("Performance pass" and
"Speed") and docs/SPRINT.md (queue 43: the save is about 4.3 MB, over the perf guard's 4300 KiB). No
one is working on it now. References below to "the Performance role", "Worker A" or other sessions are
the people and sessions that did the measuring then; they are stopped. The guard scripts are
`scripts/perf-guard.ts` and `perf-guard-draws.ts`.

## Verdict

- **Client: not 60 fps at eye level on this machine, and it is the CPU.** Chase and first person
  cost 27–39 ms of CPU per frame (26–37 fps), top-down 20–27 ms. It measures the same at 1280×720
  and 2560×1440. 83% of frame CPU is inside three.js `render()`: 1,250–2,100 draw calls, ~11,000
  objects walked every frame, and a shadow pass. Game code and HUD are under 2 ms.
- **Server: 6 players fit, but the clock hitches.** The steady tick is 8–22 ms with 6 players
  (25–65% of the 33 ms budget) depending on how many people and cars are simulated: about
  20–25 µs per entity per tick, so roughly 1,400 entities before the mean hits the budget. The
  felt problem is **every game hour (one real minute): a 40–260 ms tick, mostly synchronous
  saves of the 4–5 MB room**, and it gets worse as the room ages because the census never shrinks.
- **Headroom:** network (3–26 KB/s per player), assets (4.7 MB of Draco glbs, no textures), HUD
  and DOM, and memory (no leaks; ~200 MiB of server heap per room).
- **Load:** feature/perf-splash removes the multi-second freeze on the front screen (longest task
  2.6 s → 0.4 s warm). What's left is a run of 300–450 ms tasks (city generation, first frame,
  game chunk) and an uncompressed 6 MiB download (L1–L5).
- **What breaks first as the city grows:** client draw calls and scene objects (both scale with
  the tiles in view and with the props in the whole city), then the server's hourly saves.

Two cheap client fixes together are worth about 10 ms a frame at eye level (findings 2 and 3);
the save fix removes the once-a-minute hitch (finding 1).

Machine: Ryzen 9 3900XT, 32 GB, RTX 2080 Super, Windows 10, Chrome in the Claude Browser pane
(hidden; frames stepped by hand), 1024×768 unless noted. Six other sessions ran at the same time
(CPU load 50–80%). Milliseconds move 10–20% between repeats; draw calls, triangles, objects and
bytes don't. Every A/B below was run inside one session: before, after, before again.

## Ranked fixes

Impact × effort. Gains are measured A/Bs unless marked "est.". **Code** goes to a worker,
**art** to the artist.

| # | Fix | Expected gain | Risk | Kind |
|---|---|---|---|---|
| 1 | Saves off the tick, at most one per 30 s | hour tick 40–260 → ~15–60 ms | low | code |
| 2 | Draw distance for small city detail at eye level | −830 draws, −8 ms a frame (−31%) | look | code |
| 3 | Hidden groups out of the matrix walk; free far door leaves | −1.6 to −2.4 ms a frame, more late in a session | low | code |
| 4 | Street props tiled, and lighter prop models | −2.1 M triangles a frame, GPU −4 ms | low | code + art |
| 5 | Prune the census at midnight | save and census loops stop growing (+70–126 KiB a game day) | medium | code |
| 6 | Hourly work spread over ticks | −15 to −40 ms on hour ticks | medium | code |
| 7 | Shaders compiled while joining | removes 50–300 ms first-visit hitches | low | code |
| 8 | Shadow pass cheaper | −2 to −4 ms a frame (est.) | look | code |
| 9 | Vehicles' static parts merged per material | −150 to −200 draws downtown (est.) | medium | code (+ art) |
| 10 | NPC level of detail on the server | −20–40% of AI time (est.) | medium | code |
| 11 | Sellow listing photos rendered small, graded off the main thread | 70–107 ms frames → ~30 ms (est.) | low | code |
| 12 | Compass skips unchanged frames | ≤ 0.4 ms a frame | low | code |
| 13 | Snapshot markers sent on change | −3–6% of snapshot bytes | low | code |

### 1. Saves on the tick every game hour

- **Evidence.** One room save (`Room.persist`) is 25–28 ms on a fresh room: `JSON.stringify` of a
  ~4.5 MB save plus `writeFileSync`. Every game hour both `Housing.update` and `OwnedServices.update`
  call `onChange`, and the room's handlers run `persist()` (two saves on one tick). Measured hour
  ticks: 39–104 ms on a fresh room (`perf-tick.ts`); over 8 game days (`perf-days.ts`) the median
  hour tick rises 42 → 111 ms and the worst each day is 151–258 ms, with saves of up to 203 ms;
  midnight 73–155 ms.
  Earlier runs also saw one 1,117 ms tick: a disk stall inside the write. The 30 s autosave alone is
  46–57 ms on an aged room: an over-budget tick every 30 s. A game hour is one real minute.
- **Where.** server/room.ts:153 (`housing.onChange`), :182 (`owned.onChange`), also :163, :170,
  :203, :211 (placements, firms, crews, econ); `persist` room.ts:746; the 30 s timer room.ts:920;
  persist.ts:111–119 (`saveRoom`); game/housing.ts:126; game/ownedServices.ts:117.
- **Fix.** `persist()` only sets `this.dirty = true`; the 30 s timer saves when dirty (and the
  existing places that must save now, like unload, call a `saveNow()`). Then take the encode and
  write off the tick: send the save object to a worker for `JSON.stringify` + `writeFile`, or
  stringify in slices and write with async `writeFile`.
- **Gain.** Removes 50–180 ms from hour ticks and turns every autosave into a ~0 ms tick.
- **Risk.** Low. A crash loses at most 30 s of changes, as an autosave already allows. Bought
  things must still save promptly: keep `saveNow()` for purchases if they rely on it today.

### 2. No draw distance for small city detail at eye level

- **Evidence.** The camera sees to 900 m (fog 220–890 m). Each 160 m tile carries ~40 per-kind
  InstancedMeshes. A/B downtown, chase (4dd4987): hiding the 3,703 tile meshes with a bounding
  radius under 200 m whose nearest edge is over 200 m from the camera takes draw calls 1,885 →
  1,055, triangles 6.9 M → 4.9 M, frame CPU 26.7 → 18.5 ms (back to 26.5 with them shown). Same
  result on 5e803a7 at 2560×1440: 2,119 → 1,050 draws, 39.1 → 26.0 ms.
- **Where.** render/instancing.ts:50 (`Batch.build`: one mesh per tile per kind); the camera's far
  plane and eye-level haze, render/scene.ts:37, :73.
- **Fix.** At eye level only, each frame (or each 0.25 s), set `visible = false` on detail tile
  meshes whose nearest point is past a distance chosen per size class (small props ~200 m,
  façade detail ~350 m); never on building shells. Keep the list of detail meshes at build time
  so the pass doesn't walk the scene. Look-preserving alternative (more work): beyond 250 m, swap a
  tile's ~40 meshes for one merged geometry per material.
- **Gain.** −830 draws, −8 ms per eye-level frame here (−31%).
- **Risk.** Look: far small detail disappears into the haze. Needs a side-by-side on a long
  street at noon and night before approval.

### 3. Hidden groups still cost the matrix walk

- **Evidence.** three r170's `updateMatrixWorld` visits every child, and any descendant with
  `matrixAutoUpdate` on recomposes its matrix every frame even while an ancestor is hidden.
  Downtown after a short tour: 340 hidden top-level groups hold 3,060 auto-updating objects.
  A/B: the walk 2.0–2.8 ms → 1.0 ms with their composes off → 0.4 ms with hidden top-level
  groups skipped entirely. Frozen statics (render/freeze.ts) already cost only ~0.1 ms. It grows
  with a session: door leaves are built for every door you pass and only hidden afterwards (60
  hidden door roots, 755 objects, after one short tour; another run found 388 groups and 5,121
  objects with the walk at 6.1 ms, 3.2 ms with them skipped).
- **Where.** render/doorLeaves.ts:71 (build, kept forever), :77 (hide); render/interiors.ts:95
  (`shown()` toggles `visible` and `matrixWorldAutoUpdate` but not the walk);
  render/worldView.ts:302, :482 (top-down culled people and cars).
- **Fix.** One helper for "hidden and parked": on hide, remove the root from the scene (or give it
  a no-op `updateMatrixWorld`) and put it back on show. Use it in `shown()`, `DoorLeaves.update`
  and the top-down culls. In DoorLeaves, also dispose roots unseen for ~60 s (an LRU of ~64).
- **Gain.** −1.6 to −2.4 ms a frame now; more as a session goes on. Also smaller `projectObject`
  passes.
- **Risk.** Low. Check door swing state still restores on re-show (it is kept in `DoorWorld`).

### 4. Street props are drawn city-wide, in both passes

- **Evidence.** `StreetPropsView` builds one InstancedMesh per prop part for the whole city: 20–22
  meshes with bounding spheres of 0.9–1.6 km, never frustum-culled, drawn in the main pass and the
  shadow pass from anywhere. 2.1 M triangles per pass (4,236 props). The lamp is 498 triangles ×
  1,577; the green bin 792 × 360–494; the hydrant 392 + 217 × 515. A/B downtown chase: hidden,
  triangles 6.9 M → 3.2 M and GPU time ~14 → 10 ms; CPU barely moves (~1 ms).
- **Where.** render/breakables.ts:67–110 (`make` at :79; slots per prop at :94–110);
  `byTile`/`TILE` in render/instancing.ts:21.
- **Fix (code).** Build the meshes per 160 m tile with `byTile`, keeping each prop's slot (mesh
  and index) so knock-downs still find it. **Fix (art).** Lamp to ~150 triangles, bin to ~200,
  hydrant to ~150 (they are small on screen at every view).
- **Gain.** −2.1 M triangles a frame from tiling (more from the models); GPU −4 ms here, more on
  laptops and integrated GPUs.
- **Risk.** Low. Prop knock-down and the lamp glows read `slots`/`lamps`; keep their indexes.
- **Done (perf/street-props).** Lighter lamp, bin and hydrant; each shape is one InstancedMesh for
  the city that holds only the instances of tiles within reach, packed at its front
  (render/tileBatches.ts). Tried and dropped: a three.js BatchedMesh per tile. Chrome on Windows
  runs WebGL on ANGLE over Direct3D 11, which has no native multi-draw, so ANGLE draws a batch one
  instance at a time. Downtown that was about 6,000 draws a pass, though `renderer.info` counted 27,
  and eye level came out 1–2 ms slower than the city-wide meshes. Avoid BatchedMesh for
  many small instances.

### 5. The census only grows

- **Evidence** (`perf-days.ts`). Over 8 game days (4dd4987): residents 6,158 → 6,429 (living 6,080),
  households 2,947 → 3,119, the save 2,627 → 3,638 KiB, ~126 KiB a game day. Over 16 game days
  (a85f63d): residents 6,158 → 6,676 (living fell to 5,985), households 2,947 → 3,295, the save
  2,628 → 3,757 KiB. A game day is 24 real minutes. Every save, every hourly census loop and the
  room's memory grow with its age.
- **Where.** game/housing.ts:130–135 (`takeOver` keeps the old household as `gone`), :162, :177
  (moved-out residents kept as `deceased`).
- **Fix.** At midnight, drop gone households and moved-out or dead residents that nothing refers to
  (family links, firm owners, story, players' records). Households are indexed by id − 1 today, so
  this needs either stable ids in a Map or a remap pass.
- **Gain.** Save size and census loops stop growing; keeps finding 1's gain over a long room.
- **Risk.** Medium: anything holding a resident or household id must survive the prune.

### 6. All hourly and daily work lands in one tick

- **Evidence.** Hour ticks besides the saves: housing up to 120–166 ms (moving households in walks
  lots through habits and outings), owned services 28–36 ms, population's shift change 16–40 ms
  with players downtown; midnight housing 54–87 ms.
- **Where.** room.ts tick, the `update()` calls at ~866–893; game/housing.ts:103 (`update`),
  `moveIn`; game/ownedServices.ts:102; systems/population.ts (hourly shift work).
- **Fix.** Queue the hour's work and run it under a per-tick time budget, as the resident sweeps
  already do (systems/population.ts `RESIDENT_SLICE_MS`).
- **Gain.** −15 to −40 ms on hour ticks after finding 1.
- **Risk.** Medium: hour-boundary logic that assumes everything changed at once.

### 7. Shaders compile the first time something is seen

- **Evidence.** `renderer.info.programs` 55–63 at spawn → 107 after downtown, night and the
  airport (another run: 105 → 163). The first Sellow listing photo took 318 ms, 275 of it the
  photo's first render. Stepped frames show 47–72 ms spikes on first visits.
- **Where.** render/scene.ts (Stage); game.ts after the city is built (~line 380).
- **Fix.** After the city is built, behind the joining screen: `await renderer.compileAsync(scene,
  camera)` with everything temporarily visible, once at day and once with the night uniforms,
  rain, interiors and the photo light set. Coordinate with the splash work (feature/perf-splash).
- **Gain.** Removes 50–300 ms first-visit hitches.
- **Risk.** Low; a longer join (est. 0.5–2 s).

### 8. Shadow pass every frame

- **Evidence.** `shadowMap.render` is 4–8 ms of CPU per frame in every view, also at 22:00 (the
  moon casts). Airport first person 23 → 18 ms with it off; downtown chase another run 38.7 →
  30.9 ms. Findings 2 and 4 shrink it on their own.
- **Where.** render/scene.ts:67 (shadow setup), :239 (`render`).
- **Fix.** After 2 and 4, re-measure. Then either render the shadow map every second frame
  (`shadowMap.autoUpdate = false`, `needsUpdate = true` on alternate frames, every frame while the
  sun moves fast), or turn `castShadow` off for small props seen from eye level.
- **Gain.** −2 to −4 ms a frame (est.).
- **Risk.** Look: shadows of moving cars lag a frame; a call for the coordinator.

### 9. Vehicles are ~16 objects and draws each

- **Evidence.** 144 visible vehicles hold 2,314 auto-updating objects; vehicle and model groups
  are ~150 main + ~60 shadow draws downtown. vehicles.glb has 1,088 primitives and 47 materials.
- **Where.** render/models.ts (glb load), render/worldView.ts:409 (`vehicle`).
- **Fix.** At load, merge each model's parts that never move relative to the body, per material
  (`BufferGeometryUtils.mergeGeometries`); keep wheels, doors, turrets and damage parts separate.
  **Art** can help with fewer materials per model.
- **Gain.** −150 to −200 draws downtown, −2,000 matrix composes (est.).
- **Risk.** Medium: damage, paint and parts code that looks up named meshes.

### 10. Server NPC cost per entity

- **Evidence.** Tick cost tracks simulated entities: 1 player 4.8 ms (308), 6 together 7.7 ms
  (400), 6 spread 9.9–11 ms (~620), 6 in neighboring downtown districts 17–22 ms (~900); another
  spread run with ~940 entities 19 ms. NPC AI 30–40% and movement 20–29% of the tick. Profile:
  static collision `near` 15% of self time (from `collideStatic`/`resolveObb` and
  `stepFoot`/`resolveCircle`), the spatial hash 8%, driving `cruise` 4%, parking checks 2–4%.
- **Where.** shared/world/collision.ts:183 (`cellRange` allocates a tuple per call), :200 (`near`);
  server/game/ai/brain.ts (`updateAi`), ai/driving.ts, ai/parking.ts; world.ts `rebuildHashes`
  (twice a tick, room.ts).
- **Fix.** NPCs and cars farther than ~150 m from every player think every 2nd–4th tick (keep
  physics every tick); parked or queued cars skip parking-fit and head-on checks while nothing near
  them moves; `cellRange` writes into a reused array.
- **Gain.** −20–40% of AI time (est.), which is the headroom for more people per district.
- **Risk.** Medium: AI timing (traffic gaps, crossings).

### 11. Sellow listing photos stall frames

- **Evidence.** While the Sellow app asks for photos, each shot: 4–5 frames of ground preparation
  (+2–8 ms each, one full-resolution chunk per frame), then the shot in one frame: 30–64 ms
  (scene render 12–24 ms, `drawImage` of the WebGL canvas plus grading ~15–25 ms, `toDataURL`
  3–6 ms), making 70–107 ms frames. The session's first shot: 318 ms (finding 7). At 1024×768;
  the render and read-back grow with the window.
- **Where.** render/listingPhotos.ts:52 (`pump`), :112–131 (`take`); render/scene.ts:225
  (`snapshot`); render/ground.ts:120 (`prepare`).
- **Fix.** Render the shot into a 480×320 `WebGLRenderTarget` instead of the full canvas (tone
  mapping applied in a copy pass, or with `renderer.outputColorSpace` handled as render/mirrorView.ts
  does), read it back with `readPixels`, and grade on an `OffscreenCanvas` in a worker; at most one
  shot per 0.5 s.
- **Gain.** Shot 30–64 → ~15 ms (est.); no 300 ms first shot after finding 7.
- **Risk.** Low; the photo's look must match (tone mapping, sRGB).

### 12. Compass redraws every frame

- **Evidence.** `compass.update` 0.40–0.43 ms a frame in chase and first person (p95 0.6–0.8),
  0.06 ms top-down. Two gradients, array map/sort/filter and ~30 stroked texts each draw.
- **Where.** hud/compass.ts:39–85.
- **Fix.** Skip the draw when heading (rounded to 0.25°), position (to 1 m) and the marks' list are
  unchanged; create the gradients once per size.
- **Gain.** Up to 0.4 ms a frame while standing or walking straight; little while turning.
- **Risk.** Low.

### 13. Snapshot fields resent unchanged

- **Evidence.** In `you`, the three recovery markers (`towTruck`, `heavyTowTruck`, `yardTractor`)
  are 3–6% of all snapshot bytes and transit positions 1–2%, sent to every player 15 times a
  second.
- **Where.** server/game/systems/snapshot.ts:222, :231.
- **Fix.** Send them only when they change (and in full snapshots).
- **Gain.** −3–6% of snapshot bytes. The network has headroom; do it when touching snapshots.
- **Risk.** Low.

### Load time: the front screen

Ranked on their own: they cost once per visit, not every frame. They assume feature/perf-splash
has landed (measured below under "Front-screen load"). L2–L5 are Worker A's findings from that
pass; I re-measured what the long-task trace can show. L1 is new.

| # | Fix | Expected gain | Risk | Kind |
|---|---|---|---|---|
| L1 | Serve the client compressed | cold download 6.0 → 2.9 MiB (gzip) or 2.4 MiB (brotli) | low | code |
| L2 | City generation in a Web Worker | −300 to −570 ms of main-thread tasks before the city | medium | code |
| L3 | First frame's uploads and shadow programs warmed behind the veil | −~240 ms task at the first frame | low | code |
| L4 | Game chunk evaluated when idle, or split | −~300 ms task while in the menus | low | code |
| L5 | three.js in a chunk of its own | returning players skip ~0.6 MB after a deploy | low | code |

**L1. The server sends everything uncompressed.**
- **Evidence.** server/main.ts serves `dist/` with `createReadStream(file).pipe(res)` and no
  `Content-Encoding` (main.ts:48–61). A cold visit moves ~6.0 MiB of glb, JS and CSS. Gzip
  makes that 2.9 MiB and brotli 2.4 MiB. The lobby chunk alone is 2,008 KiB → 680 KiB gzip.
  vehicles.glb is 1,953 KiB → 1,176 KiB gzip.
- **Where.** server/main.ts:48–61.
- **Fix.** Write `.br` and `.gz` copies of every `.js`, `.css`, `.glb`, `.wasm` and `.json` at build
  time (a small Vite plugin or post-build script). Serve the best one that `Accept-Encoding`
  allows, with `Content-Encoding` and `Vary: Accept-Encoding`. Don't compress on the fly: these
  are immutable files.
- **Gain.** At 25 Mbit/s, about −1.0 to −1.2 s on a cold visit. Loopback, where everything here
  was timed, shows none of it. First check whether Railway's edge already compresses:
  `curl -sI -H "Accept-Encoding: br, gzip" <live url>/assets/<lobby chunk>.js`. If it does,
  this is local only.
- **Risk.** Low. Radio and soundtrack streams (m4a, ogg) are already compressed; leave them out.

**The GLBs are not uncompressed.** Every primitive in all 13 Bayhaven glbs is Draco, and Draco
is in `extensionsRequired`. What gzip still finds is the glTF JSON: 1.1 MiB of the 3.7 MiB,
because of many accessors and materials (vehicles.glb 554 KiB of JSON, animals 199, park 145).
L1 takes most of it. Pruning the JSON (fewer materials and nodes, gltf-transform `dedup`/`prune`) is
art-side and only worth it after L1.

**L2. City generation runs as single long tasks.** `generateCity` takes ~300–370 ms in the
browser. Ground, water and rail take ~200 ms more, as single tasks (Worker A). The splash build's
trace agrees: after the scenery models come in, there are tasks of 300–440 ms before the first city
frame. Fix: run `generateCity(seed)` in a module Worker. Post back the plain city, or let each
side generate its own: it is deterministic, so this is safe. Build the meshes on the main thread.
Risk: medium. The transfer costs a structured clone of the city, so measure that before
committing.

**L3. The first frame still costs ~240 ms.** Geometry uploads happen in it, and so do four
shadow-depth programs that `renderer.compileAsync` doesn't compile (Worker A). The shadow
materials are only made inside `shadowMap.render`. Fix: behind the veil (front/backdrop.ts
`start`), draw one frame with the shadow pass into a 1×1 viewport before the first visible frame.
Or call `renderer.compile` once after one shadow render.

**L4. The game chunk's evaluation is a ~300 ms task in the menus** (front/launch.ts
`preloadGame`, 1.5 s after the models). Fix: start the import from `requestIdleCallback`, or
split the chunk so that HUD and systems evaluate on join.

**L5. The lobby chunk is 1.5 MB, mostly three.js and render code.** Fix: `manualChunks` puts
`three` in a vendor chunk of its own. That doesn't change the first visit; it saves ~0.6 MB on
every visit after a deploy that doesn't touch three.js.

### Not a runtime cost

- **Large files** (client/game/game.ts 1,134 lines, server/room.ts 930, hud/phone.ts 456): no
  runtime cost found. The bundle is the same size split or not, and the profiles show their
  functions' own time is small (`Game.frame` 0.9% self; `Room.tick`'s ~8% self is its inlined
  callees, the systems). A maintenance issue only.
- **Server memory per room** (~170–200 MiB of heap, its own worker thread) sets how many rooms one
  instance holds; no action now.

## Numbers

### Server tick (`scripts/perf-tick.ts`, 6 players unless noted)

| layout, warm-up | people / vehicles | mean ms | p95 | p99 | worst | over 33 ms |
|---|---|---|---|---|---|---|
| 1 player, 20 s | 133 / 175 | 4.75 | 9.1 | 12.7 | 37.7 | 1 of 900 |
| together, 60 s | 197–209 / 203–211 | 7.70–8.23 | 13.9 | 17.9–19.4 | 101–115 | 1–2 |
| spread, 60 s | 296–298 / 316–324 | 9.85–10.96 | 15.2–17.9 | 20.8–23.1 | 40–51 | 2–3 |
| spread, 20 s | 301 / 315 | 12.67–14.80 | 21.3–23.7 | 28.1–29.9 | 53–109 | 4–7 |
| central, 20 s | 418–426 / 469–478 | 17.41–22.43 | 27.9–36.9 | 37.4–46.6 | 78–171 | 33–166 of 1,800 |

Another harness, spread over six other spots with 60 s warm-up and 120 s of ticks: 448 / 489,
mean 19.0–19.2 ms, p95 30, p99 39, 2.3–2.7% over budget; 1 player 4.1–4.6 ms; together 7.5–7.7.

Phase shares (6 spread): NPC AI 38–40%, movement and transit 25%, contacts 9%, snapshots 9%,
population 8%, inputs and spatial index 6%, activities 3%. Room systems: population ~1 ms a tick
(spikes to 23–40 ms), everything else under 0.35 ms on ordinary ticks.

Clock boundaries on a fresh room (one tick each): hour 39–104 ms, shift change 36–94, midnight
86–155, new year (`LifeEvents.newYear`) 36–43; one `persist()` 25–28 ms. Aged rooms: finding 1.

Boot: imports 1.1–3.4 s, `generateCity(1337)` 0.6–0.7 s, `new Room` 2.4–3.5 s. Heap 203–205 MiB
after boot, 213–221 after warm-up.

### Network (per player, 15 Hz, deflated as permessage-deflate does)

| player | raw B/snapshot (max) | deflated B | KB/s | entities in view |
|---|---|---|---|---|
| 6 together | 6,539–6,636 (20,541) | 1,695–1,713 | 25 | 276 |
| 6 spread, downtown one | 4,401 (15,087) | 1,235 | 18 | 203 |
| 6 spread, quiet edge | 1,162 (1,677) | 214 | 3 | 13 |

Deflated with the last 32 KiB sent as the dictionary (main.ts: level 3, context kept). The max is
the full snapshot every 2 s. Fields: entity rows 58–72%, names 9–12%, `you` 9–26%, kept ids 6–7%.
Raw bytes ≈ 1,150–2,800 + 7–17 × entities in view. Another harness with standing players measured
309–615 B deflated (4.5–9 KiB/s): less moves, so it compresses better. Either way the network has
plenty of room; six players together send ~150 KB/s out of the server.

### Client frames (`scripts/perf-bench.js`, quality pinned high, 90 stepped frames, 5e803a7)

| spot | view | frame ms mean / p95 | draw calls | triangles | shadow ms | render ms |
|---|---|---|---|---|---|---|
| Crown Center 12:00 | top | 26.8 / 37.8 | 451 | 4.6 M | 5.5 | 20.0 |
| | chase | 38.3 / 48.9 | 1,829 | 7.2 M | 6.6 | 31.9 |
| | first | 39.1 / 48.0 | 1,840 | 6.8 M | 6.7 | 32.3 |
| Lantern Square 22:00 | top | 23.0 / 34.7 | 522 | 4.6 M | 5.3 | 17.8 |
| | chase | 33.4 / 42.3 | 1,352 | 5.7 M | 6.4 | 27.4 |
| | first | 37.2 / 46.8 | 1,260 | 5.7 M | 7.7 | 30.5 |
| Airport terminal 12:00 | top | 19.8 / 25.8 | 364 | 4.3 M | 3.8 | 14.6 |
| | chase | 29.4 / 41.5 | 801 | 5.5 M | 5.2 | 22.5 |
| | first | 27.0 / 39.3 | 743 | 5.4 M | 4.9 | 20.9 |

Triangles count both passes. Downtown chase re-measured on 4dd4987: 26.5–26.8 ms, 1,885–1,904
draws, 6.9 M triangles (a quieter machine). At 2560×1440 another run found the same frame times as
at 1280×720 (CPU-bound): downtown chase 38.7 ms, 2,123 draws; Lantern 22:00 chase 31–34 ms, 2,162.

Where the time goes inside `renderer.render` (airport, first person, one A/B session): matrix walk
~3 ms, scene traversal and culling ~5 ms (the camera pointed at an empty sky still costs 8–14 ms),
draw submission ~10 ms, shadow pass ~5 ms. CPU profile (JS self-profiler, 652 samples, downtown
chase): three.js `render` 83%; matrix math (`updateMatrixWorld`, `multiplyMatrices`,
`applyMatrix4`, `copy`, `compose`) ~30%, `projectObject` 6%, `renderObject` 5%, GL calls ~9%.
Game code: `worldView.vehicle` 1.2%, `animatePed` 1.1%, compass 0.9%, the rest under 0.5% each.

Draws by owner, downtown chase (one frame, 1,553 main + 329 shadow): city-tile InstancedMeshes
731 (3.4 M triangles), single top-level boxes 214, meshes inside groups (vehicles, people,
storefronts, signs, models) ~450, the rest under 40 each. Other per-frame costs: `view.sync`
1.7–2.4 ms, `interiors.update` 0.4–0.8, compass 0.4, store 0.3–0.4, everything else under 0.25.
GPU timer queries span the CPU's submission, so they mirror CPU time; use them only for A/B.

### Memory

10 minutes of stepped play (9,800 frames; a new district every 30 s, a car spawned every minute):

| | start | 5 min | 9.5 min |
|---|---|---|---|
| JS heap used (MiB) | 394 | 417 | 427 (379–492, no trend) |
| geometries | 800 | 1,322 | 1,388 (peak 1,454; ground chunks evicted) |
| textures / programs | 67 / 63 | 82 / 66 | 81 / 68 |
| scene objects | 9,132 | 10,091 | 11,527 (varies by district; door leaves accumulate, finding 3) |
| DOM nodes | 587 | 655 | 678 (dev console log, capped at 200 lines) |

A 10-minute run of another harness, then three more laps of the same spots: geometries 1,672 →
1,675, programs flat at 157, textures flat: caches that fill on first visit, not leaks. Server:
heap +10 MiB over two minutes of play; the census and save grow with game days (finding 5).
Not covered: leaving for another room without a reload; interiors entered and left many times.

### Assets and bundle

- 15 glbs, 4.7 MB, all Draco, no images. vehicles.glb 2.0 MB (232 K triangles, 1,088 primitives,
  47 materials); redrock vehicles 1.1 MB; animals 0.65 MB; park 0.44 MB (97 materials).
- No textures ship (canvases at run time). Audio: 59 ogg (2.6 MB) and 10 wav (5.9 MB) in the
  client; 167 radio m4a (402 MB) streamed by the server.
- `vite build`: `index` 251 KB, `lobby` 2.06 MB (694 KB gzipped), Draco decoder wasm 192 KB; dist
  11 MB. The bundle split belongs to the splash work (feature/perf-splash).

### Front-screen load (feature/perf-splash verified, 3e860ab)

This was measured with Worker A's `scripts/front-load.ts`: headless Chrome, 1280×800, production
builds on `npm start`'s server, `?mute`, a first visit (the character builder).
- **Before** is staging at the branch's merge base, dbea22c (the client is the same as 61c1141).
  Staging has no load marks, so the same three `performance.mark` calls were added for the build
  only, then removed.
- **After** is 3e860ab.
- Both were served at once (5254 and 5255) and alternated: before, after, before, after. That makes
  three sets of 1 cold and 5–6 warm loads each.
- Medians over all 16 warm loads per build, in ms:

| | menu | city first frame | longest task | blocking until city | up-front JS |
|---|---|---|---|---|---|
| before, warm | 112–149 | 4,480 (3,910–5,865) | 2,640 (2,500–3,875) | 3,700 (3,240–4,998) | 2,255 KiB |
| after, warm | 166–257 | 3,760 (3,125–5,377) | 400 (317–753) | 1,550 (1,083–2,369) | 1,700 KiB |
| before, cold | 220–428 | 9,607–11,200 | 4,629–5,476 | 8,700–10,200 | |
| after, cold | 180–210 | 4,590–5,807 | 526–558 | 1,955–2,658 | |

- **Confirmed.**
  - The freeze is gone: the longest task drops 6–7× warm and 9–10× cold.
  - Blocking time falls by 58% warm and 75–80% cold.
  - The cold city frame halves.
  - Up-front JS goes from 2,255 to 1,700 KiB, and `front-budget.ts` passes.
- **Smaller than reported.** The warm city first frame improves 16% here (4.48 → 3.76 s), not 41%
  (4.99 → 2.95 s). The build is now cut into pieces with `pause(0)`, one texture upload per
  macrotask, and `requestIdleCallback`. That keeps the page live, but the wall time to the first
  frame barely moves on a loaded machine (six other sessions running). The page is responsive the
  whole time, which is what matters.
- **Not a regression (corrected 2026-12-04).** The warm menu above (166–257 ms after, 112–149
  before) came out of the tool, not the game.
  - `front-load.ts` went straight from one load to the next. The page it left was still building
    the city and evaluating the preloaded game chunk, so its unload (`unloadEventEnd`, 12–393 ms)
    landed in the next load's time.
  - Worker A found it. Page boot to the menu itself is 16–28 ms warm.
  - `front-load.ts` now goes through a settled `about:blank` between loads and prints an `unload`
    column, 0 for every load.

  On staging 8646e10c, alternating the old loop and the new one, 2 rounds × 5 warm loads each:

  | | unload | paint (warm median) | menu (warm median) | first warm load's menu |
  |---|---|---|---|---|
  | old loop | (not shown) | 188–212 | 204–225 | 543–593 |
  | settled on about:blank | 0 | 44–48 | 168–182 | 168–172 |

  The before/after table above used the old loop for both builds. Its warm times include up to
  ~400 ms of the previous page's unload, and the warm menu difference between the builds is that
  noise. The other comparisons (longest task, blocking time, JS size) aren't affected.
- `front-load.ts`'s "ready" column isn't comparable between the two. It chains every long task
  that starts within 1 s of the last. Before, that was one 2.6 s task. After, it is a run of
  100–400 ms tasks with input served between them.

### Checked, not a problem now

- Fill rate: same frame time at 1280×720 and 2560×1440; GPU ~20% busy.
- Lights: a fixed set (hemisphere, sun or moon, 9 point, 3 spot). No recompiles.
- The fade stipple (render/overheadFade.ts, playerFade.ts, railFade.ts): a discard inside the
  existing materials, no extra draws.
- Transparency: 282 visible transparent meshes downtown; sorting 0.8% of samples.
- HUD and DOM: 1.2 DOM mutations a frame; 59 canvases.

### Scale risks in code (read, not all measured)

- City-wide: street props (finding 4) and tile detail (finding 2) grow with the map.
- Hourly scans: `Housing.update` filters every household, `LifeEvents.update` every resident.
- Already safe: `ResidentPool` sweeps and household parking run under 1.5 ms budgets.
- Per driver while blocked: linear scans of all vehicles (ai/manoeuvres.ts:512, :528;
  ai/driving.ts:326; ai/parking.ts:130, :167). Towing standby scans every 2 s
  (systems/towing.ts:223–265). Impound retrieval filters the whole census per car
  (game/residentPool.ts:271). `buildSnapshot` walks every vehicle per player (snapshot.ts:141).

## Budgets (proposed)

Targets are for this machine and method. Three guards check them before a merge, each in under a
minute, and exit 1 when a number is over its limit:
```
node --expose-gc --import tsx scripts/perf-guard.ts   # server: tick, clock boundaries, census, saves (~45 s)
node --import tsx scripts/perf-guard-draws.ts         # client: draws, triangles, objects in 3 views (~45 s)
node --import tsx scripts/front-budget.ts             # up-front JS (feature/perf-splash)
```
Each check has two numbers:
- a **limit**: today's number plus a margin. Going over it means the change made things worse.
- a **target**: the budget below. Going over it is only reported.

When a fix lands, its limits come down in the same change. The draw guard builds the client, serves
it on its own port (`GUARD_PORT`, default 5254) and runs headless Chrome. It refuses a port that's
in use, and it lets Chrome pick its own debugging port. Counts don't move with the machine's load;
milliseconds do, so the server guard gates on the cheapest of four CPU segments. Its limits allow
the ±30% seen between runs on a loaded machine.

| Budget | Now | Target |
|---|---|---|
| Frame CPU, eye level downtown | 27–39 ms | ≤ 22 ms after fixes 2–3; ≤ 16.7 ms goal |
| Frame CPU, top-down | 20–27 ms | ≤ 16.7 ms |
| Draw calls, eye level downtown | 1,830–2,120 | ≤ 1,000 |
| Draw calls, top-down | 360–575 | ≤ 400 |
| Triangles a frame (both passes) | 4.3–7.7 M | ≤ 3 M |
| Scene objects walked | 10–16.5 K | ≤ 7 K |
| Server tick, 6 spread (60 s warm-up), mean / p99 | 10–19 / 21–39 ms | ≤ 15 / ≤ 30 ms |
| Server tick at a clock boundary | 40–260 ms | ≤ 33 ms |
| Save size growth | 70–126 KiB a game day | flat |
| Snapshot per player, deflated | 0.2–1.7 KB | ≤ 2 KB |
| Up-front JS, minified (scripts/front-budget.ts) | 2,255 KB; 1,699 after perf-splash | boot ≤ 280 KB, front end ≤ 1,900 KB |
| Longest main-thread task, front screen (scripts/front-load.ts, warm) | 2.6–3.3 s; 0.4–0.75 s after perf-splash | ≤ 500 ms |
| Cold download (glb + JS + CSS) | 6.0 MiB uncompressed | ≤ 3 MiB on the wire (L1) |

## Methods

Run one tool at a time, never beside another heavy script; note the machine's load.

### Server: tick, clock boundaries, saves, snapshot bytes

```powershell
node --expose-gc --import tsx scripts/perf-tick.ts 6 60 spread 60
```

Arguments: players (1–6), measured seconds, layout, warm-up seconds (default 60; population takes
about a minute to fill). Layouts: `spread` (Crown Center, Northgate, Ironworks, Pier Nine,
Ashgrove, Cobalt Bay), `central` (six neighboring downtown districts), `together` (all at Crown
Center). City 1337, seeded `Math.random`, players placed with `cheat tp`, in god mode, walking slow
circles. Prints boot times, tick wall time and mean thread CPU, heap, the room's phase marks, every
room member's `update()`, per-player snapshot bytes (raw; deflated alone; deflated against the last
32 KiB sent), field shares, then one tick across 14:00, 06:00 and midnight, one `persist()`, and
`LifeEvents.newYear`.

### Server: hourly and daily work over many game days

```powershell
node --expose-gc --import tsx scripts/perf-days.ts 8
```

One player downtown; each game hour is jumped to just short of the next and 30 ticks run across it.
Prints the worst plain hour and midnight per day with the systems behind them, and how residents,
households, the save and the heap grow.

### Server: CPU profile and memory

```powershell
node --expose-gc --cpu-prof --cpu-prof-dir=<dir> --cpu-prof-interval 500 --import tsx scripts/perf-tick.ts 6 40 spread
```

```powershell
node --import tsx scripts/perf-profile.ts <dir>/<file>.cpuprofile 0.45 35 near
```

```powershell
node --expose-gc --import tsx scripts/perf-memory.ts
```

`perf-profile.ts` sums self time by function and file from a fraction of the recording on (0.45
skips boot) and, given a function name, lists its callers two levels up. `perf-memory.ts` prints
heap and RSS after the imports, a city, one room, a second room and two minutes of play.

### Client

1. Start the server and Vite from a worktree on your role's ports (docs/PLAYTEST.md) and open
   `http://localhost:<client>/?mute&play=Perf`.
2. Load the bench in the page (console or the Browser pane's JavaScript tool). Editing the file
   reloads the page, since Vite serves it through `/@fs/`:

   ```js
   (0, eval)(await (await fetch('/@fs/T:/Dev/<worktree>/scripts/perf-bench.js')).text());
   ```

3. Spots: `cheat time 12:00` + `cheat tp Crown Center`; `cheat time 22:00` + `cheat tp Lantern
   Square`; `cheat time 12:00` + `cheat tp 330 1690` (airport terminal). Views: `__game.ui('view')`
   until `__game.viewMode` is `top`, `chase` or `first`; step 40 frames to settle.
4. `await __bench({ frames: 90, warm: 10 })`: frame ms (mean, p95, worst), GPU timer ms, draw calls,
   triangles, programs, geometries, textures, heap, and the top per-frame costs (each `__game`
   member's `update`/`sync`/`frame`, `stage.render`, the shadow pass). `__drawAttrib()` groups one
   frame's draws by owner and pass; `__sceneStats()` counts objects, meshes, instances, casters,
   lights and auto-updating matrices. The bench stubs `requestAnimationFrame`, steps
   `__game.frame` itself, pins quality high and sets `renderer.info.autoReset = false`; reload to
   undo. The JavaScript tool times out after 45 s: start long runs without awaiting them, then poll.
5. A/B: bench, change one thing, bench, change it back, bench; report all three.
6. Matrix walk: median of 40 `scene.updateMatrixWorld()` calls, before and after the change.
7. JS CPU profile: serve the page with `Document-Policy: js-profiling` (a local, uncommitted
   `headers` entry under `server` in vite.config.ts) and load it with a fresh query string (a cached
   304 drops the header). `new Profiler({ sampleInterval: 1, maxBufferSize: 500000 })`, step 400
   frames, `stop()`, count each sample's top frame and its first non-three.js caller.
8. Memory soak: 10 minutes of stepped play, a new district every 30 s and a car every minute,
   logging `performance.memory`, `renderer.info.memory`, programs, scene objects and DOM nodes every
   30 s. Pace frames with a `MessageChannel` loop: a hidden page slows `setTimeout` after a few
   minutes.
9. Listing photos: wrap `__game.photos.take`, `__game.ground.prepare` and `__game.stage.snapshot`
   with timers, ask `__game.photos.photo({ key, x, y, price })` for three properties 400–900 m
   away, and step frames until `onReady` has fired three times.
