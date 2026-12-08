// Traffic on a race course: choose an open passing lane and brake until it is reached.
// Offsets are measured from the course, not accumulated from last tick's requested lane.
import type { VehicleSpec } from '../../../shared/packs/types';
import type { Body } from '../../../shared/sim/physics';

type Pt = [number, number];
export interface RaceObstacle { body: Body; width: number; length: number }
interface Position { along: number; lane: number; speed: number }

/** Project onto nearby course segments. Relative indices keep the start/finish seam continuous.
 *  Curved-track neighbors must be measured against the course, not the driver's heading. */
function position(b: Body, pts: Pt[], at: number): Position {
  let best = Infinity, result: Position = { along: 0, lane: 0, speed: 0 };
  const n = pts.length;
  for (let d = -24; d <= 32; d++) {
    const i = (at + d + n) % n, p = pts[i], q = pts[(i + 1) % n];
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const x = b.x - p[0], y = b.y - p[1], t = Math.max(0, Math.min(1, (x * dx + y * dy) / (len * len)));
    const error = (x - dx * t) ** 2 + (y - dy * t) ** 2;
    if (error >= best) continue;
    best = error;
    // Course points are sampled every four meters (circuitTrack.ts).
    result = { along: (d + t) * 4, lane: (y * dx - x * dy) / len, speed: (b.vx * dx + b.vy * dy) / len };
  }
  return result;
}

/** A safe requested lane and a speed ceiling. Infinity means the course/corner limit alone.
 *  A blocked passing lane means following/braking, not steering through another car. */
export function raceTraffic(b: Body, spec: Pick<VehicleSpec, 'width' | 'length' | 'brake'>, pts: Pt[], at: number,
  wanted: number, others: RaceObstacle[], widest: number): { lane: number; speed: number } {
  const me = position(b, pts, at), speed = Math.max(0, me.speed);
  const bound = (x: number) => Math.max(-widest, Math.min(widest, x));
  const traffic = others.filter((o) => (o.body.x - b.x) ** 2 + (o.body.y - b.y) ** 2 < 100 ** 2).map((o) => {
    const p = position(o.body, pts, at);
    return { ...p, body: o.body, width: o.width, length: o.length, ahead: p.along - me.along, halfLength: (spec.length + o.length) / 2,
      clearance: (spec.width + o.width) / 2 + 1 };
  }).sort((a, b) => a.ahead - b.ahead);
  const look = Math.max(20, speed * 1.6);
  const blocking = (lane: number) => traffic.find((o) => o.ahead > 0 && o.ahead < look && Math.abs(o.lane - lane) < o.clearance);
  const safeMerge = (lane: number) => !traffic.some((o) => {
    const front = o.halfLength + 2;
    const rear = o.halfLength + 2 + Math.max(0, o.speed - speed) * 0.5;
    if (o.ahead > front || o.ahead < -rear) return false;
    // Check the entire lateral move, including a car alongside, not only its destination.
    return o.lane > Math.min(me.lane, lane) - o.clearance && o.lane < Math.max(me.lane, lane) + o.clearance;
  });
  let lane = bound(wanted);
  const obstacle = blocking(lane);
  if (obstacle || !safeMerge(lane)) {
    const choices = [bound(me.lane), -widest, 0, widest];
    for (const o of traffic) if (o.ahead > 0 && o.ahead < look) choices.push(o.lane - o.clearance - 0.5, o.lane + o.clearance + 0.5);
    const open = choices.filter((x) => Math.abs(x) <= widest && !blocking(x) && safeMerge(x))
      .sort((a, b) => Math.abs(a - me.lane) - Math.abs(b - me.lane));
    lane = open[0] ?? bound(me.lane);
  }
  let limit = Infinity;
  for (const o of traffic) {
    if (o.ahead <= 0 || o.ahead > look || Math.abs(o.lane - me.lane) >= o.clearance) continue;
    // A slow car turning out of a queue needs room to finish its merge. Once the obstacle
    // is outside its forward footprint, allow a crawl rather than stopping halfway across.
    if (speed < 12) {
      const dx = o.body.x - b.x, dy = o.body.y - b.y, cos = Math.cos(b.angle), sin = Math.sin(b.angle);
      const angle = o.body.angle - b.angle;
      const side = Math.abs(dy * cos - dx * sin);
      const extent = spec.width / 2 + Math.abs(Math.cos(angle)) * o.width / 2 + Math.abs(Math.sin(angle)) * o.length / 2 + 0.5;
      if (side > extent) { limit = Math.min(limit, 10); continue; }
    }
    const gap = o.ahead - o.halfLength - 3, lead = Math.max(0, o.speed);
    // Brake while still behind the obstacle, even when the requested passing lane is open.
    // Keeping damage and collisions enabled makes choosing a lane alone insufficient.
    const braking = Math.sqrt(lead * lead + 2 * spec.brake * 0.6 * Math.max(0, gap));
    limit = Math.min(limit, braking, Math.max(0, lead + gap / 0.8));
  }
  return { lane, speed: limit };
}
