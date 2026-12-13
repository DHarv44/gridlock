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
  const out = (minutes - (job.start - lead) + 1440) % 1440;
  // A night shift can finish after minute 1440. A negative JS remainder
  // would put the worker on the return journey before the shift ended.
  const back = (minutes - (job.start + job.duration) % 1440 + 1440) % 1440;
  if (!(out < lead || back < lead)) return;
  const home = census.households[r.household - 1].lot;
  if (home === job.lot) return;
  const outbound = out < lead;
  const from = outbound ? home : job.lot, to = outbound ? job.lot : home;
  const t = (outbound ? out : back) / lead;
  const a = centre(city, from), b = centre(city, to);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, to };
}

const key = (x: number, y: number) => x + ':' + y;

// A route can cross several of the nine cells in a query. Rule out
// impossible hours before consulting any tracked census fields. The mask
// deliberately includes the end hour, leaving exact boundaries to onTheWay.
function tripHours(start: number, duration: number): number {
  let mask = 0;
  const end = Math.floor((start + duration) / 60);
  const first = Math.floor(start / 60);
  for (let i = 0; i < 24 && first + i <= end; i++) {
    const h = first + i;
    mask |= 1 << ((h % 24 + 24) % 24);
  }
  return mask;
}

interface Trip { person: Resident; home: number; work: number; hours: number; checked: number; nearby: boolean }

/** Commuters by the 120 m cells their trip crosses, to find who's passing a spot right now. */
export class TransitIndex {
  private query = 0;
  private cells = new Map<string, Trip[]>();
  // Keep one hour of possible trips per queried cell. Jobs and relocations
  // change masks shared by several cells, so invalidate the whole view on add.
  private visible = new Map<string, Trip[]>();
  private hour = 0;
  private trips = new WeakMap<Resident, Trip>();

  constructor(private city: City, private census: Census) {
    for (const r of census.residents) this.add(r);
  }

  add(r: Resident): void {
    // Keep historical jobs in the save, but never rebuild a departed commuter.
    const job = r.deceased || r.moved ? null : r.job, old = this.trips.get(r);
    if (!job && !old) return;
    const home = this.census.households[r.household - 1].lot;
    const lead = job && !job.role && home !== job.lot ? job.travelMinutes : undefined;
    if (!old && !lead) return;
    this.visible.clear();
    if (old) {
      if (job && lead && old.home === home && old.work === job.lot) {
        old.hours = this.hours(job.start, job.duration, lead);
        return;
      }
      // Reconstruct the previous route from its endpoints. Keeping a second
      // array of cell keys for every commuter would grow the steady heap.
      this.route(old.home, old.work, k => {
        const list = this.cells.get(k)!;
        const i = list.indexOf(old);
        if (i >= 0) list.splice(i, 1);
        if (!list.length) this.cells.delete(k);
      });
      this.trips.delete(r);
    }
    if (!lead || !job) return;
    const trip: Trip = { person: r, home, work: job.lot, hours: this.hours(job.start, job.duration, lead), checked: 0, nearby: false };
    this.trips.set(r, trip);
    this.route(home, job.lot, k => {
      const list = this.cells.get(k);
      if (list) list.push(trip); else this.cells.set(k, [trip]);
    });
  }

  private hours(start: number, duration: number, lead: number) {
    return tripHours(start - lead, lead) | tripHours(start + duration, lead);
  }

  private route(home: number, work: number, visit: (key: string) => void) {
    const a = centre(this.city, home), b = centre(this.city, work);
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (CELL / 2)));
    // A straight line never re-enters a cell.
    let last: string | undefined;
    for (let i = 0; i <= steps; i++) {
      const k = key(Math.floor((a.x + (b.x - a.x) * i / steps) / CELL), Math.floor((a.y + (b.y - a.y) * i / steps) / CELL));
      if (k !== last) visit(k);
      last = k;
    }
  }

  /** Residents traveling through the 3×3 cells around (x, y) right now. */
  passing(x: number, y: number, minutes: number, out: Resident[]): void {
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    const query = ++this.query;
    const hour = 1 << ((Math.floor(minutes / 60) % 24 + 24) % 24);
    if (hour !== this.hour) { this.hour = hour; this.visible.clear(); }
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const k = key(cx + dx, cy + dy);
      let active = this.visible.get(k);
      if (!active) {
        const all = this.cells.get(k);
        if (!all) continue;
        active = all.filter(trip => trip.hours & hour);
        this.visible.set(k, active);
      }
      for (const trip of active) {
        // A route may cross all nine cells. Preserve candidate order and
        // weighting, but read the live schedule only once per search.
        if (trip.checked !== query) {
          trip.checked = query;
          const at = onTheWay(this.city, this.census, trip.person, minutes);
          trip.nearby = !!at && Math.abs(Math.floor(at.x / CELL) - cx) <= 1 && Math.abs(Math.floor(at.y / CELL) - cy) <= 1;
        }
        if (trip.nearby) out.push(trip.person);
      }
    }
  }
}
