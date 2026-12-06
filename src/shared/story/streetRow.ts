// A story street's row of houses (the `street` step: server story/verbs/street.ts), picked the same
// way every time from the city alone, so a character who lives there always does, and the client can
// find the same houses (render/holidayLights.ts: a house's own decorations, StoryStep `decorate`).
import { PROPERTIES, SERVICES, STORY, ZONES } from '../packs';
import type { StoryStep } from './types';
import { type City, DIR_VEC, type Lot } from '../world/cityTypes';

type Step = Extract<StoryStep, { do: 'street' }>;
type Point = { x: number; y: number };

/** Next door: their lots this close (m) or touching. */
const NEXT_DOOR = 1.5;
/** At least this far (m) from where it's picked from, unless the step says. */
export const ROW_MIN = 250;

const homesOf = new WeakMap<City, Lot[]>();
/** Lots people live in: houses, and buildings with a yard, on a street, not a service's. */
export function homes(city: City): Lot[] {
  let list = homesOf.get(city);
  if (!list) {
    list = city.lots.filter((l) => l.building && l.front >= 0 && l.service === undefined && (l.use === 'yard' || l.building.kind === 'house'));
    homesOf.set(city, list);
  }
  return list;
}

/** Rows of houses side by side, facing one street (each in order along it). */
function rows(city: City, zone: string | undefined): Lot[][] {
  const z = zone ? ZONES.findIndex((s) => s.id === zone) : -1;
  const sides = new Map<string, Lot[]>();
  for (const lot of homes(city)) {
    if (lot.building?.kind !== 'house' || lot.front < 0 || (z >= 0 && lot.zone !== z)) continue;
    const key = `${lot.block}:${lot.front}`;
    sides.set(key, [...(sides.get(key) ?? []), lot]);
  }
  const out: Lot[][] = [];
  for (const side of sides.values()) {
    // Along the street: across x for a street to the north or south, else along y.
    const across = DIR_VEC[side[0].front][1] !== 0;
    const lo = (l: Lot) => (across ? l.rect.x0 : l.rect.y0), hi = (l: Lot) => (across ? l.rect.x1 : l.rect.y1);
    side.sort((a, b) => lo(a) - lo(b));
    let row: Lot[] = [];
    for (const lot of side) {
      if (row.length && lo(lot) - hi(row[row.length - 1]) > NEXT_DOOR) { out.push(row); row = []; }
      row.push(lot);
    }
    out.push(row);
  }
  return out;
}

/** The row for `step` picked from `from`: as many houses side by side as it names, the run of them
 *  nearest `from` but at least its `min` away (`ok`: a pick the caller can use). Null: none. */
export function pickRow(city: City, from: Point, step: Step, ok: (pick: Lot[]) => boolean = () => true): Lot[] | null {
  const n = step.houses.length, min = step.min ?? ROW_MIN;
  let best: Lot[] | null = null, bd = Infinity;
  for (const row of rows(city, step.zone)) {
    for (let i = 0; i + n <= row.length; i++) {
      const pick = row.slice(i, i + n);
      if (!ok(pick)) continue;
      const c = pick.reduce((s, l) => ({ x: s.x + (l.rect.x0 + l.rect.x1) / 2 / n, y: s.y + (l.rect.y0 + l.rect.y1) / 2 / n }), { x: 0, y: 0 });
      const d = Math.hypot(c.x - from.x, c.y - from.y);
      if (d >= min && d < bd) { bd = d; best = pick; }
    }
  }
  return best;
}

/** The story's own house decorations (StoryStep `decorate`: a house's kind, as `laser`), by lot id:
 *  each street step picked from its place (`near` a `place:<id>`, the first of that place). */
export function storyDecorations(city: City): Map<number, string> {
  const out = new Map<number, string>();
  for (const m of STORY) {
    for (const step of m.steps) {
      if (step.do !== 'street' || !step.decorate) continue;
      const [kind, id] = String(step.near).split(':');
      if (kind !== 'place') continue;
      const at = city.services.find((p) => SERVICES[p.spec]?.id === id) ?? city.properties.find((p) => PROPERTIES[p.spec]?.id === id);
      if (!at) continue;
      const row = pickRow(city, at, step);
      if (!row) continue;
      for (const [house, deco] of Object.entries(step.decorate)) {
        const k = step.houses.indexOf(house);
        if (k >= 0) out.set(row[k].id, deco);
      }
    }
  }
  return out;
}
