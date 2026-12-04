# Performance baseline

The first measured baseline of GRIDLOCK, taken 2026-12-04 on `origin/staging` at 5e803a7. Every
number below has a method you can repeat. Later perf work reports before/after with the same method.

## Verdict

- **Server: fine with 6 players spread out, tight with all 6 downtown.** Spread over the map a tick
  costs 12.7 ms mean (38% of the 33 ms budget), p99 28 ms. With all six in the downtown districts
  there are more people and cars round them (418–426 people, 469–478 vehicles) and the tick
  averages 17–22 ms, p95 28–37 ms, with 2–9% of ticks over budget (two runs). On top of that,
  **every game hour (one real minute) the room stalls 40–105 ms, and at midnight 86–155 ms**,
  mostly synchronous 5 MB room saves. Those stalls are the most noticeable server problem today:
  everyone in the room gets a late snapshot once a minute.
- **Client: not 60 fps at eye level on this machine.** Chase and first person downtown cost
  34–39 ms of CPU per frame (about 26–29 fps), top-down 20–27 ms. The cost is almost all inside
  three.js's `render()` (83% of frame CPU): 1,250–2,000 draw calls and 11,000 scene objects walked
  every frame. Game logic and HUD are under 2 ms. The GPU is not the limit (an RTX 2080 Super).
- **Headroom:** the network (about 16–20 KB/s per player downtown after compression), assets
  (4.7 MB of Draco glbs, no textures), the HUD and DOM (1 mutation a frame), and the server's
  memory per room (~200 MiB) all have plenty.
- **What breaks first as the city grows:** client draw calls and scene size. Both grow with the
  number of 160 m tiles in view and the number of street props in the city: the street props are
  drawn city-wide today, whatever you look at. On the server, the synchronous save grows with the
  census (5 MB now) and is already a hitch.

Machine for every number: Ryzen 9 3900XT (12 cores), RTX 2080 Super, Windows 10, Chrome in the
Claude desktop Browser pane (hidden, so frames are stepped by hand) at 1024×768, DPR 1. Six other
Claude sessions ran at the same time (CPU load 50–80% before each run). Absolute milliseconds
are inflated by that load; draw calls, triangles, objects, bytes and the shares within a profile
are not. Compare like with like: same spot, same view, A/B inside one run.

## Ranked findings

Ranked by player impact × effort. "Code" goes to a worker or perf branch, "art" to the artist.

| # | Finding | Impact | Effort | Kind |
|---|---|---|---|---|
| 1 | Hourly and midnight server stalls (synchronous saves) | everyone, once a minute | S–M | code |
| 2 | Street props drawn city-wide, both passes | GPU, 2.1 M triangles a frame | S | code + art |
| 3 | Far city tiles drawn as ~40 meshes each | eye-level CPU, ~700 draws | M | code |
| 4 | 11,000 scene objects walked and tested every frame | all views, ~8 ms | M | code |
| 5 | Shadow pass every frame, day and night | all views, 5–8 ms | S | code (look call) |
| 6 | Shader programs compiled on first sight (57 → 107) | hitch entering new areas | S | code |
| 7 | Server tick with six players clustered downtown | p95 over budget | M | code |
| 8 | Snapshot fields resent unchanged | bandwidth, small | S | code |
| 9 | ~200 MiB per live room on the server | hosting cost | L | code |

### 1. Hourly and midnight server stalls

- **Evidence** (`perf-tick.ts`, clock boundaries; four runs): the tick crossing an hour costs
  39–104 ms, a shift change 36–94 ms, midnight 86–155 ms, a new year 36–43 ms. The steady tick is
  5–22 ms. A room save (`Room.persist`) costs 25–28 ms: `JSON.stringify` of a ~5 MB save (the
  census is 6,639 residents) plus `writeFileSync`, on the tick.
- **Why:** `OwnedServices.update` calls `onChange()` every game hour, and the room's `onChange`
  for owned services runs `persist()` (room.ts:182). Housing, firms, deals, econ, crews and
  placements do the same on every change (room.ts:146–211). At midnight `Housing.update` alone
  takes 59–87 ms (housing.ts:103), part of it its own save; with players downtown, population's
  hourly shift change adds 37–40 ms to the hour tick. A game hour is one real minute.
