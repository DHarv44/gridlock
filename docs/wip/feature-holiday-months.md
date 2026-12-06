# feature/holiday-months (Worker C) - handoff

Queue 45: holiday songs only in their game month; Holiday FM off the dial otherwise.

Done:
- Pack: `Universe.radioMonths` (types.ts), registry `RADIO_MONTHS` (packs/index.ts); Bayhaven `RADIO_MONTHS = { Christmas: [12] }` (universes/bayhaven/radio.ts).
- Engine: shared/radioSeason.ts `inSeason(file, month)`, `seasonal(lists, month)`.
- Car radio (audio/radio.ts): filtered by currentSeason().month; month change lets the song play out; a station off the dial moves on (join -> moveTo, onRetune sends to server).
- audio/radioDial.ts `onDial(id)`: venue station pick and the Car radio setting skip off-dial stations.
- Snotify: `songs` is a month-filtered getter; advance skips queued songs out of season.
- Jukebox: catalog and picks filtered by month, codes kept (shared/jukebox.ts, server systems/jukebox.ts, hud/jukebox/catalog.ts).

Next: scripts/holiday-months.ts check + manifest, test:changed + radio, jukebox, snotify-shuffle, browser check, changelog, merge staging, READY.
