-- What each character holds in each world (docs/ACCOUNTS-DB.md "What you own in each game"): a
-- summary for showing, rewritten in each world save's transaction from that save. The save stays the
-- one source of truth: nothing reads this to change the game.
CREATE TABLE character_holdings (
  world_code   text NOT NULL REFERENCES worlds (code) ON DELETE CASCADE,
  character_id text NOT NULL,
  kind         text NOT NULL,
  name         text NOT NULL,
  value        bigint NOT NULL DEFAULT 0
);
CREATE INDEX character_holdings_character ON character_holdings (character_id);
CREATE INDEX character_holdings_world ON character_holdings (world_code);
