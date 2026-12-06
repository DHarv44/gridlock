// A computer driver in a race (systems/races.ts): it follows the course's line, a lane off it that
// changes now and then, steering for the curve through a point ahead (pure pursuit, as the AI's own
// steering does: ai/driving.ts steerTo); and it takes each corner as fast as its car turns there
// (physics rollingYawRate, a little more on the banking), braking in time for the next one.
import type { VehicleSpec } from '../../../shared/packs/types';
import { type Body, type Controls, forwardSpeed, rollingYawRate } from '../../../shared/sim/physics';

type Pt = [number, number];

/** How hard it brakes for a corner (a share of the car's brakes), and how close to its turning limit
 *  it takes one. */
const BRAKING = 0.7, MARGIN = 0.82;
/** The banking's extra turn (as physics BANK_TURN). */
const BANK_TURN = 0.3;
/** How far ahead it looks to brake (points of the line). */
const AHEAD = 40;

/** The radius of the line through a point (m; Infinity on a straight): from the points either side. */
function radius(pts: Pt[], i: number, k = 3): number {
  const n = pts.length, a = pts[(i - k + n) % n], b = pts[i], c = pts[(i + k) % n];
  const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const cross = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  return cross < 1e-6 ? Infinity : (ab * bc * ca) / (2 * cross);
}

/** The fastest a car takes each point of a line (m/s). */
export function cornerSpeeds(pts: Pt[], spec: VehicleSpec, bankAt: (x: number, y: number) => number): Float32Array {
  const out = new Float32Array(pts.length);
  pts.forEach((p, i) => {
    const r = radius(pts, i), boost = 1 + BANK_TURN * bankAt(p[0], p[1]);
    let v = spec.maxSpeed;
    // As fast as it can still turn that tightly (its yaw rate falls as it nears its top speed).
    while (v > 6 && v / r > MARGIN * rollingYawRate(spec, v) * boost) v -= 0.5;
    out[i] = v;
  });
  return out;
}

/** How far ahead another car makes a driver move over a lane (m, and s of its speed: a car stopped
 *  on the line is seen in time), how near either side of its line (m), and how far over it goes. */
const AVOID_AHEAD = 16, AVOID_S = 1.3, AVOID_SIDE = 2.6, LANE_STEP = 3.5;

/** A lane clear of the cars just ahead: the lane to take, or null to stay in this one. `lane`: the
 *  lane it's in (m right of the line, as raceControls), `widest` the furthest from the line it goes. */
export function clearLane(b: Body, lane: number, others: Body[], widest: number): number | null {
  const cos = Math.cos(b.angle), sin = Math.sin(b.angle), far = Math.max(AVOID_AHEAD, forwardSpeed(b) * AVOID_S);
  for (const o of others) {
    const dx = o.x - b.x, dy = o.y - b.y, ahead = dx * cos + dy * sin, side = dy * cos - dx * sin;
    if (ahead < 2 || ahead > far || Math.abs(side) > AVOID_SIDE) continue;
    // Over to the side it isn't on (the other way if that's the wall).
    let to = lane + (side > 0 ? -LANE_STEP : LANE_STEP);
    if (Math.abs(to) > widest) to = lane + (side > 0 ? LANE_STEP : -LANE_STEP);
    return Math.max(-widest, Math.min(widest, to));
  }
  return null;
}

/** A computer driver's controls this tick: its car at `b` on point `i` of the line, `lane` m to the
 *  right of it; `pace` how near the limit it drives (0..1). */
export function raceControls(b: Body, spec: VehicleSpec, c: Controls, pts: Pt[], speeds: Float32Array, i: number, lane: number, pace: number, bank: number): void {
  const n = pts.length, vf = forwardSpeed(b);
  // The point it steers through: further ahead the faster it goes.
  const ahead = Math.round((7 + Math.max(0, vf) * 0.32) / 4);
  const j = (i + ahead) % n, p = pts[j], q = pts[(j + 1) % n];
  const du = q[0] - p[0], dv = q[1] - p[1], l = Math.hypot(du, dv) || 1;
  const tx = p[0] - (dv / l) * lane, ty = p[1] + (du / l) * lane;
  const want = Math.atan2(ty - b.y, tx - b.x);
  let diff = want - b.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const dist = Math.max(1, Math.hypot(tx - b.x, ty - b.y));
  const maxYaw = rollingYawRate(spec, Math.max(1, vf)) * (1 + BANK_TURN * bank);
  c.steer = vf > 1 && Math.abs(diff) < Math.PI / 2
    ? Math.max(-1, Math.min(1, (2 * vf * Math.sin(diff)) / dist / Math.max(0.1, maxYaw)))
    : Math.max(-1, Math.min(1, diff * 2.4));
  // The speed for what's coming: no faster than it can slow to each corner ahead in time.
  let target = speeds[i] * pace;
  const brake = spec.brake * BRAKING;
  for (let d = 1; d <= AHEAD; d++) target = Math.min(target, Math.sqrt((speeds[(i + d) % n] * pace) ** 2 + 2 * brake * d * 4));
  // Pointed well off the line (spun, or after a knock): ease off until it's lined up.
  if (Math.abs(diff) > 0.9) target = Math.min(target, 8);
  const dv2 = target - vf;
  c.throttle = dv2 > 0 ? Math.min(1, dv2 * 0.6 + 0.4) : Math.max(-1, dv2 * 0.5);
  c.handbrake = false;
  c.sprint = false;
}
