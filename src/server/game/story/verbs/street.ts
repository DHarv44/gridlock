// Story verb: a street of the mission's own. A row of houses side by side, facing the same way onto
// one street, each given an id for the run (`house:<id>`, `lawn:<id>`, `yard:<id>`, `kerb:<id>`).
// The row is picked the same way every time (the one nearest a place, a set way off), so a character
// who lives there always does.
import { ZONES } from '../../../../shared/packs';
import type { StoryStep } from '../../../../shared/story/types';
import { DIR_VEC, type Lot } from '../../../../shared/world/cityTypes';
import { frontStep } from '../../../../shared/world/frontDoor';
import { doorOf } from '../../ai/doors';
import { homes, kerbFor } from '../../systems/deliveryRounds';
import { walkUpTo } from './deliveryDrops';
import type { World } from '../../world';
import { type Run, spotOf } from '../run';
import type { Verb } from './index';

type Step = Extract<StoryStep, { do: 'street' }>;
type Point = { x: number; y: number };

/** Next door: their lots this close (m) or touching. */
const NEXT_DOOR = 1.5;
/** At least this far (m) from where it's picked from, unless the step says. */
const MIN = 250;

/** Rows of houses side by side, facing one street (each in order along it). */
function rows(w: World, zone: string | undefined): Lot[][] {
  const z = zone ? ZONES.findIndex((s) => s.id === zone) : -1;
  const sides = new Map<string, Lot[]>();
  for (const lot of homes(w.city)) {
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

/** Just inside a house's front door (m in from the wall). */
const INNER = 1.8;

/** A house's walk-in rooms, if it has them (interiors.ts: too small a house has none): somewhere to
 *  stand in the middle of its front room, reached from the door. */
function insideOf(w: World, lot: Lot): (Point & { angle: number; lot: number }) | null {
  const i = w.city.interiors.find((r) => r.place.lot === lot.id && r.layout === 'home');
  if (!i) return null;
  const gap = doorOf(w, i), inner = { x: gap.x - gap.fx * INNER, y: gap.y - gap.fy * INNER };
  const mid = { x: (i.room.x0 + i.room.x1) / 2, y: (i.room.y0 + i.room.y1) / 2 };
  const at = walkUpTo(w, i.room, inner, mid) ?? inner;
  return { ...at, angle: Math.atan2(gap.fy, gap.fx), lot: lot.id };
}

/** The spots of one house. */
function spotsOf(w: World, lot: Lot): Record<string, Point & { angle: number; lot: number }> {
  const [dx, dy] = DIR_VEC[lot.front as 0 | 1 | 2 | 3], out = Math.atan2(dy, dx), b = lot.building!.rect, r = lot.rect;
  const door = frontStep(lot);
  // How far the front and back of the lot are from the house's walls.
  const front = dx > 0 ? r.x1 - b.x1 : dx < 0 ? b.x0 - r.x0 : dy > 0 ? r.y1 - b.y1 : b.y0 - r.y0;
  const back = dx > 0 ? b.x0 - r.x0 : dx < 0 ? r.x1 - b.x1 : dy > 0 ? b.y0 - r.y0 : r.y1 - b.y1;
  const mid = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
  const halfDeep = dx ? (b.x1 - b.x0) / 2 : (b.y1 - b.y0) / 2;
  const behind = halfDeep + back / 2, inside = insideOf(w, lot);
  return {
    ...(inside ? { inside } : {}),
    house: { ...door, angle: out, lot: lot.id },
    lawn: { x: door.x + dx * Math.max(1, front / 2 - 0.9), y: door.y + dy * Math.max(1, front / 2 - 0.9), angle: out, lot: lot.id },
    yard: { x: mid.x - dx * behind, y: mid.y - dy * behind, angle: out, lot: lot.id },
    kerb: { ...kerbFor(w, lot, door), lot: lot.id },
  };
}

export const street: Verb<Step> = {
  start(w, run: Run, step) {
    const from = spotOf(w, run.host, step.near, run);
    const n = step.houses.length, min = step.min ?? MIN;
    let best: Lot[] | null = null, bd = Infinity;
    for (const row of from ? rows(w, step.zone) : []) {
      for (let i = 0; i + n <= row.length; i++) {
        const pick = row.slice(i, i + n);
        // Houses you have to go into need rooms to go into.
        if (step.walkIn?.some((h) => !insideOf(w, pick[step.houses.indexOf(h)]))) continue;
        const c = pick.reduce((s, l) => ({ x: s.x + (l.rect.x0 + l.rect.x1) / 2 / n, y: s.y + (l.rect.y0 + l.rect.y1) / 2 / n }), { x: 0, y: 0 });
        const d = Math.hypot(c.x - from!.x, c.y - from!.y);
        if (d >= min && d < bd) { bd = d; best = pick; }
      }
    }
    if (!best) { run.failed = 'No street for it.'; return; }
    run.spots ??= {};
    best.forEach((lot, k) => {
      for (const [kind, s] of Object.entries(spotsOf(w, lot))) run.spots![`${kind}:${step.houses[k]}`] = s;
    });
  },
  tick: () => 'done',
};
