// Story verb: a street of the mission's own. A row of houses side by side, facing the same way onto
// one street, each given an id for the run (`house:<id>`, `lawn:<id>`, `yard:<id>`, `kerb:<id>`).
// The row is picked the same way every time (the one nearest a place, a set way off: shared
// story/streetRow.ts), so a character who lives there always does.
import { pickRow } from '../../../../shared/story/streetRow';
import type { StoryStep } from '../../../../shared/story/types';
import { DIR_VEC, type Lot } from '../../../../shared/world/cityTypes';
import { frontStep } from '../../../../shared/world/frontDoor';
import { doorOf } from '../../ai/doors';
import { kerbFor } from '../../systems/deliveryRounds';
import { walkUpTo } from './deliveryDrops';
import type { World } from '../../world';
import { type Run, spotOf } from '../run';
import type { Verb } from './index';

type Step = Extract<StoryStep, { do: 'street' }>;
type Point = { x: number; y: number };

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
    // Houses you have to go into need rooms to go into.
    const best = from && pickRow(w.city, from, step, (pick) => !step.walkIn?.some((h) => !insideOf(w, pick[step.houses.indexOf(h)])));
    if (!best) { run.failed = 'No street for it.'; return; }
    run.spots ??= {};
    best.forEach((lot, k) => {
      for (const [kind, s] of Object.entries(spotsOf(w, lot))) run.spots![`${kind}:${step.houses[k]}`] = s;
    });
  },
  tick: () => 'done',
};
