import { lightState } from '../../../shared/world/traffic';
import type { Vehicle } from '../entities';
import { LANE_W } from '../../../shared/world/cityTypes';
import { segLength } from '../../../shared/world/city';
import { obbVsAabb, obbVsObb2 } from '../../../shared/world/shapes';
import type { VehicleSpec } from '../../../shared/packs/types';
import type { World } from '../world';

/** The junction and its crossings plus the travel lanes, excluding parking strips. */
export function obstructsRoad(w: World, x: number, y: number, angle: number, spec: Pick<VehicleSpec, 'length' | 'width'>): boolean {
  const node = w.map.nearestNode(x, y);
  const c = Math.cos(angle), s = Math.sin(angle), hl = spec.length / 2, hw = spec.width / 2;
  const rx = Math.abs(c) * hl + Math.abs(s) * hw, ry = Math.abs(s) * hl + Math.abs(c) * hw;
  const touches = (x0: number, y0: number, x1: number, y1: number) =>
    x + rx > x0 && x - rx < x1 && y + ry > y0 && y - ry < y1 &&
    !!obbVsAabb(x, y, c, s, hl, hw, { x0, y0, x1, y1, h: 0 });
  if (touches(node.x - node.wv / 2, node.y - node.wh / 2, node.x + node.wv / 2, node.y + node.wh / 2)) return true;
  for (const id of w.map.nearbyStreetIds(node)) {
    const road = w.city.segs[id], half = Math.min(road.width / 2, road.lanes * LANE_W);
    if (road.ux !== undefined && road.uy !== undefined) {
      if (obbVsObb2(x, y, c, s, hl, hw, { cx: (road.x0 + road.x1) / 2, cy: (road.y0 + road.y1) / 2,
        ux: road.ux, uy: road.uy, hl: segLength(road) / 2, hw: half })) return true;
    } else {
      const xPad = road.axis === 'v' ? half : 0, yPad = road.axis === 'h' ? half : 0;
      if (touches(road.x0 - xPad, road.y0 - yPad, road.x1 + xPad, road.y1 + yPad)) return true;
    }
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
