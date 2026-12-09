# WIP: accounts + Postgres (branch claude/accounts-db-4f5434)

Spec: docs/ACCOUNTS-DB.md. Target branch: `testing` (merge only with the user's go-ahead).

## State
- Step 0: design copied in; `pg` and `nodemailer` added.

## Next
- Step 1: storage seam (src/server/db/store.ts + memory store), Room.join with no I/O.

## Railway (Gridlock Testing project), before the Postgres step reaches testing
- Game service variable: `DATABASE_URL = ${{Postgres.DATABASE_URL}}` (the project's Postgres
  service name in place of `Postgres`).
- Later (email step): `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`.

## Local Postgres
`docker run -d --name gridlock-pg -e POSTGRES_PASSWORD=gridlock -e POSTGRES_USER=gridlock -e POSTGRES_DB=gridlock -p 55432:5432 postgres:16`
then `DATABASE_URL=postgres://gridlock:gridlock@localhost:55432/gridlock`.
