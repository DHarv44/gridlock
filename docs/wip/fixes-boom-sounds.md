# WIP: fixes/boom-sounds (Worker B)

**Goal (the user):** a molotov sounds like glass smashing plus a fire whoosh; a grenade sounds like a sharp explosion; the water splash plays only for water. No downloads without the user's OK.

**Cause:** in client game/fxRouter.ts the FX.Boom sound was `r > 3 ? 'boom' : 'splash'`, and a molotov bursting sends radius 2, so it played the splash.

**Done:**
- protocol: FX.Boom gets a 5th field, the kind (`BOOM = { blast, fire, sharp }`). PROTOCOL is 72 (staging was 71; re-check at merge).
- server:
  - damage.ts `explode(..., kind)`;
  - projectiles.ts: a fire bomb sends BOOM.fire, and a charge on a fuse (`p.fuse`: grenade, grenade launcher) sends BOOM.sharp.

- client:
  - audio/glass.ts: a glass smash synthesized in code, kept as the `glass` buffer, so nothing to download;
  - sound.ts `blast(kind, x, y)`: voices `glass` + `ignite` (the flame file, pitched down) for fire, `grenade` (boom at rate 1.3) + `grenade_crack` (rifle at 0.7) for sharp, `boom` otherwise;
  - fxRouter uses `sound.blast` and never splashes.
- scripts/boom-sounds.ts: passes, and is in the manifest.
- Changelog id 0, "Explosions that sound right".

**Next:** test:changed; merge staging (bump PROTOCOL if staging moved past 71); delete this file; READY.

**Commands:** `npx tsc --noEmit -p .`, `npm run test:changed`.
