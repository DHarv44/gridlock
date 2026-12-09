-- World saves in parts (docs/ACCOUNTS-DB.md "World saves in parts"): each slot keeps a row per part,
-- the world itself, its people (the census: NPCs) and its vehicles, written in one transaction so
-- the parts are always of one moment. 'all' is a whole save in one row (from before parts).
ALTER TABLE world_saves ADD COLUMN part text NOT NULL DEFAULT 'all'
  CHECK (part IN ('all', 'world', 'npcs', 'vehicles'));
ALTER TABLE world_saves DROP CONSTRAINT world_saves_pkey;
ALTER TABLE world_saves ADD PRIMARY KEY (world_code, slot, part);
