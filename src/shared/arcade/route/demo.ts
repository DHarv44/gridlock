// The delivery run's attract-mode rider: keeps to the middle of the street, where both sides'
// mailboxes are in reach, throws when a paper will meet a subscriber's box (or a target on the
// training course), steers round what's in the way and fetches a bundle when the bag runs low.
import type { PadIn } from '../types';
import { mirror, OBSTACLES, STREET, THROW } from './data';
import { present } from './hazards';
import type { RouteState } from './index';

export function routeDemo(s: RouteState): PadIn {
  const out: PadIn = { x: 0, y: 0, a: false, b: false };
  if ((s.phase !== 'ride' && s.phase !== 'bonus') || s.crash > 0) return out;
  let tx = STREET.laneLine, slow = false;
  if (s.papers < 6) {
    const b = s.things.find((t) => t.kind === 'bundle' && !t.done && t.s > s.s + 2 && t.s < s.s + 30);
    if (b) tx = b.x;
  }
  // Steer round anything ahead in the line we want (an oncoming car closes fast, so look further).
  for (const h of s.hazards) {
    if (!present(h) || h.spent) continue;
    const o = OBSTACLES[h.type], ahead = h.s - s.s, look = 9 + (o.behaviour === 'drive' && (o.direction ?? 1) < 0 ? 12 : 0) + (o.behaviour === 'cross' ? 14 : 0);
    const wide = o.box ? o.box[0] + 1.4 : (o.radius ?? 0.4) + 1.3;
    if (ahead < -1.5 || ahead > look) continue;
    if (o.behaviour === 'cross') { if (ahead < 10) slow = true; continue; }
    if (Math.abs(h.x - tx) < wide) { tx = h.x > s.x ? h.x - wide - 0.3 : h.x + wide + 0.3; if (ahead < 4) slow = true; }
  }
  for (const t of s.things) if (t.kind === 'cone' && !t.done && t.s > s.s - 0.5 && t.s < s.s + 6 && Math.abs(t.x - tx) < 1) tx = t.x > s.x ? t.x - 1.1 : t.x + 1.1;
  tx = Math.max(-3, Math.min(10, tx));
  out.x = Math.max(-1, Math.min(1, (tx - s.x) * 0.9 - s.xv * 0.12));
  out.y = slow ? 1 : 0;
  if (s.cool > 0 || s.papers <= 0) return out;
  for (const side of [0, 1] as const) {
    if ((side ? s.bWas : s.aWas) || s.flying.some((p) => p.side === side)) continue;
    const local = side ? mirror(s.x) : s.x;
    // Where along the street a paper thrown now crosses `x` (on this side, in near-side terms).
    const reach = (x: number) => s.s + s.v * THROW.carry * ((local - x) / THROW.side);
    const box = reach(STREET.mailbox), mark = reach(-5.5);
    const go = s.houses.some((h) => h.side === side && h.sub && !h.got && !h.broken && box > h.box - 0.45 && box < h.box + 0.3)
      || s.things.some((t) => t.kind === 'target' && !t.done && (side ? t.x > STREET.laneLine : t.x < STREET.laneLine) && mark > t.s - 0.5 && mark < t.s + 0.3);
    if (go) { if (side) out.b = true; else out.a = true; return out; }
  }
  return out;
}
