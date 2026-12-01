// Junction right-of-way for AI traffic: don't enter a box that crossing traffic is using, yield to
// whoever reaches an unsignalled junction first, and don't enter unless there's room on the far side.
import { following, wheelLiftLength, type Pose } from './wheelLift';
import { hasStopSign } from '../../../shared/world/traffic';
import { playerBlocksLane } from './roadObstruction';
import { boxesOverlap, obbVsObb } from '../../../shared/sim/dynamic';
import { flies, floats } from '../../../shared/sim/kinds';
import { trailerCentre } from '../../../shared/sim/physics';
import { obbVsAabb } from '../../../shared/world/shapes';
import type { RoadNode } from '../../../shared/world/cityTypes';
import type { DriveState, Vehicle } from '../entities';
import type { World } from '../world';

/** Vehicles that can occupy road space, including a grounded helicopter. */
export const occupiesRoad = (v: Vehicle): boolean => (!v.towedBy || !!v.liftedEnd) && !floats(v.spec) && !(flies(v.spec) && v.body.alt > 2);

const axisOf = (angle: number): 'h' | 'v' => (Math.abs(Math.cos(angle)) >= Math.abs(Math.sin(angle)) ? 'h' : 'v');
const inBox = (n: RoadNode, x: number, y: number, pad = 0) => Math.abs(x - n.x) < n.wv / 2 + pad && Math.abs(y - n.y) < n.wh / 2 + pad;

// Keep arrival order while drivers wait, including the short interval between passing
// the stop line and entering the box. Stale entries from abandoned approaches expire.
const arrivals = new WeakMap<Vehicle, { node: RoadNode; at: number; seen: number; heading: number; turn: boolean; urgent: boolean }>();

// A driver commits before its centre reaches the box. Protect that interval and
// the turn itself until the rear clears, even if the traffic light changes.
// A driver stalled across a corner loses exclusive priority once stationary.
// Its footprint still blocks every route that would touch it.
const stationary = new WeakMap<Vehicle, { x: number; y: number; since: number }>();
function stalled(w: World, v: Vehicle) {
  const b = v.body;
  const last = stationary.get(v);
  if (!last || Math.hypot(b.vx, b.vy) > 0.5 || Math.hypot(b.x - last.x, b.y - last.y) > 0.5) {
    stationary.set(v, { x: b.x, y: b.y, since: w.time });
    return false;
  }
  return w.time - last.since > 4;
}
const committed = new WeakMap<RoadNode, { vehicle: Vehicle; until: number }>();
export function commitJunction(w: World, v: Vehicle, node: RoadNode): void {
  committed.set(node, { vehicle: v, until: w.time + 2 });
}

function wheelLoad(w: World, v: Vehicle) {
  return v.wheelLoad ? w.vehicles.get(v.wheelLoad) : undefined;
}

