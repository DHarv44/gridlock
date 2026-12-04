// A nightclub (layout 'club', world/interiors.ts), laid out like the real thing. The bar down one
// side wall with stools along it, its front end open toward the street so the staff get behind it;
// the dance floor in the middle of the room, sized to it, with the DJ's booth at its far edge facing
// the crowd and room behind it for the DJ; a lounge down the other wall (couches with low tables);
// high tables to lean at along the front of the floor, the way in from the door kept clear.
import { BAR_STOOL_H, STOOL_GAP, STOOL_OUT } from './barLayout';
import { faces, type LayoutCtx, type LayoutSpots } from './layoutCtx';

/** The bar's depth and where it stands out from its wall (the staff aisle and back-bar behind). */
const BAR = 0.8, BEHIND = 1.8, STOOL = 0.4;

export function clubRoom(c: LayoutCtx): LayoutSpots {
  const { ia0, ia1, back, doorA, gap, prop } = c, f = faces(c);
  // The bar, its front end clear of the front wall for the staff to come round.
  const b0 = 2.2, b1 = Math.max(b0 + 3, back - 1.4), bm = (b0 + b1) / 2;
  const bA0 = ia1 - BEHIND - BAR, bA1 = ia1 - BEHIND;
  prop('bar', bA0, bA1, b0, b1, 1.1);
  // Stools at bar-stool height, a forearm out from the bar top's edge (its 5 cm overhang), 0.6 m apart.
  const sa = bA0 - 0.05 - STOOL_OUT;
  for (let d = b0 + 0.5; d + STOOL / 2 <= b1 - 0.3; d += STOOL_GAP) {
    if (Math.abs(d - bm) < 0.8) continue; // room to order
    prop('stool', sa - STOOL / 2, sa + STOOL / 2, d - STOOL / 2, d + STOOL / 2, BAR_STOOL_H);
  }
  // The lounge down the far wall from the bar, when the room's wide enough to spare it.
  const lounge = ia1 - ia0 >= 14;
  if (lounge) {
    for (let d = 2.0; d + 2.2 <= back - 0.6; d += 3.4) {
      prop('couch', ia0 + 0.1, ia0 + 0.95, d, d + 2.2, 0.85, { back: 'a0' });
      prop('table', ia0 + 1.3, ia0 + 1.9, d + 0.5, d + 1.7, 0.45);
    }
  }
  // The dance floor between the lounge's aisle and the bar's, as big as suits the room.
  const fa0 = lounge ? ia0 + 3.2 : ia0 + 1.4, fa1 = bA0 - 0.65 - 1.6;
  const fw = Math.min(12, fa1 - fa0), fcx = (fa0 + fa1) / 2;
  // In depth: from a few meters in from the door to the DJ's booth with the DJ behind it.
  const dd0 = 3.4, dd1 = back - 2.4, fd = Math.min(10, dd1 - dd0);
  if (fw >= 4 && fd >= 3.5) {
    const x0 = fcx - fw / 2, x1 = fcx + fw / 2, y1 = dd1, y0 = y1 - fd;
    prop('dance', x0, x1, y0, y1, 0.04);
    const djW = Math.min(2.4, fw * 0.5);
    prop('dj', fcx - djW / 2, fcx + djW / 2, y1 + 0.35, y1 + 1.25, 1.0);
    // High tables along the front of the floor, the middle left open for the way in.
    for (let a = x0 + 0.4; a + 0.7 <= x1 - 0.4; a += 2.6) {
      if (a + 0.7 > Math.min(fcx, doorA) - gap && a < Math.max(fcx, doorA) + gap) continue;
      prop('table', a, a + 0.7, y0 - 1.5, y0 - 0.8, 1.05);
    }
  }
  return { counter: c.at(bA0 - 0.75, bm, f.a1), clerk: c.at(ia1 - 0.9, bm, f.a0) };
}
