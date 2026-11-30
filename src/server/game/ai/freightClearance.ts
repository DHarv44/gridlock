import { obbVsObb, type Obb } from '../../../shared/sim/dynamic';
import type { Vehicle } from '../entities';

// Only the cab clears the front of a compatible freight trailer vertically.
export function contactBox(v: Vehicle, other: Vehicle, pose: Pick<Vehicle['body'],'x'|'y'|'angle'> = v.body): Obb {
  const b = {x:pose.x,y:pose.y,angle:pose.angle,hl:v.spec.length/2,hw:v.spec.width/2};
  if (other.spec.hitchAs && v.spec.fifthWheel) {
    const inset = (b.hl - v.spec.fifthWheel.cabRear) / 2 + 0.04;
    b.hl -= inset;
    b.x += Math.cos(b.angle)*inset;
    b.y += Math.sin(b.angle)*inset;
  }
  return b;
}

export function foldedRig(cab: Vehicle, pose: Pick<Vehicle['body'],'x'|'y'|'angle'>,
  load: Vehicle, to: Pick<Vehicle['body'],'x'|'y'|'angle'>) {
  return obbVsObb(contactBox(cab,load,pose),contactBox(load,cab,to));
}
