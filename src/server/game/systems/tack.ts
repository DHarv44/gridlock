// What a horse's tack does (the verbs; the nouns are packs TACK, shared/tack.ts howItRides). Only
// where the pack has tack at all: a universe without it rides its horses as they are.
//  - Any horse can be ridden. Nothing on its head: by the mane (packs BARE_RIDES.mane), no faster
//    than a canter, slow to answer a turn and easily thrown. A halter: no faster than a canter. A
//    bridle: anything.
//  - Its saddle sets its gallop's top speed (Controls.pace), the wind a gallop spends and how
//    readily it throws you when it rears; bareback (BARE_RIDES.bareback) is the slowest, thirstiest
//    and least secure. Both bare: the worst of both.
//  - Led on foot: whistle with your horse at your side and it follows at your shoulder; whistle
//    again to let it go.
//  - Shoes: it goes lame later. A treat: it keeps its nerve for a game day. An owner's grooming
//    kit: it mends faster.
import { HORSE_GOODS, RULES, TACK } from '../../../shared/packs';
import { angleDiff, clamp } from '../../../shared/math';
import { howItRides, type HowItRides } from '../../../shared/tack';
import type { Player, Vehicle } from '../entities';
import type { World } from '../world';

const AS_BRED: HowItRides = { speed: 1, wind: 1, buck: 1, steer: 1, reins: 'gallop', lame: 1, mane: false };

/** Its tack matters (a saddle horse, where the pack has tack). */
export const tacked = (v: Vehicle): boolean => TACK.length > 0 && !!v.spec.comesWhenCalled;
export const rides = (v: Vehicle): HowItRides => tacked(v) ? howItRides(v.tack) : AS_BRED;

/** Holds a player's controls to what its tack allows (after reinIn, before it steps). */
export function reinByTack(v: Vehicle): void {
  if (!tacked(v)) return;
  const r = rides(v);
  v.ctl.pace = r.speed;
  v.ctl.steer *= r.steer;
  if (r.reins !== 'gallop') v.ctl.sprint = false;
}

/** Just got on: the first time with nothing on its head, one line to say how it'll ride. */
export function mounted(w: World, pl: Player, v: Vehicle): void {
  if (pl.maneTold || !rides(v).mane) return;
  pl.maneTold = true;
  w.notify('info', v.tack?.saddle ? 'Riding by the mane.' : 'Riding bareback, by the mane.', pl);
}

/** How near your horse has to be to take it by the lead (m). */
const LEAD_REACH = 3.5;

/** The whistle with your horse at your side: you take it by the lead (one at a time), or let go of
 *  the one you're leading. True if that's what the whistle did. */
export function leadAtHand(w: World, pl: Player): boolean {
  const led = [...w.vehicles.values()].filter((o) => o.ledBy === pl.id);
  if (led.length) { for (const o of led) letGo(o); w.notify('info', 'You let it go.', pl); return true; }
  const p = w.peds.get(pl.pid);
  if (!p || p.vehicle || p.dead) return false;
  const at = w.pedPos(p);
  let v: Vehicle | undefined, best = LEAD_REACH;
  for (const o of w.vehicles.values()) {
    if (!o.spec.comesWhenCalled || o.wrecked || o.seats.some((s) => s) || (o.id !== pl.mount && o.owner !== pl.id)) continue;
    const d = Math.hypot(o.body.x - at.x, o.body.y - at.y);
    if (d < best) { best = d; v = o; }
  }
  if (!v) return false;
  v.ledBy = pl.id;
  v.calledBy = 0;
  pl.mount = v.id;
  v.persistent = true;
  w.notify('info', 'You take your horse by the lead.', pl);
  return true;
}

function letGo(v: Vehicle): void {
  v.ledBy = 0;
  v.ctl.throttle = 0; v.ctl.steer = 0; v.ctl.sprint = false;
}

/** How close it walks at your shoulder (m), and how far off it slips its lead. */
const AT_HAND = 1.8, SLIPS = 25;

/** A led horse keeps up with whoever's leading it: a walk, a trot when they run, a canter if it's
 *  dropped behind. It slips the lead if they get in something, go down or get too far ahead. */
export function followLeader(w: World, v: Vehicle): void {
  const pl = w.players.get(v.ledBy ?? 0);
  const p = pl ? w.peds.get(pl.pid) : undefined;
  if (!p || p.dead || p.vehicle || v.wrecked || v.seats[0]) { letGo(v); return; }
  const at = w.pedPos(p);
  const dx = at.x - v.body.x, dy = at.y - v.body.y, d = Math.hypot(dx, dy);
  if (d > SLIPS) { letGo(v); w.notify('info', 'Your horse slipped its lead.', pl!); return; }
  v.ctl.sprint = false; v.ctl.handbrake = false;
  if (d < AT_HAND) { v.ctl.throttle = 0; v.ctl.steer = 0; return; }
  v.ctl.steer = clamp(angleDiff(v.body.angle, Math.atan2(dy, dx)) * 2, -1, 1);
  v.ctl.throttle = d > 8 ? 1 : d > 3.5 ? 0.6 : 0.3;
}

/** Its nerve now: a treat keeps it steady for the day. */
export const nerveOf = (w: World, v: Vehicle): number =>
  (v.calmUntil ?? 0) > w.time ? Math.max(0.95, v.spec.temper?.nerve ?? 0) : v.spec.temper?.nerve ?? 0;

/** How fast it mends (× the breed's): its owner's grooming kit. */
export function mendsOf(w: World, v: Vehicle): number {
  const owner = v.owner ? w.players.get(v.owner) : undefined;
  return owner?.groomKit && tacked(v) ? HORSE_GOODS.find((g) => g.effect === 'groom')?.amount ?? 1 : 1;
}

/** A game day in world seconds (a treat's calm lasts one). */
export const gameDay = (): number => 1440 / RULES.gameMinutesPerSecond;
