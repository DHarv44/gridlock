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

// Retain curb slot indices for saved vehicles. Allocation, paint, signs and
// towing use the same intervals, measured along each side of the street.
interface CurbZone { from: number; to: number; side: number }
const zonesByMap = new WeakMap<CityMap, Map<number, CurbZone[]>>();
export function curbZones(map: CityMap) {
  const cached = zonesByMap.get(map);
  if (cached) return cached;
  const zones = new Map<number, CurbZone[]>();
  zonesByMap.set(map, zones);
  if (!WORLD.modern) return zones;
  for (const road of map.city.segs) {
    // Avenues have no parking lane, but their intersection curbs still need paint.
    if (road.bridge || road.trail || road.lanes < 1) continue;
    const h = road.axis === 'h', a = map.city.nodes[road.a], b = map.city.nodes[road.b];
    const from = h ? road.x0 + a.wv/2 : road.y0 + a.wh/2;
    const to = h ? road.x1 - b.wv/2 : road.y1 - b.wh/2;
    const intervals: CurbZone[] = [];
    for (const side of [-1, 1]) {
      intervals.push({from, to: Math.min(to, from + 10), side},
        {from: Math.max(from, to - 10), to, side});
    }
    zones.set(road.id, intervals);
  }
  for (const g of driveways(map).values()) {
    const {seg} = map.nearestSegment(g.x, g.y);
    const intervals = zones.get(seg.id);
    if (!seg.parking || !intervals) continue;
    const h = seg.axis === 'h', at = h ? g.x : g.y;
    const along = h ? -g.fy : g.fx;
    const ends = [along*g.left, along*g.right];
    intervals.push({side: h ? -g.fy : -g.fx,
      from: at + Math.min(...ends) - g.flare - 5, to: at + Math.max(...ends) + g.flare + 5});
  }
  for (const [id, intervals] of zones) {
    intervals.sort((a, b) => a.side - b.side || a.from - b.from);
    const merged: CurbZone[] = [];
    for (const z of intervals) {
      const last = merged[merged.length-1];
      if (last && last.side === z.side && last.to >= z.from) last.to = Math.max(last.to, z.to);
      else merged.push(z);
    }
    zones.set(id, merged);
  }
  return zones;
}
export function restrictedCurb(map: CityMap, x: number, y: number, length: number) {
  const {seg} = map.nearestSegment(x, y);
  const h = seg.axis === 'h', at = h ? x : y;
  const side = Math.sign(h ? y-seg.y0 : x-seg.x0);
  return curbZones(map).get(seg.id)?.some(z => z.side === side &&
    at + length/2 > z.from && at - length/2 < z.to) ?? false;
}
