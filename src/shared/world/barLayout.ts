// A bar's ground floor (layout 'barroom', world/interiors.ts): the bar down the right wall with the
// bottles behind it and stools along its front (bar-stool height, sat a forearm out from the edge),
// booths down the left wall (a table between two benches), the pool tables in the
// middle of the floor with room round them for a cue, the dartboard on the back wall in the left
// corner with its lane clear in front of it, a shuffleboard table along the left wall behind the
// booths, the jukebox against the front wall beside the door and the keno monitor up on it, keno
// machines on the bar top in front of the end stools. A back
// room behind the bar when the room's deep enough, its door off the staff aisle. The pool tables, the
// board, the shuffleboard, the jukebox and the keno screen become table spots (world/tables.ts).
import type { Spot } from './interiors';
import { faces, type LayoutCtx, type LayoutSpots } from './layoutCtx';
import { ROOF_STAIR } from './roofStairs';

/** A seven-foot bar table's footprint, and the room you need round it to play. */
const POOL_L = 2.34, POOL_W = 1.35, CUE = 1.0;
/** The darts lane: the throw line is 2.37 m from the board's face. */
const LANE = 3.3, LANE_W = 1.8;
/** A twelve-foot shuffleboard table's cabinet, and the room at the end you throw from. */
const SHUFFLE_L = 3.66, SHUFFLE_W = 0.76, SHUFFLE_END = 1.2;
/** The jukebox's cabinet (art/bar.py jukebox), with a hand's room behind it. */
const JB_W = 0.92, JB_D = 0.62;
/** The keno monitor and the ticket ledge under it (art/bar.py keno). */
const KENO_W = 1.0, KENO_D = 0.25;
/** A keno machine on the bar top (art/bar.py keno_counter), and the counter's height. */
const KENO_TOP_W = 0.6, KENO_TOP_D = 0.5, KENO_TOP_H = 0.48, BAR_H = 1.1;
/** A bar stool's cushion against a 1.1 m bar, how far its middle stands out from the bar top's edge,
 *  and from the next one's (m). */
export const BAR_STOOL_H = 0.76, STOOL_OUT = 0.4, STOOL_GAP = 0.6;
/** A booth's bench (deep enough to sit back in), its table's width, and the whole set along the wall. */
const B_BENCH = 0.58, B_TABLE = 0.75, BOOTH = 2 * B_BENCH + B_TABLE;

