// Back-alley dressing (world/alleys.ts): in front of each building facing a back alley, the pack's
// `along: 'alley'` street props: trash cans and dumpsters standing against the wall, clear of the door and
// of the lot's sides, wherever there's room between the wall and the lane; a lamp fixed on the wall
// beside the door (`onWall`). Worked out from the city alone; world/breakables.ts appends them.
import { STREET_PROPS, ZONES } from '../packs';
import { Rng } from '../rng';
import { type Building, type City, DIR_VEC } from './cityTypes';
import type { StreetProp } from './breakables';
import { fireEscapes } from './fireEscapes';

/** Kept clear either side of the door, and in from the building's ends (m); the gap between two
 *  props, and off the wall; how far along the wall from the door a wall lamp goes; tries a prop gets. */
const DOOR = 2, END = 0.8, GAP = 0.3, OFF_WALL = 0.1, LAMP_BY_DOOR = 1.2, TRIES = 6;
/** Kept clear either side of a fire escape's foot (m). */
const LADDER = 1;

export function alleyProps(city: City): StreetProp[] {
  const out: StreetProp[] = [];
  const kinds = STREET_PROPS.map((s, kind) => ({ s, kind })).filter(({ s }) => s.along === 'alley');
  if (!kinds.length) return out;
  const rng = new Rng(city.seed ^ 0xa11e);
  // Where a fire escape comes down a wall, kept clear (world/fireEscapes.ts).
  const ladders = new Map<Building, { x: number; y: number }[]>();
  for (const f of fireEscapes(city)) { const on = city.buildings[f.bi]; ladders.set(on, [...(ladders.get(on) ?? []), f.at]); }
  for (const lot of city.lots) {
    const b = lot.building;
    // A forecourt or yard out front (a pad) is kept clear for what parks there.
    if (!lot.alley || !b || b.obb || lot.front === -1 || lot.pad) continue;
    const zone = ZONES[lot.zone];
    const [ox, oy] = DIR_VEC[lot.front], sign = ox + oy;
    // The wall facing the alley, the lot's edge on the lane, and the wall's span along the alley.
    const wall = ox > 0 ? b.rect.x1 : ox < 0 ? b.rect.x0 : oy > 0 ? b.rect.y1 : b.rect.y0;
    const edge = ox > 0 ? lot.rect.x1 : ox < 0 ? lot.rect.x0 : oy > 0 ? lot.rect.y1 : lot.rect.y0;
    const room = (edge - wall) * sign;
    const [a0, a1] = ox ? [b.rect.y0, b.rect.y1] : [b.rect.x0, b.rect.x1];
    const door = lot.door ? (ox ? lot.door.y : lot.door.x) : (a0 + a1) / 2;
    const at = (t: number, off: number) => (ox ? { x: wall + ox * off, y: t } : { x: t, y: wall + oy * off });
    const taken: [number, number][] = [[door - DOOR, door + DOOR]];
    for (const l of ladders.get(b) ?? []) {
      const t = ox ? l.y : l.x;
      if (Math.abs((ox ? l.x : l.y) - wall) < 0.5) taken.push([t - LADDER, t + LADDER]);
    }
    const free = (lo: number, hi: number) => lo >= a0 + END && hi <= a1 - END && !taken.some(([p, q]) => lo < q + GAP && hi > p - GAP);
    for (const { s, kind } of kinds) {
      if (s.busyOnly && !zone.busy) continue;
      const [lo, hi] = s.perLot ?? [0, 1];
      for (let n = rng.int(lo, hi); n > 0; n--) {
        if (s.onWall) {
          const t = door + (rng.chance(0.5) ? 1 : -1) * LAMP_BY_DOOR;
          if (t > a0 + 0.3 && t < a1 - 0.3) out.push({ kind, ...at(t, 0.05), ox, oy });
          continue;
        }
        // Standing against the wall: only where the building's set back far enough from the lane.
        const depth = s.depth ?? s.radius * 2, half = s.radius;
        if (room < depth + OFF_WALL) break;
        for (let k = 0; k < TRIES; k++) {
          const t = rng.range(a0 + END + half, a1 - END - half);
          if (!free(t - half, t + half)) continue;
          taken.push([t - half, t + half]);
          out.push({ kind, ...at(t, OFF_WALL + depth / 2), ox, oy });
          break;
        }
      }
    }
  }
  return out;
}
