# WIP: feature/delete-games (queue 50, players can delete their games)

Branch off origin/staging b8f924f5. Worktree T:\Dev\gl-perf (ports 5254-5255). Deleted in the READY commit.

## Design
- **Host record.** `data/game-<CODE>.json` (persist.ts `GameRecord { host?, deleted?, name? }`), written
  by the lobby when a brand-new game is created (`host`: the creator's character id). Games from
  before: the host is the first character in the save's profiles (insertion order = join order, the
  creator joins first), worked out once when asked and written to the record. The in-game host
  (GameDirectory.isHost, longest there) is unchanged; it's for settings and cheats.
- **Delete.** `POST /api/games/delete { code, id, name }` (server/deleteGame.ts route, Lobby.deleteGame):
  refused with a plain reason when players are in it, when the asker isn't its host, or when there's
  no save. A running empty room is closed (saved) first. Then the save's things are settled
  (reset.ts `settle`, its notes saying "<name> was deleted"), handed over per character into a pending
  character file (`handover-<hash>.json`, persist.ts characterPath), the room file and .bak removed,
  the record kept as a tombstone (`deleted`) so the code is never reopened or reused, and the game
  forgotten by the directory.
- **Handover.** Room.join takes the pending file (claimed by rename) for a joining character: refund
  into the bank, notes told, things into a safe deposit box here, own cars into storage here
  (VehicleRegistry.adopt).
- **Lists.** `GET /api/games/about?id=&codes=` → `{ hosted, gone }`. The front end drops gone (deleted)
  games from the character's list and Continue. The Games screen has one row, "Delete or remove games",
  opening a list: the host's games held to delete (confirm names the game, can't be undone), others'
  games removed from your list only.

## Progress
- [ ] server: record, delete route, handover, delivery on join
- [ ] client: Games screen, forget, gone pruning
- [ ] check script scripts/delete-games.ts
- [ ] tsc, build, test:changed, browser look, changelog
