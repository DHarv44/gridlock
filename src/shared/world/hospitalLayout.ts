// A hospital's ground floor (layout 'hospital', world/interiors.ts): the emergency department as you
// walk in. The waiting room at the front, rows of linked seats facing reception; the reception
// counter ahead of the door with the staff behind it; the partition behind them with the double doors
// through to the treatment floor. There: curtained bays down the side walls, each a bed with its head
// to the wall; the nurses' station in the middle (along a wall when the floor's narrow); in a big
// building a row of treatment rooms across the back. A wide building keeps its waiting room to a
// sensible width with consulting rooms either side of it (their doors off the treatment floor), and
// lines the partition's far face with bays too.
import { faces, type LayoutCtx, type LayoutSpots } from './layoutCtx';

/** Counter depth, the staff aisle behind it, the double doors' width. */
const CTR = 0.75, STAFF = 1.3, DOORS = 1.8;
/** A bay's length along its wall, a bed's size (head to foot, across), a curtain's reach from the wall. */
const BAY = 2.6, BED_L = 2.1, BED_W = 1.0, CURTAIN = 2.6;
/** Linked waiting seats: a run of three, its depth, the pitch between rows; how many rows and runs at most. */
const RUN = 2.7, SEAT_D = 0.6, ROW = 1.6, ROWS = 4, RUNS = 3;
/** The widest a waiting room gets, and the narrowest a consulting room. */
const WAIT_W = 18, ROOM_W = 3.4;

