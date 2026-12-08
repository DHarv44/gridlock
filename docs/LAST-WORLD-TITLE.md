# Last-world splash and title scene

The browser keeps a small visual bookmark under `gridlock.lastWorld.v1`: universe, room code,
city seed, calendar day, month length, last observed clock and derived season. This is not a world
save, does not contain character inventories, and is never sent as room-creation settings.

The bookmark starts only after a successful server welcome, for guests as well as saved characters.
Snapshots keep it current; settings messages keep calendar day and month length together. Clock
updates are written at most every five seconds during ordinary play. Date/calendar changes and the
first snapshot write immediately. Page hide, tab visibility changes, explicit close and remote socket
close flush the newest observation. Rejected joins and browsing New game do not replace it.

At page load, the inline HTML script reads the validated season before the first artwork request,
preventing a real-month splash from flashing before the remembered season. Boot then installs the
remembered universe and calendar before importing menu/rendering modules. The title scene uses its
seed, date and clock for seasonal scenery and sunlight. The cinematic camera still moves; a saved
world's clock does not advance while sitting in menus. Entering a game takes the server's settings
again, and the existing game renderer rejects a handed-over city with a different seed.

An explicit `?u=<id>` overrides the remembered universe, without reading that other universe's
calendar offsets. Bayhaven uses its existing four seasonal illustrations. Other universes currently
use the neutral branded opening rather than incorrect Bayhaven artwork, followed by their actual
rendered city. No new illustrations are included in this patch.

This is an exterior seasonal preview, not a screenshot or a live connection to the saved room.
It does not replay NPCs, vehicles, player positions, construction or exact weather/snow depth.
The scene reflects the last server state this browser observed, not changes made while it was away.
The browser must play once on this version to create the bookmark; older versions did not store
these fields. Missing, malformed, unsupported-version or inaccessible storage falls back to the
existing real-month/afternoon title. Clearing browser data removes the bookmark. Local storage is
per browser profile and server origin; it does not follow players to a different device/hostname.

## Regression check

`node scripts/test-all.mjs last-world`

Exercises the production recorder and WebSocket connection with browser boundaries stubbed, the
actual inline pre-paint script in a fresh VM, and the title pose with a stubbed rendering stage.
Covers real-month mismatches, custom/actual calendars, midnight/year changes, failed joins, guest
connections, buffered loading messages, exits, refreshes, disconnects, storage errors, explicit
universe overrides and keeping new-game defaults independent. Full browser artwork/GPU appearance
also warrants a manual smoke check: join a July game during winter, leave, reload, then enter a game
with another month/calendar and repeat.
