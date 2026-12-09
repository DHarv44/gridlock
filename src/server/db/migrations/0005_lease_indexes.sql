-- The lease heartbeat (pgWorlds.ts heartbeat) and shutdown renew or release this server's leases
-- `WHERE held_by = $1` every 10 s. Without an index that read every world and character ever made,
-- growing with every sign-up; these hold only the rows a server has right now (a few per game).
CREATE INDEX characters_held ON characters (held_by) WHERE held_by IS NOT NULL;
CREATE INDEX worlds_held ON worlds (held_by) WHERE held_by IS NOT NULL;