- **Fix:** make `persist()` mark the room dirty and save from one place, at most every N seconds
  (the 30 s timer already exists), and move the encode and write off the tick (a worker, or
  `writeFile` async after an incremental stringify). Then profile `Housing.update` at midnight on
  its own. Before/after: the clock-boundary lines of `perf-tick.ts`.

### 2. Street props drawn city-wide

- **Evidence:** `StreetPropsView` (src/client/render/breakables.ts:67–90) makes one
  InstancedMesh per prop part for the whole city: 20 meshes whose bounding spheres are 1.2–1.6 km,
  so the frustum never culls them, in the main pass or the shadow pass. 2.1 M triangles a frame
  from anywhere. The street lamp alone is 1,577 × 498 triangles (785 K). A/B downtown, chase:
  hiding them takes triangles 6.9 M → 3.2 M and GPU time ~14 → 10 ms; CPU is unchanged (one draw
  each).
- **Fix (code):** split them by map tile with `byTile`/`TILE` from render/instancing.ts, as the
  city batches already are. Keep the slot/index bookkeeping per tile. **Fix (art):** a lighter
  street lamp (498 triangles is a lot for a 7 m pole seen from above; ~150 would do), and the
  hydrant (392) and green bin (792).

### 3. Far city tiles drawn as ~40 meshes each

- **Evidence:** at eye level the camera sees to 900 m (fog 220–890 m). Downtown, chase: 1,540
  main-pass draws, of which 1,051 are objects whose nearest point is over 200 m away and 712 are
  city-batch InstancedMeshes over 300 m away (1.65 M triangles). Each 160 m tile carries about 40
  per-kind InstancedMeshes (render/instancing.ts, cityMeshes.ts). Top-down draws 360–540; chase
  and first person 1,250–2,000.
- **Fix:** a far level of detail per tile: past ~250 m, one merged static geometry per tile and
  material (vertex colors), built once (or lazily) from the same instances; near tiles keep the
  per-kind meshes (picking, hiding, cutaways). Expected: eye-level draws roughly halve.
  Before/after: `__bench` and `__drawAttrib` at the three spots.

### 4. Scene size: 11,000 objects walked every frame

- **Evidence:** 11,113–11,279 objects, 5,313 directly under the scene. With the camera turned to
  the empty sky and no shadow pass, `renderer.render` still costs 8–14 ms; with every top-level
  object hidden, 3 ms (the matrix walk). In the CPU profile, matrix work (`updateMatrixWorld`,
  `multiplyMatrices`, `applyMatrix4`, `copy`, `compose`) is ~30% of frame samples and
  `projectObject` 6%. 5,358 objects still auto-update their matrices; 2,314 of them are the
  visible vehicles (144 groups × ~16 parts).
- **Fix:** parent top-level statics under one Group per tile (one frustum test rejects a tile);
  freeze what's left that never moves (render/freeze.ts); merge each vehicle model's parts per
  material at load so a car is 2–4 objects and draws, not ~16.

### 5. Shadow pass every frame

- **Evidence:** `shadowMap.render` is 5–8 ms CPU per frame in every view, including 22:00
  (the moon casts). Earlier A/B at the airport, first person: 23 → 18 ms with shadows off.
- **Fix:** render the shadow map every second frame (`shadowMap.autoUpdate = false`, set
  `needsUpdate` on alternate frames), or only when the camera moved over a meter or the sun
  turned. Slight shadow lag on moving cars: a look call for the coordinator.

### 6. Shader compiles on first sight

- **Evidence:** `renderer.info.programs` went 55–57 at spawn → 106–107 after visiting downtown at
  night and the airport. Each new program compiles on the frame it first draws (worst frames of
  47–72 ms in the matrix runs).
- **Fix:** `renderer.compileAsync(scene, camera)` once after the city is built (during the
  join screen), plus a warm-up of the variants that appear later (night, rain, interiors).
  Coordinate with the splash work (feature/perf-splash).

### 7. Server tick with six players clustered

- **Evidence:** `perf-tick.ts 6 60 central`, two runs: 418–426 peds, 469–478 vehicles (spread:
  301 / 315), 17.4–22.4 ms mean, p95 28–37 ms. NPC AI 39%, movement and transit 29%, contacts 9%, snapshots 9%. The
  CPU profile (6 spread) is flat: static collision queries 16% of self time
  (`StaticWorld.near` from `collideStatic`/`resolveCircle`), the spatial hash 8%, driving 8%,
  parking checks 4%.