export function barRoom(c: LayoutCtx): LayoutSpots {
  const { ia0, ia1, iD, T, Dr, prop } = c, f = faces(c);
  // The back room, its door at the end of the staff aisle behind the bar.
  const back = Dr >= 13 ? iD - 3.4 : iD;
  let desk: Spot | undefined;
  if (back < iD) {
    c.wall(ia0, ia1 - 1.7, back - T / 2, back + T / 2);
    c.wall(ia1 - 0.5, ia1, back - T / 2, back + T / 2);
    if (c.property) {
      prop('desk', ia0 + 0.6, ia0 + 2.4, iD - 0.75, iD - 0.05, 0.78);
      desk = c.at(ia0 + 1.5, iD - 1.4, f.in);
    }
  }
  const face = back < iD ? back - T / 2 : iD;
  // The bar, the bottles, the stools.
  const b0 = 2.0, b1 = Math.max(b0 + 3, face - 1.2), cd = (b0 + b1) / 2;
  prop('bar', ia1 - 2.6, ia1 - 1.8, b0, b1, BAR_H);
  prop('shelf', ia1 - 0.55, ia1 - 0.1, b0, b1, 1.9);
  // Each stool's middle 0.4 m out from the bar top's edge (it overhangs the bar by 5 cm), 0.6 m apart.
  const stools: number[] = [];
  const sa = ia1 - 2.65 - STOOL_OUT;
  for (let d = b0 + 0.45; d + 0.2 <= b1; d += STOOL_GAP) {
    if (Math.abs(d - cd) < 0.7) continue; // where you order
    prop('stool', sa - 0.2, sa + 0.2, d - 0.2, d + 0.2, BAR_STOOL_H);
    stools.push(d);
  }
  // Keno machines on the counter in front of the end stools, their screens to whoever sits there.
  for (const d of new Set([stools[0], stools[stools.length - 1]])) {
    if (d !== undefined) prop('keno', ia1 - 2.58, ia1 - 2.58 + KENO_TOP_D, d - KENO_TOP_W / 2, d + KENO_TOP_W / 2, BAR_H + KENO_TOP_H, { back: 'a1', on: BAR_H });
  }
  // The roof stairs (world/roofStairs.ts) take the back left corner when there's no back room.
  const corner = !!c.roofStair && back === iD;
  // The dartboard: on the back wall in the left corner, its lane clear; where the stairs have that
  // corner, on the front wall left of the door.
  const wide = ia1 - 3.3 - ia0 >= LANE_W + 1;
  let lane: 'back' | 'front' | '' = '';
  if (wide && !corner && face - LANE >= 2.4) { prop('dartboard', ia0 + 0.6, ia0 + 1.2, face - 0.2, face, 2.0); lane = 'back'; }
  else if (wide && c.doorA - c.gap / 2 - ia0 >= LANE_W + 0.2 && face - T >= LANE + 2) { prop('dartboard', ia0 + 0.6, ia0 + 1.2, T, T + 0.2, 2.0); lane = 'front'; }
  // The jukebox: against the front wall beside the door, on the bar's side (else the other side,
  // when the dartboard hasn't taken it), its front to the room.
  const jbR = c.doorA + c.gap / 2 + 0.5, jbL = c.doorA - c.gap / 2 - 0.5;
  let rightFrom = jbR, leftFree = lane !== 'front';
  if (jbR + JB_W <= ia1 - 0.3) { prop('jukebox', jbR, jbR + JB_W, T, T + JB_D, 1.74); rightFrom = jbR + JB_W + 0.4; }
  else if (leftFree && jbL - JB_W >= ia0 + 0.3) { prop('jukebox', jbL - JB_W, jbL, T, T + JB_D, 1.74); leftFree = false; }
  // The keno monitor: up on the front wall over its ticket ledge, the door's free side (else past
  // the jukebox), where the whole bar can see the draw.
  const kL = c.doorA - c.gap / 2 - 0.4;
  if (leftFree && kL - KENO_W >= ia0 + 0.3) prop('keno', kL - KENO_W, kL, T, T + KENO_D, 2.3);
  else if (rightFrom + KENO_W <= ia1 - 0.3) prop('keno', rightFrom, rightFrom + KENO_W, T, T + KENO_D, 2.3);
  // Down the left wall, clear of the lane and the stairs: the shuffleboard at the back, thrown from
  // its front end toward the back wall (where there's the length for it), booths in front of it.
  const bFrom = lane === 'front' ? T + LANE + 0.2 : 1.8;
  const bTo = lane === 'back' ? face - LANE - 0.2 : corner ? face - ROOF_STAIR.d - 0.2 : face - 0.6;
  let boothsTo = bTo, shuffle = false;
  if (bTo - bFrom >= SHUFFLE_L + SHUFFLE_END) {
    prop('shuffleboard', ia0 + 0.2, ia0 + 0.2 + SHUFFLE_W, bTo - SHUFFLE_L, bTo, 0.8);
    boothsTo = bTo - SHUFFLE_L - SHUFFLE_END;
    shuffle = true;
  }
  // Booths: two benches facing across a table that runs out from the wall, two to a bench.
  for (let d = bFrom; d + BOOTH <= boothsTo; d += BOOTH + 0.5) {
    prop('booth', ia0 + 0.15, ia0 + 1.45, d, d + B_BENCH, 1.05, { back: 'd0' });
    prop('table', ia0 + 0.15, ia0 + 1.3, d + B_BENCH, d + B_BENCH + B_TABLE, 0.75);
    prop('booth', ia0 + 0.15, ia0 + 1.45, d + B_BENCH + B_TABLE, d + BOOTH, 1.05, { back: 'd1' });
  }
  // The pool tables: between the booths and the stools, as many as fit end to end. No room for the
  // shuffleboard by the wall: it takes the back of the middle instead, one pool table in front of it.
  const aL = ia0 + 1.8, aR = ia1 - 3.3, pc = (aL + aR) / 2, dL = 2.4;
  const dR = corner && pc - POOL_W / 2 - CUE < ia0 + ROOF_STAIR.w ? face - ROOF_STAIR.d - 0.3 : face - 0.9;
  let room = dR - dL;
  if (!shuffle && aR - aL >= POOL_W + 2 * CUE && room >= POOL_L + CUE + SHUFFLE_END + SHUFFLE_L) {
    prop('shuffleboard', pc - SHUFFLE_W / 2, pc + SHUFFLE_W / 2, dR - SHUFFLE_L, dR, 0.8);
    room = dR - SHUFFLE_L - SHUFFLE_END - dL;
  }
  if (aR - aL >= POOL_W + 2 * CUE) {
    const n = Math.min(2, Math.floor((room + CUE) / (POOL_L + CUE)));
    for (let k = 0; k < n; k++) {
      const d = dL + (room * (k + 0.5)) / n;
      prop('pool', pc - POOL_W / 2, pc + POOL_W / 2, d - POOL_L / 2, d + POOL_L / 2, 0.84);
    }
    if (!n && aR - aL >= POOL_L + 2 * CUE && room >= POOL_W + CUE) {
      const d = (dL + dR) / 2;
      prop('pool', pc - POOL_L / 2, pc + POOL_L / 2, d - POOL_W / 2, d + POOL_W / 2, 0.84);
    }
  }
  return {
    // The customer faces the bar (+a), the barman faces back across it.
    counter: c.at(ia1 - 3.5, cd, f.a1), clerk: c.at(ia1 - 1.2, cd, f.a0),
    ...(desk ? { desk } : {}),
  };
}
