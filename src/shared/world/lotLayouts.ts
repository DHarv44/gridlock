// How some kinds of block and lot are filled (lotgen.ts calls these): rows of houses, a fenced
// compound, a container yard's stacks, and the stalls of an old town's parking lot.
import { insetRect, type Rect, rectH, rectW } from '../math';
import type { ZoneSpec } from '../packs';
import type { Rng } from '../rng';
import { type Block, Dir, type Lot, type ParkSpot } from './cityTypes';
import type { LotBuilder } from './lotgen';

const CONTAINER_COLORS = ['#a8432f', '#2f6a8a', '#8a7a2f', '#3f7a4a', '#7a3f6a', '#c06a2a', '#5a6a7a'];
const HALF_PI = Math.PI / 2;

function splitRect(r: Rect, min: number, max: number, rng: Rng, out: Rect[]): void {
  const w = rectW(r), h = rectH(r);
  if (w <= max && h <= max) { out.push(r); return; }
  const alongX = w >= h;
  const len = alongX ? w : h;
  if (len < min * 2) { out.push(r); return; }
  const t = Math.min(Math.max(rng.range(0.38, 0.62), min / len), 1 - min / len);
  if (alongX) {
    const c = r.x0 + w * t;
    splitRect({ ...r, x1: c }, min, max, rng, out);
    splitRect({ ...r, x0: c }, min, max, rng, out);
  } else {
    const c = r.y0 + h * t;
    splitRect({ ...r, y1: c }, min, max, rng, out);
    splitRect({ ...r, y0: c }, min, max, rng, out);
  }
}

/** A block of houses: two rows back to back (one, facing the street, against a corridor's wall or
 *  when the block's too shallow for two), each cut into plots along it. `backs`: the block's sides
 *  with no street. */
export function houseRows(lb: LotBuilder, block: Block, area: Rect, z: ZoneSpec, backs: Set<Dir>): void {
  const w = rectW(area), h = rectH(area);
  const alongX = w >= h;
  const depth = alongX ? h : w;
  const rows: { r: Rect; front: Dir }[] = [];
  // Against a corridor: one row, facing the street, its back yards to the wall.
  const [f0, f1] = alongX ? [Dir.N, Dir.S] : [Dir.W, Dir.E];
  if (backs.has(f0) || backs.has(f1)) {
    rows.push({ r: area, front: backs.has(f0) ? f1 : f0 });
  } else if (depth >= z.lot.min * 2) {
    const mid = alongX ? (area.y0 + area.y1) / 2 : (area.x0 + area.x1) / 2;
    if (alongX) rows.push({ r: { ...area, y1: mid }, front: Dir.N }, { r: { ...area, y0: mid }, front: Dir.S });
    else rows.push({ r: { ...area, x1: mid }, front: Dir.W }, { r: { ...area, x0: mid }, front: Dir.E });
  } else {
    rows.push({ r: area, front: alongX ? Dir.N : Dir.W });
  }
  for (const row of rows) {
    const len = alongX ? rectW(row.r) : rectH(row.r);
    let p = 0;
    while (len - p >= z.lot.min) {
      let size = lb.rng.range(z.lot.min, z.lot.max);
      if (len - p - size < z.lot.min) size = len - p;
      const r: Rect = alongX
        ? { x0: row.r.x0 + p, x1: row.r.x0 + p + size, y0: row.r.y0, y1: row.r.y1 }
        : { x0: row.r.x0, x1: row.r.x1, y0: row.r.y0 + p, y1: row.r.y0 + p + size };
      p += size;
      house(lb, block, r, row.front, z);
    }
  }
}

function house(lb: LotBuilder, block: Block, r: Rect, front: Dir, z: ZoneSpec): void {
  const lot = lb.addLot(block, r, 'yard', front);
  const fs = lb.rng.range(z.lot.setback[0], z.lot.setback[1]) + 3;
  const side = 2.5, back = 3;
  const b = { ...r };
  b.x0 += front === Dir.W ? fs : front === Dir.E ? back : side;
  b.x1 -= front === Dir.E ? fs : front === Dir.W ? back : side;
  b.y0 += front === Dir.N ? fs : front === Dir.S ? back : side;
  b.y1 -= front === Dir.S ? fs : front === Dir.N ? back : side;
  // Houses are at most ~13 m deep (a trailer home deeper: ZoneSpec.lot.depth); the rest of the lot is backyard.
  const maxDepth = lb.rng.range(z.lot.depth?.[0] ?? 10, z.lot.depth?.[1] ?? 13.5);
  if (front === Dir.N) b.y1 = Math.min(b.y1, b.y0 + maxDepth);
  if (front === Dir.S) b.y0 = Math.max(b.y0, b.y1 - maxDepth);
  if (front === Dir.W) b.x1 = Math.min(b.x1, b.x0 + maxDepth);
  if (front === Dir.E) b.x0 = Math.max(b.x0, b.x1 - maxDepth);
  // A house narrower than its plot sits somewhere along it, the rest open ground.
  if (z.lot.width) {
    const along = front === Dir.N || front === Dir.S;
    const span = along ? rectW(b) : rectH(b), want = lb.rng.range(z.lot.width[0], z.lot.width[1]);
    if (span > want) {
      const off = lb.rng.range(0, span - want);
      if (along) { b.x0 += off; b.x1 = b.x0 + want; } else { b.y0 += off; b.y1 = b.y0 + want; }
    }
  }
  if (rectW(b) < 6 || rectH(b) < 6) return;
  lb.addBuilding(lot, b, lb.rng.range(z.lot.height[0], z.lot.height[1]), z, 'house');
  if (lb.rng.chance(0.6)) {
    // Driveway parking spot in the front yard, facing the house.
    const angle = [HALF_PI, Math.PI, -HALF_PI, 0][front];
    const cx = front === Dir.N || front === Dir.S ? b.x0 + 2 : front === Dir.E ? (b.x1 + r.x1) / 2 : (r.x0 + b.x0) / 2;
    const cy = front === Dir.E || front === Dir.W ? b.y0 + 2 : front === Dir.S ? (b.y1 + r.y1) / 2 : (r.y0 + b.y0) / 2;
    lb.out.parking.push({ x: cx, y: cy, angle, zone: block.zone, lot: lot.id });
  }
}

