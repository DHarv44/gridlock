# feature/snowmobiles (Worker D): handoff

Branch off staging c8aee8fd. Deleted in the READY commit.

## Done
- `sled` movement kind (shared/sim/kinds.ts: `skis`, plus a `parks` trait for wheels, bikes and sleds,
  used by the registry instead of naming kinds). Physics in shared/sim/sled.ts, hooked into
  physics.ts stepVehicle: full grip and speed on snow (a plowed street counts as snow), bogged
  down on bare ground (30% pull and top speed, 45% steering, skis drag), jumps off berms (a 3 in
  depth change crossed above 11 m/s), in the air `Body.vz`/`bed`. YouState `sk` carries them for
  prediction (PROTOCOL to bump at READY).
- Client: no wheels drawn; ski grind uses the recorded `rim_grind` loop, sparks on a bare street;
  dealer shelf "Snowmobiles".
- server systems/sledYards.ts: yard sleds at country homes and farms (ZoneSpec.sleds), owner
  `home:<lot>` / `farm:<lot>` (never a household's car), `stored` off-season (ground snow < 0.5 in,
  out at 3 in); residents ride them in rural/suburban traffic only in snow (`yard: 'ride'`,
  forgotten when the snow goes).
- Bayhaven: snowmobile at Prestige Motors; ruralTraffic and suburbs traffic; sleds on countryside,
  trailers, farmland and suburbs.
- scripts/snowmobile.ts (in the manifest): all ok.

## Left
- Browser look (dev server, snow via cheats), screenshots to the notes folder.
- Changelog, roadmap, PLAN/STATUS, art notes; merge staging once; PROTOCOL bump; READY.
