// A working floor's paint and wear (render/interiors.ts), for warehouses and workshops: yellow lines
// down both sides of every aisle of racking, a loading bay hatched in yellow and black inside the
// door, oil stains where things stand and drip, and (in a warehouse) a forklift parked out of the
// way. Looks only, kept clear of the door, the furniture and where people stand.
import type { Rect } from '../../shared/math';
import { Rng } from '../../shared/rng';
import type { Interior } from '../../shared/world/interiors';
import { WORLD } from '../../shared/world/worldSpec';
import type { Add } from './fixtureFrame';

const PAINT = '#e0b020', DARK = '#26262a', Y = 0.064;
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const inside = (a: Rect, r: Rect) => a.x0 >= r.x0 && a.x1 <= r.x1 && a.y0 >= r.y0 && a.y1 <= r.y1;
const grow = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, y0: r.y0 - m, x1: r.x1 + m, y1: r.y1 + m });
const around = (x: number, y: number, m: number): Rect => ({ x0: x - m, y0: y - m, x1: x + m, y1: y + m });

export function workFloor(i: Interior, add: Add): void {
  if (!WORLD.modern || (i.layout !== 'warehouse' && i.layout !== 'workshop')) return;
  const rng = new Rng(i.building * 613 + 11), room = i.room;
  const solid = [...i.props.map((p) => p.rect), ...i.walls.map((w) => w.rect)];
  const clear = (r: Rect) => inside(r, room) && !solid.some((s) => overlaps(s, r));
  // Aisle lines a quarter-metre off each long face of the racking.
  for (const p of i.props) {
    if (p.kind !== 'rack') continue;
    const r = p.rect, horiz = r.x1 - r.x0 >= r.y1 - r.y0;
    for (const s of [-1, 1]) {
      const line: Rect = horiz
        ? { x0: r.x0, x1: r.x1, y0: s < 0 ? r.y0 - 0.33 : r.y1 + 0.25, y1: s < 0 ? r.y0 - 0.25 : r.y1 + 0.33 }
        : { x0: s < 0 ? r.x0 - 0.33 : r.x1 + 0.25, x1: s < 0 ? r.x0 - 0.25 : r.x1 + 0.33, y0: r.y0, y1: r.y1 };
      if (clear(line)) add(line, Y, 0.004, PAINT);
    }
  }
  // The loading bay inside the door: a yellow border, hatched across.
  const bay = doorBay(i);
  if (bay && clear(bay) && i.layout === 'warehouse') {
    add(bay, Y, 0.004, PAINT);
    add(grow(bay, -0.1), Y + 0.004, 0.002, '#7d7b74');
    const horiz = bay.x1 - bay.x0 >= bay.y1 - bay.y0;
    const len = horiz ? bay.x1 - bay.x0 : bay.y1 - bay.y0;
    for (let a = 0.35; a < len - 0.3; a += 0.6) {
      const stripe: Rect = horiz ? { x0: bay.x0 + a, x1: bay.x0 + a + 0.25, y0: bay.y0 + 0.1, y1: bay.y1 - 0.1 } : { x0: bay.x0 + 0.1, x1: bay.x1 - 0.1, y0: bay.y0 + a, y1: bay.y0 + a + 0.25 };
      add(stripe, Y + 0.006, 0.002, PAINT);
    }
  }
  // Oil: a few dark blots on the concrete, each a cluster of smears.
  for (let k = 0; k < 6; k++) {
    const x = rng.range(room.x0 + 1, room.x1 - 1), y = rng.range(room.y0 + 1, room.y1 - 1), s = rng.range(0.3, 0.7);
    for (let m = 0; m < 4; m++) {
      const ox = rng.range(-s, s) * 0.6, oy = rng.range(-s, s) * 0.6, w = s * rng.range(0.4, 0.9), d = s * rng.range(0.4, 0.9);
      const blot = { x0: x + ox - w / 2, x1: x + ox + w / 2, y0: y + oy - d / 2, y1: y + oy + d / 2 };
      if (clear(blot)) add(blot, Y + 0.001 * m, 0.002, m % 2 ? '#56534d' : '#4a4843');
    }
  }
  if (i.layout === 'warehouse') forklift(i, add, rng, clear, bay);
}