function turnTouches(w: World, v: Vehicle, points: { x: number; y: number }[], o: Vehicle, margin: number): boolean {
  const load = wheelLoad(w, v);
  let loadPose: Pose | undefined = load?.body;
  const obstacle = { ...o.body, hl: o.spec.length/2, hw: o.spec.width/2 };
  const trailer = o.spec.trailer && { ...trailerCentre(o.body, o.spec, o.trailer),
    angle: o.trailer, hl: o.spec.trailer.length/2, hw: o.spec.trailer.width/2 };
  const cab = { x: v.body.x, y: v.body.y, angle: v.body.angle, hl: v.spec.length/2, hw: v.spec.width/2 + margin };
  // Inflate both obstacle footprints by the turning cab's maximum extent.
  // A lifted load still needs every sample for its axle to track around a bend.
  const reach = cab.hl + cab.hw + obstacle.hl + obstacle.hw;
  let left = obstacle.x - reach, right = obstacle.x + reach;
  let top = obstacle.y - reach, bottom = obstacle.y + reach;
  if (trailer) {
    const r = cab.hl + cab.hw + trailer.hl + trailer.hw;
    left = Math.min(left, trailer.x-r); right = Math.max(right, trailer.x+r);
    top = Math.min(top, trailer.y-r); bottom = Math.max(bottom, trailer.y+r);
  }
  const touches = (box: typeof cab) => boxesOverlap(box, obstacle) || (trailer && boxesOverlap(box, trailer));
  let from = v.body as { x: number; y: number };
  for (const to of points) {
    const dx = to.x-from.x, dy = to.y-from.y, length = Math.hypot(dx,dy);
    if (length < 0.001) continue;
    if (!load && ((from.x < left && to.x < left) || (from.x > right && to.x > right) ||
        (from.y < top && to.y < top) || (from.y > bottom && to.y > bottom))) {
      from = to;
      continue;
    }
    cab.angle = Math.atan2(dy,dx);
    if (!load) {
      // The cab translates along its own long axis on this segment. Its
      // complete sweep is one longer oriented box, including both endpoints.
      cab.x = (from.x + to.x) / 2;
      cab.y = (from.y + to.y) / 2;
      cab.hl = (v.spec.length + length) / 2;
      if (touches(cab)) return true;
      from = to;
      continue;
    }
    const steps = Math.ceil(length);
    for (let i = 1; i <= steps; i++) {
      cab.x = from.x+dx*i/steps; cab.y = from.y+dy*i/steps;
      if (touches(cab)) return true;
      if (load && loadPose) {
        loadPose = following(v, load, cab, loadPose);
        if (touches({ ...loadPose, hl: load.spec.length/2, hw: load.spec.width/2 + margin })) return true;
      }
    }
    from = to;
  }
  return false;
}

/** Sweep the intended lane through the junction against stationary, unattended vehicles. */
export function obstructedTurn(w: World, v: Vehicle, node: RoadNode, points: { x: number; y: number }[], includeOccupied = false, margin = 0.25, report?: DriveState): boolean {
  let blocked = false;
  // A wheel-lift path continues into the receiving lane while the load clears the turn.
  const load = wheelLoad(w, v);
  const radius = Math.max(node.wv, node.wh) + 10 + (load ? wheelLiftLength(v, load) : 0);
  w.vehiclesNear(node.x, node.y, radius, o => {
    if (blocked || o === v || o.towedBy === v.id || (!includeOccupied && o.seats[0] && !playerBlocksLane(w, o) && !stalled(w, o)) || !occupiesRoad(o) || Math.hypot(o.body.vx,o.body.vy) > 0.5) return;
    if (turnTouches(w, v, points, o, margin)) {
      if (report) report.blocker = o.id;
      blocked = true;
    }
  });
  return blocked;
}

/** Distance from a vehicle to the edge of the node's box along its heading (negative = inside). */
function toBox(v: Vehicle, n: RoadNode): number {
  const c = Math.cos(v.body.angle), s = Math.sin(v.body.angle);
  const along = (n.x - v.body.x) * c + (n.y - v.body.y) * s;
  const half = Math.abs(c) > Math.abs(s) ? n.wv / 2 : n.wh / 2;
  return along - half;
}

/**
 * May this car (approaching `node` on `axis`) enter the junction now? `exit` is the start of the
 * lane it will leave by.
 */
