// Headless check of fire on people (server systems/projectiles.ts updateFires, combat/damage.ts): a
// molotov's six patches all over you hit once a pulse, not six times; standing in it you last a few
// seconds, not under one; armor takes part of fire; stepping out, you burn on a while, then go out.
// `npx tsx scripts/molotov-fire.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-fire-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, ZONES } = await import('../src/shared/packs');
const { spawnFire } = await import('../src/server/game/combat/damage');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('FIRE', RULES.citySeed);
room.stop();
const joined = room.join('Singed', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const self = () => w.peds.get(pl.pid)!;
const block = w.city.blocks.find((b) => b.zone === ZONES.findIndex((z) => z.id === 'residential'))!;
const spot = { x: (block.rect.x0 + block.rect.x1) / 2, y: block.rect.y0 + 1 };
const tick = (s: number, each?: () => void) => {
  for (let k = 0; k < s * 30; k++) { pl.queue.push([0, 0, 0, 0, 0, self().aim, 0, -1]); room.tick(); each?.(); }
};
/** Stand at the spot, healed, out of trouble, with `armor`. */
const ready = (armor: number) => {
  const me = self();
  me.body.x = spot.x; me.body.y = spot.y; me.body.vx = me.body.vy = 0;
  me.hp = 100; me.armor = armor; me.burning = 0;
  pl.heat = pl.wanted = 0;
  w.fires.clear();
};
/** A molotov's worth of fire (projectiles.ts detonate: six patches), every patch right on you. */
const molotov = () => { for (let k = 0; k < 6; k++) spawnFire(w, spot.x + (k % 3 - 1) * 0.3, spot.y + (k % 2) * 0.3, 2, 10, 0); };
tick(2);

// Armor takes part of it: both go down.
ready(100);
molotov();
tick(2);
const withArmor = self();
check(withArmor.armor < 100 && withArmor.armor > 0, `armor takes part of fire (armor ${withArmor.armor.toFixed(0)})`);
check(withArmor.hp < 100 && withArmor.hp > 60, `some burns through to health (hp ${withArmor.hp.toFixed(0)})`);

// Stepping out: still burning a moment, out within a few seconds.
self().body.x += 30;
tick(0.5);
check(self().burning > 0, 'still burning just after stepping out');
tick(3.5);
check(self().burning <= 0, 'out a few seconds later');

// Six patches over you, no armor: one hit a pulse (4), however many overlap, plus the burn. Last,
// as it kills you.
ready(0);
molotov();
let worst = 0, last = self().hp, died = -1, t = 0;
tick(4, () => {
  t += 1 / 30;
  const me = self();
  worst = Math.max(worst, last - me.hp);
  last = me.hp;
  if (died < 0 && (me.hp <= 0 || me.dead)) died = t;
});
check(worst < 6, `no more than one fire hit in a tick (worst ${worst.toFixed(1)} hp; six patches used to take 24)`);
check(died < 0 || died > 3, `standing in it you last over 3 s (${died < 0 ? `alive at 4 s, ${self().hp.toFixed(0)} hp` : `died at ${died.toFixed(2)} s`})`);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
