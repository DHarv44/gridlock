// Taking a seat: E by a free chair, stool, desk chair, couch or booth (shared/world/seats.ts) sits you on it,
// facing the way it faces; E again, or walking off, stands you up in front of it. While you sit,
// you stay put on the seat (systems/players.ts holds you there) and you're drawn sitting
// (snapshot PF.sit), on the seat's cushion. Walk-in places on any floor, and the benches in parks,
// plazas and the zoo.
import { Mode } from '../../../shared/protocol';
import { solidProp, type Spot } from '../../../shared/world/interiors';
import { seatRoomAt, seatsNear } from '../../../shared/world/seats';
import type { Ped, Player } from '../entities';
import type { World } from '../world';

/** How far from a seat you can take it (m); how close someone else has to be to have it taken. */
export const SIT_REACH = 1.5;
const TAKEN = 0.45;
/** Where you stand when you get up: this far in front of the seat (m). */
const STEP_OUT = 0.7;
/** How far clear of solid furniture the place you get up onto has to be. */
const CLEAR = 0.25;

function free(w: World, s: Spot, me: Ped): boolean {
  let ok = true;
  w.pedsNear(s.x, s.y, TAKEN, (o) => { if (o !== me && !o.dead && !o.vehicle && Math.hypot(o.body.x - s.x, o.body.y - s.y) < TAKEN) ok = false; });
  return ok;
}

/** The nearest free seat within reach of a ped, if any. */
export function freeSeatNear(w: World, p: Ped): Spot | undefined {
  // In the room you're in, on any floor; out of doors, the park and zoo benches (world/parkLayout.ts).
  const spots = seatsNear(w.city, p.body.x, p.body.y, SIT_REACH);
  let best: Spot | undefined, bd = SIT_REACH;
  for (const s of spots) {
    const d = Math.hypot(s.x - p.body.x, s.y - p.body.y);
    if (d < bd && free(w, s, p)) { bd = d; best = s; }
  }
  return best;
}

/** Gets up off the seat, onto the floor in front of it (behind it, a stool up against the bar). */
export function standUp(w: World, p: Ped): void {
  const s = p.sitAt;
  if (!s) return;
  p.sitAt = undefined;
  const i = seatRoomAt(w.city, s.x, s.y);
  const blocked = (x: number, y: number) => !!i?.props.some(({ kind, rect: r, on }) => solidProp(kind, on) && x > r.x0 - CLEAR && x < r.x1 + CLEAR && y > r.y0 - CLEAR && y < r.y1 + CLEAR);
  const fx = s.x + Math.cos(s.angle) * STEP_OUT, fy = s.y + Math.sin(s.angle) * STEP_OUT;
  const out = !blocked(fx, fy) ? { x: fx, y: fy } : { x: s.x - Math.cos(s.angle) * STEP_OUT, y: s.y - Math.sin(s.angle) * STEP_OUT };
  p.body.x = out.x; p.body.y = out.y;
  p.body.vx = 0; p.body.vy = 0;
}

/** E on a seat: sit down on the nearest free one, or get up again. Returns a message to show, or null. */
export function toggleSit(w: World, pl: Player): string | null {
  const p = w.peds.get(pl.pid);
  if (!p || p.dead || p.vehicle || pl.mode !== Mode.Foot) return null;
  if (p.sitAt) { standUp(w, p); return null; }
  const s = freeSeatNear(w, p);
  if (!s) return 'Nowhere free to sit here.';
  p.sitAt = s;
  holdSeat(p);
  return null;
}

/** Keeps a sitting ped on their seat, facing the way it faces. */
export function holdSeat(p: Ped): void {
  const s = p.sitAt!;
  p.body.x = s.x; p.body.y = s.y; p.body.vx = 0; p.body.vy = 0;
  p.body.angle = s.angle;
  p.ctl.mx = 0; p.ctl.my = 0;
}

/** Gets a sitting ped up if something's made them: moving, jumping or being floored stands them up
 *  off the seat; being moved away from it (a car, a teleport) just leaves it behind. */
export function checkSeat(w: World, p: Ped, mx: number, my: number, jump: boolean): void {
  const s = p.sitAt;
  if (!s) return;
  if (p.vehicle || Math.hypot(p.body.x - s.x, p.body.y - s.y) > 1) p.sitAt = undefined;
  else if (p.dead || p.down > 0 || jump || Math.abs(mx) > 0.2 || Math.abs(my) > 0.2) standUp(w, p);
}
