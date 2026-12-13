// A ranch's barn walked into (world/ranch.ts puts it on the grounds; its model, art/ranch_buildings.py
// horse_barn, draws all of it, so these walls and props only have to match it). The aisle runs its
// length, open at both ends where the big doors are slid back. Six stalls a side behind board fronts,
// their doors shut. On the front side (the model's +X, toward the road) the middle two bays are the
// tack room: its own door out to the yard (the ranch's door), a doorway onto the aisle, saddle racks
// down both walls, where tack's swapped. A ladder at one end of the aisle goes up through a hatch to
// the hay loft, a floor of its own (world/levels.ts) under the roof, its bales stacked down the sides.
// In the model's frame: x across the barn (+X its front), y along it, meters from its middle.
import type { Rect } from '../math';
import type { Place } from './cityTypes';
import type { GroundsRoom } from './grounds';
import type { Box, Interior, Prop, PropKind, Spot } from './interiors';
import { onFloor } from './levels';

/** Half its width and length; the stall fronts' line, the stalls' ends and how many a side. */
const BW = 6.5, BL = 13, FRONT = 1.9, STALL0 = -11, STALLS = 6, STALL = 22 / STALLS;
/** Walls' and the stall boards' thickness, the eaves' height, the stalls' boards and bars. */
const T = 0.2, EAVES = 4.0, BOARDS = 2.3;
/** The tack room's door out (half its width) and onto the aisle; the bays it takes on the front side. */
const TACK_DOOR = 0.55, TACK_IN = 0.6, TACK_BAYS = [2, 3];
/** Where the ladder stands at the aisle's end, and the loft's knee walls (headroom under the roof). */
const LADDER_Y = -12.2, KNEE = 5.6;

// Faces point toward the aisle. The tack room replaces two bays on the yard side.
export function barnStalls(room: GroundsRoom): Spot[] {
  const { out, along } = room, stalls: Spot[] = [];
  for (const side of [-1, 1]) for (let k = 0; k < STALLS; k++) {
    if (side > 0 && TACK_BAYS.includes(k)) continue;
    const x = side * (FRONT + BW) / 2, y = STALL0 + (k + 0.5) * STALL;
    stalls.push({ x: room.x + out.x * x + along.x * y, y: room.y + out.y * x + along.y * y,
      angle: Math.atan2(-side * out.y, -side * out.x) });
  }
  return stalls;
}