export function hospitalRoom(c: LayoutCtx): LayoutSpots {
  const { ia0, ia1, iD, T, doorA, prop, wall, zone } = c, f = faces(c), W = ia1 - ia0;
  // Reception: the counter across the way in, a waiting room's depth in from the door.
  const waitD = Math.max(3.8, Math.min(8.0, (iD - T) * 0.3));
  const rd0 = T + waitD, rd1 = rd0 + CTR, pd = rd1 + STAFF + T / 2, pw = pd - T / 2;
  // The waiting room's width: the whole frontage, or WAIT_W round the door with rooms either side.
  let wa0 = ia0, wa1 = ia1;
  if (W > WAIT_W + 2 * (ROOM_W + T)) {
    wa0 = Math.max(ia0 + ROOM_W + T, Math.min(ia1 - ROOM_W - T - WAIT_W, doorA - WAIT_W / 2));
    wa1 = wa0 + WAIT_W;
  }
  const wide = wa0 > ia0;
  const L = Math.min(4.8, wa1 - wa0 - 4.6), a0c = Math.max(wa0 + 2.3, Math.min(wa1 - 2.3 - L, doorA - L / 2)), a1c = a0c + L;
  prop('counter', a0c, a1c, rd0, rd1, 1.05);
  // The partition, its double doors beside the counter on the roomier side, the rooms' doors in it too.
  const right = wa1 - a1c >= a0c - wa0;
  const dg0 = right ? a1c + 0.25 : a0c - 0.25 - DOORS, dg1 = dg0 + DOORS;
  const gaps: [number, number][] = [[dg0, dg1]];
  if (wide) {
    wall(wa0 - T, wa0, T, pw);
    wall(wa1, wa1 + T, T, pw);
    consultRooms(c, ia0, wa0 - T, pw, gaps);
    consultRooms(c, wa1 + T, ia1, pw, gaps);
  }
  gaps.sort((p, q) => p[0] - q[0]);
  let from = ia0;
  for (const [g0, g1] of gaps) { wall(from, g0, pd - T / 2, pd + T / 2); from = g1; }
  wall(from, ia1, pd - T / 2, pd + T / 2);
  zone('waiting', wa0, wa1, T, pw);
  // Waiting seats in rows facing reception, either side of the way in from the door.
  for (let r = 0, d = T + 0.15; r < ROWS && d + SEAT_D <= rd0 - 1.4; r++, d += ROW) {
    for (const [s0, s1, dir] of [[doorA - 1.8, wa0 + 0.6, -1], [doorA + 1.8, wa1 - 0.6, 1]]) {
      // Runs outward from the way in, so the seats nearest reception fill first.
      for (let k = 0, a = s0; k < RUNS && (dir > 0 ? a + RUN <= s1 : a - RUN >= s1); k++, a += dir * (RUN + 0.6)) {
        prop('bench', Math.min(a, a + dir * RUN), Math.max(a, a + dir * RUN), d, d + SEAT_D, 0.85, { back: 'd0', color: '#3f6f8f' });
      }
    }
  }
  // The treatment floor.
  const c0 = pd + T / 2, rooms = iD - c0 >= 11 && W >= 14;
  zone('clinical', ia0, ia1, c0, iD);
  const RD = 4.0, rw = iD - RD;
  if (rooms) treatmentRooms(c, rw);
  // Bays from a step past the partition (further where doors open onto the floor, to keep them
  // clear) to the rooms' corridor or the back wall, short of the roof stairs' corner.
  const bay1 = rooms ? rw - T / 2 - 2.0 : iD - 0.2;
  const both = W >= 13;
  const sides: ('a0' | 'a1')[] = both ? ['a0', 'a1'] : [right ? 'a0' : 'a1'];
  for (const side of sides) {
    const doorSide = wide || (side === 'a1') === right;
    const end = c.roofStair?.side === side ? Math.min(bay1, iD - c.roofStair.d - 0.2) : bay1;
    bays(c, side, c0 + (doorSide ? 2.2 : 0.8), end);
  }
  if (wide) baysAcross(c, wa0 + 0.4, wa1 - 0.4, c0, dg0 - 1.0, dg1 + 1.0);
  // The nurses' station: in the middle of a wide floor (two desks back to back), along the bayless
  // wall of a narrow one.
  const bay0 = wide ? c0 + CURTAIN : c0 + 0.8, sm = (bay0 + bay1) / 2, mid = (ia0 + ia1) / 2;
  if (bay1 - bay0 >= 2.4) {
    if (wide) { prop('desk', mid - 1.6, mid + 1.6, sm - 0.85, sm - 0.05, 0.95); prop('desk', mid - 1.6, mid + 1.6, sm + 0.05, sm + 0.85, 0.95); }
    else if (both) prop('desk', mid - 1.3, mid + 1.3, sm - 0.4, sm + 0.4, 0.95);
    else {
      // Along the wall without bays, clear of the roof stairs' corner (and the double doors).
      const own = right ? 'a1' : 'a0', st = c.roofStair?.side === own ? iD - c.roofStair.d - 1.4 : Infinity;
      const m = Math.max(c0 + 2.6, Math.min(sm, st));
      if (right) prop('desk', ia1 - 0.8, ia1 - 0.05, m - 1.2, m + 1.2, 0.95);
      else prop('desk', ia0 + 0.05, ia0 + 0.8, m - 1.2, m + 1.2, 0.95);
    }
  }
  const am = (a0c + a1c) / 2;
  return { counter: c.at(am, rd0 - 0.6, f.in), clerk: c.at(am, rd1 + STAFF / 2, f.out) };
}

/** Bays down one side wall from `d0` to `d1`: a curtain at every bay's ends, a bed in each. */
function bays(c: LayoutCtx, side: 'a0' | 'a1', d0: number, d1: number): void {
  const n = Math.floor((d1 - d0) / BAY);
  if (n < 1) return;
  const wallA = side === 'a0' ? c.ia0 : c.ia1, s = side === 'a0' ? 1 : -1;
  const span = (from: number, to: number): [number, number] => { const a = wallA + s * from, b = wallA + s * to; return [Math.min(a, b), Math.max(a, b)]; };
  const [ca0, ca1] = span(0, CURTAIN), [ba0, ba1] = span(0.05, 0.05 + BED_L);
  for (let k = 0; k <= n; k++) c.prop('curtain', ca0, ca1, d0 + k * BAY - 0.03, d0 + k * BAY + 0.03, 2.1);
  for (let k = 0; k < n; k++) {
    const m = d0 + (k + 0.5) * BAY;
    c.prop('bed', ba0, ba1, m - BED_W / 2, m + BED_W / 2, 0.62);
  }
}

