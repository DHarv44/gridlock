import type { CityMap } from './city';
import { WORLD } from './worldSpec';
import { impound } from './impound';
import { DRIVE_WIDTH, lotLayout } from './parkingLayout';

export interface Apron {
  x: number; y: number; fx: number; fy: number;
  span: number; left: number; right: number; flare: number;
}
const cached = new WeakMap<CityMap, Map<number, Apron>>();
export function driveways(map: CityMap) {
  let result = cached.get(map);
  if (result) return result;
  result = new Map<number, Apron>();
  cached.set(map, result);
  if (!WORLD.modern) return result;
  const yard = impound(map.city);
  for (const lot of map.city.lots) {
    const a = lotLayout(lot);
    if (!a) continue;
    const {seg, d} = map.nearestSegment(a.x, a.y);
    const standby = yard?.lot === lot.id ? yard.standby : undefined;
    const span = Math.max(0.05, d - seg.width / 2);
    if (!standby && (span <= 0.05 || span >= 15)) continue;
    const offset = standby ? (standby.y-a.y)*a.fx - (standby.x-a.x)*a.fy : 0;
    result.set(lot.id, {...a, span, left: Math.min(0, offset) - DRIVE_WIDTH / 2,
      right: Math.max(0, offset) + DRIVE_WIDTH / 2, flare: standby ? 3 : 1.5});
  }
  return result;
}
export function insideApron(a: Apron, x: number, y: number) {
  const dx = x-a.x, dy = y-a.y, depth = dx*a.fx + dy*a.fy;
  const side = dy*a.fx - dx*a.fy;
  const flare = a.flare * Math.max(0, Math.min(1, depth / a.span));
  return depth <= a.span + 0.05 && side >= a.left-flare && side <= a.right+flare;
}

// Leave existing parking indices intact for saved vehicles. Apply the setback
// when assigning a new curb space rather than deleting old world slots.
export function blocksApron(map: CityMap, x: number, y: number, length: number) {
  for (const a of driveways(map).values()) {
    const dx = x-a.x, dy = y-a.y, depth = dx*a.fx + dy*a.fy;
    if (depth < a.span || depth > a.span+3) continue;
    const side = dy*a.fx - dx*a.fy, clearance = a.flare + length/2 + 1;
    if (side > a.left-clearance && side < a.right+clearance) return true;
  }
  return false;
}
