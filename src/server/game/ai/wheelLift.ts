// The suspended axle stays at the fork. The axle on the pavement rolls in its
// own direction, so a long load tracks inside the truck's turn.
import { contactBox } from './freightClearance';
import { towAxle } from '../../../shared/sim/wheelLift';
import { angleDiff } from '../../../shared/math';
import { obbVsObb, type Obb } from '../../../shared/sim/dynamic';
import type { Vehicle } from '../entities';
import type { World } from '../world';
import { trailerCentre } from '../../../shared/sim/physics';

export interface Pose { x: number; y: number; angle: number }
export function offset(p: Pose, d: number): Pose {
  return { x: p.x + d * Math.cos(p.angle), y: p.y + d * Math.sin(p.angle), angle: p.angle };
}
const wheelLiftGap = 0.85;
export const wheelLiftLength = (truck: Vehicle, load: Vehicle) => truck.spec.length + wheelLiftGap + load.spec.length;
export const forkDistance = (truck: Vehicle, car: Vehicle, end: 1 | -1) =>
  car.spec.hitchAs && truck.spec.fifthWheel ? truck.spec.fifthWheel.offset :
    truck.spec.length / 2 + wheelLiftGap + car.spec.length / 2 - Math.abs(towAxle(car.spec, end));

export function following(truck: Vehicle, car: Vehicle, cab: Pose, previous: Pose): Pose {
  const fork = offset(cab, -forkDistance(truck, car, car.liftedEnd!));
  const axle = towAxle(car.spec, car.liftedEnd!);
  const wheels = offset(previous, towAxle(car.spec, car.liftedEnd === 1 ? -1 : 1));
  const angle = Math.atan2(fork.y - wheels.y, fork.x - wheels.x) + (axle < 0 ? Math.PI : 0);
  return offset({ ...fork, angle }, -axle);
}

export function clearBody(w: World, v: Vehicle, p: Pose, partner?: Vehicle, from?: Pose): boolean {
  const box = { ...p, hl: v.spec.length / 2 + 0.06, hw: v.spec.width / 2 + 0.05 };
  if (w.statics.resolveObb({ ...p }, box.hl, box.hw) || w.map.isWater(p.x, p.y)) return false;
  // At contact, the extra planning margin can already enclose a neighbour.
  // Let the rig open that gap while preserving the real body boundaries.
  const blocked = (obstacle: Obb) => {
    const hit = obbVsObb(box, obstacle);
    if (!hit) return false;
    if (!from || obbVsObb({ ...p, hl: v.spec.length / 2, hw: v.spec.width / 2 }, obstacle)) return true;
    const previous = obbVsObb({ ...from, hl: box.hl, hw: box.hw }, obstacle);
    return !previous || hit.depth > previous.depth + 1e-8;
  };
  let clear = true;
  w.vehiclesNear(p.x, p.y, box.hl + 20, other => {
    if (!clear || other === v || other === partner || other.body.alt > 2) return;
    if (other.spec.hitchAs && v.spec.fifthWheel) {
      const cab = contactBox(v,other,p);
      if (obbVsObb(cab,contactBox(other,v))) clear = false;
    } else if (blocked(contactBox(other,v))) clear = false;
    const trailer = other.spec.trailer;
    if (trailer && blocked({
      ...trailerCentre(other.body, other.spec, other.trailer),
      angle: other.trailer, hl: trailer.length / 2, hw: trailer.width / 2
    })) clear = false;
  });
  w.pedsNear(p.x, p.y, box.hl + 1, ped => {
    if (clear && !ped.vehicle && !ped.dead &&
      obbVsObb(box, { ...ped.body, hl: 0.32, hw: 0.32 })) clear = false;
  });
  return clear;
}

export function moveBody(v: Vehicle, pose: Pose, dt: number) {
  const b = v.body;
  Object.assign(b, { vx: (pose.x - b.x) / dt, vy: (pose.y - b.y) / dt, av: angleDiff(b.angle, pose.angle) / dt }, pose);
}
