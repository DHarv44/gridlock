// Headless check of throwing (server combat/throwing.ts, systems/projectiles.ts, shared/sim/lob.ts):
// a grenade goes as far as you aim (near or far), lobbed high, and comes to rest close to where it
// came down; the fuse runs while you hold it (cooked), and held too long it goes off in your hand; the
// next one's in your hand at once, no reload; off a wall it comes back only a little; a wall between
// you and a blast takes it. `npx tsx scripts/grenades.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-grenades-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, WEAPONS, weaponIndex } = await import('../src/shared/packs');
const { BTN } = await import('../src/shared/protocol');
const { explode } = await import('../src/server/game/combat/damage');
const { giveWeapon, spawnPed } = await import('../src/server/game/factory');
const { MAP_SIZE } = await import('../src/shared/world/worldSpec');
const anywhere = () => ({ x: 200 + w.rng.next() * (MAP_SIZE - 400), y: 200 + w.rng.next() * (MAP_SIZE - 400) });

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('GRENADE', RULES.citySeed);
room.stop();
const joined = room.join('Lobber', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = () => w.peds.get(pl.pid)!;
const GRENADE = weaponIndex('grenade'), fuse = WEAPONS[GRENADE].projectile!.fuse!;
pl.god = true;

/** Open ground: no wall within `r` m of (x, y) any way, on land. */
const open = (x: number, y: number, r: number) => [0, 1, 2, 3, 4, 5, 6, 7].every((k) => {
  const a = (k * Math.PI) / 4;
  return !w.statics.raycast(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, 0.3) && !w.map.isWater(x + Math.cos(a) * r, y + Math.sin(a) * r);
});
let field: { x: number; y: number } | null = null;
for (let k = 0; k < 4000 && !field; k++) {
  const { x, y } = anywhere();
  if (open(x, y, 28)) field = { x, y };
}
if (!field) throw new Error('no open ground for the throws');

let seq = 0;
/** Ticks for `s` seconds aiming east `at` m away, the trigger held or not; `each` after every tick.
 *  As the client sends it: the distance as a share of the range, in the gas slot. */
const tick = (s: number, fire: boolean, at = 0, each?: () => void) => {
  for (let k = 0; k < Math.round(s * 30); k++) {
    room.onMessage(pl, { t: 'in', i: [[++seq, 0, 0, at / WEAPONS[GRENADE].range, 0, 0, fire ? BTN.fire : 0, -1]] });
    room.tick();
    each?.();
  }
};
const ready = (x: number, y: number) => {
  const p = me();
  p.body.x = x; p.body.y = y; p.body.vx = p.body.vy = 0; p.down = 0; p.hp = 100;
  pl.heat = pl.wanted = 0;
  p.wi = giveWeapon(p, GRENADE, 10);
  const g = p.weapons[p.wi];
  g.clip = 1; g.ammo = 9;
  p.fireCd = 0; p.reloadT = 0;
  w.projectiles.clear();
  tick(0.2, false);
};
/** Holds the trigger `hold` s, lets go, and follows the grenade till it goes off. */
const throwOne = (at: number, hold = 0.2) => {
  const p = me(), x0 = p.body.x, y0 = p.body.y;
  const before = new Set(w.projectiles.keys());
  const out = { down: -1, rest: -1, peak: 0, boom: -1, at: { x: 0, y: 0 }, inHand: false, thrownAfter: -1 };
  let t = 0, id = -1;
  const follow = () => {
    t += 1 / 30;
    if (id < 0) {
      for (const k of w.projectiles.keys()) if (!before.has(k)) { id = k; out.thrownAfter = t; }
      if (id < 0) return;
    }
    const pr = w.projectiles.get(id);
    if (!pr) { if (out.boom < 0) out.boom = t; return; }
    const d = Math.hypot(pr.x - x0, pr.y - y0);
    out.peak = Math.max(out.peak, pr.z);
    if (out.down < 0 && pr.z === 0) out.down = d;
    out.rest = d; out.at = { x: pr.x, y: pr.y };
    out.inHand = out.inHand || (pr.vx === 0 && pr.vy === 0 && pr.vz === 0 && out.down < 0);
  };
  tick(hold, true, at, follow);
  tick(fuse + 2, false, at, follow);
  return out;
};

ready(field.x, field.y);
const near = throwOne(8);
check(Math.abs(near.down - 8) < 1.5, `aimed 8 m: comes down at ${near.down.toFixed(1)} m`);
check(near.rest - near.down < 2.5, `and comes to rest close by (${near.rest.toFixed(1)} m)`);
check(near.peak > 2.5, `lobbed high on a short throw (peak ${near.peak.toFixed(1)} m over the ground)`);
const h = me().weapons.find((x) => x.w === GRENADE)!;
check(h.clip === 1 && h.ammo === 8 && me().reloadT === 0, `the next one in hand at once, no reload (clip ${h.clip}, ${h.ammo} more)`);

ready(field.x, field.y);
const far = throwOne(20);
check(Math.abs(far.down - 20) < 2, `aimed 20 m: comes down at ${far.down.toFixed(1)} m`);
check(far.rest - far.down < 2.5, `and comes to rest close by (${far.rest.toFixed(1)} m, it used to roll 6–10 m on)`);
check(far.peak > 4 && far.peak < 7.5, `a mid-range throw peaks 4–6 m over the hand (${far.peak.toFixed(1)} m over the ground)`);

ready(field.x, field.y);
const cooked = throwOne(14, 2);
check(cooked.thrownAfter > 1.9, `held, it isn't thrown till you let go (${cooked.thrownAfter.toFixed(2)} s)`);
check(Math.abs(cooked.boom - fuse) < 0.3, `cooked 2 s: goes off ${fuse} s after you began, not after the throw (${cooked.boom.toFixed(2)} s)`);

ready(field.x, field.y);
// (It goes off the tick it leaves the hand: nothing's seen flying, and the blast floors you.)
let floored = -1, t = 0;
tick(fuse + 0.5, true, 14, () => { t += 1 / 30; if (floored < 0 && me().down > 0) floored = t; });
check(floored > fuse - 0.1 && floored < fuse + 0.2 && w.projectiles.size === 0, `held past its fuse it goes off in your hand (floored at ${floored.toFixed(2)} s)`);
tick(3, false);

// Off a wall 7 m away: it comes back only a little.
let wall: { x: number; y: number } | null = null;
for (let k = 0; k < 6000 && !wall; k++) {
  const { x, y } = anywhere();
  const hit = w.statics.raycast(x, y, x + 7.5, y, 3);
  if (hit && hit.t > 0.88 && open(x, y, 2.5) && !w.statics.raycast(x, y, x - 8, y, 0.3) && Math.abs(hit.nx) > 0.9) wall = { x, y };
}
if (wall) {
  ready(wall.x, wall.y);
  const back = throwOne(14);
  const ends = back.at.x - wall.x;
  check(ends > 3, `thrown at a wall 7 m off, it comes to rest ${ends.toFixed(1)} m out, not at your feet`);
} else check(false, 'found a wall 7 m off to throw at');

// A wall between you and a blast takes it: around a building's corner, against the open.
let corner: { x: number; y: number } | null = null;
for (const b of w.city.buildings) {
  const { x0, y0, x1, y1 } = b.rect;
  if (b.obb || x1 - x0 < 8 || y1 - y0 < 8 || b.h < 3) continue;
  if (open(x0 - 1.5, y0 + 2.5, 1.2) && open(x0 + 2.5, y0 - 1.5, 1.2) && w.statics.raycast(x0 - 1.5, y0 + 2.5, x0 + 2.5, y0 - 1.5, 1)) { corner = { x: x0, y: y0 }; break; }
}
if (corner) {
  const hide = spawnPed(w, 0, corner.x + 2.5, corner.y - 1.5, 0, false), bare = spawnPed(w, 0, corner.x - 1.5 - 4, corner.y + 2.5 + 4, 0, false);
  tick(0.1, false); // (into the lookups)
  hide.body.x = corner.x + 2.5; hide.body.y = corner.y - 1.5; bare.body.x = corner.x - 5.5; bare.body.y = corner.y + 6.5;
  explode(w, corner.x - 1.5, corner.y + 2.5, 7, 160, 0);
  check(hide.hp === hide.spec.hp, `around the corner, the building takes the blast (hp ${hide.hp.toFixed(0)})`);
  check(bare.hp < bare.spec.hp, `as far off in the open, it doesn't (hp ${bare.hp.toFixed(0)})`);
} else check(false, 'found a building corner');

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