export function mayEnter(w: World, v: Vehicle, node: RoadNode, axis: 'h' | 'v', exit: { x: number; y: number } | null, urgent = false, path?: { x: number; y: number }[], report?: DriveState): boolean {
  if (inBox(node, v.body.x, v.body.y)) return true; // already committed: clear the box
  let clear: boolean | undefined;
  const clearPath = () => !!path && (clear ??= !obstructedTurn(w, v, node, path, true, 0.25, v.wheelLoad || v.recoveryDriver ? report : undefined));
  if ((v.wheelLoad || v.recoveryDriver) && path && !clearPath()) {
    arrivals.delete(v);
    return false;
  }
  const canSkirt = (other: Vehicle) => !!path && stalled(w, other) && clearPath();
  const claim = committed.get(node);
  if (claim && claim.vehicle !== v) {
    const owner = claim.vehicle;
    const tail = wheelLoad(w, owner);
    const tailInBox = tail && obbVsObb({ ...tail.body, hl: tail.spec.length / 2, hw: tail.spec.width / 2 },
      { x: node.x, y: node.y, angle: 0, hl: node.wv / 2, hw: node.wh / 2 });
    const active = w.vehicles.has(owner.id) && !owner.wrecked && owner.seats[0];
    const occupies = inBox(node, owner.body.x, owner.body.y, owner.spec.length / 2) || tailInBox;
    if (active && (occupies || w.time < claim.until)) {
      if (w.time < claim.until || !canSkirt(owner)) {
        if (report) report.blocker = owner.id;
        return false;
      }
      // A clear path for this driver does not release conflicting approaches.
    } else committed.delete(node);
  }
  // A driver who cannot clear its exit must not hold priority over other approaches.
  if (exit && !exitClear(w, v, node, exit, report)) {
    arrivals.delete(v);
    return false;
  }
  const mine = toBox(v, node);
  let arrival = arrivals.get(v);
  const signed = hasStopSign(node, axis);
  const atLine = signed
    ? mine <= v.spec.length / 2 + 2.6 && Math.hypot(v.body.vx, v.body.vy) < 0.2
    : mine < 10;
  if (!node.lights && atLine && mine > -2) {
    if (arrival?.node !== node || w.time - arrival.seen > 2) {
      const horizontalExit = exit && Math.abs(exit.x - node.x) > node.wv / 2;
      arrival = { node, at: w.time, seen: w.time, heading: v.body.angle, urgent,
        turn: !!exit && horizontalExit !== (axis === 'h') };
      arrivals.set(v, arrival);
    }
    arrival.seen = w.time;
    arrival.urgent = urgent;
  }
  const r = Math.max(node.wv, node.wh) / 2 + (hasStopSign(node, axis) && node.stopAxis !== 'all' ? 75 : 22);
  let ok = true;
  w.vehiclesNear(node.x, node.y, r, (o) => {
    if (!ok || o === v || o.towedBy === v.id || o.wrecked || !occupiesRoad(o)) return;
    if (inBox(node, o.body.x, o.body.y, o.spec.width / 2) && canSkirt(o)) return;
    const crossing = axisOf(o.body.angle) !== axis;
    const moving = Math.hypot(o.body.vx, o.body.vy) > 0.5;
    // Crossing traffic inside the box (moving or stuck there): wait for it to clear.
    if (crossing && inBox(node, o.body.x, o.body.y, 0.5) && (moving || (o.seats[0] && !playerBlocksLane(w, o)))) { if (report) report.blocker = o.id; ok = false; return; }
    // A turning car can already point along our axis while its body still
    // crosses our turn. Check the actual crossing before granting entry.
    if (!crossing && moving && path && inBox(node, o.body.x, o.body.y) && turnTouches(w, v, path, o, 0.25)) {
      if (report) report.blocker = o.id;
      ok = false;
      return;
    }
    // Unsignalled junction: first to arrive goes; ties broken by id.
    if (node.stopAxis && node.stopAxis !== 'all' && crossing) {
      if (hasStopSign(node, axis)) {
        const ahead = toBox(o, node);
        const toward = (node.x - o.body.x) * o.body.vx + (node.y - o.body.y) * o.body.vy;
        if (moving && toward > 0 && ahead >= -o.spec.length && ahead < Math.hypot(o.body.vx, o.body.vy) * 3 + o.spec.length / 2) ok = false;
      }
      if (!ok && report) report.blocker = o.id;
      return;
    }
    const other = arrivals.get(o);
    if (!node.lights && o.seats[0] && other?.node === node && w.time - other.seen <= 2) {
      const opposite = Math.cos(other.heading - v.body.angle) < -0.5;
      if (crossing || (opposite && (other.turn || arrival?.turn))) {
        if (inBox(node, o.body.x, o.body.y) || arrival?.node !== node) ok = false;
        else if (other.urgent !== urgent) ok = !other.urgent;
        else if (other.at < arrival.at || (other.at === arrival.at && o.id < v.id)) ok = false;
      }
      if (!ok && report) report.blocker = o.id;
      return;
    }
    // A player-driven vehicle has no arrival record.
    if (!node.lights && crossing && moving && o.seats[0] && !w.peds.get(o.seats[0])?.ai) {
      const theirs = toBox(o, node);
      if (theirs > -0.5 && theirs < 9 && (theirs < mine - 0.5 || (Math.abs(theirs - mine) <= 0.5 && o.id < v.id))) ok = false;
    }
    if (!ok && report) report.blocker = o.id;
  });
  return ok;
}

