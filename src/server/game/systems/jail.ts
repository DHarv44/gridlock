// Serving a Jail Time sentence (shared/hardcore.ts, server/fate.ts): in a cell of the nearest place
// that keeps prisoners (a service with `jail` whose interior has locked `cells`: Bayhaven's county
// jail, Redrock's sheriff), in its uniform, with nothing on them: what they carry is held at the desk
// (`custody`) and saved as theirs all along, and comes back with their own clothes when they walk out
// of the gate.
import { inside, uniformLook } from '../../../shared/hardcore';
import { SERVICES } from '../../../shared/packs';
import type { Rect } from '../../../shared/math';
import type { Interior } from '../../../shared/world/interiors';
import type { Ped, Player } from '../entities';
import { unseatPed } from '../factory';
import { newGear } from '../items/gear';
import { arm } from '../items/gearGuns';
import type { World } from '../world';

/** The places that keep prisoners (interior indexes). */
export const jailsIn = (w: World): number[] => w.city.interiors.flatMap((i, k) =>
  !i.property && SERVICES[i.place.spec]?.jail && i.cells?.length ? [k] : []);

/** The jail nearest (x, y) (-1: this town has none). */
export function nearestJail(w: World, x: number, y: number): number {
  let best = -1, bd = Infinity;
  for (const k of jailsIn(w)) {
    const p = w.city.interiors[k].place, d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

const inRect = (r: Rect, x: number, y: number) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;

/** A cell for `pl`: `want` if it's free, else the first nobody's in (prisoners who are always there,
 *  other players doing time), else the one with fewest in it. */
export function pickCell(w: World, k: number, pl: Player, want?: number): number {
  const i = w.city.interiors[k], cells = i.cells!;
  const count = cells.map((c) => i.guards.filter((g) => inRect(c, g.spot.x, g.spot.y)).length * 10);
  for (const o of w.players.values()) {
    if (o === pl || o.jailed?.jail !== k) continue;
    count[o.jailed.cell]++;
  }
  if (want !== undefined && want >= 0 && want < cells.length && count[want] === 0) return want;
  let best = 0;
  count.forEach((n, c) => { if (n < count[best]) best = c; });
  return best;
}

/** Where a prisoner stands in their cell: in its front half, facing the bars. */
export function cellSpot(i: Interior, cell: number): { x: number; y: number; angle: number } {
  const c = i.cells![cell], cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  // The bars are the cell's side nearest the room's door.
  const dx = i.place.x - cx, dy = i.place.y - cy;
  const alongX = Math.abs(dx) * (c.y1 - c.y0) > Math.abs(dy) * (c.x1 - c.x0);
  const x = alongX ? cx + Math.sign(dx) * (c.x1 - c.x0) * 0.2 : cx, y = alongX ? cy : cy + Math.sign(dy) * (c.y1 - c.y0) * 0.2;
  return { x, y, angle: alongX ? (dx > 0 ? 0 : Math.PI) : (dy > 0 ? Math.PI / 2 : -Math.PI / 2) };
}

/** Just outside a jail's street door: where the released walk out. */
export function gateOf(i: Interior): [number, number] {
  const r = i.room, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  const dx = i.place.x - cx, dy = i.place.y - cy, d = Math.hypot(dx, dy) || 1;
  return [i.place.x + (dx / d) * 1.5, i.place.y + (dy / d) * 1.5];
}

/** Locks `pl` up: their ped in the cell, in the uniform, what they carry held at the desk. */
export function lockUp(w: World, pl: Player, p: Ped, k: number, cell: number, until: number): void {
  const i = w.city.interiors[k];
  if (p.vehicle) unseatPed(w, p, false);
  const at = cellSpot(i, cell);
  p.body.x = at.x; p.body.y = at.y; p.body.vx = p.body.vy = 0; p.body.angle = at.angle;
  if (!pl.jailed) {
    pl.jailed = { jail: k, cell, until, ownLook: pl.look, custody: pl.gear };
    pl.gear = newGear();
    if (pl.look) pl.look = uniformLook(pl.look, SERVICES[i.place.spec].jail?.uniform);
  } else Object.assign(pl.jailed, { jail: k, cell, until });
  arm(pl.gear, p);
}

/** Time served: their things and clothes back, and out of the gate. */
export function letOut(w: World, pl: Player): void {
  const j = pl.jailed;
  if (!j) return;
  pl.gear = j.custody;
  if (j.ownLook) pl.look = j.ownLook;
  pl.jailed = undefined;
  const p = w.peds.get(pl.pid);
  if (!p) return;
  const [x, y] = gateOf(w.city.interiors[j.jail]);
  p.body.x = x; p.body.y = y; p.body.vx = p.body.vy = 0;
  w.statics.resolveCircle(p.body, 0.4);
  arm(pl.gear, p);
}

/** Whose time is up now. */
export const served = (w: World, now = Date.now()): Player[] =>
  [...w.players.values()].filter((pl) => pl.jailed && !inside({ jail: { until: pl.jailed.until, days: 0 } }, now));
