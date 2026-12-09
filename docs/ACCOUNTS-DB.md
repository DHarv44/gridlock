# GRIDLOCK accounts + Postgres: design (revised 2026-12-08, from origin 0cf21b06)

Decisions so far:
- Silent accounts, with optional email recovery and an Account area on the main menu.
- Live servers only. Browser characters are accepted as they are when claimed.
- Story unlocks start over with the world.
- No backups. The test database never gets production data.
- Accounts ship in the first database release.
- Character names are unique.
- Worlds start fresh at launch (they're wiped on every push today anyway).

## Why there's no property table

The first sketch mirrored the save's `owners` list. That's the wrong cut. Per reset.ts settle, a
character holds at least ten kinds of things in a world:
- business property and its safe (econ.owners, business.safes)
- homes (census households: owner, paid, tenants, rent)
- firms bought from their owners (census firms: staff, payroll)
- zoos (pens, stands, till)
- ranches (owned services, till)
- listings, offers and money owed (deals)
- full bail owed back
- stashes and trunks
- things placed in rooms
- their physical cars in that world (vehicle registry)

The simulation reads and changes these every game hour, and the room's save is one moment on
purpose (roomSaver.ts:3-8). One kind in its own table means two sources of truth after a crash. All
of them in tables means rewriting the economy. So holdings stay in the world save, and settling
already works from it.

If the Account screen should someday list "what you own in each game", the right shape is a
`character_holdings` summary (world, character, kind, name, paid). It would be rewritten inside each
world save's transaction, read-only. Not in v1.

## Tables (8 + schema_migrations)

- **accounts**
  - id, created_at, last_seen_at
  - email (unique, lowercase, nullable), email_verified_at
- **account_keys**
  - key_hash (pk: sha256 of 32 random bytes; the browser holds the key)
  - account_id, created_at, last_used_at, revoked_at
- **email_codes**
  - account_id, purpose (verify or recover), code_hash, expires_at, attempts, used_at
- **characters**
  - Identity:
    - id: today's 16-hex id, so world saves' `character:<id>` keys keep working
    - account_id, universe
    - name, with a unique index on (universe, lower(name))
    - look (jsonb), voice
    - created_at, last_played_at, played_seconds, days_played
  - Money and progress:
    - **cash, bank**: bigint, CHECK ≥ 0
    - xp, deaths
  - Hardcore, start-over and fate:
    - rules (jsonb), start_over_at
    - fate: dead_at, gone_at, jail_until, plus a jsonb detail with the memorial and the sentence
  - Blobs:
    - progress (jsonb): record, crimes, skills, respect, met, identity, robots, tack, groom, last spot
    - garage (jsonb): models **by id** plus insurance and mods, in the game's own shape (insurance.ts:104, garage.ts:117)
    - gear (jsonb)
  - Lease and version:
    - held_by, held_until (lease)
    - row_version, updated_at
- **character_games**
  - character_id, world_code, name, mode, private, first_at, last_at (40 kept)
  - Replaces the browser-only list.
- **worlds**
  - code (pk), universe, save_version, seed, mode
  - host_character_id, name
  - created_at, saved_at, deleted_at, generation, cheated
  - held_by, held_until (lease)
- **world_saves**
  - world_code, slot (current or previous), generation, save_version
  - gzip bytea with STORAGE EXTERNAL (already compressed, so Postgres doesn't compress it again)
  - raw_size, saved_at
- **handovers**
  - id, character_id, from_world
  - refund, notes, stashes, vehicles
  - created_at, claimed_by_world, claimed_at, applied_generation
  - Replaces the .pending and .paid files and the browser's handover receipts.

Gone:
- the craps wallet file (cash is on the server now)
- the fate, reset and game-record files
- the browser as the source of truth (it becomes a cache)
- the duplicate character fields in room profiles

Per-world player data (owned ids, notes, refunds owed, texts while away, reset) stays in the world save.

## Performance (measured)

Save measured: gl-art room-XWBS, v17, the newest on this PC.
- **Size:** 5.4 MB of JSON. Census residents are 4.4 MB of it (7,867 people) and vehicles 0.5 MB.
- **Compression:**
  - gzip level 1: 0.9 MB in 23 ms.
  - brotli 4: 0.57 MB in 40 ms.
  - Both via async zlib, on Node's background threads, not the tick.
- **Parse:** 40 ms on load (unchanged).

Writes:
- About 0.6-0.9 MB per active game every 30 s. Light for Postgres.
- Characters are written only when dirty, inside the world save transaction (6 rows at most). No longer every 4 s.

The lobby gets faster:
- hostOf, aboutGames, savedUniverse and codeTaken parse multi-MB saves or stat files today.
- They become indexed single-row queries.

Join:
- One transaction on the main thread before the worker: character, unclaimed handovers, lease.
- About 1 ms on Railway's private network.

Pool and indexes:
- Pool on the main thread, max 10, statement_timeout 5 s, named prepared statements.
- Indexes:
  - characters(account_id); unique (universe, lower(name))
  - handovers(character_id) where unclaimed
  - worlds(host_character_id)
  - accounts unique lower(email)

Later (Perf's queue, not this project): residents are 90% of the save. Saving only what changed
from the generated city would cut saves 5-10x.

## Data access layer: src/server/db/, every file under 300 lines

- **pool.ts**: pool from DATABASE_URL, `tx()` helper, timeouts, health check.
- **migrate.ts** plus **migrations/0001_init.sql**: run at boot under pg_advisory_lock.
- **accounts.ts**:
  - create, accountForKey, addKey, revokeKey
  - setEmail, startCode, confirmCode, recover
- **characters.ts**:
  - list, create (unique-name error becomes a friendly message), rename/look, remove, startOver
  - loadForJoin (character + unclaimed handovers + lease, in one tx)
  - setFate
  - writeDirty (used inside the world save tx)
- **worlds.ts**:
  - create, meta, load
  - save: one tx that rotates the slot, updates meta, writes dirty characters and marks handovers applied
  - delete: one tx that settles into handovers, marks the world deleted and drops its saves
  - hostedAndGone
- **leases.ts**:
  - One instance id per process. Heartbeat every 10 s, expiry 45 s.
  - Release only after a world's final save and its pending character writes.
- **handovers.ts**: stage (delete tx), claim (join tx), applied (save tx).
- **bridge.ts** (main thread) and **client.ts** (worker):
  - request/reply over postMessage.
  - A world save transfers its compressed ArrayBuffer zero-copy.
- **store.ts**:
  - The interface the game calls.
  - The Postgres implementation, plus a memory implementation for the ~120 check scripts. This replaces their GRIDLOCK_DATA temp folders.
  - A Postgres check runs in CI against a service container.

## Game-side changes

- Room.join (room.ts:396-470) does no I/O. It receives the character, fate, start-over time and handovers from the lobby.
- endLife, sendDown, strikeOff and goneFor become ordered async writes. The character's lease isn't released until they land, so a death is recorded before any rejoin.
- Room open reads all profile keys' start-over times in one query (today it's a file per key, room.ts:285).
- The browser save message (room.ts:946) becomes a cache refresh.
- Client:
  - characterStore becomes API-backed: list, create, rename, delete, start over, with the account key in a header.
  - The account key goes in the hello.
  - A new Account area on the main menu.
- Delete, start-over and check-out routes authorize by account, not by a bare character id (deleteGame.ts:408, startOver.ts:415).

## Unique names

- Unique per universe, ignoring case.
- On claim, the first browser to claim a name keeps it. A later duplicate is asked to pick a new name before it can claim.
- Renames are checked. Deleting a character frees its name. Names remembered by story missions (identity.namesAt) are unaffected.

## Email (first draft, superseded by "Email (revised)" below: SMTP with nodemailer)

Railway Hobby blocks outbound SMTP (ports 25, 465 and 587); only Pro allows it. So use an HTTPS email API, with one fetch call and no package.
- Resend: 100 a day and 3,000 a month free. Needs a domain you own.
- Brevo: 300 a day free. Can verify a single sender address, but mail sent from a Gmail address through a third party tends to land in spam, so a domain is still needed in practice.
- Recovery and verification codes only: a handful a day.
- Recommendation: Resend plus a domain (about $10-15 a year).

## Growing without fighting the database (the user, 2026-12-08)

New businesses, homes, cars, weapons, modes and events will keep coming. The rules:

1. **Tables only for what never changes shape**: accounts, characters' identity, money and locks,
   worlds, saves, handovers. Adding content must never need a new table or column.
2. **Content lives in documents keyed by pack ids (strings)**:
   - the character's progress, garage and gear documents
   - the world save
   A new car, gun, part, business, mode or event adds new ids and keys, not a schema change.
   - Guns are saved as `{ g: weaponId, p: [partIds] }` (gearSave.ts).
   - Car mods are saved as `{ model, id, mods }` per car.
   - Fix the two outliers that use list positions: `garage` (characters.ts:56) and insurance
     `cover.insured` and `claims` (insurance.ts:104). They become model ids in the document.
3. **One reader per document, tolerant**:
   - A missing key gets its default (the game already does this: sanitizeCharacter, loadGear).
   - Character documents are never wiped, so changes are additive or handled in the reader.
   - No migrations; world documents are covered by SAVE_VERSION.
4. **Never silently drop what was bought.** Today loadThing, garage cleaning and cleanGarageMods
   drop ids they don't know, so a renamed or removed pack id deletes a player's bought item on the
   next save. The document layer should carry unknown entries through untouched and log them.
   Packs keep an alias when a buyable id is renamed.
5. **Modes and events:**
   - Per-world state goes in the world save (races' best laps, jukeboxes, arcade boards already do).
   - Per-character stats go in the progress document (bar skills already do).
   - Only something that must be queried across characters or games (a server-wide leaderboard,
     a weekly event) gets a small table, added when that feature arrives. That's an additive
     migration, not a fight.
6. Real columns are added only when the server must filter, sort, sum or protect a value in SQL.

## Guests

None. Every player joins with a named character (the user, 2026-12-08). The lobby rejects a join
without one, and `guest:<name>` profiles go. Spectating (the lobby's `watch`) also requires a
signed-in account with a character (the user, 2026-12-08).

## One Life names

A dead One Life character keeps its name until it's deleted (the user: yes).

## Email (revised)

The user is upgrading Railway to Pro, which unblocks outbound SMTP. Use nodemailer (well
established), configured entirely from Railway variables: SMTP_HOST, SMTP_PORT, SMTP_USER,
SMTP_PASS, MAIL_FROM. Switching providers is then a variable change, not code.
- **Start:** a Gmail account just for the game, with an app password. Free, no domain needed, ample
  for a handful of codes a day.
- **Later:** Brevo's SMTP relay (300 a day free) or Resend's, with a domain, for official-looking mail.

## Open questions (all answered, 2026-12-08)

1. Guests: none; joining and watching need a named character.
2. Email: SMTP through nodemailer, every setting from env vars (a Gmail app password to start).
3. A dead One Life character keeps its name until deleted: yes.

## How it's built (kept current as the work lands)

Branch `claude/accounts-db-4f5434`, from `testing`; handoff notes in `docs/wip/`.

### The store

- `src/server/db/store.ts`: the one interface the game calls (worlds, saves, leases, characters,
  accounts, email codes, handovers). Every call is async.
- `src/server/db/memoryStore.ts`: the same in memory. The check scripts use it (a room made without a
  store gets the process's memory store), and so does `npm run dev` / `npm run play` when no
  `DATABASE_URL` is set (it says so loudly: nothing outlives a restart).
- `src/server/db/pg*.ts`: the Postgres store (node-postgres, plain SQL, no ORM): `pool.ts` (one
  pool, max 10, statement timeout 5 s, health from the last queries and a ping every 5 s),
  `migrate.ts` (the numbered `migrations/*.sql`, each once, in order, under an advisory lock),
  `pgWorlds.ts` (worlds, save slots, deleting a game, world leases), `pgCharacters.ts` (join pass,
  fate, start-overs), `pgStore.ts` (boot and the lease heartbeat).
- `npm start` (Railway) refuses to start without `DATABASE_URL`.
- The schema (`0001_init.sql`) differs from the table list above in small ways: fate is one jsonb
  document (`characters.fate`, the shape the game already uses) rather than three columns; times
  the game compares with its own clock (start-overs, handovers' creation, deletion) are epoch
  milliseconds; handovers carry `refund_paid_at`, so a refund is paid once whichever world claims
  it; a character row can exist before it's claimed into an account (a world kept its fate or
  goods first).
- Checks: `scripts/store.ts` runs the store's contract on the memory store and, with
  `DATABASE_URL`, on Postgres in a schema of its own; `scripts/pg-server.ts` runs a real server on
  Postgres through a redeploy. CI's `postgres` job runs both against a service container.

### Leases

- A world is held by the server that has it open (`worlds.held_by`, `held_until`), renewed every
  10 s, lapsing 45 s after a server dies. Another server's Continue waits ("still being saved by the
  server before this one"); its saves and deletes are refused while the lease is live.
- Shutdown saves every room, then lets go of every lease (a deploy's new server opens them at once).

### Rooms and the store

- The lobby (main thread) owns the store. Before a room's thread starts it reads the world's saves
  (current and previous slot, gzip bytes) and the start-over times of everyone who played there, and
  hands them to the thread (`WorkerRoomInit`). Rooms never read storage themselves.
- A room's save is encoded over ticks as before (roomSaver.ts), gzipped with async zlib in the room's
  thread, and transferred (zero-copy) to the main thread, which writes it in one transaction with the
  characters that changed since the last save and the handovers the world has taken in.
- `Room.join` does no I/O: the lobby loads the character, its fate, start-over time and unclaimed
  handovers first (`JoinPass`), in one transaction, and the room seats them from that.
- Deaths, sentences, check-outs and start-overs from inside a room go to the main thread as ordered
  writes; a character's lease is released only after they land, and a join waits for them.

### Down database

- At boot: the server retries the connection and migrations, and doesn't listen (so the health check
  fails and Railway keeps the old deploy) until they succeed.
- In play: games keep running; a failed save keeps the latest snapshot and the next autosave retries.
  After three minutes without a save, players in that game are warned. New games, Continue, deletes,
  start-overs and joins answer "Saving is down, try again shortly." Shutdown keeps retrying the final
  saves every 5 s until Railway stops the process.
- `/api/health` answers 503 while the database can't be reached.
