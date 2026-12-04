// Ordering by phone (ServiceSpec.rovers.shop: Bayhaven's Swiftbox app; client hud/phoneOrders.ts):
// pick something off the app, pay its price and the delivery fee (cash first, then the bank), and a
// robot rolls out of sight with it in its lid and comes to wherever you are on foot, the way anyone
// walking would (ai/commute.ts), keeping after you if you move. Reach you and it hands it over: it's
// yours, bought (kept through death and busts). Robbed or wrecked on the way, or gone, and the firm
// texts you and refunds you. One order at a time.
import { dist } from '../../../shared/math';
import { ITEMS, itemIndex, SERVICES } from '../../../shared/packs';
import { Mode, PK } from '../../../shared/protocol';
import { footDestination, interruptCommute } from '../ai/commute';
import { setTask } from '../ai/tasks';
import type { Ped, Player } from '../entities';
import { carried, stowItem } from '../items/gear';
import { textTo } from '../missions/cell';
import type { World } from '../world';
import { roverSays } from './roverTalk';
import { doors, endErrand, launchErrand, roverCargo, roverOpen, stepOf } from './rovers';

/** How near it hands over (m); how far you move before it's set a new course for you (m), and how
 *  often at most it does (s); how far off it looks for a door to head for first (m). */
const HAND = 2.2, MOVED = 8, REPLAN = 3, NEAR_DOOR = 80;

interface Order { robot: number; item: string; price: number; to?: { x: number; y: number }; at: number }
const books = new WeakMap<World, Map<number, Order>>();
const ordersOf = (w: World): Map<number, Order> => {
  let m = books.get(w);
  if (!m) books.set(w, (m = new Map()));
  return m;
};

const shopOf = () => SERVICES.find((s) => s.rovers?.shop)?.rovers?.shop;
const nameOf = (id: string) => (ITEMS[itemIndex(id)]?.name ?? id).toLowerCase();

/** `pl` orders item `id` off the app. An error to show, or null. */
export function orderRover(w: World, pl: Player, id: string): string | null {
  const shop = shopOf(), p = w.peds.get(pl.pid);
  if (!shop) return 'Nothing to order here.';
  if (!p || p.dead || pl.mode >= Mode.Dead) return 'Not now.';
  const spec = ITEMS[itemIndex(id)];
  if (!spec?.price || !shop.items.includes(id)) return 'Not on the app.';
  if (ordersOf(w).has(pl.pid)) return 'You\'ve an order on its way already.';
  const price = spec.price + shop.fee;
  if (pl.cash + pl.bank < price) return 'Not enough money.';
  const pos = w.pedPos(p);
  const robot = launchErrand(w, pos.x, pos.y, id, pl.pid);
  if (!robot) return 'No robot free just now. Try again in a moment.';
  const fromCash = Math.min(pl.cash, price);
  pl.cash -= fromCash;
  pl.bank -= price - fromCash;
  w.notify('money', `${shop.app} · ${spec.name} · -$${price}`, pl);
  ordersOf(w).set(pl.pid, { robot: robot.id, item: id, price, at: -REPLAN });
  textTo(pl, shop.app, shop.placed.replace('{item}', nameOf(id)).replace('{robot}', robot.npcName ?? 'a robot'));
  return null;
}

/** Sets it off towards `to`: by the street to the door nearest you, then over to where you stand. */
function steer(w: World, robot: Ped, to: { x: number; y: number }): void {
  let best: { id: number; d: number } | undefined;
  for (const l of doors(w.city)) {
    const s = stepOf(l), d = dist(s.x, s.y, to.x, to.y);
    if (d < NEAR_DOOR && (!best || d < best.d)) best = { id: l.id, d };
  }
  interruptCommute(robot);
  delete robot.commute;
  if (best) robot.commute = { ...footDestination(w, best.id), entrance: { x: to.x, y: to.y }, indoors: false };
  setTask(robot, 'wander');
}

/** Each population tick: robots on an order head for whoever ordered, hand it over when they reach
 *  them, and an order that can't be delivered is refunded. */
export function runOrders(w: World): void {
  const book = ordersOf(w), shop = shopOf();
  if (!shop) return;
  for (const [pid, o] of book) {
    const pl = [...w.players.values()].find((q) => q.pid === pid);
    const robot = w.peds.get(o.robot);
    if (!pl) { book.delete(pid); if (robot) endErrand(w, robot); continue; }
    if (!robot || robot.dead || roverOpen(robot) || roverCargo(robot) !== o.item) {
      book.delete(pid);
      pl.bank += o.price;
      textTo(pl, shop.app, shop.lost.replace('{item}', nameOf(o.item)));
      if (robot && !robot.dead) endErrand(w, robot);
      continue;
    }
    const you = w.peds.get(pl.pid);
    if (!you || you.dead || robot.down > 0) continue;
    const at = w.pedPos(you), d = dist(at.x, at.y, robot.body.x, robot.body.y);
    if (d < HAND && !you.vehicle) { handOver(w, pl, robot, o); book.delete(pid); continue; }
    const busy = robot.ai?.task === 'flee' || robot.ai?.task === 'chat' || robot.ai?.task === 'attack';
    const moved = !o.to || dist(o.to.x, o.to.y, at.x, at.y) > MOVED || robot.ai?.task !== 'wander' || !robot.commute;
    if (!busy && moved && w.time - o.at >= REPLAN) {
      o.to = { x: at.x, y: at.y };
      o.at = w.time;
      steer(w, robot, o.to);
    }
  }
}

/** It reaches you: the order goes into your pockets (at your feet if they're full), bought. */
function handOver(w: World, pl: Player, robot: Ped, o: Order): void {
  const i = itemIndex(o.item);
  if (!stowItem(carried(pl.gear), i, 1, { bought: true, gear: pl.gear })) {
    const id = w.id();
    w.pickups.set(id, { id, kind: 'pickup', type: PK.item, x: robot.body.x, y: robot.body.y, value: 1, weapon: i, life: 240 });
  }
  w.onGear(pl);
  roverSays(w, robot, 'drop', pl);
  endErrand(w, robot);
}
