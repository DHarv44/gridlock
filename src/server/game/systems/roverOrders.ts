// Ordering by phone (ServiceSpec.rovers.shop: Bayhaven's Swiftbox app; client hud/phoneOrders.ts):
// pick something off the app, pay its price and the delivery fee (cash first, then the bank), and a
// robot rolls out of sight with it in its lid and comes to wherever you are on foot, the way anyone
// walking would (ai/commute.ts), keeping after you if you move. Reach you and it hands it over: it's
// yours, bought (kept through death and busts). Your pockets too full for it, it's never dropped: it
// says so, keeps it and stays with you till you make room, and after a while gives up and refunds
// you. Robbed or wrecked on the way, or gone, and the firm texts you and refunds you (unless the one
// who broke it open was you: it's yours then). In a vehicle it can't hand over: it asks you to step
// out, and after a while gives up and refunds you. Leave the game with it still out and you're
// refunded on the way out. An order that can't arrive (a spot it can't find its way to, a cell) is
// given up and refunded after a while. One order at a time; the app is told while one's out (S2C
// orderOut).
import { dist } from '../../../shared/math';
import { ITEMS, itemIndex, SERVICES } from '../../../shared/packs';
import { Mode, type S2C } from '../../../shared/protocol';
import { footDestination, interruptCommute } from '../ai/commute';
import { setTask } from '../ai/tasks';
import type { Ped, Player } from '../entities';
import { carried, stowItem } from '../items/gear';
import { textTo } from '../missions/cell';
import type { World } from '../world';
import { roverSays } from './roverTalk';
import { doors, endErrand, launchErrand, roverCargo, roverOpen, roverOpenedBy, stepOf } from './rovers';

/** How near it hands over (m); how far you move before it's set a new course for you (m), and how
 *  often at most it does (s); how far off it looks for a door to head for first (m). */
const HAND = 2.2, MOVED = 8, REPLAN = 3, NEAR_DOOR = 80;
/** How near it's come before it asks you out of your vehicle (m); how long in one at a stretch
 *  before it gives up (s). */
const ASK = 25, CAR_WAIT = 180;
/** It gives up and you're refunded: this long after the order however it's going (s), or after this
 *  long free to come for you (s) without getting PROGRESS m nearer (you moving off starts that over;
 *  time it's fleeing, in a fight or knocked down, or you're dead or in a vehicle, doesn't count). */
const MAX_ORDER = 600, STUCK = 180, PROGRESS = 5;
/** It reaches you with your pockets too full for the order: it says so once and stays with you, and
 *  hands it over once it fits; after this long (s) it gives up and you're refunded. */
const FULL_WAIT = 90, KEEP_BY = 15;

/** `placed`: when it was ordered; `best`: the nearest it's come, and `stuck` how long (s) it's been
 *  free to come since; `last`: the last tick it was looked at; `pid`: your ped then (a new one after
 *  a death or a bust), and `fresh`: you're back with a new one and it's to set off for you whatever
 *  it's doing; `car`: since when you've been in a vehicle (cleared on foot); `asked`: it's asked you
 *  out; `full`: since when it's been with you and the order hasn't fit on you. */
interface Order {
  robot: number; item: string; price: number; to?: { x: number; y: number }; at: number;
  placed: number; best: number; stuck: number; last: number; pid: number; fresh?: boolean; car?: number; asked?: boolean;
  full?: number;
}
/** Each world's orders, by who placed them: the player, not their ped, so an order follows them
 *  through a death or a bust (respawning gives them a new ped). */
const books = new WeakMap<World, Map<Player, Order>>();
const ordersOf = (w: World): Map<Player, Order> => {
  let m = books.get(w);
  if (!m) books.set(w, (m = new Map()));
  return m;
};

const shopOf = () => SERVICES.find((s) => s.rovers?.shop)?.rovers?.shop;
const nameOf = (id: string) => (ITEMS[itemIndex(id)]?.name ?? id).toLowerCase();
/** The app's told: an order's out with `robot`, or (''), it's over. */
const tellApp = (pl: Player, robot: string) => pl.send({ t: 'orderOut', robot } satisfies S2C);

