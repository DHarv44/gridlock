import { LANE_W } from '../../../shared/world/cityTypes';
import { obbVsAabb } from '../../../shared/world/shapes';
import type { VehicleSpec } from '../../../shared/packs/types';
import type { World } from '../world';

/** The junction and its crossings plus the travel lanes, excluding parking strips. */
export function obstructsRoad(w: World, x: number, y: number, angle: number, spec: VehicleSpec): boolean {
  const node = w.map.nearestNode(x, y);
  const touches = (x0: number, y0: number, x1: number, y1: number) =>
    !!obbVsAabb(x, y, Math.cos(angle), Math.sin(angle), spec.length / 2, spec.width / 2, { x0, y0, x1, y1, h: 0 });
  if (touches(node.x - node.wv / 2, node.y - node.wh / 2, node.x + node.wv / 2, node.y + node.wh / 2)) return true;
  for (const id of node.segs) {
    const s = w.city.segs[id], half = s.lanes * LANE_W;
    const xPad = s.axis === 'v' ? half : 0, yPad = s.axis === 'h' ? half : 0;
    if (touches(s.x0 - xPad, s.y0 - yPad, s.x1 + xPad, s.y1 + yPad)) return true;
  }
  return false;
}
