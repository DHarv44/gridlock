// Headless check of ordering by phone (ServiceSpec.rovers.shop; server systems/roverOrders.ts): an
// order costs its price and the fee, a robot rolls out of sight with it, comes to where you stand
// (and keeps after you if you move) and hands it over, bought; one order at a time; nothing off the
// app; the app told while it's out; robbed on the way and you're texted and refunded, but not when
// you broke it open yourself; in a car it asks you out, then gives up and refunds you; killed or
// busted with one out, it's still yours when you're back (the robot kept, however far off you come
// back); one that can't get to you gives up and refunds you; a car parked across its way and a crowd
// round it, it finds its way round; your pockets too full, it's never dropped: it says so once and
// waits, hands it over once there's room, or gives up and refunds you; standing on something there's
// no room for, you're told once; leaving the game with one out refunds you before you're saved.
// `npx tsx scripts/rover-orders.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-orders-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { ITEMS, itemIndex, PEDS, RULES, SERVICES, VEHICLES, ZONES } = await import('../src/shared/packs');
const { Mode, PK } = await import('../src/shared/protocol');
const { removePed, removeVehicle, seatPed, spawnPed, spawnVehicle, unseatPed } = await import('../src/server/game/factory');
const { cancelOrder, orderRover } = await import('../src/server/game/systems/roverOrders');
const { roverCargo } = await import('../src/server/game/systems/rovers');
const { damagePed, killPed } = await import('../src/server/game/combat/damage');
const { bust } = await import('../src/server/game/systems/players');
const { giveUp } = await import('../src/server/game/systems/revive'); // killed: down, then WASTED at once
const { carried, everything, isBought, stowItem } = await import('../src/server/game/items/gear');
const { setTask } = await import('../src/server/game/ai/tasks');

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
/** Your ped as it is now (a death or a bust gives you a new one). */
const self = () => w.peds.get(pl.pid) ?? me;
const tick = (s: number) => { for (let k = 0; k < s * 30; k++) { pl.queue.push([0, 0, 0, 0, 0, self().aim, 0, -1]); room.tick(); } };
/** How many of the item you've got on you, bought. */
const has = (id: string) => { let n = 0; for (const { t } of everything(pl.gear)) if (!('h' in t) && ITEMS[t.i].id === id && isBought(t)) n += t.n; return n; };
/** How many of it lie near your feet. */
const dropped = (id: string) => [...w.pickups.values()].filter((k) => ITEMS[k.weapon]?.id === id && Math.hypot(k.x - self().body.x, k.y - self().body.y) < 6).length;
tick(3);
// A day pack on your back: a meal doesn't fit in bare pockets (that case comes later). It holds a
// meal for each case up to then.
stowItem(carried(pl.gear), itemIndex('daypack'), 1, { gear: pl.gear });
const pack = pl.gear.slots.backpack;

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

/** Where your last snapshot puts your order's robot on your map (YouState.oc), if anywhere. */
const onMap = () => { const s = [...sent].reverse().find((m) => m.startsWith('{"t":"s"')); return s ? (JSON.parse(s).you?.oc as [number, number] | undefined) : undefined; };
tick(1);
const shown = onMap();
check(!!robot && !!shown && Math.hypot(shown[0] - robot.body.x, shown[1] - robot.body.y) < 3, `on its way, it's on your map (${shown?.join(', ')})`);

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
check(!!robot && roverCargo(robot) === undefined && !robot.persistent, 'its lid is empty after, and it\'s an ordinary robot again');
tick(1);
check(!onMap(), 'handed over, it\'s off your map');

/** The app's told an order is out (with its robot's name), or that it's over (''). */
const told = (robot: string) => sent.some((m) => m.includes('"t":"orderOut"') && m.includes(`"robot":"${robot}"`));
check(!!robot && told(robot.npcName ?? 'a robot') && told(''), `the app was told it was out with ${robot?.npcName}, then that it was over`);
const texted = (bit: string) => sent.some((m) => m.includes('"t":"text"') && m.includes(bit));
/** A fresh order, and the robot that set out with it. */
const another = () => {
  pl.cash = 200; pl.bank = 0;
  sent.length = 0;
  const old = new Set(w.peds.keys());
  orderRover(w, pl, item);
  return newRobot(old);
};
/** Breaks a robot's lid with blows from `by`. */
const smash = (r: NonNullable<typeof robot>, by: number) => { for (let k = 0; k < 6 && roverCargo(r); k++) damagePed(w, r, 5, by, { melee: true }); };

