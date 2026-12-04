import { ZONES } from '../packs';
import { WORLD } from './worldSpec';
import type { City } from './cityTypes';
import { BAY_DEPTH, BAY_WIDTH, DRIVE_WIDTH, lotLayout } from './parkingLayout';

type Pose = { x: number; y: number; angle: number };
interface RecoveryBay { spaces: number[]; pose: Pose; length?: number; width?: number }
export interface Yard {
  lot: number; x: number; y: number; fx: number; fy: number;
  tractorStand?: Pose; bays: number[]; reserved: number[]; standby: Pose; longBays: RecoveryBay[];
}

type Site = NonNullable<ReturnType<typeof lotLayout>> & { lot: number; stalls: number[]; width: number };
const yards = new WeakMap<City, { regular?: Yard; heavy?: Yard }>();

function layoutYard(city: City, site: Site, heavy: boolean): Yard {
  const {lot, x, y, fx, fy, count, stalls} = site;
  const row = (start: number, n: number, side: number) =>
    stalls.filter((_, i) => i % 2 === side && i >= 2*start && i < 2*(start+n));
  // Use the extra width of an industrial parcel for the articulated truck's swing.
  // Keep the original stall indices so older registrations can be migrated by VIN.
  const spread = heavy ? Math.max(0,Math.min(3,(site.width - DRIVE_WIDTH - 2*BAY_DEPTH - 3)/2)) : 0;
  const bay = (spaces: number[], inward: boolean): RecoveryBay => {
    const a = city.parking[spaces[0]], b = city.parking[spaces[spaces.length-1]];
    const side = Math.sign((a.y-y)*fx - (a.x-x)*fy);
    const pose = {
      x: (a.x+b.x)/2 - fy*side*spread,
      y: (a.y+b.y)/2 + fx*side*spread,
      angle: Math.atan2(fy,fx) + (inward ? Math.PI : 0),
    };
    return {spaces, pose};
  };
  const stand = bay(heavy ? row(count-3,3,0) : row(0,4,0), false);
  // The articulated unit pulls straight through either long bay to release its load.
  // Leave room beyond the load for the tractor, and keep the central aisle open.
  const first = Math.min(3, count-7);
  const longBays = heavy ? [1, 0].map(side => bay(row(first,4,side), true)) : [];
  let tractorStand: Pose | undefined;
  if (heavy) {
    // Four parallel lanes on the same parcel. Keep the old outer lane anchors so
    // occupied bays and reservations keep their identity when a room upgrades.
    const used = new Set([...stand.spaces, ...longBays.flatMap(b => b.spaces)]);
    for (const b of [...longBays]) {
      b.length = 4 * BAY_WIDTH;
      const lateral = (b.pose.y-y)*fx - (b.pose.x-x)*fy;
      b.width = Math.min(4.3, Math.abs(lateral)/2 - 0.2);
      const side = stalls.indexOf(b.spaces[0]) % 2;
      const anchor = stalls.find((i,n) => n%2 === side && !used.has(i))!;
      longBays.push({ spaces: [anchor], length: b.length, width: b.width, pose: {
        x: b.pose.x + fy*lateral/2,
        y: b.pose.y - fx*lateral/2, angle: b.pose.angle } });
    }
    // Park the shunter against the rear wall, outside the cross aisle
    // that a returning owner uses to reverse the cab onto the kingpin.
    const depth = site.length + 3 - 3.6;
    tractorStand = {x:x-fx*depth, y:y-fy*depth, angle:stand.pose.angle};
  }
  // Passenger stalls face the aisle. Keep the end clear for the flatbed to turn back.
  const bays = heavy ? longBays.map(b => b.spaces[0]) : stalls.slice(0,-2).filter(i => !stand.spaces.includes(i));
  // The heavy wrecker waits at the far end of its stand: a shunter's nose beyond a load in the long
  // bay alongside reaches into the stand's first stall when the parcel has no stall to spare.
  const standby = heavy ? bay(row(count-2,2,0), false).pose : stand.pose;
  return {lot, x, y, fx, fy, tractorStand, bays, reserved: stand.spaces, standby, longBays};
}

function municipalYards(city: City) {
  let result = yards.get(city);
  if (result) return result;
  result = {};
  yards.set(city, result);
  if (!WORLD.modern) return result;
  const groups = new Map<number, number[]>();
  city.parking.forEach((spot, i) => {
    if (spot.lot === undefined) return;
    let stalls = groups.get(spot.lot);
    if (!stalls) groups.set(spot.lot, stalls = []);
    stalls.push(i);
  });
  const sites: Site[] = [];
  for (const [lot, stalls] of groups) {
    const site = city.lots[lot], a = lotLayout(site);
    if (!a || site.service !== undefined || site.property !== undefined || a.rows !== 2 || a.count < 8) continue;
    sites.push({...a, lot, stalls, width: a.fx ? site.rect.y1-site.rect.y0 : site.rect.x1-site.rect.x0});
  }
  const cx = city.xs[Math.floor(city.xs.length/2)].pos, cy = city.ys[Math.floor(city.ys.length/2)].pos;
  const distance = (s: Site) => Math.hypot(s.x-cx,s.y-cy);
  sites.sort((a,b) => distance(a)-distance(b) || a.lot-b.lot);
  const regular = sites.shift();
  if (!regular) return result;
  result.regular = layoutYard(city,regular,false);
  // Prefer industrial frontage, sufficient depth for a straight pull-through, and
  // lateral turning room. Among comparable sites keep the service near the city.
  const score = (s: Site) => (ZONES[city.lots[s.lot].zone]?.id === 'industrial' ? 0 : 1400)
    + Math.max(0, 11-s.count)*BAY_WIDTH*30 + Math.max(0, 40-s.width)*18 + distance(s);
  sites.sort((a,b) => score(a)-score(b) || a.lot-b.lot);
  if (sites.length) result.heavy = layoutYard(city,sites[0],true);
  return result;
}

export const impound = (city: City) => municipalYards(city).regular;
export const heavyImpound = (city: City) => municipalYards(city).heavy;
export function impoundAt(city: City, lot: number | undefined) {
  if (lot === undefined) return;
  const {regular, heavy} = municipalYards(city);
  return regular?.lot === lot ? regular : heavy?.lot === lot ? heavy : undefined;
}
