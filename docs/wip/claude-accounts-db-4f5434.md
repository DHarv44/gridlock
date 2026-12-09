# WIP: accounts + Postgres (branch claude/accounts-db-4f5434)

Spec: docs/ACCOUNTS-DB.md (kept current as the work lands).

## Branch flow (the user, 2026-12-08)
"I want it to go to testing first, then to staging if testing is ok."
- Merge into `testing` only with the user's go-ahead at each milestone (asked in the wrap-up).
- Merge into `staging` only after the user says testing passed. Never merge into `main`.
- `testing` moves meanwhile: merge `origin/testing` into this branch before each milestone merge
  (no rebasing).

## State
- Step 0: design copied in; `pg` added (nodemailer was added, then removed: no email).
- Step 1 (storage seam): `src/server/db/` store interface, memory store, room storage (worker
  gzips its saves and hands them to the main thread in order), join pass read by the lobby before a
  join (Room.join does no I/O), the file-based persistence gone (fate, start-over, handovers, game
  records, craps wallet). The check scripts use the memory store.
- Step 2 (Postgres): `pool.ts`, `migrate.ts` + `migrations/0001_init.sql`, `pgWorlds.ts`,
  `pgCharacters.ts`, `pgStore.ts`. Checks: `scripts/store.ts` (contract on memory and Postgres),
  `scripts/pg-server.ts` (a real server through a redeploy). CI job `postgres` runs both.
- Local Docker Postgres (the user's decision): `docker-compose.yml`, `npm run db` (start / stop /
  reset / url), a database per checkout, `.env` (git-ignored) read by `src/server/env.ts`; no
  database, no server (dev, play, start). README, STATUS "Start here" updated. CLAUDE.md's Run
  section is not edited yet: needs the user's OK (draft below).
- Step 3 (accounts + server characters): silent accounts (`/api/account`), recovery codes instead
  of email (`recoveryRoutes.ts`), characters on the server (`accountRoutes.ts`), claim flow, unique
  names, no guests in the lobby (`lobbyJoin.ts`), routes authorized by account, garage/insurance by
  model id, unknown ids carried through (`characterDoc.ts`, `characterRows.ts`). Writes are ordered:
  leaving writes at once under the character's queue, every write carries `at` (older skipped), a
  takeover join waits for the old game's 'left' and the write, then re-reads.

- Step 4 (Account area): main menu → Account (`front/screens/account.ts`, forms in
  `front/accountForm.ts`); a new account's code shown once over the main menu; a claim waiting on a
  name is renamed through the creator. Tried in the browser on the local database: code saved,
  wrong code refused, right code recovers (new key, same account, old key still good), a cached
  cash edit is replaced by the server's copy on load.
- Step 5: no file persistence left; the browser's handover receipts removed (refunds settle once in
  the store).
- Step 6: SAVE_VERSION 20, PROTOCOL_VERSION 96, changelog #536 (renumbered: testing's art batch took #535).
- Checks: `scripts/accounts.ts` (HTTP routes) added; `start-over` goes through accounts.
- Step 7 (after the first testing merge; the user asked for what was missed and split files):
  - World saves in parts (world, npcs, vehicles; migration 0002): each gzipped in the room's
    thread, one row each, joined back on read (`saveBody.ts`). Older whole saves (`all`) still read.
  - Character leases (`characters.held_by`): a join holds the character, another server's join is
    turned away, `lobbyJoin.ts Departures` lets it go once they're out and written.
  - What you own in each game (migration 0003 `character_holdings`, `server/holdings.ts`, the
    `own` callback on `reset.ts settle`), `GET /api/characters/holdings`, Games' "Yours here".
  - Checks: store contract (holdings, parts), pg-server (parts, character leases), accounts (route).
- Step 8 (testing lagged, 2026-12-08): a live trace on testing showed "Save write" ticks of
  131–139 ms every autosave (the whole save joined into one text and handed to gzip on one tick).
  Now streamed: `RoomStorage.saveSink()`, roomSaver.ts writes 64 KB pieces within its 4 ms slice,
  the room's thread gzips them as they come (`saveBody.ts gzipStream`). Locally the worst save
  tick went from 5–8 ms to the 4 ms cap, same bytes stored. Also: the late-tick log no longer
  carries a save's phases into later ticks (`room.ts frame`). Changelog #537.

## Next
- Milestone: merge origin/testing again, then into `testing` on the user's go-ahead, after
  `DATABASE_URL` is set on Gridlock Testing. Then try it there: accounts, claims, recovery, a world
  saved and reloaded across a redeploy, deleting a game handing refunds, cars and items over.
- `src/server/lobby.ts` is 297 lines: rooms being opened moved to `roomOpener.ts` (one opening per
  code, admission), the monitor's watch to `lobbyWatch.ts`, the world's opening to `worldOpening.ts`.
- The craps receipt still rides in the browser's progress; it's unused by the server since cash is
  server-held (left alone: not this release's).

## Railway (Gridlock Testing project), before this reaches testing
- Game service variable: `DATABASE_URL = ${{Postgres.DATABASE_URL}}` (the project's Postgres
  service name in place of `Postgres`). No SMTP variables (no email).
- Optional later: `CLAIMS_CLOSED=1` once players have come across (turns off `/api/characters/claim`).

## Local Postgres
`npm run db` (Docker Desktop running). Checks against it:
`DATABASE_URL=$(node scripts/db.mjs url) npx tsx scripts/store.ts` and `... scripts/pg-server.ts`.
Never point a developer's PC at the test or live databases.

## Draft for CLAUDE.md "Run" (waiting for the user's OK)
- `npm run db` — local Postgres in Docker (Docker Desktop running): one container, a database per
  checkout, its address in `.env`. dev, play and start refuse to run without `DATABASE_URL`.
