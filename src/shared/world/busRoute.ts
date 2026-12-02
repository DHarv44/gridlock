// Clockwise street loops allow a full-sized bus to serve the curb with right turns.
import { LANE_W, type City, type RoadNode, type Segment } from './cityTypes';

type Point = { x: number; y: number };
interface Stop extends Point { road: number; lane: Point; name: string }
export interface BusRoute { roads: number[]; path: Point[]; stops: Stop[]; station: number }
const cached = new WeakMap<City, BusRoute | null>();

export function feederRoute(city: City): BusRoute | null {
  if (cached.has(city)) return cached.get(city)!;
  const rail = city.railway;
  let best: BusRoute | null = null, score = Infinity;
  if (rail?.strip) {
    const next = (n: RoadNode, axis: Segment['axis'], forward: boolean) => {
      for (const id of n.segs) {
        const s = city.segs[id];
        if (!s.bridge && !s.trail && s.axis === axis && (forward ? s.a : s.b) === n.id) return s;
      }
    };
    for (const start of city.nodes) {
      let east = start;
      const top: Segment[] = [];
      for (let i = 0; i < 6; i++) {
        const edge = next(east, 'h', true);
        if (!edge) break;
        top.push(edge); east = city.nodes[edge.b];
        if (east.x - start.x < 370) continue;
        const right = next(east, 'v', true);
        if (!right) continue;
        let west = city.nodes[right.b];
        const bottom: Segment[] = [];
        while (west.x > start.x) {
          const s = next(west, 'h', false);
          if (!s) break;
          bottom.push(s); west = city.nodes[s.a];
        }
        const left = next(west, 'v', false);
        if (!left || left.a !== start.id) continue;
        const roads = [...top, right, ...bottom, left];
        const path = roads.map((s, k) => city.nodes[k <= top.length ? s.a : s.b]);
        const stops = roads.flatMap((s, k) => {
          // Space stops along the two long sides of the loop.
          if (s.axis !== 'h' || (k % 2 && s !== top.at(-1) && s !== bottom.at(-1))) return [];
          const x = (s.x0 + s.x1) / 2, side = k < top.length ? 1 : -1;
          return [{ road: s.id, x, y: s.y0 + side * (s.width / 2 + 1.2),
            lane: { x, y: s.y0 + side * (s.lanes - 0.5) * LANE_W }, name: '' }];
        });
        for (const [station, st] of rail.stations.entries()) {
          const distances = stops.map(p => Math.min(...st.exits.map(e => Math.hypot(p.x - e.x, p.y - e.y))));
          const near = Math.min(...distances), far = Math.max(...stops.map(p => Math.min(...rail.stations.map(t =>
            Math.hypot(p.x - t.exits[0].x, p.y - t.exits[0].y)))));
          if (near > 150 || far < 320 || near + Math.abs(far - 530) * 0.12 >= score) continue;
          const outer = stops[distances.indexOf(Math.max(...distances))];
          if (!city.buildings.some(b => Math.hypot(b.rect.x0 - outer.x, b.rect.y0 - outer.y) < 95)) continue;
          score = near + Math.abs(far - 530) * 0.12;
          best = { roads: roads.map(s => s.id), path, station,
            stops: stops.map((p, n) => ({ ...p, name: distances[n] === near ? st.name + ' transfer' : 'Feeder stop ' + (n + 1) })) };
        }
      }
    }
  }
  cached.set(city, best);
  return best;
}
