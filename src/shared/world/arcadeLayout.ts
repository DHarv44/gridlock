// An amusement arcade's ground floor (layout 'arcade', world/interiors.ts): game cabinets in banks of
// a few, shoulder to shoulder with their backs to the walls (across the back, down the left wall, down
// the right wall past the change counter), a double bank back to back down the middle when the room's
// wide enough, the change counter by the door on the right with its attendant behind it, and the
// high-score board on the front wall left of the door. Every cabinet and the board become table
// spots (world/tables.ts), each cabinet given one of the arcade's games.
import { faces, type LayoutCtx, type LayoutSpots } from './layoutCtx';

/** A cabinet's footprint: across its front and front to back (art/arcade.py), the gap between two in
 *  a bank, the walkway between banks, and the room in front of one to stand and play. */
const CAB_W = 0.66, CAB_D = 0.8, CAB_GAP = 0.06, BANK = 4, BANK_GAP = 1.1, PLAY = 1.3;
/** The board on the wall, and the change counter (along the right wall, its attendant behind). */
const BOARD_W = 1.5, BOARD_D = 0.12, COUNTER_W = 0.6, COUNTER_L = 2.2;
/** Cabinets one arcade holds at most (each screen is a live picture). */
const MAX_CABS = 24;

type Back = 'a0' | 'a1' | 'd1';

/** Starts of the cabinets along a run from `from` to `to`, in banks with walkways between. */
function banks(from: number, to: number): number[] {
  const out: number[] = [];
  let at = from, inBank = 0;
  while (at + CAB_W <= to) {
    out.push(at);
    inBank++;
    at += CAB_W + CAB_GAP;
    if (inBank === BANK) { inBank = 0; at += BANK_GAP - CAB_GAP; }
  }
  return out;
}

export function arcadeRoom(c: LayoutCtx): LayoutSpots {
  const { ia0, ia1, T, prop } = c, f = faces(c);
  const face = c.back < c.iD ? c.back - T / 2 : c.iD;
  // The back room's door (world/interiors.ts) and the roof stairs' corner are kept clear.
  const doorTo = c.back < c.iD ? ia0 + 2.6 : -Infinity;
  const stair = c.roofStair, stairA = stair ? (stair.side === 'a0' ? [ia0, ia0 + stair.w + 0.3] : [ia1 - stair.w - 0.3, ia1]) : null;
  const stairD = stair ? face - stair.d - 0.3 : Infinity;
  const inStair = (a0: number, a1: number, d1: number) => !!stairA && d1 > stairD && a1 > stairA[0] && a0 < stairA[1];

  // The change counter, down the right wall from just inside the door; the attendant behind it (room
  // enough there to walk past, whatever the room's size).
  const cA = ia1 - 0.9 - COUNTER_W, cD0 = T + 1.0, cD1 = cD0 + COUNTER_L;
  prop('counter', cA, cA + COUNTER_W, cD0, cD1, 1.05);
  // The high-score board on the front wall, left of the door.
  const bA1 = c.doorA - c.gap / 2 - 0.35;
  if (bA1 - BOARD_W >= ia0 + 0.9) prop('scoreboard', bA1 - BOARD_W, bA1, T, T + BOARD_D, 2.4, { back: 'd0' });

  // Every place a cabinet could go, the runs that show best first: the back wall, the middle, then
  // the side walls.
  const slots: [number, number, number, number, Back][] = [];
  for (const a of banks(ia0 + 0.1, ia1 - 0.1)) {
    if (a + CAB_W > ia0 + 1.0 && a < doorTo) continue;
    if (!inStair(a, a + CAB_W, face)) slots.push([a, a + CAB_W, face - CAB_D - 0.05, face - 0.05, 'd1']);
  }
  const mid = (ia0 + ia1) / 2, aisle = CAB_D + PLAY + 0.5;
  if (mid - CAB_D - aisle >= ia0 && mid + CAB_D + aisle <= ia1) {
    for (const d of banks(T + 3.4, face - CAB_D - PLAY - 0.4)) {
      slots.push([mid - CAB_D, mid, d, d + CAB_W, 'a1'], [mid, mid + CAB_D, d, d + CAB_W, 'a0']);
    }
  }
  for (const d of banks(T + 1.0, face - CAB_D - 0.9)) {
    if (!inStair(ia0, ia0 + CAB_D, d + CAB_W)) slots.push([ia0 + 0.05, ia0 + 0.05 + CAB_D, d, d + CAB_W, 'a0']);
  }
  for (const d of banks(cD1 + 1.2, face - CAB_D - 0.9)) {
    if (!inStair(ia1 - CAB_D, ia1, d + CAB_W)) slots.push([ia1 - 0.05 - CAB_D, ia1 - 0.05, d, d + CAB_W, 'a1']);
  }
  for (const [a0, a1, d0, d1, back] of slots.slice(0, MAX_CABS)) prop('cabinet', a0, a1, d0, d1, 1.82, { back });

  const cd = (cD0 + cD1) / 2;
  return { counter: c.at(cA - 0.55, cd, f.a1), clerk: c.at(cA + COUNTER_W + 0.4, cd, f.a0) };
}
