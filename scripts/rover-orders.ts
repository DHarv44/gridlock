// Headless check of ordering by phone (ServiceSpec.rovers.shop; server systems/roverOrders.ts): an
// order costs its price and the fee, a robot rolls out of sight with it, comes to where you stand
// (and keeps after you if you move) and hands it over, bought; one order at a time; nothing off the
// app; robbed on the way and you're texted and refunded.
// `npx tsx scripts/rover-orders.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-orders-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { ITEMS, itemIndex, RULES, SERVICES, ZONES } = await import('../src/shared/packs');
const { orderRover } = await import('../src/server/game/systems/roverOrders');
const { roverCargo } = await import('../src/server/game/systems/rovers');
const { damagePed } = await import('../src/server/game/combat/damage');
const { saveGear } = await import('../src/server/game/items/gearSave');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('ORDER', RULES.citySeed);
room.stop();
const sent: string[] = [];
const joined = room.join('Hungry', { send: (m) => { sent.push(m); }, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const shop = SERVICES.find((s) => s.rovers?.shop)!.rovers!.shop!;
const block = w.city.blocks.find((b) => b.zone === ZONES.findIndex((z) => z.id === 'residential'))!;
me.body.x = (block.rect.x0 + block.rect.x1) / 2; me.body.y = block.rect.y0 + 1;
const tick = (s: number) => { for (let k = 0; k < s * 30; k++) { pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]); room.tick(); } };
/** The item in your pockets (bought), or lying at your feet (pockets full). */
const has = (id: string) => (JSON.stringify(saveGear(pl.gear)).match(new RegExp(`"i":"${id}"[^}]*"b":1`, 'g')) ?? []).length
  + [...w.pickups.values()].filter((k) => ITEMS[k.weapon]?.id === id && Math.hypot(k.x - me.body.x, k.y - me.body.y) < 4).length;
tick(3);

pl.cash = 200; pl.bank = 0;
const item = shop.items[0], price = ITEMS[itemIndex(item)].price! + shop.fee;
/** The robot that set out with the order just placed (rovers on their rounds may carry the same). */
const newRobot = (old: Set<number>) => [...w.peds.values()].find((p) => !old.has(p.id) && roverCargo(p) === item && p.spec.rover);
check(orderRover(w, pl, 'rocket_launcher') !== null, 'nothing off the app');
const before = has(item);
const first = new Set(w.peds.keys());
const err = orderRover(w, pl, item);
check(err === null && pl.cash === 200 - price, `ordered a ${item}: $${price} with the fee (cash ${pl.cash}${err ? `, ${err}` : ''})`);
check(sent.some((m) => m.includes('"t":"text"') && m.includes(shop.app)), `${shop.app} texts that it's on its way`);
check(orderRover(w, pl, item) !== null, 'one order at a time');
const robot = newRobot(first);
const far = robot ? Math.hypot(robot.body.x - me.body.x, robot.body.y - me.body.y) : 0;
check(!!robot && far >= 50, `a robot rolls out of sight with it (${far.toFixed(0)} m off)`);

// Partway there, you step along the street: it keeps after you.
let t = 0;
for (; t < 240 && has(item) === before; t += 5) {
  tick(5);
  if (t === 30) me.body.x += 20;
  if (process.argv.includes('--why') && robot && t % 20 === 0) {
    const g = robot.commute?.entrance;
    console.log(t, robot.dead, w.peds.has(robot.id), robot.ai?.task, Math.hypot(robot.body.x - me.body.x, robot.body.y - me.body.y).toFixed(1), g ? Math.hypot(g.x - me.body.x, g.y - me.body.y).toFixed(1) : 'no goal', roverCargo(robot));
  }
}
check(has(item) === before + 1, `it finds you and hands it over, bought (${t} s)`);
check(!!robot && roverCargo(robot) === undefined, 'its lid is empty after');

// Robbed on the way: texted and refunded.
pl.cash = 200;
sent.length = 0;
const old = new Set(w.peds.keys());
orderRover(w, pl, item);
const second = newRobot(old);
if (second) {
  damagePed(w, second, 5, me.id, { melee: true }); damagePed(w, second, 5, me.id, { melee: true });
  tick(4);
  check(pl.cash + pl.bank === 200 && sent.some((m) => m.includes('"t":"text"') && m.includes('refunded')), `robbed on the way: texted and refunded ($${pl.cash + pl.bank})`);
} else check(false, 'a second robot on its way');

console.log(failures ? `${failures} check(s) failed` : 'all order checks passed');
process.exit(failures ? 1 : 0);
