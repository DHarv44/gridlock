// Stairs to the roof in every building two storeys or more that isn't a house: a stairwell in a
// back corner of the ground floor (away from the door, and off the bar side of a bar), its flight up
// coming out at a door on the roof (world/roofDoors.ts). Towers and apartment blocks have their own,
// floor by floor (world/stairs.ts); hand-laid rooms (INTERIOR_PLANS) keep their plans. Whatever stood
// where the stairs go is cleared; partitions through it are cut back to it.
import type { Rect } from '../math';
import type { Building } from './cityTypes';
import type { Interior, PropKind, Spot } from './interiors';
import { FLOOR_H } from './levels';
import { type StairPlan, stairwell } from './stairs';

const T = 0.3, SW = 2.4, SD = 4.4;
/** Room to stand at the stairwell's door (m, out from it and along it). */
const CLEAR = 1.6, CLEAR_D = 1.8;
/** The shell's walls come first in an interior's list: the front (two, either side of the door),
 *  the sides and the back. */
const SHELL = 5;
/** Fixtures in runs, cut back where the stairwell takes their end. */
const RUNS = new Set<PropKind>(['shelf', 'fridge', 'rack', 'stove', 'prep']);

/** A building's local frame (world/interiors.ts frame). */
export interface Frame {
  W: number; D: number; inward: number;
  rect: (a0: number, a1: number, d0: number, d1: number) => Rect;
  point: (a: number, d: number) => { x: number; y: number };
}

const overlaps = (r: Rect, q: Rect) => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0;

/** What's left of a wall with `q` cut out of it along its length. */
function cut(r: Rect, q: Rect): Rect[] {
  if (!overlaps(r, q)) return [r];
  const along = r.x1 - r.x0 >= r.y1 - r.y0;
  const parts = along
    ? [{ ...r, x1: Math.min(r.x1, q.x0) }, { ...r, x0: Math.max(r.x0, q.x1) }]
    : [{ ...r, y1: Math.min(r.y1, q.y0) }, { ...r, y0: Math.max(r.y0, q.y1) }];
  return parts.filter((p) => p.x1 - p.x0 > 0.05 && p.y1 - p.y0 > 0.05);
}

/** Whether a building gets stairs to its roof (in a back corner: a bar's, the corner off the bar side). */
export const hasRoofStair = (b: Building): boolean => b.kind !== 'house' && !b.obb && b.h >= 2 * FLOOR_H;
/** How much of the corner they take, with the room to stand at their door. */
export const ROOF_STAIR = { w: SW + T + CLEAR, d: SD + T };
/** The back corner they go in first (a layout keeps out of it): the left (low `a`) one for a bar
 *  or when the door's right of the middle, else the right one. */
export const roofStairLeft = (layout: Interior['layout'], doorA: number, ia0: number, ia1: number): boolean =>
  layout === 'club' || layout === 'saloon' || layout === 'barroom' || doorA > (ia0 + ia1) / 2;

/** Gives interior i (on building b, door `doorA` across its frontage) stairs to the roof. */
export function addRoofStair(i: Interior, b: Building, F: Frame, doorA: number): void {
  if (i.stairs || i.floors.length || !hasRoofStair(b)) return;
  const ia0 = T, ia1 = F.W - T, iD = F.D - T, d0 = iD - SD;
  if (ia1 - ia0 < SW + CLEAR + 1 || d0 - T < CLEAR_D + 0.6) return;
  const bar = i.layout === 'club' || i.layout === 'saloon' || i.layout === 'barroom';
  const first = roofStairLeft(i.layout, doorA, ia0, ia1);
  // The corner away from the door (a bar's: off the bar side); else the other one, if that's clear.
  const fit = (left: boolean) => {
    const plan: StairPlan = left ? { a0: ia0, a1: ia0 + SW, d0, d1: iD, door: 1 } : { a0: ia1 - SW, a1: ia1, d0, d1: iD, door: -1 };
    const box = F.rect(plan.a0 - T, plan.a1 + T, d0 - T, iD);
    const landing = left ? F.rect(plan.a1 + T, plan.a1 + T + CLEAR, d0, d0 + CLEAR_D) : F.rect(plan.a0 - T - CLEAR, plan.a0 - T, d0, d0 + CLEAR_D);
    const at = (s?: Spot) => !!s && [box, landing].some((q) => s.x >= q.x0 && s.x <= q.x1 && s.y >= q.y0 && s.y <= q.y1);
    return at(i.counter) || at(i.clerk) || at(i.desk) || i.guards.some((g) => at(g.spot)) ? null : { plan, box, landing };
  };
  const got = fit(first) ?? (bar ? null : fit(!first));
  if (!got) return;
  const { plan, box, landing } = got;
  // Runs of shelving and racking stop short of the stairwell; anything else in the way goes.
  i.props = i.props.flatMap((p) => {
    if (!overlaps(p.rect, box) && !overlaps(p.rect, landing)) return [p];
    if (!RUNS.has(p.kind)) return [];
    const long = (r: Rect) => Math.max(r.x1 - r.x0, r.y1 - r.y0);
    return cut(p.rect, box).flatMap((r) => cut(r, landing)).filter((r) => long(r) >= 1.0).map((rect) => ({ ...p, rect }));
  });
  i.walls = i.walls.flatMap((w, k) => k < SHELL ? [w] : cut(w.rect, box).flatMap((r) => cut(r, landing)).map((rect) => ({ ...w, rect })));
  const wall = (a0: number, a1: number, e0: number, e1: number, h: number) => { if (a1 - a0 > 0.05 && e1 - e0 > 0.05) i.walls.push({ rect: F.rect(a0, a1, e0, e1), h }); };
  const prop = (kind: PropKind, a0: number, a1: number, e0: number, e1: number, h: number) => { i.props.push({ kind, rect: F.rect(a0, a1, e0, e1), h }); };
  i.stairs = stairwell(plan, 0, 0, F.rect, F.point, F.inward, wall, prop);
}
