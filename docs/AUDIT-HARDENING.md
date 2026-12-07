# Audit hardening — December 7, 2026

This change addresses the six targeted audit findings without changing the character save schema,
world save version, or external wire protocol. Character ownership/authentication remains separate work.

## Connection and HTTP failures

Every lobby socket installs an error handler before processing messages. An oversized message,
invalid frame, or send error closes that connection rather than escaping to the process crash handler.
Lobby replies, saves, and room snapshots share the same transport guard.

If queued bytes plus the next message reach 2,000,000 bytes, the client is disconnected. This is
intentional: snapshot baselines have already advanced, so dropping a message and continuing is unsafe.
A reconnect starts a fresh snapshot baseline. This does not guarantee delivery of the final character
save on a broken connection; it prevents a connected client silently continuing with missing state.

Static paths must remain inside the asset root, both lexically and after resolving existing symlinks.
The index fallback is checked too. Static assets and full/ranged audio use `pipeline`, which handles
stream errors and client disconnects without a process-level exception.

## Room admission settings

| Environment variable | Default | Meaning |
| --- | ---: | --- |
| `GRIDLOCK_MAX_ROOMS` | 8 | Loaded rooms, including empty and closing rooms |
| `GRIDLOCK_MAX_STARTING_ROOMS` | 2 | Workers initializing worlds concurrently |
| `GRIDLOCK_ROOM_OPENS_PER_MINUTE` | 12 | New/reopened worlds admitted per rolling minute |
| `GRIDLOCK_PEER_ROOM_OPENS_PER_MINUTE` | 4 | New/reopened worlds per socket peer per rolling minute |

Values must be positive safe integers; invalid values fall back to the defaults. An admitted open
that later fails still spends its rate allowance. Existing-room joins spend none, even at capacity.
The worker sends an explicit ready message after world construction, independently of join success.

The peer is the actual socket address. Forwarded headers are deliberately not trusted. Behind a
reverse proxy or tunnel, several players may share one peer allowance; tune that setting for your
host rather than accepting arbitrary forwarded addresses. These are allocation bounds, not a complete
DDoS defense or a guarantee that eight rooms fit every host. Choose a room cap appropriate to memory.

## Character storage

The legacy import marker is written only after a successful destination write. Interrupted marker
writes can retry safely through ID deduplication. Existing completed-import markers are preserved:
automatically clearing them would risk resurrecting characters the player intentionally deleted.
The old source save is not removed. A failure is logged once per page, and later loads can retry.

Progress merging now includes spare tack and the grooming-kit flag. Missing optional fields from
older servers retain existing values; an empty tack array or an explicit false flag clears them.

## Checks

Run `npm run test:audit` for the core regressions, real WebSocket failure isolation, and production
worker admission checks. These also run under `npm test`, `npm run test:changed`, and the CI build job.
All filesystem and room-save fixtures use temporary directories; transport checks bind only loopback.
The public-games lifecycle check uses a larger explicit rate allowance for accelerated reopen tests;
production defaults stay bounded and the audit tests exercise those bounds separately.

Authentication and authoritative progression are not added here. Character IDs still need a separate
ownership credential for an untrusted public-player environment; that requires a compatible enrollment
and recovery design for existing browser-owned characters.
