-- Rebuilt from the exact bytes committed in this generation. The previous
-- save remains independently recoverable. No existing world is rewritten.
CREATE TABLE world_ownership (
  world_code text NOT NULL REFERENCES worlds(code) ON DELETE CASCADE,
  kind text NOT NULL,
  ref text NOT NULL,
  character_id text NOT NULL,
  name text NOT NULL,
  settlement_value bigint NOT NULL CHECK (settlement_value >= 0),
  generation bigint NOT NULL,
  PRIMARY KEY (world_code, kind, ref)
);
CREATE INDEX world_ownership_character ON world_ownership(character_id);