// Robbed on the way by someone else: texted and refunded.
const second = another();
const thief = spawnPed(w, PEDS.findIndex((p) => p.behaviour === 'civilian'), me.body.x + 40, me.body.y);
if (second) {
  smash(second, thief.id);
  tick(4);
  check(pl.cash + pl.bank === 200 && texted('refunded') && told(''), `robbed on the way: texted and refunded ($${pl.cash + pl.bank})`);
  check(!onMap(), 'refunded, it\'s off your map');
} else check(false, 'a second robot on its way');

// Its lid broken open by the one who ordered it: they've got it, so no refund.
const third = another();
if (third) {
  smash(third, me.id);
  tick(4);
  check(pl.cash + pl.bank === 200 - price && texted('yourself') && !texted('refunded') && told(''), `you broke your own order open: no refund ($${pl.cash + pl.bank})`);
} else check(false, 'a third robot on its way');

// In a car: it can't hand over, asks you out once it's caught up, and gives up after a while.
const fourth = another();
const carType = VEHICLES.findIndex((v) => v.movement === 'wheels' && !v.trailer);
const car = carType >= 0 ? spawnVehicle(w, carType, me.body.x, me.body.y, 0) : undefined;
if (fourth && car) {
  seatPed(w, me, car, 0);
  pl.mode = Mode.Driver;
  let asked = -1, s = 0;
  for (; s < 300 && pl.bank === 0; s += 5) { tick(5); if (asked < 0 && texted('Step out')) asked = s; }
  check(asked >= 0 && fourth.ai?.task !== 'flee', `in a car it asks you to step out (${asked} s)`);
  check(pl.cash + pl.bank === 200 && texted('in a vehicle') && told(''), `...and after a few minutes in it, you're refunded (${s} s, $${pl.cash + pl.bank})`);
  unseatPed(w, me);
  pl.mode = Mode.Foot;
} else check(false, `a fourth robot on its way and a car to sit in (${!!fourth}, ${!!car})`);

// Killed, or busted, with an order out: the order's still yours once you're back on your feet (with
// a new ped), and the robot hands it over when you're with it. (You're put beside it: how it finds
// its way across town is the first check's business.)
for (const how of ['killed', 'busted'] as const) {
  const robot = another();
  const was = self();
  if (how === 'killed') { killPed(w, was, null); giveUp(w, pl); } else bust(w, pl, was);
  let s = 0;
  for (; s < 30 && self() === was; s++) tick(1);
  const fresh = self(), held = has(item);
  if (robot) { fresh.body.x = robot.body.x + 1; fresh.body.y = robot.body.y; }
  for (; s < 60 && !told(''); s++) tick(1);
  if (process.argv.includes('--why')) console.log(how, sent.filter((m) => m.includes('"t":"text"') || m.includes('orderOut')).map((m) => m.slice(0, 160)));
  check(!!robot && fresh !== was && has(item) === held + 1 && !texted('refunded') && told('') && !robot.persistent,
    `${how} with an order out: back on your feet it's still yours, and handed over (${s} s)`);
}

