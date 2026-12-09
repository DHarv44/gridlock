-- GRIDLOCK's first database (docs/ACCOUNTS-DB.md). Tables only for what never changes shape:
-- accounts, characters' identity, money and locks, worlds, saves, handovers. Content lives in jsonb
-- documents keyed by pack ids, read by one tolerant reader each; a new car, gun or business never
-- needs a column. Times the game compares with its own clock (start-overs, handovers' creation, fate)
-- are epoch milliseconds (bigint); the rest are timestamptz.

-- No email: an account is got back with its recovery code (shown once, saved as a password by the
-- player's password manager under the account's `login`). Only the code's scrypt hash is kept.
CREATE TABLE accounts (
  id                     text PRIMARY KEY,
  login                  text NOT NULL UNIQUE,
  created_at             timestamptz NOT NULL DEFAULT now(),
  last_seen_at           timestamptz NOT NULL DEFAULT now(),
  recovery_hash          text,
  recovery_set_at        timestamptz,
  recovery_failures      int NOT NULL DEFAULT 0,
  recovery_locked_until  timestamptz
);

-- The browser holds the key; the server keeps its sha256.
CREATE TABLE account_keys (
  key_hash     bytea PRIMARY KEY,
  account_id   text NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  revoked_at   timestamptz
);
CREATE INDEX account_keys_account ON account_keys (account_id);

-- A character: its id is the browser's 16-hex id, so world saves' `character:<id>` keys keep working.
-- A row can exist before it's claimed into an account (a world kept its fate or handed it goods).
CREATE TABLE characters (
  id             text PRIMARY KEY,
  universe       text NOT NULL,
  account_id     text REFERENCES accounts (id) ON DELETE SET NULL,
  name           text,
  look           jsonb NOT NULL DEFAULT '{}',
  voice          text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_played_at timestamptz,
  played_seconds bigint NOT NULL DEFAULT 0,
  days_played    int NOT NULL DEFAULT 0,
  cash           bigint NOT NULL DEFAULT 0 CHECK (cash >= 0),
  bank           bigint NOT NULL DEFAULT 0 CHECK (bank >= 0),
  xp             bigint NOT NULL DEFAULT 0,
  deaths         int NOT NULL DEFAULT 0,
  rules          jsonb,
  start_over_at  bigint NOT NULL DEFAULT 0,
  fate           jsonb NOT NULL DEFAULT '{}',
  progress       jsonb NOT NULL DEFAULT '{}',
  garage         jsonb NOT NULL DEFAULT '{}',
  gear           jsonb NOT NULL DEFAULT '{}',
  held_by        text,
  held_until     timestamptz,
  row_version    bigint NOT NULL DEFAULT 0,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);
CREATE UNIQUE INDEX characters_name ON characters (universe, lower(name)) WHERE name IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX characters_account ON characters (account_id) WHERE deleted_at IS NULL;

CREATE TABLE worlds (
  code              text PRIMARY KEY,
  universe          text NOT NULL,
  save_version      int,
  mode              text,
  host_character_id text,
  name              text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  saved_at          timestamptz,
  deleted_at        bigint,
  generation        bigint NOT NULL DEFAULT 0,
  cheated           boolean NOT NULL DEFAULT false,
  held_by           text,
  held_until        timestamptz
);
CREATE INDEX worlds_host ON worlds (host_character_id);

-- The characters who have played in a world (its start-over sweep; their games list).
CREATE TABLE character_games (
  character_id text NOT NULL REFERENCES characters (id) ON DELETE CASCADE,
  world_code   text NOT NULL REFERENCES worlds (code) ON DELETE CASCADE,
  name         text,
  mode         text,
  private      boolean NOT NULL DEFAULT false,
  first_at     timestamptz NOT NULL DEFAULT now(),
  last_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (character_id, world_code)
);
CREATE INDEX character_games_world ON character_games (world_code);

-- Two slots a world: the current save and the one before it. Already gzipped, so Postgres keeps the
-- bytes out of line without compressing them again.
CREATE TABLE world_saves (
  world_code   text NOT NULL REFERENCES worlds (code) ON DELETE CASCADE,
  slot         text NOT NULL CHECK (slot IN ('current', 'previous')),
  generation   bigint NOT NULL,
  save_version int NOT NULL,
  body         bytea NOT NULL,
  raw_size     int NOT NULL,
  saved_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (world_code, slot)
);
ALTER TABLE world_saves ALTER COLUMN body SET STORAGE EXTERNAL;

-- A deleted game's goods for one of its players: staged by the delete, claimed by the world they
-- join, recorded (applied) by that world's next save, released if that world is deleted first.
CREATE TABLE handovers (
  id                 text PRIMARY KEY,
  character_id       text NOT NULL REFERENCES characters (id) ON DELETE CASCADE,
  from_world         text NOT NULL,
  refund             bigint NOT NULL DEFAULT 0,
  notes              jsonb NOT NULL DEFAULT '[]',
  stashes            jsonb NOT NULL DEFAULT '[]',
  vehicles           jsonb NOT NULL DEFAULT '[]',
  created_at         bigint NOT NULL,
  claimed_by_world   text,
  claimed_at         timestamptz,
  refund_paid_at     timestamptz,
  applied_generation bigint
);
CREATE INDEX handovers_open ON handovers (character_id) WHERE applied_generation IS NULL;
CREATE INDEX handovers_claimed ON handovers (claimed_by_world) WHERE applied_generation IS NULL;
