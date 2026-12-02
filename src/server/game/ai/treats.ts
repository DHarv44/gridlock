// A vendor's music (an ice cream van's, VehicleSpec.customers; its horn switches it on and off):
// people strolling nearby hear it and some come over, line up at the serving hatch on the kerb side,
// get served one at a time, and wander off. They give up if the van drives away, is wrecked, or keeps
// them waiting too long. Anyone served doesn't come back to the same van.
import type { Ped, Vehicle } from '../entities';
import type { World } from '../world';
import { moveToward, setTask } from './tasks';

/** Out of 100, how many of the people who hear it come over. */
const TAKERS = 45;
/** The longest line a van draws. */
const MAX_LINE = 6;
/** How long serving one customer takes (s), and how long anyone waits in all before giving up. */
const SERVE_S = 4, PATIENCE_S = 90;
/** Gap between people in the line, and the gap from the van's side to the line (m). */
const SPACING = 0.95, STAND_OFF = 0.9;

/** Each tick: vans playing their tune call people over; every line drops anyone no longer in it. */
export function callCustomers(w: World): void {
  for (const v of w.vehicles.values()) {
    if (!v.spec.customers) continue;
    if (v.line) v.line = order(w, v, v.line.filter((id) => inLine(w, id, v.id)));
    if (!playing(v)) continue;
    const line = v.line ??= [];
    w.pedsNear(v.body.x, v.body.y, v.spec.customers, (o) => {
      if (line.length >= MAX_LINE || !available(o) || v.served?.has(o.id)) return;
      // Each person makes up their mind once about each van.
      if ((o.id * 31 + v.id * 17) % 100 >= TAKERS) return;
      setTask(o, 'treat', v.id);
      line.push(o.id);
    });
  }
}

/** Its music is on (and it's in one piece). */
const playing = (v: Vehicle) => !!v.tune && !v.wrecked && v.burning < 0;

/** Someone strolling about with nothing better to do. */
function available(p: Ped): boolean {
  return !p.dead && !p.player && !p.vehicle && !!p.ai && p.spec.behaviour === 'civilian' && p.ai.task === 'wander' &&
    !p.commute && !p.busTrip && !p.railTrip && p.down <= 0 && p.burning <= 0;
}

/** Those already standing in line keep their places; the rest, still walking over, take the next
 *  places in the order they'll get there (nearest the hatch first). */
function order(w: World, v: Vehicle, line: number[]): number[] {
  const there = line.filter((id) => w.peds.get(id)!.ai!.tx > 0);
  const hatch = linePlace(v, 0);
  const far = (id: number) => { const b = w.peds.get(id)!.body; return Math.hypot(b.x - hatch.x, b.y - hatch.y); };
  const coming = line.filter((id) => !(w.peds.get(id)!.ai!.tx > 0)).sort((a, b) => far(a) - far(b));
  return [...there, ...coming];
}

function inLine(w: World, id: number, van: number): boolean {
  const p = w.peds.get(id);
  return !!p && !p.dead && p.ai?.task === 'treat' && p.ai.target === van;
}

/** Where the `i`th person in line stands: beside the van on its kerb (right-hand) side, the first
 *  at the hatch just ahead of the middle, the rest behind them along the van. */
export function linePlace(v: Vehicle, i: number): { x: number; y: number } {
  const c = Math.cos(v.body.angle), s = Math.sin(v.body.angle);
  const out = v.spec.width / 2 + STAND_OFF, along = 0.5 - i * SPACING;
  return { x: v.body.x + c * along - s * out, y: v.body.y + s * along + c * out };
}

/** The 'treat' task: walk to your place in the van's line, wait your turn, get served. True when done. */
export function treat(w: World, p: Ped, dt: number): boolean {
  const ai = p.ai!;
  const v = w.vehicles.get(ai.target);
  const line = v?.line;
  const i = line ? line.indexOf(p.id) : -1;
  const leave = () => { if (line && i >= 0) line.splice(i, 1); return true; };
  if (!v || i < 0 || v.wrecked || v.burning >= 0 || ai.t > PATIENCE_S) return leave();
  const speed = Math.hypot(v.body.vx, v.body.vy);
  const away = Math.hypot(v.body.x - p.body.x, v.body.y - p.body.y);
  // Driven off: not worth chasing once it's out of earshot with no tune playing.
  if (away > v.spec.customers! && !playing(v)) return leave();
  const spot = linePlace(v, i);
  const d = Math.hypot(spot.x - p.body.x, spot.y - p.body.y);
  if (d > 0.5) {
    // Hurrying over while it plays (it might go), strolling once it's quiet.
    const hurry = playing(v) && d > 8 ? 1.4 : 1;
    moveToward(w, p, spot.x, spot.y, p.spec.walkSpeed * hurry, dt);
    return false;
  }
  p.ctl.mx = 0; p.ctl.my = 0;
  ai.tx = 1; // in line now: keeps their place (order)
  p.aim = i === 0 ? Math.atan2(v.body.y - p.body.y, v.body.x - p.body.x) : v.body.angle;
  // Served at the hatch while the van stands still.
  if (i === 0 && speed < 0.5) {
    ai.workT += dt;
    if (ai.workT >= SERVE_S) { (v.served ??= new Set()).add(p.id); return leave(); }
  }
  return false;
}
