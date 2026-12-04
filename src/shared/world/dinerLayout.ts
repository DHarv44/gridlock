// A diner (layout 'diner', world/interiors.ts), laid out like the real thing. Booths against the
// front windows, each a pair of benches facing across a table that runs back from the glass; the
// counter across the room (bar height) with its stools in a row, the till by the flap at its open end; behind it
// the staff aisle, then the kitchen wall with the pass-through window over a low wall, the kitchen's
// door at the end by the flap. In the kitchen: the cooking line against its back wall, a prep table.
// The floor between the booths and the counter takes tables and chairs when the room is deep, with
// a clear way from the door to the counter.
import { BAR_STOOL_H, STOOL_GAP, STOOL_OUT } from './barLayout';
import { faces, type LayoutCtx, type LayoutSpots } from './layoutCtx';

/** A booth's bench (deep, long), its table's width, and a whole set across. */
const BENCH = 0.6, BLEN = 1.8, TABLE = 0.8, SET = 2 * BENCH + TABLE;
/** Counter depth, the staff aisle behind it, a stool's size. */
const CTR = 0.75, STAFF = 1.0, STOOL = 0.4;

export function dinerRoom(c: LayoutCtx): LayoutSpots {
  const { ia0, ia1, T, back, doorA, gap, prop, wall } = c, f = faces(c);
  if (back - T < 7) return lunchCounter(c);
  const door0 = doorA - gap / 2 - 0.5, door1 = doorA + gap / 2 + 0.5;
  // From the back: the kitchen, its wall, the staff aisle, the counter, the stools.
  const kd = Math.max(2.2, Math.min(3.6, back - T - 6.2));
  const kw = back - kd - T / 2;
  const cd1 = kw - T / 2 - STAFF, cd0 = cd1 - CTR, sd = cd0 - STOOL_OUT;
  // The counter's open end (the flap) on the side the door is nearer, the kitchen door beside it.
  const flapRight = doorA >= (ia0 + ia1) / 2;
  const c0 = flapRight ? ia0 : ia0 + 1.2, c1 = flapRight ? ia1 - 1.2 : ia1;
  prop('counter', c0, c1, cd0, cd1, 1.05);
  const till = flapRight ? c1 - 0.9 : c0 + 0.9;
  for (let a = c0 + 0.6; a + STOOL / 2 < c1 - 0.3; a += STOOL_GAP) {
    if (Math.abs(a - till) < 0.8) continue; // room to pay at the till
    prop('stool', a - STOOL / 2, a + STOOL / 2, sd - STOOL / 2, sd + STOOL / 2, BAR_STOOL_H);
  }
  // The kitchen wall: full height, the pass-through over a low wall in the middle, the door at the flap end.
  const kd0 = flapRight ? ia1 - 1.1 : ia0, kd1 = flapRight ? ia1 : ia0 + 1.1;
  const w0 = flapRight ? ia0 : kd1, w1 = flapRight ? kd0 : ia1;
  const p0 = w0 + (w1 - w0) * 0.25, p1 = w1 - (w1 - w0) * 0.25;
  wall(w0, p0, kw - T / 2, kw + T / 2);
  wall(p0, p1, kw - T / 2, kw + T / 2, 1.15);
  wall(p1, w1, kw - T / 2, kw + T / 2);
  c.zone('kitchen', ia0, ia1, kw + T / 2, back);
  // The cooking line against the kitchen's back wall (clear of the back room's door, 1.2-2.4 m in
  // from the left), a prep table in the middle of a roomy kitchen or by the side wall of a tight one.
  const kBack = back, line0 = ia0 + 2.7, line1 = Math.min(ia1 - 0.6, line0 + 6);
  if (line1 - line0 > 1.5) prop('stove', line0, line1, kBack - 0.8, kBack, 0.92);
  const kMid = (kw + T / 2 + kBack - 0.8) / 2;
  if (kd >= 3.2) prop('prep', (ia0 + ia1) / 2 - 1.6, (ia0 + ia1) / 2 + 1.6, kMid - 0.35, kMid + 0.35, 0.9);
  else if (flapRight) prop('prep', ia0, ia0 + 0.7, kw + T / 2 + 0.1, kBack - 0.9, 0.9);
  else prop('prep', ia1 - 0.7, ia1, kw + T / 2 + 0.1, kBack - 0.9, 0.9);
  // Booths along the front glass either side of the door, when there's a way past them to the stools.
  if (T + 0.1 + BLEN + 1.0 <= sd - STOOL / 2) for (let a = ia0 + 0.1; a + SET <= ia1 - 0.1;) {
    if (a + SET > door0 && a < door1) { a = door1; continue; } // past the door
    booth(c, a, T + 0.1);
    a += SET + 0.15;
  }
  // Tables and chairs between the booths and the stools, the way from the door to the till kept clear.
  const m0 = T + 0.1 + BLEN + 1.3, m1 = sd - STOOL / 2 - 1.2;
  for (let d = m0; d + TABLE <= m1; d += TABLE + 1.4) {
    for (let a = ia0 + 0.5; a + 1.8 <= ia1 - 0.5; a += 2.8) {
      if (a + 1.8 > door0 && a < door1) continue;
      // A chair each side, pulled in to the table's edge so knees go under it.
      prop('seat', a + 0.05, a + 0.5, d + 0.18, d + 0.62, 0.45);
      prop('table', a + 0.5, a + 1.3, d, d + TABLE, 0.75);
      prop('seat', a + 1.3, a + 1.75, d + 0.18, d + 0.62, 0.45);
    }
  }
  return { counter: c.at(till, cd0 - 0.55, f.in), clerk: c.at(till, cd1 + STAFF / 2, f.out) };
}

/** Too shallow for a kitchen: a lunch counter across the back with its stools, the grill behind it. */
function lunchCounter(c: LayoutCtx): LayoutSpots {
  const { ia0, ia1, back, prop } = c, f = faces(c);
  const cd1 = back - 0.8 - STAFF, cd0 = cd1 - CTR, c0 = ia0 + 1.2, cm = (c0 + ia1) / 2;
  prop('counter', c0, ia1, cd0, cd1, 1.05);
  prop('stove', ia0 + 2.7, ia1 - 0.4, back - 0.8, back, 0.92);
  const sd = cd0 - STOOL_OUT;
  for (let a = c0 + 0.6; a + STOOL / 2 < ia1 - 0.3; a += STOOL_GAP) {
    if (Math.abs(a - cm) >= 0.8) prop('stool', a - STOOL / 2, a + STOOL / 2, sd - STOOL / 2, sd + STOOL / 2, BAR_STOOL_H);
  }
  return { counter: c.at(cm, cd0 - 0.55, f.in), clerk: c.at(cm, cd1 + STAFF / 2, f.out) };
}

/** A booth: two benches facing across a table that runs back from the wall at `d`. */
function booth(c: LayoutCtx, a: number, d: number): void {
  c.prop('booth', a, a + BENCH, d, d + BLEN, 1.05, { back: 'a0' });
  c.prop('table', a + BENCH, a + BENCH + TABLE, d + 0.1, d + BLEN - 0.25, 0.75);
  c.prop('booth', a + BENCH + TABLE, a + SET, d, d + BLEN, 1.05, { back: 'a1' });
}
