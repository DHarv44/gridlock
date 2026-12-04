import { lightState } from '../../../shared/world/traffic';
import type { Vehicle } from '../entities';
import { LANE_W } from '../../../shared/world/cityTypes';
import { obbVsAabb } from '../../../shared/world/shapes';
import type { VehicleSpec } from '../../../shared/packs/types';
import type { World } from '../world';

/** The junction and its crossings plus the travel lanes, excluding parking strips. */
export function obstructsRoad(w: World, x: number, y: number, angle: number, spec: Pick<VehicleSpec, 'length' | 'width'>): boolean {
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

/** Give a stopped player time to move, and respect a signal or a line of traffic ahead of them. */
export function playerBlocksLane(w: World, v: Vehicle): boolean {
  if (v.idleT < 8 || !w.peds.get(v.seats[0])?.player) return false;
  const b = v.body, ax = Math.cos(b.angle), ay = Math.sin(b.angle);
  const node = w.map.nearestNode(b.x, b.y);
  const dx = node.x - b.x, dy = node.y - b.y;
  const horizontal = Math.abs(ax) > Math.abs(ay);
  const toLine = dx * ax + dy * ay - (horizontal ? node.wv : node.wh) / 2;
  if (toLine >= -1 && toLine < v.spec.length / 2 + 6 &&
      lightState(node, horizontal ? 'h' : 'v', w.time) !== 2) return false;
  let queued = false;
  w.vehiclesNear(b.x, b.y, v.spec.length / 2 + 16, o => {
    if (o === v || o.towedBy === v.id || (o.towedBy && !o.liftedEnd) || o.body.alt > 2) return;
    const x = o.body.x - b.x, y = o.body.y - b.y;
    const along = x * ax + y * ay;
    if (along > 0 && along < (o.spec.length + v.spec.length) / 2 + 5 &&
      Math.abs(y * ax - x * ay) < (o.spec.width + v.spec.width) / 2) queued = true;
  });
  return !queued;
}
