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

## Next
- Step 4: client Account area on the main menu: login + code shown once in a save-as-password form,
  "make a new code", recover form, the warning that a lost code can't be recovered; keep the first
  POST /api/account's code to show once. Rename flow for claims waiting on a name (`claim: 'name'`).
- Step 5: whatever fate/start-over/handover file remnants are left.
- Step 6: SAVE_VERSION (19) and PROTOCOL_VERSION (95, the hello changed) bumps, changelog entry.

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
