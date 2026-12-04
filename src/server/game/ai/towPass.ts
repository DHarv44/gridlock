// Local lane changes for a dispatched flatbed, including a temporary contraflow
// approach when every usable lane on the truck's side is occupied.
import { laneOf } from './route';
import { LANE_W } from '../../../shared/world/cityTypes';
import { obbVsObb } from '../../../shared/sim/dynamic';
import type { World } from '../world';
import type { Vehicle } from '../entities';
import { retraceTowPass } from './manoeuvres';
import { occupiesRoad } from './junctions';

type Point = { x: number; y: number };
interface Pass {
  trail: (Point & {angle:number})[];
  borrowed: boolean;
  backing?: boolean;
  points: Point[];
  escape: Point[];
  pickup: number;
  checkAt: number;
  blockedSince?: number;
}
const obstructions = new WeakMap<Vehicle, {id: number; since: number}>();
const retryAt = new WeakMap<Vehicle, number>();
const retreats = new WeakMap<Vehicle, Point>();
const passes = new WeakMap<Vehicle, Pass>();

function clearPath(w: World, v: Vehicle, points: Point[]) {
  let from: Point = v.body, travelled = 0;
  const radius = Math.max(...points.map(p => Math.hypot(p.x-from.x,p.y-from.y))) + v.spec.length + 20;
  const nearby = [...w.vehicles.values()].filter(o => o !== v && occupiesRoad(o) &&
    (Math.hypot(o.body.vx, o.body.vy) > 0.5 || Math.hypot(o.body.x - from.x, o.body.y - from.y) < radius));
  for (const to of points) {
    const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy);
    if (len < 0.01) continue;
    const angle = Math.atan2(dy, dx), steps = Math.ceil(len);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, x = from.x + dx * t, y = from.y + dy * t;
      const body = {x, y, angle, hl: v.spec.length / 2 + 0.2, hw: v.spec.width / 2 + 0.2};
      const ax = dx / len, ay = dy / len;
      for (const end of [-body.hl, body.hl]) for (const side of [-body.hw, body.hw]) {
        if (!w.map.onRoad(x + end * ax - side * ay, y + end * ay + side * ax)) return false;
      }
      const seconds = (travelled + len * t) / 4;
      for (const o of nearby) {
        // Sweep the other car between now and the time we can clear this point.
        // A fast oncoming car may traverse an entire lane between snapshots.
        const vx = o.body.vx, vy = o.body.vy, speed = Math.hypot(vx, vy);
        const time = speed < 0.1 ? 0 : Math.max(0, Math.min(seconds + 2,
          ((x - o.body.x) * vx + (y - o.body.y) * vy) / (speed * speed)));
        if (obbVsObb(body, {x: o.body.x + vx * time, y: o.body.y + vy * time, angle: o.body.angle,
          hl: o.spec.length / 2, hw: o.spec.width / 2})) return false;
      }
    }
    travelled += len;
    from = to;
  }
  return true;
}

export function passingToPickup(v: Vehicle, car: Vehicle) {
  return passes.get(v)?.pickup === car.id;
}

export function followTowPass(w: World, v: Vehicle, pickup: Vehicle | undefined, dt: number): (Point & {hold?:boolean; maneuver?:boolean}) | undefined {
  const pass = passes.get(v);
  if (!pass) return;
  if (pass.pickup !== (pickup?.towedBy === v.id ? -pickup.id : pickup?.id ?? 0)) { passes.delete(v); return; }
  const b = v.body;
  // If traffic closes the retreat as well, hold. A newly clear forward
  // corridor is an alternative to waiting for the rear to open again.
  if (pass.backing && v.ctl.handbrake && w.time >= pass.checkAt) {
    pass.checkAt = w.time + 0.4;
    if (clearPath(w, v, [...pass.points, ...pass.escape])) {
      pass.backing = false;
      delete pass.blockedSince;
    }
  }
  if (!pass.backing) {
    const last = pass.trail[pass.trail.length-1];
    if (pass.borrowed && Math.hypot(b.x-last.x, b.y-last.y) >= 4) pass.trail.push({x:b.x, y:b.y, angle:b.angle});
    while (pass.points.length && Math.hypot(pass.points[0].x-b.x, pass.points[0].y-b.y) < 1.7) pass.points.shift();
    if (!pass.points.length) { passes.delete(v); return; }
    if (w.time >= pass.checkAt) {
      if (clearPath(w, v, [...pass.points, ...pass.escape])) delete pass.blockedSince;
      else pass.blockedSince ??= w.time;
      pass.checkAt = w.time + 0.4;
    }
    if (pass.blockedSince === undefined) return pass.points[0];
    if (w.time-pass.blockedSince < 1) return {x:b.x, y:b.y, hold:true};
    if (!pass.borrowed) { passes.delete(v); return; }
    pass.backing = true;
  }
  const last = pass.trail[pass.trail.length-1];
  if (!retraceTowPass(w, v, last, dt)) pass.trail.pop();
  if (!pass.trail.length) {
    passes.delete(v);
    retryAt.set(v, w.time+1);
  }
  return {x:b.x, y:b.y, maneuver:true};
}

