// An old-world saloon's ground floor (layout 'saloon', world/interiors.ts): the bar down the right
// wall with the bottles behind it, card tables and their chairs across the floor (the way in from
// the door kept clear), a piano against the left wall. The back room's partition, when the room is
// deep enough, is interiors.ts's (ctx.back).
import { faces, type LayoutCtx, type LayoutSpots } from './layoutCtx';

export function saloonRoom(c: LayoutCtx): LayoutSpots {
  const { ia0, ia1, back, doorA, gap, prop } = c, f = faces(c);
  const b0 = 2.0, b1 = Math.max(b0 + 3, back - 1.2), cd = (b0 + b1) / 2;
  prop('bar', ia1 - 2.6, ia1 - 1.8, b0, b1, 1.1);
  prop('shelf', ia1 - 0.6, ia1 - 0.1, b0, b1, 1.9);
  for (let a = ia0 + 1.6; a + 1.2 <= ia1 - 4.0; a += 3.0) {
    for (let d = 2.6; d + 1.2 <= back - 0.8; d += 3.0) {
      if (d < 4 && a + 1.2 > doorA - gap / 2 - 0.6 && a < doorA + gap / 2 + 0.6) continue; // keep the door clear
      prop('table', a, a + 1.2, d, d + 1.2, 0.75);
      prop('stool', a + 0.4, a + 0.8, d - 0.55, d - 0.15, 0.5);
      prop('stool', a + 0.4, a + 0.8, d + 1.35, d + 1.75, 0.5);
    }
  }
  if (back > 6) prop('piano', ia0 + 0.15, ia0 + 0.85, back - 2.6, back - 0.8, 1.3);
  // The customer faces the bar (+a), the barman faces back across it.
  return { counter: c.at(ia1 - 3.5, cd, f.a1), clerk: c.at(ia1 - 1.2, cd, f.a0) };
}
