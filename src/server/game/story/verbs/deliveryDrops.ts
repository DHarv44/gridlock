// Where a delivery route (verbs/deliver.ts) can call: every house's front door, and the counter of
// every business you can walk into on the ground floor (a shop, bar, diner, showroom, an office
// tower's lobby). Never upstairs, never inside a home. Each drop has two places: the curb outside,
// where you pull up, and where the box is handed over (the house's step, the one painted with its
// path and doormat; the business's counter, in through its door). Only drops a courier can stand at
// are listed, so a route never sends you somewhere you can't finish.
import { clamp, type Rect } from '../../../../shared/math';
import { PED_RADIUS } from '../../../../shared/sim/physics';
import { circuitSpec, toWorld } from '../../../../shared/world/circuit';
import type { Interior } from '../../../../shared/world/interiors';
import { doorOf, roomAt } from '../../ai/doors';
import { placeName } from '../../missions/helpers';
import { doorstep, homes, kerbFor } from '../../systems/deliveryRounds';
import type { World } from '../../world';

type Point = { x: number; y: number };

/** A drop: `street`, the curb to pull up at; `door`, where the box is handed over (a house's front
 *  step, or a business's counter); `entry`, a business's door step outside, and `inner`, just inside
 *  its doorway: the way in to `room`. `wait`: a signature drop (houses only), how long (s) the
 *  customer takes to come to the door. */
export interface Drop { what: 'house' | 'business'; name: string; street: Point; door: Point; entry?: Point; inner?: Point; room?: Interior; wait?: number }

/** Business layouts that never take a parcel at the counter: homes, the police, and the clubs (door
 *  staff and a dance floor or stage between the door and the bar: no courier's going through that). */
const NOT_A_DROP = new Set(['apartments', 'precinct', 'club', 'stripclub', 'stripclub_dive', 'stripclub_vip']);
/** Just inside a business's doorway (m in from the wall): the arrow's way in. */
const INNER = 1.8;

const pools = new WeakMap<World, { houses: Drop[]; businesses: Drop[] }>();

/** Walking in a room from `from`: the spot nearest `to` (within REACH m of it) you can get to round
 *  the walls and furniture, on a 0.4 m grid of standing room. Null: nowhere near it. */
const REACH = 2;
export function walkUpTo(w: World, room: Rect, from: Point, to: Point): Point | null {
  const G = 0.4, nx = Math.ceil((room.x1 - room.x0) / G), ny = Math.ceil((room.y1 - room.y0) / G);
  const at = (c: number) => ({ x: room.x0 + (c % nx + 0.5) * G, y: room.y0 + (Math.floor(c / nx) + 0.5) * G });
  const cellOf = (p: Point) => Math.max(0, Math.min(nx - 1, Math.floor((p.x - room.x0) / G))) + nx * Math.max(0, Math.min(ny - 1, Math.floor((p.y - room.y0) / G)));
  const open = (c: number) => !w.statics.resolveCircle({ ...at(c) }, PED_RADIUS + 0.05);
  const seen = new Set([cellOf(from)]), queue = [cellOf(from)];
  let best: Point | null = null, bd = REACH;
  while (queue.length) {
    const c = queue.shift()!, p = at(c), d = Math.hypot(p.x - to.x, p.y - to.y);
    if (d < bd) { bd = d; best = p; }
    const x = c % nx, y = Math.floor(c / nx);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy, n = X + nx * Y;
      if (X >= 0 && Y >= 0 && X < nx && Y < ny && !seen.has(n) && open(n)) { seen.add(n); queue.push(n); }
    }
  }
  // Right at the counter if it's open there; else the nearest reachable spot.
  return best && bd < 0.45 && open(cellOf(to)) ? { x: to.x, y: to.y } : best;
}

