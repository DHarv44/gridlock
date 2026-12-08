# Saved calendar recovery

Continue restores a running game or a saved game. It no longer creates a new world when the room
save cannot be found. New games still use the chosen starting month (the real month by default).
No save-version or external protocol change is needed for this fix.

## Loading policy

1. Use the primary save when its version, universe, seed and calendar are compatible.
2. Otherwise, consider the backup. A readable but incompatible primary no longer hides a compatible
   backup. Recover the entire checkpoint, including its own date; never mix one save's world with
   another save's calendar. A notice warns that progress may be from an earlier checkpoint.
3. When the city must be rebuilt for an older save version or changed seed, settle purchased assets
   as before, but retain the saved calendar day, clock and month length. The rebuilt city's internal
   scheduling day starts at zero; a calendar shift preserves the displayed day/month/year.
4. Missing or invalid saves cannot silently become new games on Continue. The worker checks again
   after the lobby lookup, closing the window where a disappeared save could cause a reset.
   A different universe or a newer server's primary save is not overwritten by a downgrade.

An absent legacy day/shift means zero; an absent legacy month length means seven, matching the
original save rules. Explicit invalid calendar values are rejected. No code can reconstruct a date
that was never recorded, or an earlier date already replaced in both primary and backup files.

## Original files and diagnostics

Before using a backup or settling an incompatible world, the loader durably copies available
primary/backup files to unique `.recovery-<time>-<id>` sidecars. Normal save rotation cannot replace
these copies. Malformed JSON remains quarantined as `.corrupt-*`, as before. Archive write failures
abort recovery. Recovery paths and reasons are logged and players receive a recovery notice.
These archives may be large. Preserve them until the recovered game is checked, then manage their
retention with the host's normal backups; the server does not delete them automatically.

When Continue reports a missing save, stop and check the original server and data directory:
`GRIDLOCK_DATA` if set, otherwise `data` under the server process's working directory. Switching
checkouts, launch directories, hosts or ephemeral deployment volumes can select a different folder.
Set `GRIDLOCK_DATA` to a stable absolute path/persistent volume for consistent launches.
Back up the entire data directory before manual recovery. Restore known-good matching room files
with the server stopped. Do not edit a save-version number to force an incompatible city to load.
A deliberately new game should be created through New game, with a new room code.

## Regression checks

`node scripts/test-all.mjs --jobs 2 calendar-recovery calendar-persistence calendar-workers starting-month`

The checks use disposable directories and cover compatible saves, version/seed rebuilds, actual
and fixed month lengths, backup priority, original-file preservation, invalid calendars, missing
saves, real worker shutdown/reopen, a lost-save startup race and advancing through midnight.
Existing persistence, durable-transfer, room-lifecycle and save-off-tick checks remain enabled.
