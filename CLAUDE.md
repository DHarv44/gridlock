# GRIDLOCK

Top-down multiplayer crime sandbox (original city "Bayhaven"), up to 6 players per room.
Server-authoritative Node simulation + three.js browser client. Read `docs/STATUS.md` first.
The queue: `docs/SPRINT.md`; the backlog: `docs/PLAN.md`; how the team worked: `docs/TEAM.md`.
Branches go feature → `staging` → `testing` → `main`; GitHub's CI matrix is the gate for `main`.
Locally run `npx tsc --noEmit`, `npm run build` and only the checks you touched
(`node scripts/test-all.mjs --changed origin/staging`).

## Run
- `npm run dev` — game server (tsx watch, port 5228) + Vite client (port 5229, proxies `/ws` and `/api`).
- `npm run play` — local production: builds the client into `dist/` and serves everything on one port (5228).
- `npm start` — serve only (expects `dist/`); Railway runs `npm run build` then this (`railway.json`, honors `PORT`).
- `npm run smoke [seconds]` — headless 6-bot soak test (tick time, NaN checks, message sizes).
- `npx tsx scripts/universe.ts <universe> <script> [args]` — any check in another universe
  (e.g. `redrock smoke 60`); `npx tsx scripts/redrock.ts` checks the western, `scripts/terrain.ts` its hills.
- Client URL `?u=<universe>` boots that universe (the lobby's Universe selector remembers it).
- `npx tsx scripts/citystats.ts [seed]` — city generator stats.
- Client URL params: `?play=Name#CODE` auto-joins (creates a room if no code), `?mute` silences audio.
- Dev hooks in the browser: `window.__game` (client Game), `window.__forceTime = minutes` (local time of day).

## Changelog
- Every push that changes the game adds one entry at the top of `src/client/changelog.ts` (next
  `id`, date, a short title, a few plain player-facing lines). The front end's What's new shows players
  what they haven't seen after the update reloads the game (`src/client/front/screens/whatsNew.ts`).

## Architecture rules
- **Universes.** The engine runs one "universe" per process (docs/ENGINE.md). Each is a folder
  `src/universes/<id>/` whose `index.ts` exports a `Universe` (types in `src/shared/packs/types.ts`):
  weapons, vehicles + box models, ped archetypes, factions, zones, districts, services, properties,
  wanted levels, crimes, missions, radio, looks, call scripts; `client.ts` its browser assets.
  Bayhaven (`src/universes/bayhaven/`) keeps its content in the top-level `content/`, models in
  `src/client/models`, voices in `src/client/voice`. A new universe is listed in `src/universes/index.ts`
  and `client.ts`. `src/shared/packs/index.ts` is the registry the engine imports (`VEHICLES`, `RULES`,
  ...), filled in place by `installUniverse` (the default universe until something else is installed);
  `packs/defaults.ts` holds the engine's default rules, which a universe overrides.
- **Bayhaven only (the user, 2026-12-06):** "From here on, we don't care about redrock or the other
  universes, just Bayhaven." New work, content, fixes and testing target Bayhaven only. Other universes
  must keep compiling, nothing more; a check that only covers another universe is reported to the
  coordinator, not fixed. Keep the engine/universe split (nouns and verbs) as it is.
- **Keep visible detail continuous.** For rendering optimizations, try batching, instancing, filtered
  textures and simpler distant geometry before shortening draw distance. Check approaches, quick turns
  and camera switches in first person, chase and top-down on Low, Medium and High.
- **Buildings are generated (the user, 2026-12-06).** Anything with walls and a roof is made by the
  city builder (render/cityMeshes.ts and the shared building shader), with its inside from the
  interior system, like every city building. Blender models are for props. Older building models
  stay behind a switch, not deleted (docs/ARTIST-3.md).
- **Saves in early access (the user, 2026-12-06).** New world elements don't have to be appended to
  keep old saves working. When a change breaks saved worlds, bump `SAVE_VERSION`
  (src/server/persist.ts) and the worlds are wiped. Characters and bought gear always carry over
  (bought is owned). No save migrations.
- **Nouns and verbs.** Universes hold all content. Engine code never names a pack id;
  it reads fields (`behaviour`, `verb`, `roles`, `movement`, ...). Add content by editing a universe only.
  What a verb or movement kind *does* lives in one engine table each: `src/shared/verbs.ts` (service
  verbs: site, pad, garage door, automatic, shop) and `src/shared/sim/kinds.ts` (movement kinds:
  `flies`, `skids`, `floats`), and what a vehicle's `material` does in `src/shared/materials.ts` (metal
  sparks, dents, smokes, burns and blows up; flesh bleeds and lies down; wood). Ask the table
  (`flies(spec)`, `materialOf(spec)`), never compare against a kind, verb or material in a system.
- **Shared determinism.** `generateCity(seed)` runs on server and every client and must stay bit-identical:
  generation uses only `Rng` and arithmetic (no trig). `src/shared/sim/physics.ts` movement is shared so the
  client can predict its own avatar; keep it pure.
- Files stay under ~300 lines; split by responsibility (systems/, ai/, render/, hud/).
- Wire format: `src/shared/protocol.ts`. Entity arrays are positional; change both ends together and bump
  `PROTOCOL_VERSION`.
- **American English.** All text (UI, signs, dialogue, content, changelog, docs, comments) uses American
  spelling and words: curb, tire, color, center, meter, gray, -ize, triple, sidewalk, apartment, parking lot.
  Older British-spelled identifiers and ids (`behaviour`, `kerb:<id>`, `tyres`, harbour*) stay as they are.

## Layout
- `src/shared/world` city generation (roads → blocks → lots → places), lookups (`CityMap`), static collision.
- `src/server/game/systems` per-tick systems: players, movement, contacts, projectiles, wanted, dispatch,
  population, economy, snapshot. `ai/` brains: behaviors (personalities) → tasks (verbs), driving, routing.
- `src/client/render` scene, chunked ground canvas, instanced city, vehicle/ped meshes, particles/effects.
- `src/client/hud` DOM HUD, radar/map, slide-in panes (shops, properties, menu).