/** An order's over: off the book, its robot back on its rounds, the app free again. */
function close(w: World, pl: Player, robot: Ped | undefined): void {
  ordersOf(w).delete(pl);
  letGo(w, robot);
  tellApp(pl, '');
}

/** Its robot's off the errand: back on its rounds, or, wrecked, left to be cleared like any other. */
function letGo(w: World, robot: Ped | undefined): void {
  if (robot?.dead) robot.persistent = false;
  else if (robot) endErrand(w, robot);
}

/** Where `pl`'s order's robot is while it's on its way (for their map, systems/snapshot.ts); null once
 *  it's handed over, refunded or wrecked. */
export function orderComing(w: World, pl: Player): { x: number; y: number } | null {
  const o = ordersOf(w).get(pl), robot = o && w.peds.get(o.robot);
  return robot && !robot.dead ? robot.body : null;
}

/** `pl` is leaving the game with an order still out: refunded to the bank before they're saved. */
export function cancelOrder(w: World, pl: Player): void {
  const o = ordersOf(w).get(pl);
  if (!o) return;
  ordersOf(w).delete(pl);
  pl.bank += o.price;
  letGo(w, w.peds.get(o.robot));
}

/** `pl` orders item `id` off the app. An error to show, or null. */
export function orderRover(w: World, pl: Player, id: string): string | null {
  const shop = shopOf(), p = w.peds.get(pl.pid);
  if (!shop) return 'Nothing to order here.';
  if (!p || p.dead || pl.mode >= Mode.Dead) return 'Not now.';
  const spec = ITEMS[itemIndex(id)];
  if (!spec?.price || !shop.items.includes(id)) return 'Not on the app.';
  if (ordersOf(w).has(pl)) return 'You already have an order on its way.';
  const price = spec.price + shop.fee;
  if (pl.cash + pl.bank < price) return 'Not enough money.';
  const pos = w.pedPos(p);
  const robot = launchErrand(w, pos.x, pos.y, id, pl.pid);
  if (!robot) return 'No robot free just now. Try again in a moment.';
  const fromCash = Math.min(pl.cash, price);
  pl.cash -= fromCash;
  pl.bank -= price - fromCash;
  w.notify('money', `${shop.app} · ${spec.name} · -$${price}`, pl);
  ordersOf(w).set(pl, { robot: robot.id, item: id, price, at: -REPLAN, placed: w.time, best: Infinity, stuck: 0, last: w.time, pid: pl.pid });
  textTo(pl, shop.app, shop.placed.replace('{item}', nameOf(id)).replace('{robot}', robot.npcName ?? 'a robot'));
  tellApp(pl, robot.npcName ?? 'a robot');
  return null;
}

/** Sets it off toward `to`: by the street to the door nearest you, then over to where you stand. */
function steer(w: World, robot: Ped, to: { x: number; y: number }): void {
  let best: { id: number; d: number } | undefined;
  for (const l of doors(w.city)) {
    const s = stepOf(l), d = dist(s.x, s.y, to.x, to.y);
    if (d < NEAR_DOOR && (!best || d < best.d)) best = { id: l.id, d };
  }
  interruptCommute(robot);
  delete robot.commute;
  robot.ai!.post = null;
  if (best) robot.commute = { ...footDestination(w, best.id), entrance: { x: to.x, y: to.y }, indoors: false };
  setTask(robot, 'wander');
}

/** Each population tick: robots on an order head for whoever ordered, hand it over when they reach
 *  them, and an order that can't be delivered is refunded. */
