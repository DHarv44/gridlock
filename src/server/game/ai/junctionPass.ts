// A blocked exit sometimes needs a different turning arc and enough room to
// pass the entire obstruction before steering back into the destination lane.
import { LANE_W } from '../../../shared/world/cityTypes';
import type { DriveState, Vehicle } from '../entities';
import type { World } from '../world';
import { playerBlocksLane } from './roadObstruction';
import { exitClear, mayEnter, obstructedTurn, occupiesRoad } from './junctions';
import { aiNow } from '../determinism';

type Point = DriveState['pts'][number];
const bows = [0, LANE_W, -LANE_W, 2 * LANE_W, -2 * LANE_W];
const searches = new WeakMap<DriveState, { from: Point; end: Point; lane: number; bow: number; entry: number }>();
// Stagger retries after an optional passing search fails. Cruise continues
// checking the ordinary crossing, signals and traffic every tick.
const failed = new WeakMap<DriveState, { from: Point; end: Point; x: number; y: number; angle: number; until: number }>();
const active = new WeakMap<DriveState, { back: Point; stop?: Point; line?: Point; original: Point[] }>();

// Round each corner before checking clearance so the driver follows the same
// bend that was checked. Keep the terminal point for lane and priority checks.
function roundBends(start: Point, points: Point[]): Point[] {
  const bend: Point[] = [];
  let prev = start;
  const mix = (a: Point, b: Point, t: number) => ({x: a.x + (b.x-a.x)*t, y: a.y + (b.y-a.y)*t});
  for (let i = 0; i < points.length - 1; i++) {
    const corner = points[i], next = points[i+1];
    const before = mix(corner, prev, 0.4), after = mix(corner, next, 0.4);
    bend.push(before, mix(mix(before, corner, 0.5), mix(corner, after, 0.5), 0.5), after);
    prev = corner;
  }
  bend.push(points[points.length-1]);
  return bend;
}

// Only pavement is static. Retain the progress of a stopped driver's road
// checks. The stop line, obstacle positions and receiving traffic are still
// evaluated before a detour can replace the normal route.
interface PavementCheck { vehicle: Vehicle; points: Point[]; segment: number; sample: number }
const pavementChecks = new WeakMap<DriveState, PavementCheck>();
const PAVEMENT_SAMPLES = 8;
const PASS_SLICE_MS = 0.75;

function roadSamples(w: World, v: Vehicle, from: Point, to: Point, first: number, limit: number) {
  const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx,dy);
  if (len < 0.05) return { used: 0, done: true, clear: true };
  const ax = dx / len, ay = dy / len, steps = Math.ceil(len);
  const lx = ax * v.spec.length / 2, ly = ay * v.spec.length / 2;
  const wx = -ay * v.spec.width / 2, wy = ax * v.spec.width / 2;
  const last = Math.min(steps, first + limit - 1);
  for (let i = first; i <= last; i++) {
    const x = from.x + dx * i / steps, y = from.y + dy * i / steps;
    if (!w.map.onRoad(x-lx-wx,y-ly-wy) || !w.map.onRoad(x-lx+wx,y-ly+wy) ||
        !w.map.onRoad(x+lx-wx,y+ly-wy) || !w.map.onRoad(x+lx+wx,y+ly+wy)) {
      return { used: i-first+1, done: true, clear: false };
    }
  }
  return { used: last-first+1, done: last === steps, clear: true };
}