export function exitClear(w: World, v: Vehicle, node: RoadNode, exit: { x: number; y: number }, report?: DriveState): boolean {
  let ok = true;
  // Keep the box clear: only go if the lane we're heading into isn't backed up to the junction.
  // Lane starts lie one metre beyond the junction edge. Reserve enough space for
  // our whole vehicle (including a trailer) and a small stopping gap in that lane.
  const horizontal = Math.abs(exit.x - node.x) > node.wv / 2;
  const dir = horizontal ? Math.sign(exit.x - node.x) : Math.sign(exit.y - node.y);
  const load = wheelLoad(w, v);
  const length = (load ? wheelLiftLength(v, load) : v.spec.length + (v.spec.trailer?.length ?? 0)) + 2;
  const halfWidth = Math.max(v.spec.width, load?.spec.width ?? v.spec.trailer?.width ?? 0) / 2 + 0.25;
  const cx = exit.x + (horizontal ? dir * length / 2 : 0);
  const cy = exit.y + (horizontal ? 0 : dir * length / 2);
  const hw = horizontal ? length / 2 : halfWidth, hh = horizontal ? halfWidth : length / 2;
  const space = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh, h: 0 };
  const overlaps = (x: number, y: number, angle: number, l: number, width: number) =>
    obbVsAabb(x, y, Math.cos(angle), Math.sin(angle), l / 2, width / 2, space);
  // Include tractor centres beyond the reserved space whose trailers can still overlap it.
  w.vehiclesNear(cx, cy, length / 2 + 20, (o) => {
    if (!ok || o === v || o.towedBy === v.id || !occupiesRoad(o) || Math.hypot(o.body.vx, o.body.vy) >= 1) return;
    if (overlaps(o.body.x, o.body.y, o.body.angle, o.spec.length, o.spec.width)) { if (report) report.blocker = o.id; ok = false; return; }
    const trailer = o.spec.trailer;
    if (trailer) {
      const pos = trailerCentre(o.body, o.spec, o.trailer);
      if (overlaps(pos.x, pos.y, o.trailer, trailer.length, trailer.width)) ok = false;
    }
    if (!ok && report) report.blocker = o.id;
  });
  return ok;
}

/** The next junction on the polyline: its node, approach axis, stop point index and exit point. */
export function nextJunction(w: World, d: DriveState): { node: RoadNode; axis: 'h' | 'v'; at: { x: number; y: number }; exit: { x: number; y: number } | null } | null {
  for (let i = 0; i < Math.min(d.pts.length, 4); i++) {
    const pt = d.pts[i];
    if (pt.stop === undefined) continue;
    // After the stop point come two turn samples, then the next lane's start.
    const exit = d.pts[i + (pt.crossingPoints ?? 3)] ?? null;
    return { node: w.city.nodes[pt.stop], axis: pt.axis!, at: pt, exit };
  }
  return null;
}