- **Why more people downtown:** not stacked quotas. Ambient spawns already count what is within
  170–180 m of each player (systems/population.ts `ambientPeds`, caps 260 people and 140 cars);
  the extra are residents, staff, parked and fixed vehicles of the dense districts.
- **Fix:** AI level of detail: NPCs and cars far from every player think every 2nd–4th tick, and
  parked or queued cars skip the parking-fit and head-on checks while nothing near them moves.
  Cheaper static queries: `StaticWorld.near` allocates a tuple per call (`cellRange`) and is
  called per walker and per car every tick.

### 8. Snapshot fields resent unchanged

- **Evidence:** downtown a player gets ~4.2–4.7 KB raw per snapshot at 15 Hz, ~1.1–1.4 KB after
  permessage-deflate with context, 16–20 KB/s. Fields: entities 59–67%, `you` 13–25%, names 9–12%,
  kept ids 5–9%. Inside `you`, the three recovery markers (`towTruck`, `heavyTowTruck`,
  `yardTractor`) are 6% of all bytes and the transit positions 1–2%, sent every snapshot. Bytes
  ≈ 1,150–2,800 + 7–17 × entities in view.
- **Fix:** send markers and transit only when they change. Low priority: the network is fine.

### 9. Memory per room on the server

- **Evidence** (`perf-memory.ts`): imports 20 MiB, a city 83 MiB, a room ~170 MiB of heap
  including its city; RSS grows ~180–210 MiB per room. Each live room is its own worker thread, so
  each also pays the imports. Steady over two minutes of play (+10 MiB).
- **Fix:** none needed now; it sets how many rooms one server instance can hold.

## Numbers

### Server tick (headless, `scripts/perf-tick.ts`)

| players, layout | peds / vehicles | mean ms | p95 | p99 | worst | over 33 ms |
|---|---|---|---|---|---|---|
| 1, Crown Center | 133 / 175 | 4.75 | 9.1 | 12.7 | 37.7 | 1 |
| 6, spread | 301 / 315 | 12.67 | 21.3 | 28.1 | 52.9 | 7 of 1,800 |
| 6, spread (profiled) | | 14.80 | 23.7 | 29.9 | 109 | 4 |
| 6, central | 418 / 469 | 22.43 | 36.9 | 46.6 | 77.6 | 166 of 1,800 |
| 6, central (repeat) | 426 / 478 | 17.41 | 27.9 | 37.4 | 171 | 33 of 1,800 |

Phase shares (6 spread): NPC AI 40%, movement and transit 25%, contacts and trailers 9%,
snapshots 9%, population 8%, inputs and spatial index 6%, activities 3%. Of the room systems,
population is 0.95 ms a tick (spikes to 23–33 ms), everything else under 0.3 ms.

Boot: imports 1.1–3.4 s (cold vs warm cache), `generateCity(1337)` 0.6–0.7 s, `new Room` 2.5–3.3 s
(CPU 6–9 s: worker threads). Heap 203–205 MiB after boot, +11–13 MiB over 80 s of play.

### Network (per player, 15 Hz)

| player | raw B/snapshot (max) | deflate B | with context | KB/s | entities |
|---|---|---|---|---|---|
| downtown | 4,738 (15,975) | 2,572 | 1,356 | 19.9 | 211 |
| quiet edge | 1,236 (1,972) | 669 | 217 | 3.2 | 13 |

The max is the full snapshot every 2 s (`FULL_SNAP_EVERY`). Six players downtown: ~80 KB/s
out of the server in all.

### Client frames (`scripts/perf-bench.js`, quality pinned high, 90 stepped frames)

| spot | view | frame ms mean / p95 | draw calls | triangles | shadow pass ms | render ms |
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

Triangles count both passes. Programs 55 → 107, geometries 693 → 1,574, textures 41 → 95 across
the session. Other per-frame costs: `view.sync` 1.7–2.4 ms, `interiors.update` 0.6–0.8 at the
airport, compass 0.3–0.4, store 0.3–0.4, everything else under 0.25. GPU timer queries read
8–58 ms, but they span the CPU's command submission, so they mostly mirror CPU time; use them
only as A/B within a run.

Draws by owner, downtown chase (`__drawAttrib`, one frame, 1,553 main + 329 shadow): top-level
city-batch InstancedMeshes 731 (3.4 M triangles), single top-level box meshes 214 (515 K),
meshes inside groups (vehicles, people, storefronts, signs, models) ~450, cylinders 39, the rest
under 35 each.