export function runOrders(w: World): void {
  const book = ordersOf(w), shop = shopOf();
  if (!shop) return;
  for (const [pl, o] of book) {
    const robot = w.peds.get(o.robot);
    // (Gone without leaving properly: a leaving player's refunded on the way out, cancelOrder.)
    if (w.players.get(pl.id) !== pl) { book.delete(pl); letGo(w, robot); continue; }
    const dt = w.time - o.last;
    o.last = w.time;
    // Out too long, or getting no nearer (it can't find its way to you, or you're in a cell): it
    // gives up, as if it were lost.
    const gaveUp = w.time - o.placed >= MAX_ORDER || o.stuck >= STUCK;
    if (gaveUp || !robot || robot.dead || roverOpen(robot) || roverCargo(robot) !== o.item) {
      // Broken open by whoever ordered it: it's theirs already (out of its lid), so no refund.
      const own = !!robot && roverOpen(robot) && roverOpenedBy(robot) === pl.pid;
      if (!own) pl.bank += o.price;
      textTo(pl, shop.app, (own ? shop.opened : o.full !== undefined ? shop.full : shop.lost).replace('{item}', nameOf(o.item)));
      close(w, pl, robot);
      continue;
    }
    // Their ped as it is now (a death or a bust gives them a new one).
    const you = w.peds.get(pl.pid);
    if (!you || you.dead) continue;
    // Back from a death or a bust (a new ped, likely across town): it sets off for you afresh,
    // whatever the fight left it doing, and how near it's come counts from here.
    if (o.pid !== pl.pid) { o.pid = pl.pid; o.fresh = true; o.best = Infinity; o.stuck = 0; }
    if (robot.down > 0) continue;
    const at = w.pedPos(you), d = dist(at.x, at.y, robot.body.x, robot.body.y);
    if (d < HAND && !you.vehicle) {
      if (handOver(w, pl, robot, o)) { close(w, pl, undefined); continue; }
      // You don't have room for it: it says so once, keeps it and stays with you till it fits.
      if (o.full === undefined) {
        o.full = w.time;
        textTo(pl, shop.app, shop.makeRoom.replace('{robot}', robot.npcName ?? 'your robot').replace('{item}', nameOf(o.item)));
      }
    }
    if (o.full !== undefined) {
      if (w.time - o.full >= FULL_WAIT) {
        pl.bank += o.price;
        textTo(pl, shop.app, shop.full.replace('{item}', nameOf(o.item)));
        close(w, pl, robot);
        continue;
      }
      // (Waiting on you to make room has its own limit.)
      o.best = d; o.stuck = 0;
      // It keeps beside you, straight after you if you step off, so it's there once you've room.
      if (d < KEEP_BY) {
        if (robot.ai?.task !== 'stand') { interruptCommute(robot); delete robot.commute; setTask(robot, 'stand'); }
        robot.ai!.post = { x: at.x, y: at.y, angle: robot.body.angle, doing: 'Waiting for you to make room' };
        delete o.to;
        continue;
      }
    }
    // In a vehicle it can't hand over: once it's caught up it asks you out, and after long enough
    // in one it gives up and you're refunded.
    if (you.vehicle) {
      o.car ??= w.time;
      if (!o.asked && d < ASK) { o.asked = true; textTo(pl, shop.app, shop.stepOut.replace('{robot}', robot.npcName ?? 'your robot')); }
      if (w.time - o.car >= CAR_WAIT) {
        pl.bank += o.price;
        textTo(pl, shop.app, shop.waited.replace('{item}', nameOf(o.item)));
        close(w, pl, robot);
        continue;
      }
      // (The wait in a vehicle has its own limit: getting nearer counts from when you're out.)
      o.best = d; o.stuck = 0;
    } else delete o.car;
    const busy = robot.ai?.task === 'flee' || robot.ai?.task === 'chat' || robot.ai?.task === 'attack';
    if (d < o.best - PROGRESS) { o.best = d; o.stuck = 0; }
    else if (!busy && !you.vehicle) o.stuck += dt;
    const youMoved = !o.to || dist(o.to.x, o.to.y, at.x, at.y) > MOVED;
    const due = (youMoved || robot.ai?.task !== 'wander' || !robot.commute) && w.time - o.at >= REPLAN;
    if (o.fresh || (!busy && due)) {
      // Somewhere new to get to: how near it's come counts from here.
      if (youMoved) { o.best = d; o.stuck = 0; }
      delete o.fresh;
      o.to = { x: at.x, y: at.y };
      o.at = w.time;
      steer(w, robot, o.to);
    }
  }
}

/** It reaches you: the order goes into your pockets, bought. False, and it keeps it, if it won't fit
 *  (never dropped: a paid order isn't to be lost). */
function handOver(w: World, pl: Player, robot: Ped, o: Order): boolean {
  if (!stowItem(carried(pl.gear), itemIndex(o.item), 1, { bought: true, gear: pl.gear })) return false;
  w.onGear(pl);
  roverSays(w, robot, 'drop', pl);
  endErrand(w, robot);
  return true;
}