function staysOnRoad(w: World, v: Vehicle, d: DriveState, points: Point[], deadline: number): boolean | undefined {
  // A creeping car changes the first leg. The rest of the checked bend can
  // still be reused when every waypoint matches. Never cache live traffic.
  if (!roadSamples(w,v,v.body,points[0],1,Infinity).clear) return false;
  let check = pavementChecks.get(d);
  if (!check || check.vehicle !== v || check.points.length !== points.length ||
      points.some((p,i) => p.x !== check!.points[i].x || p.y !== check!.points[i].y)) {
    check = {vehicle: v, points, segment: 1, sample: 1};
    pavementChecks.set(d,check);
  }
  while (check.segment < points.length) {
    const sample = roadSamples(w,v,points[check.segment-1],points[check.segment],check.sample,PAVEMENT_SAMPLES);
    if (!sample.clear) { pavementChecks.delete(d); return false; }
    if (sample.done) { check.segment++; check.sample = 1; }
    else check.sample += sample.used;
    if (aiNow() >= deadline && check.segment < points.length) return;
  }
  return true;
}

export function planJunctionPass(w: World, v: Vehicle, d: DriveState, signalHold: boolean): boolean {
  const pass = active.get(d);
  if (pass && d.pts.includes(pass.back)) {
    if (d.pts[0] !== pass.stop) return true;
    // While waiting at the line another car can arrive or the light can change.
    // Re-evaluate the original turn until the driver actually commits.
    if (pass.line) d.pts[0] = pass.line;
    d.pts.splice(1, d.pts.indexOf(pass.back), ...pass.original);
  }
  active.delete(d);
  // Rechecking a straight pass at the stop line must not discard it just
  // because the driver has accelerated above the stationary search threshold.
  const straightPass = pass?.line && pass.line.axis === d.pts[4]?.axis;
  if (signalHold || v.parkingTarget || v.spec.trailer || (!straightPass && Math.hypot(v.body.vx, v.body.vy) > 2)) return false;
  const atLine = d.pts[0].stop !== undefined;
  const endIndex = atLine ? 4 : d.pts.findIndex(p => p.stop !== undefined);
  if (endIndex < 1 || endIndex > 4) return false;
  const end = d.pts[endIndex], exit = d.pts[endIndex - 1];
  const retry = failed.get(d);
  if (retry) {
    if (retry.from === d.pts[0] && retry.end === end && w.time < retry.until &&
        Math.hypot(v.body.x-retry.x, v.body.y-retry.y) < 0.5 && Math.abs(v.body.angle-retry.angle) < 0.08) return false;
    failed.delete(d);
  }
  const dx = end.x - exit.x, dy = end.y - exit.y;
  const length = Math.hypot(dx, dy);
  if (!end.axis || length < 15 || Math.hypot(v.body.x - exit.x, v.body.y - exit.y) > 32) return false;
  const ax = dx / length, ay = dy / length;
  const seg = w.map.nearestSegment((end.x + exit.x) / 2, (end.y + exit.y) / 2).seg;
  const node = w.city.nodes[seg.a === end.stop ? seg.b : seg.a];
  const lateral = (exit.y - node.y) * ax - (exit.x - node.x) * ay;
  let far = -Infinity;
  w.vehiclesNear(exit.x, exit.y, 25, o => {
    if (o === v || !occupiesRoad(o) || Math.hypot(o.body.vx, o.body.vy) > 0.5) return;
    const x = o.body.x - exit.x, y = o.body.y - exit.y;
    const c = Math.abs(Math.cos(o.body.angle) * ax + Math.sin(o.body.angle) * ay);
    const s = Math.abs(Math.sin(o.body.angle) * ax - Math.cos(o.body.angle) * ay);
    // An occupied car waiting in its lane is ordinary traffic. A driver
    // wedged diagonally across the exit for several seconds is an obstruction.
    const stoppedSince = w.peds.get(o.seats[0])?.ai?.drive?.stoppedSince;
    if (o.seats[0] && !o.wrecked && !playerBlocksLane(w, o) &&
        !(s > 0.25 && c > 0.25 && stoppedSince !== undefined && w.time - stoppedSince > 4)) return;
    const reach = (c * o.spec.length + s * o.spec.width) / 2;
    const along = x * ax + y * ay;
    if (along + reach < -2 || along - reach > 9 ||
        Math.abs(y * ax - x * ay) > (s * o.spec.length + c * o.spec.width + v.spec.width) / 2 + 0.4) return;
    far = Math.max(far, along + reach);
  });
  if (!Number.isFinite(far)) {
    const turn = d.pts.slice(0, endIndex);
    if (!obstructedTurn(w, v, node, turn)) {
      searches.delete(d);
      return false;
    }
    far = 0;
  }
  const past = Math.max(2, far) + v.spec.length / 2 + 2;
  const rejoin = past + 3 * LANE_W;
  const rejected = (reason: string) => {
    if (d.lastPass?.reason === reason) d.lastPass.at = w.time;
    else d.lastPass = { reason, at: w.time };
    return false;
  };
  if (rejoin + v.spec.length >= length) return rejected('too little space to merge back');
  let reason = 'no clear exit';
  // Prefer lanes on our side first, then the closest opposing travel lane.
  const offsets = Array.from({length: seg.lanes * 2}, (_, i) => (i - seg.lanes + 0.5) * LANE_W)
    .sort((a, b) => Number(a < 0) - Number(b < 0) || Math.abs(a - lateral) - Math.abs(b - lateral));
  // Try one bend per update. Resume at the current entry or pavement sample
  // when the slice expires, then recheck traffic and priority before committing.
  const saved = searches.get(d);
  const cursor = saved?.from === d.pts[0] && saved.end === end ? saved : undefined;
  const deadline = aiNow() + PASS_SLICE_MS;
  let triedLane = -1, triedBow = -1;
  for (let laneIndex = cursor?.lane ?? 0; laneIndex < offsets.length; laneIndex++) {
    const lane = offsets[laneIndex];
    const shift = lane - lateral;
    // A wider arc can also lead back into the original exit lane.
    const point = (along: number, offset: number) => ({x: exit.x + along * ax - offset * ay, y: exit.y + along * ay + offset * ax});
    const side = point(0, shift);
    if (!exitClear(w, v, node, side)) { reason = 'occupied exit lane'; continue; }
    const seconds = 2 + (Math.hypot(v.body.x - exit.x, v.body.y - exit.y) + rejoin) / 3;
    let safe = true;
    for (const o of w.vehicles.values()) {
      if (o === v || !occupiesRoad(o)) continue;
      const x = o.body.x - side.x, y = o.body.y - side.y;
      const closing = o.body.vx * ax + o.body.vy * ay;
      if (closing >= -0.1) continue;
      const along = x * ax + y * ay;
      const margin = (v.spec.length + o.spec.length) / 2 + 1;
      if (along > -margin && along + closing * seconds < rejoin + margin &&
          Math.abs(y * ax - x * ay) < (v.spec.width + o.spec.width) / 2 + 0.6) { safe = false; break; }
    }
    if (!safe) { reason = 'oncoming traffic'; continue; }
    const start = atLine ? 1 : 0;
    const samples = d.pts.slice(start, endIndex).map((p, i, a) => {
      const fraction = (i + 1) / a.length;
      return {x: p.x - shift * ay * fraction, y: p.y + shift * ax * fraction};
    });
    const back = point(rejoin, 0);
    // A car diagonally across the corner can block the first half of the
    // turn even when the shifted exit is clear. Try wider entry arcs too.
    const heading = atLine ? Math.atan2(node.y - d.pts[0].y, node.x - d.pts[0].x) : v.body.angle;
    const firstBow = cursor?.lane === laneIndex ? cursor.bow : 0;
    for (let bowIndex = firstBow; bowIndex < bows.length; bowIndex++) {
      const bow = bows[bowIndex];
      const curve = samples.map((p, i) => {
        const shift = bow * Math.sin(Math.PI * (i + 1) / samples.length);
        return {x: p.x - Math.sin(heading) * shift, y: p.y + Math.cos(heading) * shift};
      });
      if (atLine && d.pts[0].axis === end.axis && Math.abs(bow) > 0) {
        // Establish clearance before the center of the box and carry it
        // beyond the blocker. Returning early creates an S-turn beside it.
        const line = d.pts[0];
        for (let i = 0; i < samples.length; i++) {
          const t = (i+1) / samples.length;
          const ease = Math.min(1, t * 2);
          const offset = shift * ease * ease * (3 - 2 * ease) + bow * (1 - Math.abs(2*t - 1)**3);
          curve[i] = { x: line.x + (exit.x-line.x)*t - ay*offset,
            y: line.y + (exit.y-line.y)*t + ax*offset };
        }
      }
      curve.push(point(past, shift), back);
      const line = atLine ? d.pts[0] : undefined;
      const hx = line?.axis === 'h' ? Math.sign(node.x - line.x) : 0;
      const hy = line?.axis === 'v' ? Math.sign(node.y - line.y) : 0;
      const entries = line ? [0, LANE_W, -LANE_W] : [0];
      const firstEntry = cursor?.lane === laneIndex && cursor.bow === bowIndex ? cursor.entry : 0;
      for (let entry = firstEntry; entry < entries.length; entry++) {
        searches.set(d, { from: d.pts[0], end, lane: laneIndex, bow: bowIndex, entry });
        if (triedLane >= 0 && (triedLane !== laneIndex || triedBow !== bowIndex || aiNow() >= deadline)) return false;
        triedLane = laneIndex; triedBow = bowIndex;
        const entryShift = entries[entry];
        const stop = line && {...line, x: line.x - hy * entryShift, y: line.y + hx * entryShift};
        const anchors = curve.map((p, i) => {
          const offset = entryShift * Math.max(0, 1 - i / samples.length);
          return {...p, x: p.x - hy * offset, y: p.y + hx * offset};
        });
        const crossing = roundBends(stop ?? v.body, anchors.slice(0, samples.length));
        const exit = crossing[crossing.length - 1];
        const path = [...crossing, ...roundBends(exit, anchors.slice(samples.length))];
        if (stop) stop.crossingPoints = crossing.length;
        const sweep = stop ? [stop, ...path] : path;
        // Steering smooths the lane change on a straight crossing. Leave space
        // between the sampled path and the obstacle for the body to track it.
        const margin = atLine && d.pts[0].axis === end.axis ? 0.7 : 0.25;
        const paved = staysOnRoad(w, v, d, sweep, deadline);
        if (paved === undefined) return false;
        if (!paved) { reason = 'would leave pavement'; continue; }
        if (obstructedTurn(w, v, node, sweep, true, margin)) { reason = 'vehicle in swept path'; continue; }
        if (stop && !mayEnter(w, v, node, stop.axis!, side, false, sweep)) { reason = 'junction priority'; continue; }
        if (entryShift && stop) {
          let traffic = false;
          w.vehiclesNear(stop.x, stop.y, 65, o => {
            if (o === v || !occupiesRoad(o)) return;
            const closing = -(o.body.vx * hx + o.body.vy * hy);
            const dx = o.body.x - stop.x, dy = o.body.y - stop.y;
            const along = dx * hx + dy * hy;
            if (closing > 0.5 && along > -o.spec.length && along < closing * seconds + v.spec.length &&
                Math.abs(dy * hx - dx * hy) < (v.spec.width + o.spec.width) / 2 + 0.5) traffic = true;
          });
          if (traffic) { reason = 'oncoming traffic at entry'; continue; }
        }
        // While waiting at the line, revalidate this bend first next tick.
        d.lastPass = undefined;
        if (stop) d.pts[0] = stop;
        const original = d.pts.splice(start, endIndex - start, ...path);
        active.set(d, { back: path[path.length - 1], original, stop, line });
        return true;
      }
    }
  }
  searches.delete(d);
  failed.set(d, { from: d.pts[0], end, x: v.body.x, y: v.body.y, angle: v.body.angle, until: w.time + (6 + v.id % 5) / 30 });
  return rejected(reason);
}
