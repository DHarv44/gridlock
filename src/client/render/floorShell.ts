// An upper floor's outer walls seen from inside, with the windows the facade shows outside
// (render/buildingMaterial.ts: bays fitted to each face, a pane in each, one row a storey) cut through
// them and glazed, a sill under each; and the floor's ceiling, over everything but the stairwell, seen
// only from your eyes (from above it would hide the floor). Worked out from the building's blocks
// (world/massing.ts) by the same sums the facade shader does, so a window you look out of is a
// window someone outside sees.
import * as THREE from 'three';
import type { Rect } from '../../shared/math';
import type { City } from '../../shared/world/cityTypes';
import type { UpperFloor } from '../../shared/world/floors';
import type { Interior } from '../../shared/world/interiors';
import { FLOOR_H, groundOf } from '../../shared/world/levels';
import { type Mass, massesFor } from '../../shared/world/massing';
import { WORLD } from '../../shared/world/worldSpec';
import { Batch, lambert, UNIT } from './instancing';

type Add = (r: Rect, y: number, h: number, color: string) => void;

const WALL_H = 2.8, CEIL = 0.15;
/** A pane's share of its frame across and its sill and head (of the storey), as the facade draws them. */
const PANE = WORLD.modern ? { half: 0.46, sill: 0.28, head: 0.84 } : { half: 0.38, sill: 0.3, head: 0.78 };
const GLASS = new THREE.MeshLambertMaterial({ color: WORLD.modern ? '#9fb6c8' : '#b9b29a', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
const SILL = WORLD.modern ? '#d9d9d4' : '#6a4a2e';
const PANE_GEO = UNIT.box();

/** The panes (along the wall: from, to) a face of mass m shows on the row whose wall runs y0..y1 up. */
function panes(m: Mass, face: { from: number; width: number }, y0: number, y1: number): { a: number; b: number; lo: number; hi: number }[] {
  const density = m.win, house = m.kind > 1.5;
  const pitch = 5.8 + (2.6 - 5.8) * density, bays = Math.max(1, Math.round(face.width / pitch)), bayW = face.width / bays;
  const paneW = Math.min(house ? 1.3 : 1.65, bayW - 0.9);
  if (paneW < 0.7 || density < 0.101) return [];
  const row = house ? Math.min(2.8, m.h) : FLOOR_H, out: { a: number; b: number; lo: number; hi: number }[] = [];
  for (let r = house ? 0 : 1; r * row < m.h; r++) {
    const bottom = r * row;
    if (bottom + 0.88 * row + 0.15 > m.h) break;
    const lo = Math.max(y0, bottom + PANE.sill * row), hi = Math.min(y1, bottom + PANE.head * row);
    if (hi - lo < 0.4) continue;
    for (let k = 0; k < bays; k++) {
      const c = face.from + (k + 0.5) * bayW;
      out.push({ a: c - PANE.half * paneW, b: c + PANE.half * paneW, lo, hi });
    }
  }
  return out;
}

type Face = { m: Mass; from: number; width: number; out: boolean };
/** The faces of the building's blocks an outer wall (ground coords) stands against on this storey
 *  (a block of two heights: both halves' along a wall of the lower floors); `out`: the face is on
 *  the wall's low side (x0 / y0). */
function facesOf(ms: Mass[], w: Rect, top: number, alongX: boolean): Face[] {
  const out: Face[] = [];
  for (const m of ms) {
    if (m.o || m.h < top) continue;
    const r = m.r;
    if (alongX && (Math.abs(w.y0 - r.y0) < 0.05 || Math.abs(w.y1 - r.y1) < 0.05) && w.x1 > r.x0 + 0.5 && w.x0 < r.x1 - 0.5) out.push({ m, from: r.x0, width: r.x1 - r.x0, out: Math.abs(w.y0 - r.y0) < 0.05 });
    if (!alongX && (Math.abs(w.x0 - r.x0) < 0.05 || Math.abs(w.x1 - r.x1) < 0.05) && w.y1 > r.y0 + 0.5 && w.y0 < r.y1 - 0.5) out.push({ m, from: r.y0, width: r.y1 - r.y0, out: Math.abs(w.x0 - r.x0) < 0.05 });
  }
  return out;
}

/** Draws floor f's outer walls with their windows (`add` lays boxes on the floor, heights from it),
 *  glass into `group`; returns the walls it drew. */
export function windowedShell(city: City, i: Interior, fl: UpperFloor, add: Add, group: THREE.Group, wall: string, cap: string): Set<UpperFloor['walls'][number]> {
  const done = new Set<UpperFloor['walls'][number]>();
  const b = city.buildings[i.building];
  if (!b) return done;
  const ms = massesFor(b, city.seed, i.building), base = fl.f * FLOOR_H;
  for (const w of fl.walls.slice(0, 4)) {
    const g0 = groundOf(w.rect.x0, w.rect.y0), g1 = groundOf(w.rect.x1, w.rect.y1);
    const r = { x0: g0.x, y0: g0.y, x1: g1.x, y1: g1.y };
    const alongX = r.x1 - r.x0 >= r.y1 - r.y0, faces = facesOf(ms, r, base + WALL_H, alongX);
    if (!faces.length) continue;
    const [s0, s1] = alongX ? [r.x0, r.x1] : [r.y0, r.y1];
    // Each block's own bays, kept to its stretch of the wall.
    const ps = faces.flatMap((fc) => panes(fc.m, fc, base, base + WALL_H).map((p) => ({ ...p, a: Math.max(s0, fc.from, p.a), b: Math.min(s1, fc.from + fc.width, p.b) })))
      .filter((p) => p.b - p.a > 0.3).sort((p, q) => p.a - q.a);
    const span = (a: number, c: number): Rect => (alongX ? { ...r, x0: a, x1: c } : { ...r, y0: a, y1: c });
    const outLow = faces[0].out;
    let at = s0;
    for (const p of ps) {
      if (p.a > at) add(span(at, p.a), 0, WALL_H, wall);
      const lo = p.lo - base, hi = p.hi - base;
      add(span(p.a, p.b), 0, lo, wall);
      add(span(p.a, p.b), hi, WALL_H - hi, wall);
      // The sill, a little proud of the wall on the inside.
      const inner = alongX ? (outLow ? { y0: r.y1, y1: r.y1 + 0.06 } : { y0: r.y0 - 0.06, y1: r.y0 }) : (outLow ? { x0: r.x1, x1: r.x1 + 0.06 } : { x0: r.x0 - 0.06, x1: r.x0 });
      add({ ...span(p.a - 0.05, p.b + 0.05), ...inner }, lo - 0.04, 0.04, SILL);
      const glass = new THREE.Mesh(PANE_GEO, GLASS);
      const cx = alongX ? (p.a + p.b) / 2 : (r.x0 + r.x1) / 2, cz = alongX ? (r.y0 + r.y1) / 2 : (p.a + p.b) / 2;
      glass.position.set(cx, base + lo, cz);
      glass.scale.set(alongX ? p.b - p.a : 0.02, hi - lo, alongX ? 0.02 : p.b - p.a);
      group.add(glass);
      at = p.b;
    }
    if (at < s1) add(span(at, s1), 0, WALL_H, wall);
    add(r, WALL_H, 0.04, cap);
    done.add(w);
  }
  return done;
}

/** A ground-floor wall that's glazed (Box `glass`: a terminal's onto the apron): a sill, the glass to a
 *  head under the ceiling, mullions every few metres. `add` lays the solid parts. */
export function glazedWall(r: Rect, wallH: number, add: Add, group: THREE.Group, wall: string): void {
  const SILL_H = 0.5, HEAD = 0.35, alongX = r.x1 - r.x0 >= r.y1 - r.y0;
  add(r, 0, SILL_H, wall);
  add(r, wallH - HEAD, HEAD, wall);
  const glass = new THREE.Mesh(PANE_GEO, GLASS);
  glass.position.set((r.x0 + r.x1) / 2, SILL_H, (r.y0 + r.y1) / 2);
  glass.scale.set(alongX ? r.x1 - r.x0 : 0.02, wallH - HEAD - SILL_H, alongX ? 0.02 : r.y1 - r.y0);
  group.add(glass);
  const [s0, s1] = alongX ? [r.x0, r.x1] : [r.y0, r.y1], n = Math.max(1, Math.round((s1 - s0) / 3));
  for (let k = 0; k <= n; k++) {
    const s = s0 + Math.min(s1 - s0 - 0.08, Math.max(0, ((s1 - s0) * k) / n - 0.04));
    add(alongX ? { ...r, x0: s, x1: s + 0.08 } : { ...r, y0: s, y1: s + 0.08 }, SILL_H, wallH - HEAD - SILL_H, SILL);
  }
}

/** Floor f's ceiling (shown from your eyes only), open over its stairwell. */
export function floorCeiling(fl: UpperFloor, color: string): THREE.Group {
  const group = new THREE.Group(), batch = new Batch(UNIT.box(), lambert(), { cast: false, receive: true });
  const g0 = groundOf(fl.rect.x0, fl.rect.y0), g1 = groundOf(fl.rect.x1, fl.rect.y1);
  const r = { x0: g0.x, y0: g0.y, x1: g1.x, y1: g1.y };
  const s = fl.stairs?.rect, h0 = groundOf(s?.x0 ?? 0, s?.y0 ?? 0), h1 = groundOf(s?.x1 ?? 0, s?.y1 ?? 0);
  const hole = s ? { x0: h0.x, y0: h0.y, x1: h1.x, y1: h1.y } : null;
  const parts = hole ? [{ ...r, y1: hole.y0 }, { ...r, y0: hole.y1 }, { x0: r.x0, x1: hole.x0, y0: hole.y0, y1: hole.y1 }, { x0: hole.x1, x1: r.x1, y0: hole.y0, y1: hole.y1 }] : [r];
  const y = fl.f * FLOOR_H + WALL_H;
  for (const p of parts) if (p.x1 - p.x0 > 0.05 && p.y1 - p.y0 > 0.05) batch.add((p.x0 + p.x1) / 2, y, (p.y0 + p.y1) / 2, p.x1 - p.x0, CEIL, p.y1 - p.y0, color);
  batch.build(group);
  return group;
}
