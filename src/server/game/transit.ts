// Commuters on their way (census.ts): everyone leaves for work in time to get there and goes home
// when the shift ends, and while they're traveling they're somewhere along the way, worked out from
// the clock with no tick spent on them. Someone traveling past a player can be met mid-trip
// (ResidentPool.nearby): they step out onto the sidewalk there and carry on to where they're going.
import { RULES } from '../../shared/packs';
import type { City } from '../../shared/world/cityTypes';
import type { Census, Resident } from './census';

const CELL = 120;
/** Door to door by streets, bus and the L: the route's length over the straight line, and the speed. */
const DETOUR = 1.3, TRANSIT_SPEED = 8;
/** The longest a trip is allowed to take (game minutes): beyond it they're simply there. */
const LONGEST = 180;

const centre = (city: City, lot: number) => {
  const r = city.lots[lot].rect;
  return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 };
};

/** How long a resident takes to get between home and work (game minutes), set on their job. */
export function setTravelTimes(city: City, census: Census, people = census.residents): void {
  for (const r of people) {
    const job = r.job;
    if (!job || job.role || job.travelMinutes !== undefined) continue;
    const a = centre(city, census.households[r.household - 1].lot), b = centre(city, job.lot);
    const seconds = Math.hypot(b.x - a.x, b.y - a.y) * DETOUR / TRANSIT_SPEED;
    job.travelMinutes = Math.min(LONGEST, Math.round(seconds * RULES.gameMinutesPerSecond));
  }
}

/** Where a resident is on their way at `minutes` (time of day), or undefined if they're not traveling. */
export function onTheWay(city: City, census: Census, r: Resident, minutes: number): { x: number; y: number; to: number } | undefined {
  const job = r.job, lead = job?.travelMinutes;
  if (!job || job.role || !lead) return;
  const home = census.households[r.household - 1].lot;
  if (home === job.lot) return;
  const out = (minutes - (job.start - lead) + 1440) % 1440;
  const back = (minutes - (job.start + job.duration) + 1440) % 1440;
  if (!(out < lead || back < lead)) return;
  const outbound = out < lead;
  const from = outbound ? home : job.lot, to = outbound ? job.lot : home;
  const t = (outbound ? out : back) / lead;
  const a = centre(city, from), b = centre(city, to);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, to };
}

const key = (x: number, y: number) => x + ':' + y;

/** Commuters by the 120 m cells their trip crosses, to find who's passing a spot right now. */
export class TransitIndex {
  private cells = new Map<string, Resident[]>();

  constructor(private city: City, private census: Census) {
    for (const r of census.residents) this.add(r);
  }

  add(r: Resident): void {
    const job = r.job;
    if (!job || job.role || !job.travelMinutes) return;
    const home = this.census.households[r.household - 1].lot;
    if (home === job.lot) return;
    const a = centre(this.city, home), b = centre(this.city, job.lot);
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (CELL / 2)));
    const seen = new Set<string>();
    for (let i = 0; i <= steps; i++) {
      const k = key(Math.floor((a.x + (b.x - a.x) * i / steps) / CELL), Math.floor((a.y + (b.y - a.y) * i / steps) / CELL));
      if (seen.has(k)) continue;
      seen.add(k);
      let list = this.cells.get(k);
      if (!list) this.cells.set(k, list = []);
      list.push(r);
    }
  }

  /** Residents traveling through the 3×3 cells around (x, y) right now. */
  passing(x: number, y: number, minutes: number, out: Resident[]): void {
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      for (const r of this.cells.get(key(cx + dx, cy + dy)) ?? []) {
        const at = onTheWay(this.city, this.census, r, minutes);
        if (at && Math.abs(Math.floor(at.x / CELL) - cx) <= 1 && Math.abs(Math.floor(at.y / CELL) - cy) <= 1) out.push(r);
      }
    }
  }
}