/** Bays along the partition's far face, heads to it, from `a0` to `a1` round the doors (`s0`-`s1`). */
function baysAcross(c: LayoutCtx, a0: number, a1: number, d0: number, s0: number, s1: number): void {
  let last = -Infinity;
  for (let a = a0; a + BAY <= a1;) {
    if (a + BAY > s0 && a < s1) { a = s1; continue; }
    if (a - last > 0.1) c.prop('curtain', a - 0.03, a + 0.03, d0, d0 + CURTAIN, 2.1);
    c.prop('curtain', a + BAY - 0.03, a + BAY + 0.03, d0, d0 + CURTAIN, 2.1);
    c.prop('bed', a + BAY / 2 - BED_W / 2, a + BAY / 2 + BED_W / 2, d0 + 0.05, d0 + 0.05 + BED_L, 0.62);
    last = a + BAY;
    a += BAY;
  }
}

/** Consulting rooms between `x0` and `x1` from the front wall to the partition (`d1`), each with its
 *  door in the partition (pushed onto `gaps`): an examination couch, the doctor's desk and chair. */
function consultRooms(c: LayoutCtx, x0: number, x1: number, d1: number, gaps: [number, number][]): void {
  const { T, prop, wall } = c, n = Math.max(1, Math.floor((x1 - x0) / ROOM_W)), w = (x1 - x0) / n, d0 = T;
  for (let k = 0; k < n; k++) {
    const r0 = x0 + k * w, r1 = r0 + w, dm = (d0 + d1) / 2;
    if (k > 0) wall(r0 - T / 2, r0 + T / 2, d0, d1);
    gaps.push([r0 + 0.4, r0 + 1.6]);
    prop('bed', r1 - 0.35 - BED_W, r1 - 0.35, d0 + 0.05, d0 + 0.05 + BED_L, 0.62);
    prop('desk', r0 + 0.05, r0 + 0.8, dm - 0.8, dm + 0.6, 0.76);
    prop('seat', r0 + 0.95, r0 + 1.4, dm - 0.3, dm + 0.15, 0.45);
  }
  c.zone('clinical', x0, x1, d0, d1);
}

/** Treatment rooms across the back wall, each with its door off the floor and a bed inside. */
function treatmentRooms(c: LayoutCtx, rw: number): void {
  const { ia0, ia1, iD, T, prop, wall } = c, n = Math.max(1, Math.floor((ia1 - ia0) / 3.6)), w = (ia1 - ia0) / n;
  const st = c.roofStair, keep = st ? st.w + 0.3 : 0;
  // The roof stairs' corner stays open floor (a room's walls there would be cut through anyway).
  const skip = (j: number) => !!st && (st.side === 'a0' ? ia0 + j * w < ia0 + keep : ia0 + (j + 1) * w > ia1 - keep);
  for (let k = 0; k < n; k++) {
    const r0 = ia0 + k * w, r1 = r0 + w;
    if (skip(k)) continue;
    if (k > 0) wall(r0 - T / 2, r0 + T / 2, rw, iD);
    if (k < n - 1 && skip(k + 1)) wall(r1 - T / 2, r1 + T / 2, rw, iD);
    wall(r0, r0 + 0.4, rw - T / 2, rw + T / 2);
    wall(r0 + 1.6, r1, rw - T / 2, rw + T / 2);
    prop('bed', r1 - 0.45 - BED_W, r1 - 0.45, iD - 0.05 - BED_L, iD - 0.05, 0.62);
    prop('seat', r0 + 0.5, r0 + 0.95, iD - 1.0, iD - 0.55, 0.45);
  }
}