export function towPass(w: World, v: Vehicle, pickup: Vehicle | undefined, goal: Point, blocker?: Vehicle): (Point & { hold?: boolean; reverse?: boolean }) | undefined {
  const retreat = retreats.get(v);
  if (retreat) {
    if (Math.hypot(retreat.x - v.body.x, retreat.y - v.body.y) > 0.4) {
      const c = Math.cos(v.body.angle), s = Math.sin(v.body.angle);
      let pedestrian = false;
      w.pedsNear(v.body.x, v.body.y, v.spec.length + 8, p => {
        const dx = p.body.x - v.body.x, dy = p.body.y - v.body.y;
        if (!p.vehicle && dx * c + dy * s < 0 && Math.abs(dx * s - dy * c) < v.spec.width / 2 + 0.7) pedestrian = true;
      });
      if (!pedestrian && clearPath(w, v, [retreat])) return {...retreat, reverse: true};
    }
    retreats.delete(v);
  }
  const trip = pickup?.towedBy === v.id ? -pickup.id : pickup?.id ?? 0;
  if (!blocker || blocker === pickup || Math.hypot(blocker.body.vx, blocker.body.vy) > 0.6) {
    obstructions.delete(v);
    return;
  }
  const obstruction = obstructions.get(v);
  if (obstruction?.id !== blocker.id || Math.hypot(v.body.vx, v.body.vy) > 2) {
    obstructions.set(v, {id: blocker.id, since: w.time});
    return;
  }
  // Give an occupied line of traffic time to move. Spend that time approaching on
  // our side of the road rather than crossing the line on first sight.
  if (w.time - obstruction.since < (blocker.seats[0] ? 4 : 1.2)) return;
  const b = v.body, {seg} = w.map.nearestSegment(b.x, b.y);
  const horizontal = seg.axis === 'h';
  const dir = Math.sign(horizontal ? goal.x - b.x : goal.y - b.y);
  const ax = horizontal ? dir : 0, ay = horizontal ? 0 : dir;
  if (Math.cos(b.angle) * ax + Math.sin(b.angle) * ay < 0.8 || !w.map.onRoad(b.x, b.y)) return;
  const lateral = (b.y - seg.y0) * ax - (b.x - seg.x0) * ay;
  if (lateral < 0) return;
  const point = (along: number, side: number) => ({
    x: b.x + ax * along - ay * (side - lateral), y: b.y + ay * along + ax * (side - lateral)
  });
  const ahead = (p: Point) => (p.x - b.x) * ax + (p.y - b.y) * ay;
  let far = ahead(blocker.body) + blocker.spec.length / 2;
  if (far < 0 || far > 30) return;
  if (w.time < (retryAt.get(v) ?? 0)) return;
  retryAt.set(v, w.time + 0.4);
  const queue: {start: number; end: number}[] = [];
  for (const o of w.vehicles.values()) {
    if (!occupiesRoad(o) || o === v || o === pickup || Math.hypot(o.body.vx, o.body.vy) > 0.6) continue;
    const cosine = Math.abs(Math.cos(o.body.angle)*ax + Math.sin(o.body.angle)*ay);
    const sine = Math.abs(Math.sin(o.body.angle)*ax - Math.cos(o.body.angle)*ay);
    const halfWidth = (o.spec.width*cosine + o.spec.length*sine)/2;
    if (Math.abs((o.body.y-b.y)*ax - (o.body.x-b.x)*ay) > halfWidth + v.spec.width/2) continue;
    const halfLength = (o.spec.length*cosine + o.spec.width*sine)/2;
    queue.push({start:ahead(o.body)-halfLength, end:ahead(o.body)+halfLength});
  }
  for (const o of queue.sort((a,b) => a.start - b.start)) {
    if (o.start < far + v.spec.length + 5) far = Math.max(far, o.end);
  }
  const sides = Array.from({length: seg.lanes * 2}, (_,i) => (i - seg.lanes + 0.5) * LANE_W)
    .sort((a,b) => Number(a < 0) - Number(b < 0) || Math.abs(a - lateral) - Math.abs(b - lateral));
  const past = far + v.spec.length / 2 + 2;
  if (!pickup) {
    // Finish an empty return pass in the original lane before its stop line.
    const lane = laneOf(w,seg,dir > 0 ? 1 : -1,0);
    if (past + 10 + v.spec.length/2 > ahead({x:lane.ex,y:lane.ey})) return;
  }
  for (const side of sides) {
    if (Math.abs(side - lateral) < v.spec.width) continue;
    const onRoadPickup = pickup && !pickup.towedBy && w.map.onRoad(pickup.body.x, pickup.body.y) &&
      ahead(pickup.body) > 0 && ahead(pickup.body) < past + 12 &&
      Math.abs((pickup.body.y - b.y) * ax - (pickup.body.x - b.x) * ay) < seg.width / 2 + 2;
    const finish = onRoadPickup ? Math.max(4, ahead(pickup.body) - v.spec.length / 2 - 1) : past;
    const points = [point(Math.min(7, finish), side)];
    if (finish > 7) points.push(point(finish, side));
    const escape: Point[] = [];
    if (!onRoadPickup) points.push(point(past + 10, lateral));
    else if (side < 0) {
      // A roadside hitch may end the pass early. Keep checking that there
      // would still be room to merge beyond the target if it moved.
      const beyond = Math.max(past, ahead(pickup.body) + (pickup.spec.length + v.spec.length)/2 + 2);
      escape.push(point(beyond, side), point(beyond+10, lateral));
    }
    if (!clearPath(w, v, [...points, ...escape])) continue;
    passes.set(v, {points, escape, trail:[{x:b.x, y:b.y, angle:b.angle}],
      borrowed:side < 0, pickup: trip, checkAt: w.time + 0.4});
    return points[0];
  }
  const noseGap = ahead(blocker.body) - (blocker.spec.length + v.spec.length) / 2;
  if (noseGap < 4 && Math.hypot(b.vx, b.vy) < 0.5) {
    const back = { x: b.x - 5 * Math.cos(b.angle), y: b.y - 5 * Math.sin(b.angle) };
    if (clearPath(w, v, [back])) retreats.set(v, back);
  }

}
