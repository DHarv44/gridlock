// A city works yard (VERBS `yard`) as grounds: a public works depot (world/worksYard.ts) taking a
// whole block of the town's, every lot on it still free (no lot alone is big enough). The lots'
// buildings come down and the yard is laid out across them, facing the block's long side. Its barn,
// dome, pumps and sign, and its chain-link, are solid (obstacles of kind 'depot', drawn by
// render/worksView.ts); its place is the gate, where its trucks come and go. Placed late (ServiceSpec
// .late), after everything that would want those lots. Arithmetic only: server and clients agree.
import { type Rect, rectH, rectW } from '../math';
import type { ServiceSpec } from '../packs/types';
import { Dir, type Lot, type Obstacle } from './cityTypes';
import type { Grounds } from './grounds';
import type { GroundsTown } from './groundsKinds';
import { layoutWorksYard, worksYardFit } from './worksYard';

/** The chain-link's height and thickness (m), and the color solids draw as without their models. */
const FENCE_H = 2.4, FENCE_T = 0.3, GRAY = '#8a8a80';
/** What a block's lots may be for it to come down for a yard. */
const CLEARS = new Set<Lot['use']>(['building', 'parking', 'plaza']);

/** The lots of `lot`'s block, if every one of them is free to clear, and the ground they cover.
 *  (`lot` itself is the yard's already when it's laid out.) */
function blockOf(lot: Lot, town: GroundsTown): { lots: Lot[]; area: Rect } | null {
  const b = town.blocks[lot.block];
  if (!b || b.campus !== undefined || b.square !== undefined || b.reserve !== undefined) return null;
  const lots = b.lots.map((id) => town.lots[id]);
  if (!lots.every((l) => CLEARS.has(l.use) && !l.alley && (l.service === undefined || l === lot) && l.property === undefined && l.studio === undefined
    && l.airport === undefined && l.campus === undefined && l.premises === undefined && l.square === undefined)) return null;
  const area = { x0: Math.min(...lots.map((l) => l.rect.x0)), y0: Math.min(...lots.map((l) => l.rect.y0)),
    x1: Math.max(...lots.map((l) => l.rect.x1)), y1: Math.max(...lots.map((l) => l.rect.y1)) };
  return { lots, area };
}

/** The block's long side, the south or east one: the yard's street. */
const frontOf = (r: Rect): Dir => (rectW(r) >= rectH(r) ? Dir.S : Dir.E);

/** A lot whose whole block is free and big enough. */
export function yardFit(lot: Lot, town: GroundsTown): boolean {
  const b = blockOf(lot, town);
  return !!b && worksYardFit({ ...lot, rect: b.area }, frontOf(b.area));
}

export function layoutYard(lot: Lot, _spec: ServiceSpec, place: number, obstacles: Obstacle[], town: GroundsTown):
  { g: Grounds; door: { x: number; y: number }; pad: { x: number; y: number; angle: number } } {
  const { lots, area } = blockOf(lot, town)!;
  const y = layoutWorksYard({ ...lot, rect: area }, frontOf(area));
  // The block's buildings and anything left on its lots give way to the yard.
  for (const l of lots) { l.building = undefined; l.use = 'pad'; }
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i].rect;
    if (o.x0 >= area.x0 && o.x1 <= area.x1 && o.y0 >= area.y0 && o.y1 <= area.y1) obstacles.splice(i, 1);
  }
  for (const s of y.solids) obstacles.push({ rect: s.rect, h: s.h, color: GRAY, kind: 'depot' });
  const t = FENCE_T / 2;
  for (const f of y.fences) obstacles.push({ rect: { x0: Math.min(f.a.x, f.b.x) - t, x1: Math.max(f.a.x, f.b.x) + t,
    y0: Math.min(f.a.y, f.b.y) - t, y1: Math.max(f.a.y, f.b.y) + t }, h: FENCE_H, color: GRAY, kind: 'depot' });
  // Its ground: the whole block, concrete wall to wall.
  const g: Grounds = { place, lot: lot.id, kind: 'depot', rect: area, gate: { x: y.gate.x, y: y.gate.y }, pens: [], paths: [],
    barriers: [], props: [], signs: [], pieces: [], yard: area, depot: y };
  return { g, door: g.gate, pad: y.gate };
}