CPU profile (JS self-profiler, 652 samples over 400 frames, downtown chase): three.js `render`
83% of samples; `updateMatrixWorld` 7.4%, `projectObject` 6.0%, `multiplyMatrices` 5.7%,
`renderObject` 5.2%, `applyMatrix4` 4.9%, `copy` 4.4%, GL calls (`bindBuffer`,
`vertexAttribPointer`, `bindVertexArray`, `uniformMatrix4fv`) ~9%. Game code: `worldView.vehicle`
1.2%, `animatePed` 1.1%, compass 0.9%, the rest under 0.5% each.

HUD/DOM: 1.2 DOM mutations a frame (the objective badge's side). 59 canvases exist.

### Memory

10 minutes of stepped play (9,800 frames; a new district every 30 s, a car spawned every minute,
driving from minute 2.5), sampled every 30 s:

| | start | 5 min | 9.5 min |
|---|---|---|---|
| JS heap used (MiB) | 394 | 417 | 427 (range 379–492, no trend) |
| geometries | 800 | 1,322 | 1,388 (peak 1,454; falls as ground chunks are evicted) |
| textures | 67 | 82 | 81 |
| programs | 63 | 66 | 68 |
| scene objects | 9,132 | 10,091 | 11,527 (varies with the district) |
| DOM nodes | 587 | 655 | 678 (the dev console's own log, capped) |

Nothing grows without bound. Geometries climb while new areas stream in, then hover. Not covered:
leaving for another room without a reload, and interiors entered and left many times.

### Assets and bundle

- 15 glbs, 4.7 MB, all Draco (`KHR_draco_mesh_compression`), no images. Largest: vehicles.glb
  2.0 MB (182 meshes, 232 K triangles), redrock vehicles 1.1 MB, animals 0.65 MB, park 0.44 MB.
  street.glb is 26 KB, but its lamp is drawn 1,577 times (finding 2).
- Textures are made at run time (canvases); none ship.
- Audio: 59 ogg (2.6 MB) and 10 wav (5.9 MB) ship in the client; 167 radio m4a (402 MB) are
  streamed by the server on demand.
- `vite build`: `index` 251 KB, `lobby` 2.06 MB (694 KB gzipped), draco decoder wasm 192 KB;
  dist 11 MB with models and sounds. The splash work (feature/perf-splash) owns the bundle split.

## Checked and not a problem now

- **Fill rate.** Half resolution made no difference in the earlier interiors review, and the GPU
  sits at ~20% while the CPU submits. Worth a re-check at 1440p or 4K once draws come down.
- **Lights.** A fixed set: hemisphere, sun (moon at night), 9 point lights and 3 spot lights in
  every lit shader. Fixed counts mean no recompiles; the per-fragment loop only matters if the
  game becomes fill-bound.
- **The fade stipple** (render/overheadFade.ts, playerFade.ts, railFade.ts) is a uniform-driven
  discard inside the existing materials: no extra draws or passes.
- **Transparency.** 282 visible transparent meshes downtown; sorting shows at 0.8% of samples.
- **HUD and DOM.** 1.2 mutations a frame; compass and HUD 0.5 ms together.
- **Assets.** Small and compressed (below).

## Scale risks found in code

- City-wide: the street props (finding 2) and the city-batch tile count (finding 3) both grow with
  the map; a bigger city adds draws and triangles even where you aren't.
- Room save: grows with the census and runs on the tick (finding 1).
- Hourly scans: `Housing.update` filters every household, `LifeEvents.update` every resident,
  each game hour. Fine at 6,639 residents; they belong in slices before the census grows a lot.
- Already sliced and safe: `ResidentPool` sweeps and household parking run under 1.5 ms budgets
  (systems/population.ts `RESIDENT_SLICE_MS`).
- Per player per snapshot: `buildSnapshot` loops over every vehicle (O(vehicles × players)),
  ~0.1 ms now.

## Methods

All tools are on this branch. Run one at a time; never alongside another heavy script.

### Server tick, clock boundaries, saves and snapshot bytes

```powershell
node --expose-gc --import tsx scripts/perf-tick.ts 6 60 spread
```

Arguments: players (1–6), measured seconds (after 20 s of warm-up), `spread` (Crown Center,
Northgate, Ironworks, Pier Nine, Ashgrove, Cobalt Bay) or `central` (six downtown districts).
Seeded `Math.random`, city 1337, players placed with `cheat tp`, walking slow circles in god mode.
It prints: boot times; tick wall-time stats and mean thread CPU; heap; the room's phase marks
(`Room.tick(mark)`); every room member's `update()` (wrapped); per-player snapshot bytes raw,
deflated alone and deflated with the previous snapshot as context (what `permessage-deflate`
with context takeover sends); field shares; then one tick across 14:00, 06:00 and midnight, the
cost of `persist()`, and `LifeEvents.newYear`.

### Server CPU profile

```powershell
node --expose-gc --cpu-prof --cpu-prof-dir=<dir> --cpu-prof-interval 500 --import tsx scripts/perf-tick.ts 6 40 spread
```

```powershell
node --import tsx scripts/perf-profile.ts <dir>/<file>.cpuprofile 0.45 35 near
```

`perf-profile.ts` sums self time by function and by file, from a fraction of the recording on
(0.45 skips boot), and with a function name lists its callers two levels up.

### Server memory

```powershell
node --expose-gc --import tsx scripts/perf-memory.ts
```

### Client

1. Start the two halves from a worktree on your ports (docs/PLAYTEST.md), open
   `http://localhost:<client>/?mute&play=Perf`.
2. In the page (console, or the Browser pane's JavaScript tool), load the bench. Vite serves the
   file through `/@fs/`; editing it reloads the page.

   ```js
   (0, eval)(await (await fetch('/@fs/T:/Dev/<worktree>/scripts/perf-bench.js')).text());
   ```

3. Place yourself with the console cheats: `cheat time 12:00` and `cheat tp Crown Center`;
   `cheat time 22:00` and `cheat tp Lantern Square`; the airport terminal with `cheat tp 330 1690`.
   Switch views with `__game.ui('view')` until `__game.viewMode` is `top`, `chase` or `first`;
   step 40 frames to settle.
4. `await __bench({ frames: 90, warm: 10 })` returns frame ms (mean, p95, worst), GPU timer ms,
   draw calls, triangles, programs, geometries, textures, heap and the top per-frame costs
   (every `__game` member's `update`/`sync`/`frame`, `stage.render`, the shadow pass).
   `__drawAttrib()` groups one frame's draws by owner and pass; `__sceneStats()` counts objects,
   meshes, instances, shadow casters, lights and auto-updating matrices.
5. The bench stubs `requestAnimationFrame`, steps `__game.frame` itself, pins quality high
   (`quality.sample` off, `setQuality('high')`) and sets `renderer.info.autoReset = false`.
   Reload to undo.
6. A/B (e.g. shadows, a category hidden): run the bench, change one thing, run it, change it back,
   run it again; report all three.
7. JS CPU profile: the page needs the `Document-Policy: js-profiling` header (add
   `headers: { 'Document-Policy': 'js-profiling' }` to `server` in a local, uncommitted
   vite.config.ts, then load the page with a fresh query string so it isn't a cached 304). Then
   `new Profiler({ sampleInterval: 1, maxBufferSize: 500000 })`, step 400 frames, `stop()`, and
   count each sample's top frame (self) and its first non-three.js caller. Chrome samples about
   every 4–10 ms on Windows, so take 400 frames or more.
8. Memory soak: 10 minutes of stepped play that teleports to a new district every 30 s and spawns
   a car every minute, logging `performance.memory`, `renderer.info.memory`, programs, scene
   objects, canvases and DOM nodes every 30 s. Use a `MessageChannel` loop to pace frames: a hidden
   page throttles `setTimeout` after a few minutes.

## Budgets (proposed; guards to follow)

| Budget | Now | Target |
|---|---|---|
| Server tick, 6 spread, mean / p99 | 12.7 / 28 ms | ≤ 15 / ≤ 30 ms |
| Server stall at a clock boundary | 36–155 ms | ≤ 33 ms |
| Snapshot, downtown, deflated with context | ~1.3 KB | ≤ 2 KB |
| Draw calls, eye level downtown | 1,830–2,010 | ≤ 900 |
| Draw calls, top-down | 360–540 | ≤ 400 |
| Triangles a frame | 4.3–7.7 M | ≤ 3 M |
| Frame CPU at eye level (this machine, loaded) | 27–39 ms | ≤ 16.7 ms |
| Entry JS (index + lobby, gzipped) | ~0.77 MB | set by feature/perf-splash |
