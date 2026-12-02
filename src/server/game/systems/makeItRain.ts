// Making it rain: face a dancer (an archetype with `rain`, the dollars a throw) and press E, and you
// throw a bundle of bills at her. It comes out of the cash in your pocket (not the bank: these are
// notes), she pockets it, and everyone near sees the bills flutter down onto the stage round her.
import { FX, Mode } from '../../../shared/protocol';
import type { Player } from '../entities';
import type { World } from '../world';
import { sendFriends } from './cardInvites';
import { spentOn } from './dancerNumbers';
import { playTo } from './rainPlay';

/** How far you can throw a bundle (m): from the edge of the stage to a dancer at a pole. */
export const RAIN_REACH = 5;
/** Seconds between throws, so E mashed down is a steady shower, not one lump. */
const GAP = 0.35;
/** Bills in a throw. */
const BILLS = 14;

/** The player throws a bundle at a dancer. Returns a message to show, or null. */
export function makeItRain(w: World, pl: Player, pedId: number): string | null {
  const p = w.peds.get(pl.pid), o = w.peds.get(pedId);
  if (!p || p.dead || p.vehicle || pl.mode !== Mode.Foot || w.time < (pl.rainT ?? 0)) return null;
  const bundle = o?.spec.rain;
  if (!o || !bundle || o.dead || o.player || o.vehicle) return null;
  if (Math.hypot(o.body.x - p.body.x, o.body.y - p.body.y) > RAIN_REACH) return null;
  if (pl.cash < bundle) return `You need $${bundle} in your pocket to make it rain.`;
  pl.rainT = w.time + GAP;
  pl.cash -= bundle;
  o.cash += bundle;
  w.emit(FX.Rain, o.body.x, o.body.y, BILLS, Math.round(floorUnder(w, o.body.x, o.body.y) * 100), p.body.x, p.body.y);
  // She comes over and plays to you for it (systems/rainPlay.ts).
  playTo(w, o, p);
  // Enough of it and she may give you her number (systems/dancerNumbers.ts).
  if (spentOn(w, pl, o, bundle)) sendFriends(pl);
  return null;
}

/** How high the floor is under (x, y): a stage's top, or the floor itself. */
function floorUnder(w: World, x: number, y: number): number {
  const inside = (r: { x0: number; y0: number; x1: number; y1: number }) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;
  const room = w.city.interiors.find((i) => inside(i.room));
  return room?.props.find((p) => p.kind === 'stage' && inside(p.rect))?.h ?? 0;
}
