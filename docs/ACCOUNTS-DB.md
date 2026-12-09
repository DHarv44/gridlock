# GRIDLOCK accounts + Postgres: design (revised 2026-12-08, from origin 0cf21b06)

Decisions so far:
- Silent accounts and an Account area on the main menu. **No email** (the user, 2026-12-08): an
  account is got back with a one-time recovery code saved as a password ("Getting an account back").
- Live servers only. Browser characters are accepted as they are when claimed.
- Story unlocks start over with the world.
- No backups. The test database never gets production data.
- Accounts ship in the first database release.
- Character names are unique.
- Worlds start fresh at launch (they're wiped on every push today anyway).
- **Docker is every developer's local Postgres** (the user, 2026-12-08): "Running locally".
- **Branch flow for this release** (the user, 2026-12-08): "I want it to go to testing first, then to
  staging if testing is ok." Merging into `testing` takes the user's go-ahead at each milestone;
  `staging` waits for their OK that testing passed; staging then flows to `main` as usual (never
  merged by hand). `testing` moves meanwhile (staging merged into it), so `origin/testing` is merged
  into the branch before each milestone merge, never rebased.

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

## Tables (7 + schema_migrations)

- **accounts**
  - id, login (unique: `GL-XXXX-XXXX`, the "username" a recovery code is saved under; not a secret)
  - created_at, last_seen_at
  - recovery_hash (scrypt, salted), recovery_set_at, recovery_failures, recovery_locked_until
- **account_keys**
  - key_hash (pk: sha256 of 32 random bytes; the browser holds the key)
  - account_id, created_at, last_used_at, revoked_at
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
  - world_code, slot (current or previous), part (world, npcs or vehicles; `all` for a whole save
    from before parts), generation, save_version; pk (world_code, slot, part)
  - gzip bytea with STORAGE EXTERNAL (already compressed, so Postgres doesn't compress it again)
  - raw_size, saved_at
- **character_holdings** (migration 0003)
  - world_code, character_id, kind (property, home, firm, zoo, business, car, things), name, value
  - What each character holds in each world, rewritten in each world save's transaction from that
    save (server/holdings.ts). Only for showing: the save stays the one source of truth.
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
  - accounts unique login

Later (Perf's queue, not this project): residents are 90% of the save. Saving only what changed
from the generated city would cut saves 5-10x.

## Data access layer: src/server/db/, every file under 300 lines

- **pool.ts**: pool from DATABASE_URL, `tx()` helper, timeouts, health check.
- **migrate.ts** plus **migrations/0001_init.sql**: run at boot under pg_advisory_lock.
- **accounts.ts**:
  - create, accountForKey, addKey, revokeKey
  - setRecovery, recoveryOf, recoveryTried (no email)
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

## Getting an account back (no email; the user, 2026-12-08)

"no email. lets do the one time recovery code. make it a password so they can save it to their
password store?" So: no nodemailer, no SMTP variables, no email codes, and Railway Pro isn't needed.
- Every account has a **login** (`GL-XXXX-XXXX`, not a secret) and a **recovery code** (24 letters
  and digits in four groups, about 117 bits), shown **once**: when the account is made, and again
  whenever the player asks for a new one in the Account area (which voids the old one).
- It's shown in a real form (the login in a username field, the code in a password field with
  `autocomplete="new-password"`, and a submit), so the browser's password manager offers to save it.
  Getting the account back on another browser is a sign-in form (`autocomplete="username"` and
  `"current-password"`), so the saved entry fills in.
- The server keeps only a salted scrypt hash (Node's own crypto). Wrong codes: 5 lock the account for
  15 minutes (kept in the database, so it holds across servers); a peer gets 20 tries an hour
  whatever account it names; a wrong login takes as long to answer as a wrong code.
- The code **stays good after a recovery** until the player makes a new one (settled 2026-12-08, as
  the deep-dive session suggested): the entry they saved keeps working.
- The Account area says plainly that losing the code means the account can't be got back.
- A recovery gives this browser a new key for the account (other browsers' keys keep working).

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
without one: a hello carries the account key and a character id (`lobbyJoin.ts`). Spectating also
requires a signed-in account with a character (the user, 2026-12-08); the game has no player
spectating today. The lobby's `watch` is only the headless monitor (`scripts/monitor.ts`), which
needs the server's `MONITOR_KEY` and is kept as it is.
- `Room.join` still takes a bare name with no character: only the in-process checks call it that
  way (hundreds of them seat players directly). Players never reach it without a character, so the
  `guest:` profile key now exists only in those checks.
- `?play=Name` (dev and testing) plays this browser's account's character of that name, made if
  there's none.

## One Life names

A dead One Life character keeps its name until it's deleted (the user: yes).

## Open questions (all answered, 2026-12-08)

1. Guests: none; joining and watching need a named character.
2. Email: none. A one-time recovery code, saved as a password; it stays good after a recovery
   until the player makes a new one.
3. A dead One Life character keeps its name until deleted: yes.
4. Local development: Docker Postgres for everyone; no database, no server.

## Running locally (the user, 2026-12-08)

Docker is the standard local Postgres for every developer (this PC, the other team's, outside
contributors on their forks). There's no no-setup mode.
1. Install Docker Desktop (on Windows with a current WSL: `wsl --update`) and start it.
2. `npm run db`: starts the `gridlock-pg` container (`docker-compose.yml`: postgres:16 on host port
   55432, so it never clashes with a Postgres installed on 5432; a named volume; a dev-only user and
   password that aren't secrets), makes this checkout's database, and writes `DATABASE_URL` to `.env`
   (git-ignored; `.env.example` shows it). The server reads `.env` with Node's own loader
   (`src/server/env.ts`); a variable already set wins.
3. `npm run dev` (or `npm run play`).

- **A database per checkout:** one container serves every checkout and worktree, each with its own
  database named after its folder (the main checkout's `gridlock`, a worktree `accounts-db-4f5434`'s
  `gridlock_accounts_db_4f5434`), so parallel workers never overwrite each other's games.
  `npm run db -- url` prints it, `npm run db -- reset` empties it, `npm run db -- stop` stops the
  container. A container already called `gridlock-pg` (made by hand) is used as it is.
- **No database, no server:** without `DATABASE_URL`, `npm run dev`, `npm run play` and `npm start`
  refuse to start and point at `npm run db`. The memory store is only for the check scripts
  (`GRIDLOCK_STORE=memory`).
- **Never point a developer's PC at the test or live databases.** The test server is only where
  merged work meets the real database.
- **CI:** the `postgres` job in `.github/workflows/checks.yml` runs the Postgres store's checks
  against a Postgres service container on every push and pull request, forks' included.

## How it's built (kept current as the work lands)

Branch `claude/accounts-db-4f5434`, from `testing`; handoff notes in `docs/wip/`.

### The store

- `src/server/db/store.ts`: the one interface the game calls (worlds, saves, leases, characters,
  accounts and recovery codes, handovers). Every call is async.
- `src/server/db/memoryStore.ts` (+ `memoryAccounts.ts`): the same in memory, for the check scripts
  only (a room made without a store gets the process's memory store; a spawned server gets it with
  `GRIDLOCK_STORE=memory`). `scripts/players.ts` gives a check's lobby players an account and a
  character.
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

### Accounts and characters

- A browser's first visit `POST /api/account`s (client `lobby/account.ts`): the server makes the
  account and answers its key (kept in local storage, sent as `x-gridlock-key`), its login and its
  first recovery code. Keys are 256-bit and kept as sha256 (`db/keys.ts`); 10 new accounts per peer
  per 10 minutes.
- Characters live on the server (`accountRoutes.ts`): `GET /api/characters?universe=`, `POST
  /api/characters` (create), `/edit` (name, look, voice; a new name keeps story missions' old name
  and the first name: `characters.ts nameChange`), `/delete`, `/claim`; `POST /api/start-over`
  resets the server's copy. Each answers only for the account's own characters; delete, start-over
  and deleting a game check the account owns the character (`http.ts accountOf`). The browser's
  copy is a cache (`lobby/characterStore.ts`), refreshed from the server (`lobby/serverCharacters.ts`)
  and kept with each one's list of games (browser only).
- **Bayhaven imports** require host approval for unknown local records. Existing server characters
  keep their authoritative progress. Creation and imports share five slots per account in Bayhaven.
  Closed, declined and excess entries stay in browser storage for retry. Keep the original browser
  data until the character appears on the server. Setting `CLAIMS_CLOSED=1` disables all claims.
  1. Save the value of `gridlock.pending.v1.bayhaven.GL-XXXX-XXXX` from the game's browser local
     storage as a JSON file, substituting the player's public login. Share only the relevant array
     entry inside an array with the trusted host. Never send an account key or recovery code.
  2. Verify the login, character ID, ownership, inventory and progress against trusted records.
     The browser copy alone proves none of these. Preserve JSON property order.
  3. Run `node --import tsx scripts/review-import.ts GL-XXXX-XXXX pending.json character-id`.
     Add the printed digest to the server's comma-separated `GRIDLOCK_APPROVED_IMPORTS` variable.
     Restart with claims open and have the player refresh. Only the reviewed record and login match.
     A name conflict allows a new display name. Local games and the claim marker are excluded.
  4. Confirm the character on the server, remove that approval and restart. Unconfirmed records
     remain in the browser and retry on sync. Never clear site data while an import is pending.
- **The Account area** (main menu → Account, `front/screens/account.ts`, forms in
  `front/accountForm.ts`): the login; New recovery code (held: the old one stops working; the new
  one is shown once); Get an account back (sign in with login and code; the page reloads as that
  account). A new account's code is shown once, over the main menu, as soon as it's free (after the
  first character's made, for a new player). A character waiting on a new name says so in
  Characters, and playing it opens the creator to rename it.
- **Names** are unique per universe ignoring case: the database's unique index decides, so two claims
  at once can't both get one. Deleting or checking out frees a name; a dead One Life character keeps
  it until deleted.
- **Rows** (`characterRows.ts`): identity, money and play time in columns; the rest in documents:
  `progress` (record, respect, story, where they last stood...), `garage` (`characterDoc.ts`: cars,
  insured cars and claims **by model id**, mods) and `gear`. Reading gives the game only what it
  knows; anything it doesn't (a car or thing whose id was renamed or removed) is set aside in the
  document's `held` and carried through every write, logged, never dropped.
- **Joining** (`lobbyJoin.ts`): the hello carries the key and the character's id; the lobby reads the
  account's character from the store and seats the room with that copy, so editing the browser's
  copy changes nothing. A character already in a game (another tab, a dead connection) is taken out
  of it first, and the join waits until what it left with is written, then reads it again.
- **Writing** (`room.ts sendSave`): a character's progress is marked dirty and written in the next
  world save's transaction (only the ones that changed). Leaving writes it at once, in order with the
  character's other writes. Each write carries when the room took it down; one older than what's
  kept is skipped, so a world save in flight can't write over a newer copy from the next game.
- **Play time** is counted by the room (time in the game since joining) and kept on the server; a
  day it grows on counts among the days played (the server's date).

### Leases

- A world is held by the server that has it open (`worlds.held_by`, `held_until`), renewed every
  10 s, lapsing 45 s after a server dies. Another server's Continue waits ("still being saved by the
  server before this one"); its saves and deletes are refused while the lease is live.
- Shutdown saves every room, then lets go of every lease (a deploy's new server opens them at once).
- A character is held the same way (`characters.held_by`, `held_until`, renewed by the same
  heartbeat): a join takes it (`store.holdCharacter`), and another server's join is turned away
  ("still being saved by the server before this one") while it's live. The lobby lets it go once
  the character is out of every game on this server and what they left with is written
  (`lobbyJoin.ts Departures`); shutdown lets every one go.

### World saves in parts (NPCs and vehicles)

- NPCs live in the world save: the census (residents, households, firms) and every vehicle on the
  map, parked cars and households' cars included. They are about 80% of a save (a fresh Bayhaven:
  npcs 2.8 MB raw / 0.5 MB gzipped, vehicles 0.5 MB / 0.1 MB, the rest of the world 8 KB / 3 KB).
- So a save is stored in three parts, one row each: `world` (everything else), `npcs` (the census)
  and `vehicles`. RoomSaver encodes each over ticks, the room's thread gzips each, and they're
  written in one transaction. Reading joins them back into one save (`saveBody.ts saveText`), so
  nothing that reads a save changed. A save from before parts (`part = 'all'`) still reads.
- NPCs aren't rows of their own: they're simulated per world and only matter inside it, and the
  save is already one write a game. Parts keep the door open to saving the world part more often
  than the NPCs later.

### What you own in each game

- Each world save also writes a summary of what each character holds there (`server/holdings.ts`:
  places, homes, firms, zoos, businesses with what they'd refund; cars and bought things), found the
  way settling a deleted game finds them (`reset.ts settle`'s `own` callback), a few ms a save.
- `GET /api/characters/holdings?id=` (the account's own characters only) answers it by game; Games
  shows it under each game's card ("Yours here"). Deleting a game, a character or starting over
  drops their rows.

### Rooms and the store

- The lobby (main thread) owns the store. Before a room's thread starts it reads the world's saves
  (current and previous slot, gzip bytes) and the start-over times of everyone who played there, and
  hands them to the thread (`WorkerRoomInit`). Rooms never read storage themselves.
- A room's save is encoded over ticks as before (roomSaver.ts), then written a 64 KB piece at a time
  (within the same 2 ms budget, reduced to 0.5 ms on busy ticks) into a gzip stream per part in the room's thread (`saveBody.ts
  gzipStream`, async zlib), and transferred (zero-copy) to the main thread, which writes it in one
  transaction with the characters that changed since the last save and the handovers the world has
  taken in.
- The whole save is never one string or buffer on a tick. The first testing release joined it into
  one text and handed that to gzip on a single tick: 6–9 ms on a PC, but 130–140 ms ticks ("Save
  write") on the test server every autosave, which everyone felt as ping spikes and rubber-banding
  (the room used to run up to four late ticks back to back, bunching up snapshots and pongs).
- The room now yields between catch-up ticks. Save capture prefers a light tick between snapshots,
  waiting up to 0.3 simulation seconds past the normal deadline for one.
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

### Hosted save checkpoints (migration 0004)

The room takes a point-in-time view of the census, retaining pre-change rows while the incremental encoder runs. A separate worker compresses each part and derives both the Games summary and the uncapped index of individually identified assets from that same snapshot. The worker has no database connection.

PostgreSQL replaces the world's `world_ownership` rows in the transaction that saves world parts, balances and handovers. The index covers properties, homes, firms, zoos, businesses and registered cars. Existing games populate it on their next save. Recovery still reads the saved world, including when falling back to the previous generation. Never overlay a newer index on an older save.

A hosted departure waits for its character write to commit with the world before rejoining. Ownership changes request an early checkpoint. A server crash before commit can still lose progress since the last successful save. No character conversion or world reset is required.
