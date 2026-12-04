// A zoo's stands (docs/ZOO.md slice 4): the engine's rules for what the pack's stands (ZooSpec.stands)
// do once they're up in the promenade's slots (Grounds.stalls). The same on the server (which takes
// the money and the collision, server/game/zoo/zooStands.ts) and in the office and the world
// (which preview and draw them). Pure arithmetic.
import type { ZooSpec, ZooStand } from '../packs/zooTypes';
import type { Grounds } from '../world/grounds';
import type { Box2 } from '../world/shapes';

/** What's up in each of the grounds' slots, in their order: a stand id, or null for an empty one. */
export type ZooStands = (string | null)[];

type Slot = { x: number; y: number; angle: number };

export const standOf = (spec: ZooSpec, id: string | null | undefined): ZooStand | undefined => (id ? spec.stands.find((s) => s.id === id) : undefined);

/** Each kind that's up, once. */
function kinds(spec: ZooSpec, stands: readonly (string | null)[]): ZooStand[] {
  const out: ZooStand[] = [];
  for (const id of new Set(stands)) { const s = standOf(spec, id); if (s) out.push(s); }
  return out;
}

/** The visitors a day the stands bring (the first of each kind; another of the same brings none). */
export const standDraw = (spec: ZooSpec, stands: readonly (string | null)[]): number => kinds(spec, stands).reduce((n, s) => n + s.draw, 0);

/** The hours they add to a visit (the first of each kind). */
export const standStay = (spec: ZooSpec, stands: readonly (string | null)[]): number => kinds(spec, stands).reduce((n, s) => n + s.stay, 0);

/** What the counters' vendors cost a day. */
export const standWages = (spec: ZooSpec, stands: readonly (string | null)[]): number =>
  stands.reduce((n, id) => n + (standOf(spec, id)?.sell?.wage ?? 0), 0);

/** The hour's takings at the counters: `n` came in this hour, `share` of them buy at each kind, as
 *  many as its counters with a vendor on (`open(slot)`) can serve. */
export function standSales(spec: ZooSpec, stands: readonly (string | null)[], n: number, open: (slot: number) => boolean): number {
  const serves = new Map<ZooStand, number>();
  stands.forEach((id, slot) => {
    const s = standOf(spec, id);
    if (s?.sell && open(slot)) serves.set(s, (serves.get(s) ?? 0) + s.sell.serves);
  });
  let sum = 0;
  for (const [s, cap] of serves) sum += Math.min(Math.round(n * s.sell!.share), cap) * s.sell!.spend;
  return sum;
}

/** A point `x` out in front of a slot's middle and `y` to its side, in the world. */
function local(slot: Slot, x: number, y: number) {
  const c = Math.round(Math.cos(slot.angle)), s = Math.round(Math.sin(slot.angle));
  return { x: slot.x + c * x - s * y, y: slot.y + s * x + c * y };
}

/** What a stand collides as. One that sells: the counter across its front, its sides, and its back
 *  either side of the door, the vendor's room inside. Any other: solid. */
export function standBoxes(stand: ZooStand, slot: Slot): Box2[] {
  const [w, d, h] = stand.size;
  const box = (x0: number, x1: number, y0: number, y1: number, hh: number): Box2 => {
    const a = local(slot, x0, y0), b = local(slot, x1, y1);
    return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y), h: hh };
  };
  if (!stand.sell) return [box(-d / 2, d / 2, -w / 2, w / 2, h)];
  return [
    box(d / 2 - 0.55, d / 2, -w / 2, w / 2, 1.1),
    box(-d / 2, d / 2 - 0.55, -w / 2, -w / 2 + 0.15, h), box(-d / 2, d / 2 - 0.55, w / 2 - 0.15, w / 2, h),
    box(-d / 2, -d / 2 + 0.2, -w / 2, -0.5, h), box(-d / 2, -d / 2 + 0.2, 0.5, w / 2, h),
  ];
}

/** Where a counter's vendor stands: behind it, facing the walk. */
export function vendorSpot(stand: ZooStand, slot: Slot): Slot {
  return { ...local(slot, stand.size[1] / 2 - 0.95, 0), angle: slot.angle };
}

/** Everything a zoo's stands collide as. */
export function zooStandBoxes(g: Grounds, spec: ZooSpec, stands: readonly (string | null)[]): Box2[] {
  const out: Box2[] = [];
  stands.forEach((id, k) => { const s = standOf(spec, id), slot = g.stalls?.[k]; if (s && slot) out.push(...standBoxes(s, slot)); });
  return out;
}