/** The barn's interior: its place is the ranch's (the tack room's door). */
export function barnRoom(place: Place, room: GroundsRoom): Interior {
  const { out, along } = room;
  const pt = (x: number, y: number) => ({ x: room.x + out.x * x + along.x * y, y: room.y + out.y * x + along.y * y });
  const rect = (x0: number, x1: number, y0: number, y1: number, f = 0): Rect => {
    const a = onFloor(pt(x0, y0).x, pt(x0, y0).y, f), b = onFloor(pt(x1, y1).x, pt(x1, y1).y, f);
    return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) };
  };
  const at = (x: number, y: number, dx: number, dy: number, f = 0): Spot =>
    ({ ...onFloor(pt(x, y).x, pt(x, y).y, f), angle: Math.atan2(out.y * dx + along.y * dy, out.x * dx + along.x * dy) });
  const walls: Box[] = [], props: Prop[] = [];
  const wall = (x0: number, x1: number, y0: number, y1: number, h = EAVES) => walls.push({ rect: rect(x0, x1, y0, y1), h });
  const prop = (kind: PropKind, x0: number, x1: number, y0: number, y1: number, h: number) => props.push({ kind, rect: rect(x0, x1, y0, y1), h });

  // The shell: the long walls (the front one with the tack room's door), the gable ends either side
  // of the big doorway.
  const o = BW + T / 2, i = BW - T / 2;
  wall(-o, -i, -BL - T / 2, BL + T / 2);
  wall(i, o, -BL - T / 2, -TACK_DOOR); wall(i, o, TACK_DOOR, BL + T / 2);
  for (const s of [-1, 1]) {
    const y0 = s * BL - T / 2, y1 = s * BL + T / 2;
    wall(-i, -2, y0, y1); wall(2, i, y0, y1);
  }
  // The stall fronts down the aisle (the tack room's doorway in the front side's), and the
  // partitions between the stalls; none down the tack room's middle.
  const tack = (k: number) => TACK_BAYS.includes(k);
  for (const s of [-1, 1]) {
    const x0 = s * FRONT - 0.05, x1 = s * FRONT + 0.05;
    if (s > 0) { wall(x0, x1, -BL + 0.2, -TACK_IN, BOARDS); wall(x0, x1, TACK_IN, BL - 0.2, BOARDS); }
    else wall(x0, x1, -BL + 0.2, BL - 0.2, BOARDS);
    for (let k = 0; k <= STALLS; k++) {
      if (s > 0 && tack(k - 1) && tack(k)) continue;
      const y = STALL0 + k * STALL;
      wall(Math.min(s * (FRONT + 0.05), s * i), Math.max(s * (FRONT + 0.05), s * i), y - 0.06, y + 0.06, BOARDS);
    }
  }
  // The tack room: saddle racks down its two walls, the tack counter's spot between them.
  const t0 = STALL0 + TACK_BAYS[0] * STALL, t1 = STALL0 + (TACK_BAYS.at(-1)! + 1) * STALL;
  prop('rack', 3.0, i - 0.1, t0 + 0.06, t0 + 0.5, 1.5);
  prop('rack', 3.0, i - 0.1, t1 - 0.5, t1 - 0.06, 1.5);
  const counter = at(4.4, t0 + 1.4, 0, -1);
  // The ladder against the stalls at the aisle's end, and the hatch it comes up through.
  prop('lift', -FRONT + 0.05, -FRONT + 0.35, LADDER_Y - 0.4, LADDER_Y + 0.4, 3.3);
  const lift = at(-1.0, LADDER_Y, -1, 0);

  // The hay loft: walls where the roof comes down too low to stand, the gables, the hatch railed
  // round, bales stacked down both sides.
  const fw: Box[] = [], fp: Prop[] = [];
  const lw = (x0: number, x1: number, y0: number, y1: number, h: number) => fw.push({ rect: rect(x0, x1, y0, y1, 1), h });
  const lp = (kind: PropKind, x0: number, x1: number, y0: number, y1: number, h: number) => fp.push({ kind, rect: rect(x0, x1, y0, y1, 1), h });
  lw(-KNEE - T, -KNEE, -BL, BL, 2.4); lw(KNEE, KNEE + T, -BL, BL, 2.4);
  for (const s of [-1, 1]) lw(-KNEE, KNEE, s * BL - T / 2, s * BL + T / 2, 3.2);
  lp('rail', -FRONT, -0.9, -BL + T / 2, LADDER_Y + 0.6, 1.0);
  for (const s of [-1, 1]) for (const [y0, y1] of [[-9.5, -2.5], [2.5, 10.5]]) lp('shelf', s > 0 ? 3.3 : -KNEE, s > 0 ? KNEE : -3.3, y0, y1, 1.8);
  const loft = { f: 1, use: 'storeroom' as const, rect: rect(-KNEE, KNEE, -BL + T / 2, BL - T / 2, 1), walls: fw, props: fp, lift: at(-0.4, LADDER_Y + 0.9, -1, 0, 1), doors: [] };

  // People come and go by the aisle's end nearer the yard (where bought horses are brought).
  const yard = place.pad ?? place, ends = [-1, 1].map((s) => pt(0, s * BL));
  const end = Math.hypot(ends[0].x - yard.x, ends[0].y - yard.y) <= Math.hypot(ends[1].x - yard.x, ends[1].y - yard.y) ? -1 : 1;
  const door = { ...ends[end < 0 ? 0 : 1], fx: along.x * end, fy: along.y * end };
  return {
    place, property: false, building: -1, layout: 'barn', model: room.model, door, room: rect(-i, i, -BL + T / 2, BL - T / 2), wallH: EAVES,
    walls, props, counter, clerk: counter, clerkArch: '', guards: [], lift, floors: [loft], elevator: true, floorNames: ['Ground floor', 'Hay loft'],
  };
}
