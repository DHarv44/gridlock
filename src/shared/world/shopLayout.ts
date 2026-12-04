// A shop's sales floor (layouts 'shop' and 'kiosk', world/interiors.ts), laid out like the real
// thing. A store: the checkout beside the door with the till side against the wall (cigarettes and
// lottery behind the clerk), gondolas in rows running back from the front with aisles between,
// shelving down the far wall, the drinks fridges across the back. A gun shop (its pack's `shelves`
// is 'guns'): the long display counter across the room with the clerk behind it and the long guns
// racked on the wall at their back, glass cases out on the floor, rifle racks down both side walls
// and a workbench for customers' guns at the front of one of them.
// Too narrow for a checkout by the door, the counter goes across the room, as a small kiosk's does.
import { faces, type LayoutCtx, type LayoutSpots } from './layoutCtx';

/** Gondola depth and the aisle between them; the checkout's counter, staff aisle and back shelf. */
const GON = 0.9, AISLE = 1.8, CTR = 0.75, STAFF = 1.0, BACKSHELF = 0.45;
const CHECKOUT = BACKSHELF + STAFF + CTR;
/** Room for customers between the checkout and the door (m). */
const QUEUE = 1.3;

/** What the shop sells, as its layout sees it: guns, food and drink (fridges), or other goods. */
export type ShopKind = 'guns' | 'food' | 'goods';

export function shopRoom(c: LayoutCtx, kind: ShopKind, modern: boolean): LayoutSpots {
  return kind === 'guns' ? gunShop(c) : store(c, modern && kind === 'food');
}

/** `chilled`: drinks fridges (shelving where there are none). */
function store(c: LayoutCtx, chilled: boolean): LayoutSpots {
  const { ia0, ia1, back, doorA, gap, prop } = c, f = faces(c);
  const left = doorA - gap / 2 - ia0, right = ia1 - (doorA + gap / 2);
  const onRight = right >= left, room = Math.max(left, right);
  if (room < CHECKOUT + QUEUE || back - c.T < 7) return across(c, chilled);
  // The checkout: back shelf on the side wall, the clerk's aisle, the counter facing the floor.
  const ctrLen = Math.min(3.4, back - 1.3 - 3.2);
  const d0 = 1.3, d1 = d0 + ctrLen;
  const wallA = onRight ? ia1 : ia0, s = onRight ? -1 : 1; // s: from the side wall into the room
  const span = (from: number, w: number): [number, number] => { const a = wallA + s * from, b = wallA + s * (from + w); return [Math.min(a, b), Math.max(a, b)]; };
  const [b0, b1] = span(0, BACKSHELF), [k0, k1] = span(BACKSHELF + STAFF, CTR);
  prop('shelf', b0, b1, d0 - 0.4, d1 + 0.3, 1.9);
  prop('counter', k0, k1, d0, d1, 1.0);
  const dm = (d0 + d1) / 2;
  const counter = c.at(wallA + s * (CHECKOUT + 0.6), dm, onRight ? f.a1 : f.a0);
  const clerk = c.at(wallA + s * (BACKSHELF + STAFF / 2), dm, onRight ? f.a0 : f.a1);
  // The far side wall: shelving its whole run; the back: the fridges (shelving in an older day),
  // leaving the back room's door (world/interiors.ts puts it 1.2-2.4 m from the left) clear.
  const farA = onRight ? ia0 : ia1, t = onRight ? 1 : -1;
  const fridgeD = chilled ? 0.75 : 0.5;
  const hasBack = back < c.iD;
  const runTo = back - fridgeD - 1.2;
  const [w0, w1] = [Math.min(farA, farA + t * 0.5), Math.max(farA, farA + t * 0.5)];
  prop('shelf', w0, w1, 1.3, runTo + fridgeD + 0.6, 1.9);
  const fr0 = hasBack ? Math.max(ia0 + 2.6, ia0 + 0.6) : ia0 + 0.6, fr1 = ia1 - (onRight ? 0.1 : 0.6);
  if (fr1 - fr0 > 2) prop(chilled ? 'fridge' : 'shelf', fr0, fr1, back - fridgeD, back, chilled ? 2.0 : 1.9);
  // Gondolas running front to back between the far wall's aisle and the checkout's queue.
  const g0 = Math.min(farA + t * (0.5 + AISLE), wallA + s * (CHECKOUT + QUEUE + 0.3));
  const g1 = Math.max(farA + t * (0.5 + AISLE), wallA + s * (CHECKOUT + QUEUE + 0.3));
  const gd0 = 3.0, gd1 = runTo;
  const n = Math.floor((g1 - g0 + AISLE) / (GON + AISLE));
  if (n > 0 && gd1 - gd0 >= 2.4) {
    const used = n * GON + (n - 1) * AISLE, a0 = g0 + (g1 - g0 - used) / 2;
    for (let k = 0; k < n; k++) {
      const a = a0 + k * (GON + AISLE);
      // Cross aisles (1.6 m) breaking a long run every 8 m or so.
      const runs = Math.max(1, Math.round((gd1 - gd0) / 8)), len = (gd1 - gd0 - (runs - 1) * 1.6) / runs;
      for (let r = 0; r < runs; r++) { const d = gd0 + r * (len + 1.6); prop('shelf', a, a + GON, d, d + len, 1.5); }
    }
  }
  return { counter, clerk };
}

