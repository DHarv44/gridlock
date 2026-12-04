// What a horse's tack does (the verbs; the nouns are packs TACK, shared/tack.ts howItRides). Only
// where the pack has tack at all: a universe without it rides its horses as they are.
//  - Nothing on its head: you can't ride it, only lead it on foot (it follows at your shoulder).
//  - A halter: no faster than a canter. A bridle: anything.
//  - Its saddle sets its gallop's top speed (Controls.pace), the wind a gallop spends and how
//    readily it throws you when it rears; bareback is the slowest, thirstiest and least secure.
//  - Shoes: it goes lame later. A treat: it keeps its nerve for a game day. An owner's grooming
//    kit: it mends faster.
import { HORSE_GOODS, RULES, TACK } from '../../../shared/packs';
import { angleDiff, clamp } from '../../../shared/math';
import { howItRides, type HowItRides } from '../../../shared/tack';
import type { Player, Vehicle } from '../entities';
import type { World } from '../world';

const AS_BRED: HowItRides = { speed: 1, wind: 1, buck: 1, reins: 'gallop', lame: 1 };

/** Its tack matters (a saddle horse, where the pack has tack). */
export const tacked = (v: Vehicle): boolean => TACK.length > 0 && !!v.spec.comesWhenCalled;
export const rides = (v: Vehicle): HowItRides => tacked(v) ? howItRides(v.tack) : AS_BRED;

/** Holds a player's controls to what its tack allows (after reinIn, before it steps). */
export function reinByTack(v: Vehicle): void {
  if (!tacked(v)) return;
  const r = rides(v);
  v.ctl.pace = r.speed;
  if (r.reins !== 'gallop') v.ctl.sprint = false;
  if (r.reins === 'lead') v.ctl.throttle = Math.min(v.ctl.throttle, 0.3); // (tack taken off under you)
}

/** Getting on a horse with nothing on its head: you take it by the mane and lead it instead, or
 *  let go of the one you're leading. True if that's what happened. */
export function leadInstead(w: World, pl: Player, v: Vehicle): boolean {
  if (!tacked(v) || rides(v).reins !== 'lead') return false;
  if (v.ledBy === pl.id) { letGo(v); w.notify('info', 'You let it go.', pl); return true; }
  for (const o of w.vehicles.values()) if (o.ledBy === pl.id) letGo(o); // one at a time
  v.ledBy = pl.id;
  v.calledBy = 0;
  // It's yours to whistle for now, as one you'd ridden would be.
  const old = pl.mount ? w.vehicles.get(pl.mount) : undefined;
  if (old && old !== v && !old.owner) old.persistent = false;
  pl.mount = v.id;
  v.persistent = true;
  w.notify('info', 'Nothing on its head to ride it by, so you lead it. A feed & tack store sells bridles and halters.', pl);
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