/** The floor just inside the door: 3 m along the front wall, 2.4 m in. */
function doorBay(i: Interior): Rect | undefined {
  const r = i.room, p = i.place;
  const dl = p.x - r.x0, dr = r.x1 - p.x, dt = p.y - r.y0, db = r.y1 - p.y, side = Math.min(dl, dr, dt, db);
  const px = Math.max(r.x0, Math.min(r.x1, p.x)), py = Math.max(r.y0, Math.min(r.y1, p.y));
  if (side === dl) return { x0: r.x0 + 1.2, x1: r.x0 + 3.6, y0: py - 1.5, y1: py + 1.5 };
  if (side === dr) return { x0: r.x1 - 3.6, x1: r.x1 - 1.2, y0: py - 1.5, y1: py + 1.5 };
  if (side === dt) return { x0: px - 1.5, x1: px + 1.5, y0: r.y0 + 1.2, y1: r.y0 + 3.6 };
  return { x0: px - 1.5, x1: px + 1.5, y0: r.y1 - 3.6, y1: r.y1 - 1.2 };
}

/** A forklift parked where there's floor for it, forks down: chassis, counterweight, mast, guard. */
function forklift(i: Interior, add: Add, rng: Rng, clear: (r: Rect) => boolean, bay?: Rect): void {
  const keep = [around(i.place.x, i.place.y, 2.6), around(i.clerk.x, i.clerk.y, 1.2), around(i.counter.x, i.counter.y, 1.2), ...(bay ? [bay] : [])];
  const r = i.room;
  for (let t = 0; t < 40; t++) {
    const along = rng.chance(0.5), x = rng.range(r.x0 + 1.5, r.x1 - 1.5), y = rng.range(r.y0 + 1.5, r.y1 - 1.5), dir = rng.chance(0.5) ? 1 : -1;
    // u along its length (forks at u = 0..1), v across.
    const at = (u0: number, u1: number, v0: number, v1: number): Rect => {
      const a0 = dir > 0 ? u0 : -u1, a1 = dir > 0 ? u1 : -u0;
      return along ? { x0: x + a0, x1: x + a1, y0: y + v0, y1: y + v1 } : { x0: x + v0, x1: x + v1, y0: y + a0, y1: y + a1 };
    };
    const whole = grow(at(0, 3.2, -0.6, 0.6), 0.3);
    if (!clear(whole) || keep.some((k) => overlaps(k, whole))) continue;
    for (const v of [-0.4, 0.25]) add(at(0, 1.05, v, v + 0.15), 0.02, 0.05, '#3a3a3e');
    for (const v of [-0.45, 0.33]) add(at(1.05, 1.17, v, v + 0.12), 0, 2.2, '#2e2e32');
    add(at(1.0, 1.2, -0.45, 0.45), 1.9, 0.06, '#2e2e32');
    add(at(1.2, 2.8, -0.55, 0.55), 0, 1.0, '#e0a020');
    add(at(2.6, 3.15, -0.55, 0.55), 0, 1.15, '#3a3a3e');
    add(at(1.9, 2.3, -0.25, 0.25), 1.0, 0.12, '#1a1a1c');
    for (const [u, v] of [[1.3, -0.5], [1.3, 0.42], [2.55, -0.5], [2.55, 0.42]]) add(at(u, u + 0.08, v, v + 0.08), 1.0, 1.15, DARK);
    add(at(1.3, 2.63, -0.5, 0.5), 2.15, 0.05, DARK);
    add(at(1.45, 2.48, -0.36, 0.36), 2.16, 0.05, '#4a4a50');
    for (const [u, v] of [[1.3, -0.62], [1.3, 0.5], [2.4, -0.62], [2.4, 0.5]]) add(at(u, u + 0.42, v, v + 0.12), 0, 0.42, '#151517');
    return;
  }
}