/** A small room's counter across it, the clerk behind and the staff gap at the left; shelves down the
 *  left wall and a gondola beside them, the fridges along the right wall's front. */
function across(c: LayoutCtx, modern: boolean): LayoutSpots {
  const { ia0, ia1, back, prop } = c, f = faces(c);
  const cd = Math.min(back - 2.4, Math.max(3.2, back * 0.55));
  const c0 = ia0 + (ia1 - ia0) * 0.42;
  prop('counter', c0, ia1, cd, cd + 0.8, 1.0);
  prop('shelf', ia1 - BACKSHELF, ia1, cd + 0.8 + STAFF + 0.1, Math.min(back - 0.1, cd + 0.8 + STAFF + 2.6), 1.9);
  const cm = (c0 + ia1) / 2;
  for (let d = 1.6; d + 1.8 <= cd - 0.6; d += 2.4) prop('shelf', ia0, ia0 + 0.6, d, d + 1.8, 1.8);
  if (ia1 - ia0 >= 8) for (let d = 1.8; d + 1.6 <= cd - 1.2; d += 2.6) prop('shelf', ia0 + 2.2, ia0 + 2.2 + GON, d, d + 1.6, 1.5);
  if (modern && ia1 - ia0 >= 6 && cd - 1.4 > 2.2) prop('fridge', ia1 - 0.75, ia1, 1.3, Math.min(cd - 1.0, 1.3 + 3.0), 2.0);
  return { counter: c.at(cm, cd - 0.9, f.in), clerk: c.at(cm, cd + 1.3, f.out) };
}

/** The gun shop: the counter across the room, its staff gap at the left, the racks behind it. */
function gunShop(c: LayoutCtx): LayoutSpots {
  const { ia0, ia1, back, prop } = c, f = faces(c);
  if (back - c.T < 6.5) return across(c, false);
  // Behind the counter: the staff aisle, then the long-gun racks on the wall at their back.
  const cd = Math.max(3.6, back - BACKSHELF - STAFF - 0.2 - CTR);
  const c0 = ia0 + 1.4;
  prop('counter', c0, ia1, cd, cd + CTR, 1.0);
  prop('shelf', ia0 + 2.6, ia1, back - BACKSHELF, back, 2.1);
  // The workbench at the front of a side wall (the right-hand one, unless the stairs up will take that
  // back corner), where customers work on their guns (hud/gunsmith.ts); rifle racks down both side
  // walls in front of it; glass cases out on the floor.
  const rTo = cd - 0.9, b0 = Math.max(1.3, rTo - 2.2), left = c.roofStair?.side === 'a1';
  let bench: LayoutSpots['bench'];
  if (rTo - b0 >= 1.4) {
    if (left) prop('workbench', ia0, ia0 + 0.75, b0, rTo, 0.92); else prop('workbench', ia1 - 0.75, ia1, b0, rTo, 0.92);
    bench = c.at(left ? ia0 + 1.3 : ia1 - 1.3, (b0 + rTo) / 2, left ? f.a0 : f.a1);
  }
  for (const onLeft of [true, false]) {
    const to = bench && onLeft === left ? b0 - 0.3 : rTo;
    if (to - 1.3 > (to === rTo ? 1.5 : 1.2)) prop('shelf', onLeft ? ia0 : ia1 - 0.45, onLeft ? ia0 + 0.45 : ia1, 1.3, to, 2.0);
  }
  // The middle aisle 2.4 m (two can pass a customer at a case), 1.8 m between the cases and the racks.
  const w = ia1 - ia0, caseD = 0.8, MID = 1.2, caseW = Math.min(2.2, (w - 2 * MID - 2 * 0.45 - 2 * AISLE) / 2);
  const cd0 = 2.4, cd1 = cd - 1.4;
  if (caseW >= 1.2 && cd1 - cd0 >= caseD) {
    // Rows of cases 2.4 m apart (room to browse both sides), spread down the floor.
    const mid = (ia0 + ia1) / 2, rows = Math.min(6, Math.floor((cd1 - cd0 + 2.4) / (caseD + 2.4)));
    const step = rows > 1 ? (cd1 - cd0 - caseD) / (rows - 1) : 0;
    for (let r = 0; r < rows; r++) {
      const d = rows === 1 ? (cd0 + cd1 - caseD) / 2 : cd0 + r * step;
      // Two cases a row, an aisle up the middle from the door.
      prop('shelf', mid - MID - caseW, mid - MID, d, d + caseD, 0.95);
      prop('shelf', mid + MID, mid + MID + caseW, d, d + caseD, 0.95);
    }
  }
  const cm = (c0 + ia1) / 2;
  return { counter: c.at(cm, cd - 0.8, f.in), clerk: c.at(cm, cd + CTR + STAFF / 2, f.out), ...(bench ? { bench } : {}) };
}