// Killed in a fight with it nearby: it's knocked down and running off when you die. Back on your
// feet, it sets off for where you are now all the same; kept running off (the fight goes on) it
// doesn't give up on you, since that time isn't it failing to get to you; then it hands it over.
{
  const robot = another();
  const was = self();
  if (robot) { robot.down = 3; setTask(robot, 'flee', was.id, was.body.x, was.body.y); }
  killPed(w, was, null);
  giveUp(w, pl);
  let s = 0;
  for (; s < 30 && self() === was; s++) tick(1);
  const fresh = self();
  tick(5); s += 5;
  const goal = robot?.commute?.entrance;
  const headed = !!goal && Math.hypot(goal.x - fresh.body.x, goal.y - fresh.body.y) < 3;
  check(!!robot && fresh !== was && headed && robot.ai?.task === 'wander',
    `killed in a fight, it knocked down and running off: back on your feet it sets off for you (${goal ? Math.hypot(goal.x - fresh.body.x, goal.y - fresh.body.y).toFixed(1) : 'no goal'} m)`);
  for (let k = 0; k < 200 && robot && !told(''); k++, s++) { tick(1); setTask(robot, 'flee', fresh.id, fresh.body.x, fresh.body.y); }
  check(!told(''), `kept running off for 200 s, it doesn't give up on you (${s} s)`);
  const held = has(item);
  if (robot) { setTask(robot, 'none'); fresh.body.x = robot.body.x + 1; fresh.body.y = robot.body.y; }
  for (let k = 0; k < 30 && !told(''); k++) tick(1);
  check(has(item) === held + 1 && !texted('refunded') && told(''), '...and once it can, it hands it over');
}

// One that can't get to you (held where it is, as if it had no way through): it gives up after a
// few minutes of getting no nearer, and you're texted and refunded.
const stuck = another();
if (stuck) {
  const spot = { x: stuck.body.x, y: stuck.body.y };
  let s = 0;
  for (; s < 400 && !told(''); s++) { tick(1); stuck.body.x = spot.x; stuck.body.y = spot.y; }
  check(s >= 175 && s <= 200 && pl.cash + pl.bank === 200 && texted('refunded') && !stuck.persistent,
    `a robot that can't reach you gives up and you're refunded (${s} s, $${pl.cash + pl.bank})`);
} else check(false, 'a robot on its way that can\'t reach you');

// A car parked across its way and a crowd round it (a police stop, a death scene): it doesn't push at
// them till it gives up, it goes round, out to the side and on, and hands it over.
{
  // (Clear of the law and out of harm's way from what went on before: it's the robot being looked at.)
  pl.heat = pl.wanted = 0; pl.god = true;
  const robot = another();
  let s = 0;
  // The way it's going: on the sidewalk, how far it's come in the last 2 s.
  let dx = 1, dy = 0;
  for (; s < 40 && robot; s += 2) {
    const was = { x: robot.body.x, y: robot.body.y };
    tick(2);
    const run = Math.hypot(robot.body.x - was.x, robot.body.y - was.y);
    if (run > 2.5 && !w.map.onRoad(robot.body.x, robot.body.y)) { dx = (robot.body.x - was.x) / run; dy = (robot.body.y - was.y) / run; break; }
  }
  const b = robot?.body;
  const block = b && carType >= 0 ? spawnVehicle(w, carType, b.x + dx * 6, b.y + dy * 6, Math.atan2(dy, dx) + Math.PI / 2) : undefined;
  const parked = block && { x: block.body.x, y: block.body.y, a: block.body.angle };
  const crowd: { p: ReturnType<typeof spawnPed>; x: number; y: number }[] = [];
  if (block) {
    // Shoulder to shoulder on from its two ends, out to the road one way and a wall the other (up to
    // six a side): nobody gets by on the sidewalk.
    const civilian = PEDS.findIndex((q) => q.behaviour === 'civilian');
    for (const side of [1, -1]) {
      for (let k = 0, along = block.spec.length / 2 + 0.45; k < 6; k++, along += 0.75) {
        const x = block.body.x - dy * along * side, y = block.body.y + dx * along * side;
        if (w.map.onRoad(x, y) || w.statics.resolveCircle({ x, y }, 0.3)) break;
        crowd.push({ p: spawnPed(w, civilian, x, y), x, y });
      }
    }
  }
  // (How long it then takes to reach you depends on how far off you are: up to a few hundred meters.)
  const held = has(item), from = s;
  let past = -1;
  for (; s < from + 400 && robot && !told(''); s++) {
    tick(1);
    if (past < 0 && block && Math.hypot(robot.body.x - block.body.x, robot.body.y - block.body.y) > 12) past = s - from;
    if (block && parked) { block.body.x = parked.x; block.body.y = parked.y; block.body.angle = parked.a; block.body.vx = block.body.vy = 0; }
    for (const c of crowd) { c.p.body.x = c.x; c.p.body.y = c.y; c.p.body.vx = c.p.body.vy = 0; if (c.p.ai) setTask(c.p, 'stand'); }
    if (process.argv.includes('--why') && (s - from) % 5 === 0) {
      console.log('blocked', s - from, robot.ai?.task, robot.ai?.post?.doing ?? '', 'you', Math.hypot(robot.body.x - self().body.x, robot.body.y - self().body.y).toFixed(1),
        'car', block ? Math.hypot(robot.body.x - block.body.x, robot.body.y - block.body.y).toFixed(1) : '-', w.map.onRoad(robot.body.x, robot.body.y) ? 'road' : 'walk',
        `wanted ${pl.wanted}${pl.jailed ? ' jailed' : ''}${self().dead ? ' dead' : ''}`);
    }
  }
  check(!!block && past >= 0 && past < 60, `a car parked across its way and a crowd round it: it finds its way round (${past} s)`);
  check(has(item) === held + 1 && !texted('refunded'), `...and hands it over (${s - from} s after)`);
  if (block) removeVehicle(w, block);
  for (const c of crowd) removePed(w, c.p);
  if (!told('')) cancelOrder(w, pl);
  pl.god = false;
}

