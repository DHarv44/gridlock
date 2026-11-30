// Keep the fixed traffic controls at their approaches and fit movable furniture
// along the same sidewalk. Distances are in world metres.
import { rectContains } from '../math';
import { feederRoute } from './busRoute';
import { gangSpots } from './gangSpots';
import type { CityMap } from './city';
import { curbZones, driveways } from './driveway';

interface Point { x: number; y: number }

export class CurbFurniture {
  private cells = new Map<string, Point[]>();
  private gates;

  constructor(private map: CityMap) {
    this.gates = [...driveways(map).values()];
    for (const booth of gangSpots(map.city).booths) this.reserve(booth.x, booth.y);
    for (const stop of feederRoute(map.city)?.stops ?? []) this.reserve(stop.x + 1, stop.y);
  }

  reserve(x: number, y: number) {
    const key = Math.floor(x / 3) + ',' + Math.floor(y / 3);
    const cell = this.cells.get(key);
    if (cell) cell.push({x,y});
    else this.cells.set(key, [{x,y}]);
  }

  available(x: number, y: number) {
    if (this.map.isWater(x,y) || !(this.map.blockAt(x,y) ||
        this.map.shore.walks.some(r => rectContains(r,x,y)))) return false;
    for (const gate of this.gates) {
      const dx = x-gate.x, dy = y-gate.y;
      const depth = dx*gate.fx + dy*gate.fy, across = dy*gate.fx - dx*gate.fy;
      if (depth >= -0.75 && depth <= gate.span+0.75 &&
          across >= gate.left-gate.flare-0.75 && across <= gate.right+gate.flare+0.75) return false;
    }
    const i = Math.floor(x/3), j = Math.floor(y/3);
    for (let a = i-1; a <= i+1; a++) for (let b = j-1; b <= j+1; b++) {
      if (this.cells.get(a+','+b)?.some(p => Math.hypot(x-p.x,y-p.y) < 2)) return false;
    }
    return true;
  }

  towSigns() {
    const signs: {x:number; y:number; angle:number}[] = [];
    for (const [id,zones] of curbZones(this.map)) {
      const road = this.map.city.segs[id], h = road.axis === 'h';
      // The avenue has no parking bays. Its red corner paint is sufficient.
      if (!road.parking) continue;
      const a = this.map.city.nodes[road.a], b = this.map.city.nodes[road.b];
      // Keep even an empty corner clear of the crossing and its landing.
      const start = h ? a.x+a.wv/2+3.5 : a.y+a.wh/2+3.5;
      const end = h ? b.x-b.wv/2-3.5 : b.y-b.wh/2-3.5;
      for (const z of zones) {
        const lo = Math.max(start,z.from+0.5), hi = Math.min(end,z.to-0.5);
        const offset = z.side*(road.width/2+0.65);
        const middle = (lo + hi) / 2;
        // Search outward from the middle in half-metre increments.
        for (let step = 0; step <= 2 * (hi - lo); step++) {
          const at = middle + (step % 2 ? -1 : 1) * Math.ceil(step / 2) * 0.5;
          if (at < lo || at > hi) continue;
          const x = h ? at : road.x0+offset, y = h ? road.y0+offset : at;
          if (!this.available(x,y)) continue;
          signs.push({x,y,angle:h ? (z.side > 0 ? Math.PI : 0) : -z.side*Math.PI/2});
          this.reserve(x,y);
          break;
        }
      }
    }
    return signs;
  }
}
