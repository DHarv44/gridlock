// Jobs indoors and upstairs (MissionSpec.target.where): somewhere inside a walk-in place (a bar, a
// club, a shop), or up the stairs of a tower or an apartment building, in an office or an apartment on one of
// its floors (world/floors.ts; floor f lies off the map at x + f * LEVEL_BAND, world/levels.ts).
import { dist, type Rect } from '../../../shared/math';
import { type Box, type Interior, type Prop, solidProp } from '../../../shared/world/interiors';
import type { StoreyUse, UpperFloor } from '../../../shared/world/floors';
import { groundOf, LEVEL_BAND } from '../../../shared/world/levels';
import { ROOF_MIN } from '../../../shared/sim/roofWalk';
import { roomAt } from '../ai/doors';
import { ladders } from '../systems/lifts';
import { floorPath } from './floorPath';
import type { MissionState, Player } from '../entities';
import type { World } from '../world';
import { placeName, type Spot } from './helpers';

/** A room or a floor someone's been put in, and where in it. */
export interface Indoors { spot: Spot; place: string; floor: number; rect: Rect; walls: Box[]; props: Prop[]; building: Interior;
  /** Where you come in: the door (ground floor) or the top of the stairs (upstairs). */
  entry: { x: number; y: number } }

/** Keep this far off walls and furniture (m); how many desks or beds on a floor to try for one you
 *  can walk up to. */
const MARGIN = 0.45, REACH_TRIES = 6;

export const ordinal = (n: number): string => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');

const inside = (r: Rect, x: number, y: number, m: number) => x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m;

/** Somewhere a person can stand in that room or floor: inside it, clear of walls and solid furniture. */
function clear(at: Pick<Indoors, 'rect' | 'walls' | 'props'>, x: number, y: number): boolean {
  if (!inside(at.rect, x, y, -MARGIN)) return false;
  return !at.walls.some((b) => inside(b.rect, x, y, MARGIN)) && !at.props.some((p) => solidProp(p.kind, p.on) && inside(p.rect, x, y, MARGIN));
}

/** A clear spot within `r` meters of (x, y) in the same room or floor (null: none found). */
export function clearNear(w: World, at: Pick<Indoors, 'rect' | 'walls' | 'props'>, x: number, y: number, r: number): Spot | null {
  for (let k = 0; k < 40; k++) {
    const a = w.rng.next() * Math.PI * 2, d = w.rng.next() * r;
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    if (clear(at, px, py)) return { x: px, y: py, angle: w.rng.next() * Math.PI * 2 };
  }
  return null;
}

/** A building with a room (or, `upstairs`, floors) roughly [min, max] meters from (x, y), and a
 *  spot inside it: on an upper floor, by the furniture of one of its offices or apartments. Null: none. */
export function findIndoors(w: World, x: number, y: number, min: number, max: number, upstairs: boolean, uses?: readonly StoreyUse[]): Indoors | null {
  // Upstairs: a building with a back way in too (a fire escape to the roof door), where there are
  // any; on a floor of the kind the job's set on (`uses`: flats), where there are any of those.
  const back = new Set(ladders(w).map((l) => w.city.interiors[l.k]));
  const fit = (f: UpperFloor) => !uses || uses.includes(f.use);
  const upper = w.city.interiors.filter((i) => i.floors.length > 0), wanted = upper.filter((i) => i.floors.some(fit));
  const all = upstairs ? (wanted.length ? wanted : upper) : w.city.interiors.filter((i) => !i.generic && !i.vault);
  const floorsOf = (i: Interior) => (i.floors.some(fit) ? i.floors.filter(fit) : i.floors);
  const fits = upstairs && all.some((i) => back.has(i)) ? all.filter((i) => back.has(i)) : all;
  if (!fits.length) return null;
  const near = fits.filter((i) => { const d = dist(x, y, i.place.x, i.place.y); return d >= min && d <= max; });
  const pool = near.length ? near : fits;
  for (let tries = 0; tries < 8; tries++) {
    const i = pool[Math.floor(w.rng.next() * pool.length)];
    const district = placeName(w, i.place.x, i.place.y);
    if (!upstairs) {
      const room = { rect: i.room, walls: i.walls, props: i.props };
      const spot = clearNear(w, room, (i.room.x0 + i.room.x1) / 2, (i.room.y0 + i.room.y1) / 2, Math.max(i.room.x1 - i.room.x0, i.room.y1 - i.room.y0) / 2);
      if (spot) return { spot, place: i.place.name || `a building in ${district}`, floor: 0, ...room, building: i, entry: { x: i.place.x, y: i.place.y } };
      continue;
    }
    const floors = floorsOf(i), fl = floors[Math.floor(w.rng.next() * floors.length)];
    const room = { rect: fl.rect, walls: fl.walls, props: fl.props };
    // By a desk or a bed: in one of the offices or apartments, not out in the corridor; somewhere you can
    // walk to from the stairs (not boxed in behind a row of desks).
    const by = fl.props.filter((p) => p.kind === 'desk' || p.kind === 'bed');
    const area = { x0: fl.rect.x0 - 0.5, y0: fl.rect.y0 - 0.5, x1: fl.rect.x1 + 0.5, y1: fl.rect.y1 + 0.5 };
    let spot: Spot | null = null;
    for (let n = 0; n < Math.min(REACH_TRIES, by.length) && !spot; n++) {
      const p = by[Math.floor(w.rng.next() * by.length)];
      const s = clearNear(w, room, (p.rect.x0 + p.rect.x1) / 2, (p.rect.y0 + p.rect.y1) / 2, 1.6);
      if (s && floorPath(w, fl.lift, s, area)) spot = s;
    }
    if (!spot) continue;
    const what = ({ offices: 'office', flats: 'apartment', storeroom: 'storeroom', wards: 'ward', house: 'bedroom' } as const)[fl.use];
    return { spot, place: `a ${ordinal(fl.f)}-floor ${what} in ${district}`, floor: fl.f, ...room, building: i, entry: { x: fl.lift.x, y: fl.lift.y } };
  }
  return null;
}

/** Which way to the job's floor from where a player is, if they're in (or on top of) its building
 *  and not on that floor yet: "Up to the 3rd floor", "Down to the 2nd floor"; '' otherwise. */
export function floorHint(w: World, pl: Player, st: MissionState): string {
  const ind = st.indoors, p = w.peds.get(pl.pid);
  if (!ind || !p || ind.floor === 0) return '';
  const g = groundOf(p.body.x, p.body.y);
  if (w.statics.roofAt(g.x, g.y) !== ind.building.building) return '';
  const f = p.body.alt > ROOF_MIN ? Infinity : g.f;
  if (f === ind.floor) return '';
  return `${f < ind.floor ? 'Up' : 'Down'} to the ${ordinal(ind.floor)} floor`;
}

/** Whether a point is out on the street: the ground floor, outside every room. */
export const onStreet = (w: World, x: number, y: number): boolean => x < LEVEL_BAND && !roomAt(w, x, y);
