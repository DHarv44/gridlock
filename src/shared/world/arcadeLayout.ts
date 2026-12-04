// An amusement arcade's ground floor (layout 'arcade', world/interiors.ts): game cabinets standing
// shoulder to shoulder with their backs to the walls (down the left wall, across the back, down the
// right wall past the change counter), a double row back to back down the middle when the room's wide
// enough, the change counter by the door on the right with its attendant behind it, and the
// high-score board on the front wall left of the door. Every cabinet and the board become table
// spots (world/tables.ts), each cabinet given one of the arcade's games.
import { faces, type LayoutCtx, type LayoutSpots } from './layoutCtx';

/** A cabinet's footprint: across its front and front to back (art/arcade.py), the gap between two,
 *  and the room in front of one to stand and play. */
const CAB_W = 0.66, CAB_D = 0.8, CAB_GAP = 0.08, PLAY = 1.3;
/** The board on the wall, and the change counter (along the right wall, its attendant behind). */
const BOARD_W = 1.5, BOARD_D = 0.12, COUNTER_W = 0.6, COUNTER_L = 2.2;
/** Cabinets one arcade holds at most (each screen is a live picture). */
const MAX_CABS = 18;

export function arcadeRoom(c: LayoutCtx): LayoutSpots {
  const { ia0, ia1, T, prop } = c, f = faces(c);
  const face = c.back < c.iD ? c.back - T / 2 : c.iD;
  let cabs = 0;
  const cab = (a0: number, a1: number, d0: number, d1: number, back: 'a0' | 'a1' | 'd1') => {
    if (cabs >= MAX_CABS) return;
    prop('cabinet', a0, a1, d0, d1, 1.82, { back });
    cabs++;
  };
  // The back room's door (world/interiors.ts) and the roof stairs' corner are kept clear.
  const doorTo = c.back < c.iD ? ia0 + 2.6 : -Infinity;
  const stair = c.roofStair, stairA = stair ? (stair.side === 'a0' ? [ia0, ia0 + stair.w + 0.3] : [ia1 - stair.w - 0.3, ia1]) : null;
  const stairD = stair ? face - stair.d - 0.3 : Infinity;
  const inStair = (a0: number, a1: number, d1: number) => !!stairA && d1 > stairD && a1 > stairA[0] && a0 < stairA[1];

  // The change counter, down the right wall from just inside the door; the attendant behind it.
  const cA = ia1 - 0.75 - COUNTER_W, cD0 = T + 1.0, cD1 = cD0 + COUNTER_L;
  prop('counter', cA, cA + COUNTER_W, cD0, cD1, 1.05);
  // The high-score board on the front wall, left of the door.
  const bA1 = c.doorA - c.gap / 2 - 0.35;
  if (bA1 - BOARD_W >= ia0 + 0.9) prop('scoreboard', bA1 - BOARD_W, bA1, T, T + BOARD_D, 2.4, { back: 'd0' });

  // Down the left wall, front to back, short of the back row's corner.
  const step = CAB_W + CAB_GAP;
  for (let d = T + 1.0; d + CAB_W <= face - CAB_D - 0.1; d += step) {
    if (!inStair(ia0, ia0 + CAB_D, d + CAB_W)) cab(ia0 + 0.05, ia0 + 0.05 + CAB_D, d, d + CAB_W, 'a0');
  }
  // Across the back wall.
  for (let a = ia0 + 0.1; a + CAB_W <= ia1 - 0.1; a += step) {
    if (a + CAB_W > ia0 + 1.0 && a < doorTo) continue;
    if (!inStair(a, a + CAB_W, face)) cab(a, a + CAB_W, face - CAB_D - 0.05, face - 0.05, 'd1');
  }
  // Down the right wall, from past the counter to the back row.
  for (let d = cD1 + 1.2; d + CAB_W <= face - CAB_D - 0.1; d += step) {
    if (!inStair(ia1 - CAB_D, ia1, d + CAB_W)) cab(ia1 - 0.05 - CAB_D, ia1 - 0.05, d, d + CAB_W, 'a1');
  }
  // Back to back down the middle, with room to play on both sides.
  const mid = (ia0 + ia1) / 2, aisle = CAB_D + PLAY + 0.4;
  if (mid - CAB_D - aisle >= ia0 && mid + CAB_D + aisle <= ia1) {
    for (let d = T + 3.6; d + CAB_W <= face - CAB_D - PLAY; d += step) {
      cab(mid - CAB_D, mid, d, d + CAB_W, 'a1');
      cab(mid, mid + CAB_D, d, d + CAB_W, 'a0');
    }
  }
  const cd = (cD0 + cD1) / 2;
  return { counter: c.at(cA - 0.55, cd, f.a1), clerk: c.at(cA + COUNTER_W + 0.4, cd, f.a0) };
}
