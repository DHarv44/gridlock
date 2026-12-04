// Animals getting out of an owned zoo (docs/ZOO.md slice 3b), tried each hour by its book
// (game/zoo/zooBook.ts). A pen whose animals fare badly may lose one (shared/zoo/staff.ts
// escapeChance; the guards make it less likely). It has to be one in the world, and with nobody near
// enough to see it go. It turns up outside the gate, loose in the city (systems/graze.ts turnLoose),
// and it's off the book.
import { escapeChance } from '../../../shared/zoo/staff';
import type { ZooPen } from '../../../shared/zoo/wellbeing';
import type { Grounds } from '../../../shared/world/grounds';
import { turnLoose } from '../systems/graze';
import type { World } from '../world';
import type { ZooStock } from './zooStock';

/** Nobody this near (m) the pen or the gate: it gets out unseen. */
const UNSEEN = 40;
/** Where it turns up (m out from the gate, toward the street) and where it heads for after. */
const OUT = 6, ROAM = 30;

/** Tries each pen; the animals that got out (pen, animal). */
export function tryEscapes(w: World, k: number, g: Grounds, pens: ZooPen[], guards: number, stock: ZooStock): [number, string][] {
  const out: [number, string][] = [];
  const mx = (g.rect.x0 + g.rect.x1) / 2, my = (g.rect.y0 + g.rect.y1) / 2;
  const len = Math.hypot(g.gate.x - mx, g.gate.y - my) || 1, ux = (g.gate.x - mx) / len, uy = (g.gate.y - my) / len;
  pens.forEach((pen, p) => {
    if (pen.count <= 0 || !w.rng.chance(escapeChance(pen.well, guards))) return;
    const r = g.pens[p].rect;
    if (w.nearestPlayerDist2((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2) < UNSEEN ** 2 || w.nearestPlayerDist2(g.gate.x, g.gate.y) < UNSEEN ** 2) return;
    const v = stock.loose(k, p);
    if (!v) return;
    v.body.x = g.gate.x + ux * OUT; v.body.y = g.gate.y + uy * OUT;
    v.body.vx = 0; v.body.vy = 0; v.body.angle = Math.atan2(uy, ux);
    turnLoose(v, g.gate.x + ux * ROAM, g.gate.y + uy * ROAM);
    v.spot = -1; // any stray now: gone once nobody's about (systems/population.ts)
    pen.count--;
    pen.sick = Math.min(pen.sick, pen.count);
    out.push([p, pen.animal]);
  });
  return out;
}