/** A fenced compound (an air base's, a works'): gates in the middle of each side, inside it hangars
 *  (or the zone's `compoundKind`), pads and parking in turn. */
export function compoundBlock(lb: LotBuilder, block: Block, area: Rect, z: ZoneSpec): void {
  const gate = 12, t = 0.6, fh = z.perimeter?.h ?? 3, fc = z.perimeter?.color ?? '#8a8f80';
  const midX = (area.x0 + area.x1) / 2, midY = (area.y0 + area.y1) / 2;
  const fence = (rect: Rect) => lb.out.obstacles.push({ rect, h: fh, color: fc, kind: 'fence' });
  fence({ x0: area.x0, x1: midX - gate / 2, y0: area.y0, y1: area.y0 + t });
  fence({ x0: midX + gate / 2, x1: area.x1, y0: area.y0, y1: area.y0 + t });
  fence({ x0: area.x0, x1: midX - gate / 2, y0: area.y1 - t, y1: area.y1 });
  fence({ x0: midX + gate / 2, x1: area.x1, y0: area.y1 - t, y1: area.y1 });
  fence({ x0: area.x0, x1: area.x0 + t, y0: area.y0, y1: midY - gate / 2 });
  fence({ x0: area.x0, x1: area.x0 + t, y0: midY + gate / 2, y1: area.y1 });
  fence({ x0: area.x1 - t, x1: area.x1, y0: area.y0, y1: midY - gate / 2 });
  fence({ x0: area.x1 - t, x1: area.x1, y0: midY + gate / 2, y1: area.y1 });
  const inner = insetRect(area, 6);
  const rects: Rect[] = [];
  splitRect(inner, z.lot.min, z.lot.max, lb.rng, rects);
  rects.forEach((r, k) => {
    if (k % 3 === 1) { lb.addLot(block, r, 'pad', -1); return; }
    if (k % 3 === 2) { lb.addLot(block, r, 'parking', -1); return; }
    const lot = lb.addLot(block, r, 'building', -1);
    const b = insetRect(r, lb.rng.range(z.lot.setback[0], z.lot.setback[1]));
    if (rectW(b) > 8 && rectH(b) > 8) lb.addBuilding(lot, b, lb.rng.range(z.lot.height[0], z.lot.height[1]), z, z.compoundKind ?? 'hangar');
    else lot.use = 'pad';
  });
}

/** A container yard's stacks: rows of containers two deep, some missing, some stacked two high. */
export function containerStacks(lb: LotBuilder, lot: Lot): void {
  const r = insetRect(lot.rect, 3);
  const alongX = rectW(r) >= rectH(r);
  const cl = 6.1, cw = 2.5, gapRow = 4;
  const rowsN = Math.floor(((alongX ? rectH(r) : rectW(r)) + gapRow) / (cw * 2 + gapRow));
  const perRow = Math.floor((alongX ? rectW(r) : rectH(r)) / (cl + 0.4));
  for (let row = 0; row < rowsN; row++) {
    for (let k = 0; k < perRow; k++) {
      if (lb.rng.chance(0.18)) continue;
      for (let side = 0; side < 2; side++) {
        const a = k * (cl + 0.4);
        const b2 = row * (cw * 2 + gapRow) + side * cw;
        const rect: Rect = alongX
          ? { x0: r.x0 + a, x1: r.x0 + a + cl, y0: r.y0 + b2, y1: r.y0 + b2 + cw }
          : { x0: r.x0 + b2, x1: r.x0 + b2 + cw, y0: r.y0 + a, y1: r.y0 + a + cl };
        const stack = lb.rng.chance(0.4) ? 2 : 1;
        lb.out.obstacles.push({ rect, h: 2.6 * stack, color: lb.rng.pick(CONTAINER_COLORS), kind: 'container' });
      }
    }
  }
}

/** An old town's parking lot: two rows of stalls along its long sides (a modern one's are
 *  world/parkingLayout.ts). */
export function plainStalls(lot: Lot): ParkSpot[] {
  const out: ParkSpot[] = [];
  const r = insetRect(lot.rect, 1.5);
  const alongX = rectW(r) >= rectH(r);
  const depth = 5.4, pitch = 2.9;
  const len = alongX ? rectW(r) : rectH(r);
  const across = alongX ? rectH(r) : rectW(r);
  if (across < depth * 2 + 5) return out;
  const n = Math.floor(len / pitch);
  for (let k = 0; k < n; k++) {
    const a = (k + 0.5) * pitch;
    for (let side = 0; side < 2; side++) {
      const off = side === 0 ? depth / 2 : across - depth / 2;
      const x = alongX ? r.x0 + a : r.x0 + off;
      const y = alongX ? r.y0 + off : r.y0 + a;
      const angle = alongX ? (side === 0 ? -HALF_PI : HALF_PI) : side === 0 ? Math.PI : 0;
      out.push({ x, y, angle, zone: lot.zone, lot: lot.id });
    }
  }
  return out;
}
