# WIP: accounts + Postgres (branch claude/accounts-db-4f5434)

Spec: docs/ACCOUNTS-DB.md. Target branch: `testing` (merge only with the user's go-ahead).

## State
- Step 0: design copied in; `pg` and `nodemailer` added.
- Step 1 (storage seam): `src/server/db/` store interface, memory store, room storage (worker
  gzips its saves and hands them to the main thread in order), join pass read by the lobby before a
  join (Room.join does no I/O), the file-based persistence gone (fate, start-over, handovers, game
  records, craps wallet). The check scripts use the memory store (`scripts/saveStore.ts`).
- Step 2 (Postgres): `pool.ts`, `migrate.ts` + `migrations/0001_init.sql` (the whole schema, accounts
  included), `pgWorlds.ts`, `pgCharacters.ts`, `pgStore.ts` (boot retries until the database answers;
  lease heartbeat 10 s, expiry 45 s). `npm start` refuses without DATABASE_URL; dev/play use memory.
  Checks: `scripts/store.ts` (contract on memory and Postgres), `scripts/pg-server.ts` (a real server
  on Postgres: save lands gzipped, a second server waits for the lease, Continue reloads). CI job
  `postgres` runs both against a service container.

## Next
- Step 3: accounts + server-held characters, claim flow, unique names, no guests, routes authorized by
  account; garage and insurance cover by model id; carry unknown bought ids through.
- Lobby is over 300 lines (was 341 before this branch): split the hello/opening when step 3 touches it.
- Guests: `guest:<name>` profiles still exist for name-only joins (checks); the lobby must reject
  joins without a character in step 3.

## Railway (Gridlock Testing project), before the Postgres step reaches testing
- Game service variable: `DATABASE_URL = ${{Postgres.DATABASE_URL}}` (the project's Postgres
  service name in place of `Postgres`).
- Later (email step): `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`.

## Local Postgres
`docker run -d --name gridlock-pg -e POSTGRES_PASSWORD=gridlock -e POSTGRES_USER=gridlock -e POSTGRES_DB=gridlock -p 55432:5432 postgres:16`
then `DATABASE_URL=postgres://gridlock:gridlock@localhost:55432/gridlock`.
`npx tsx scripts/store.ts` and `npx tsx scripts/pg-server.ts` with it set.