/** Every drop in the city, houses and businesses. */
export function allDrops(w: World): { houses: Drop[]; businesses: Drop[] } {
  let p = pools.get(w);
  if (p) return p;
  const standable = (q: Point) => !w.statics.resolveCircle({ x: q.x, y: q.y }, PED_RADIUS);
  const houses = homes(w.city).map((lot): Drop => {
    const door = doorstep(lot);
    return { what: 'house', name: lot.name ?? `a house in ${placeName(w, door.x, door.y)}`, door, street: kerbFor(w, lot, door) };
  }).filter((d) => standable(d.door));
  const businesses = w.city.interiors.filter((i) => !i.generic && !i.vault && !NOT_A_DROP.has(i.layout) && i.counter).flatMap((i): Drop[] => {
    const lot = w.city.lots[i.place.lot], entry = { x: i.place.x, y: i.place.y };
    // The barn's AI door opens onto the horse aisle. Deliveries use the marked tack-room entrance.
    const ranch = i.layout === 'barn' ? w.city.grounds?.find((g) => g.lot === lot.id) : undefined;
    const out = ranch?.rooms?.find((r) => r.layout === 'barn')?.out;
    const gap = out ? {
      x: clamp(entry.x, i.room.x0, i.room.x1), y: clamp(entry.y, i.room.y0, i.room.y1), fx: out.x, fy: out.y,
    } : doorOf(w, i);
    const inner = { x: gap.x - gap.fx * INNER, y: gap.y - gap.fy * INNER };
    if (!standable(entry) || !standable(inner) || roomAt(w, inner.x, inner.y) !== i) return [];
    // The counter, or (furniture round it) the nearest spot to it you can walk to from the door.
    const door = walkUpTo(w, i.room, inner, i.counter);
    if (!door) return [];
    // The race office faces pit road. Snapping to the public street network lands outside the walls.
    const site = w.city.circuits?.find((c) => c.lot === lot.id);
    let street;
    if (site) {
      const { office, oval, pit } = circuitSpec(site);
      const [x, y] = toWorld(site, office.at[0], oval.radius - oval.width / 2 - pit.offset - pit.width / 2);
      street = { x, y, angle: site.flip > 0 ? 0 : Math.PI };
    } else street = kerbFor(w, lot, ranch?.gate ?? entry);
    return [{ what: 'business', name: i.place.name || `a business in ${placeName(w, entry.x, entry.y)}`, door, entry, inner, room: i, street }];
  });
  p = { houses, businesses };
  pools.set(w, p);
  return p;
}

/** The first drop: at least a block or so out, and up to this much further than the nearest one (a
 *  depot can be well away from any). Each next: a street or few on from the last (m), never next
 *  door to one already on it. */
const FIRST_MIN = 120, FIRST_SPREAD = 600, NEXT: [number, number] = [90, 450], APART = 40;

/** The route: `n` drops, `inside` of them at a business (anywhere on it when `mixed`, else the last,
 *  where scripted lines expect them), each picked at random the right distance on from the one
 *  before, so no two routes are alike. */
export function planRoute(w: World, from: Point, n: number, inside: number, mixed: boolean): Drop[] {
  const { houses, businesses } = allDrops(w), out: Drop[] = [];
  const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
  const shops = new Set<number>();
  while (shops.size < Math.min(inside, n)) shops.add(mixed ? w.rng.int(0, n - 1) : n - 1 - shops.size);
  let nearest = Infinity;
  for (const d of houses) { const r = far(from, d.street); if (r >= FIRST_MIN && r < nearest) nearest = r; }
  let at = from;
  for (let k = 0; k < n; k++) {
    const [lo, hi] = k === 0 ? [FIRST_MIN, nearest + FIRST_SPREAD] : NEXT;
    const fresh = (d: Drop) => !out.some((o) => far(o.street, d.street) < APART);
    // A business if it's one of those (a sparse part of town widens the ring, then any house will do).
    let pick: Drop | undefined;
    for (const pool of shops.has(k) && businesses.length ? [businesses, houses] : [houses]) {
      for (let grow = 1; grow <= 3 && !pick; grow++) {
        const ring = pool.filter((d) => { const r = far(at, d.street); return r >= lo && r <= hi * grow && fresh(d); });
        if (ring.length) pick = ring[Math.floor(w.rng.next() * ring.length)];
      }
      if (pick) break;
    }
    if (!pick) break;
    out.push({ ...pick });
    at = pick.street;
  }
  return out;
}