// Your pockets too full for it: it's never dropped. It says so once and stays with you, and hands
// it over once you've made room; or, if you don't, gives up and refunds you.
const roomTexts = () => sent.filter((m) => m.includes('"t":"text"') && m.includes('Make some room')).length;
for (const room of [true, false]) {
  delete pl.gear.slots.backpack;
  const robot = another();
  const held = has(item);
  let s = 0;
  for (; s < 30 && roomTexts() === 0; s++) { if (robot) { self().body.x = robot.body.x + 1; self().body.y = robot.body.y; } tick(1); }
  for (let k = 0; k < 20; k++, s++) tick(1);
  check(roomTexts() === 1 && !told('') && dropped(item) === 0 && has(item) === held,
    `pockets too full: it says so once, keeps it and waits with you (${roomTexts()} text(s) in ${s} s, ${dropped(item)} dropped)`);
  if (room) {
    // (A fresh pack on: the first one's full of earlier orders.)
    stowItem(carried(pl.gear), itemIndex('daypack'), 1, { gear: pl.gear });
    for (let k = 0; k < 10 && !told(''); k++) tick(1);
    check(has(item) === held + 1 && !texted('refunded'), '...and once you\'ve made room, it hands it over');
  } else {
    pl.cash = 0; pl.bank = 0;
    for (; s < 200 && !told(''); s++) tick(1);
    check(s >= 85 && s <= 120 && pl.bank === price && texted('no room on you') && dropped(item) === 0 && has(item) === held && !!robot && !robot.persistent,
      `...or, with no room made, it gives up and you're refunded ($${pl.bank} in ${s} s)`);
  }
}
pl.gear.slots.backpack = pack;

// Standing on something there's no room for: told once, not over and over.
{
  delete pl.gear.slots.backpack;
  const id = w.id();
  w.pickups.set(id, { id, kind: 'pickup', type: PK.item, x: self().body.x, y: self().body.y, value: 1, weapon: itemIndex(item), life: 240 });
  const before = sent.filter((m) => m.includes('No room for the')).length;
  tick(20);
  const said = sent.filter((m) => m.includes('No room for the')).length - before;
  check(said === 1, `standing on a ${item} there's no room for: told once in 20 s (${said})`);
  w.pickups.delete(id);
  pl.gear.slots.backpack = pack;
}

// Leaving the game with an order out: refunded before you're saved.
const fifth = another();
const key = pl.ownerKey;
room.leave(pl);
const saved = (room as unknown as { profiles: Record<string, { cash: number; bank: number }> }).profiles[key];
check(!!fifth && saved.cash + saved.bank === 200, `leaving with an order out, you're refunded before you're saved ($${saved.cash + saved.bank})`);

console.log(failures ? `${failures} check(s) failed` : 'all order checks passed');
process.exit(failures ? 1 : 0);
