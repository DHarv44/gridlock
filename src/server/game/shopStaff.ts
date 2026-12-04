// One census job per counter and shift. Older rooms acquire the same roster on first load.
import { counterTrade } from '../../shared/counterTrade';
import { SHOP_SHIFTS, SHIFT_LENGTH, workingShift } from '../../shared/shopHours';
import { RULES, SERVICES, PROPERTIES, PEDS, PROFESSIONS, pedIndex } from '../../shared/packs';
import type { Interior, Spot } from '../../shared/world/interiors';
import { footDestination, walkingTrip } from './ai/commute';
import { canWork, scheduledLot, type Census, type Resident } from './census';
import { PED_RADIUS } from '../../shared/sim/physics';
import { wageOf } from './firms';
import type { World } from './world';

export interface ShopCounter {
  interior: Interior;
  /** Where the next shift waits behind the counter; none where there's no room (reliefSpot). */
  relief?: Spot;
  starts: readonly number[];
  staff: (Resident | undefined)[];
  nextHiring: number;
}

// A relief clerk waits on the staff side, clear of the person serving customers. Not where the aisle
// behind the counter is one person wide (a diner's long counter): nobody gets past whoever's at the
// till there, so he'd stand stuck behind them, and at the change of shift neither could get by the
// other. There he waits in the shop like anyone else (residentPool.ts indoorPosition), and steps in
// once the clerk he's relieving has come out.
function reliefSpot(w: World, spot: Spot): Spot | undefined {
  const back = spot.angle + Math.PI, pass = 2 * PED_RADIUS + 0.05;
  if (w.statics.resolveCircle({ x: spot.x + pass * Math.cos(back), y: spot.y + pass * Math.sin(back) }, PED_RADIUS)) return;
  for (const turn of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) {
    const angle = spot.angle + turn;
    const at = { x: spot.x + 1.45 * Math.cos(angle), y: spot.y + 1.45 * Math.sin(angle), angle: spot.angle };
    if (!w.statics.resolveCircle({ ...at }, 0.45) && !w.statics.raycast(spot.x, spot.y, at.x, at.y, 0.5, false)) return at;
  }
  return spot;
}

export function hireClerk(w: World, census: Census, counter: ShopCounter, start: number): Resident | undefined {
  const lot = counter.interior.place.lot;
  const live = new Set([...w.peds.values()].map(p => p.resident));
  // Prefer local jobseekers. An employee can also move to a closer workplace from home.
  const home = (r: Resident) => census.households[r.household - 1].lot;
  const candidates = census.residents.filter(r => !r.job?.role && !r.side && (r.job || canWork(r)) && !r.deceased && !r.walk && !r.pickupVin && !r.commuteVin &&
    !live.has(r) && home(r) !== lot &&
    (r.occupiedLot === undefined || r.occupiedLot === home(r) || r.job?.lot === lot));
  const center = (lot: number) => {
    const rect = w.city.lots[lot].rect;
    return { x: (rect.x0 + rect.x1) / 2, y: (rect.y0 + rect.y1) / 2 };
  };
  const shop = footDestination(w, lot);
  const ranked = candidates.map(resident => {
    const at = center(home(resident));
    const distance = Math.hypot(at.x - shop.entrance.x, at.y - shop.entrance.y);
    // Give a jobseeker or someone already employed here first choice within their neighborhood.
    const transfer = resident.job && resident.job.lot !== lot ? 160 : 0;
    const old = resident.job && center(resident.job.lot);
    const improves = !transfer || (old && distance < Math.hypot(at.x - old.x, at.y - old.y));
    return { resident, distance, transfer, improves };
  }).filter(a => a.improves).sort((a, b) => (a.distance + a.transfer) - (b.distance + b.transfer));
  // A house across the river can be close on the map and a long walk from the counter.
  let worker: Resident | undefined, shortest = Infinity, best = Infinity;
  const lengths = new Map<number, number>();
  for (const { resident, transfer } of ranked) {
    const from = home(resident);
    let length = lengths.get(from);
    if (length === undefined) {
      if (worker && lengths.size >= 12) break;
      const house = footDestination(w, from);
      // Some back parcels have a shop between their logical door and the pavement.
      const blocked = !house.indoors && w.statics.raycast(house.curb.x, house.curb.y, house.entrance.x, house.entrance.y, 0.5, false);
      length = blocked ? Infinity : walkingTrip(w, house.entrance, shop).length;
      lengths.set(from, length);
    }
    if (length + transfer < best) { best = length + transfer; shortest = length; worker = resident; }
  }
  if (!worker) return;
  const walkMinutes = shortest / PEDS[pedIndex(counter.interior.clerkArch)].walkSpeed * RULES.gameMinutesPerSecond;
  const arch = counter.interior.clerkArch;
  worker.job = { lot, start, duration: SHIFT_LENGTH, role: 'clerk', travelMinutes: Math.min(12 * 60, Math.ceil(walkMinutes * 1.25 + 30)),
    ...(arch !== RULES.clerk ? { title: PEDS[pedIndex(arch)].name } : {}) };
  worker.archetype = counter.interior.clerkArch;
  takeTrade(counter.interior, worker);
  worker.occupiedLot = scheduledLot(census, worker, w.gameMinutes);
  return worker;
}

/** A counter with a trade of its own (an arcade's attendant): its clerk is one, by title and trade. */
function takeTrade(interior: Interior, r: Resident): void {
  const trade = counterTrade(!!interior.property, interior.place.spec);
  if (!trade || !r.job) return;
  r.job.title = trade.title;
  r.profession = trade.id;
  r.archetype = trade.arch;
}

/** What a place's trades cost its owner for an hour: the wages of those on shift at its counter,
 *  and at the spots in the room with a trade of their own (a vet's consulting room: serviceRoster.ts). */
export function counterWages(census: Census, lot: number, minute: number): number {
  let sum = 0;
  for (const r of census.residents) {
    const job = r.job;
    if (job?.lot !== lot || r.deceased || !workingShift(job.start, minute)) continue;
    const trade = PROFESSIONS.find(p => p.id === r.profession);
    if (job.role === 'clerk' ? trade?.counter : job.role === 'service' && job.post?.startsWith('interior-guard/') && trade?.title === job.title) sum += wageOf(r);
  }
  return sum;
}

export function shopCounters(w: World, census: Census): Map<number, ShopCounter> {
  const counters = new Map<number, ShopCounter>();
  for (const interior of w.city.interiors) {
    const spec = interior.property ? PROPERTIES[interior.place.spec] : SERVICES[interior.place.spec];
    // The shop's own counter staff (a clerk, or a dealer's salesman), not a precinct's desk officer.
    const own = counterTrade(!!interior.property, interior.place.spec)?.arch ?? ((!interior.property && SERVICES[interior.place.spec]?.clerk) || RULES.clerk);
    if (!interior.clerkArch || interior.clerkArch !== own) continue;
    const lot = interior.place.lot, address = census.addresses.find(a => a.lot === lot);
    if (!address) continue;
    const starts = SHOP_SHIFTS[spec.counterHours ?? 'continuous'];
    const counter: ShopCounter = { interior, relief: reliefSpot(w, interior.clerk), starts, staff: [], nextHiring: 0 };
    const employees = census.residents.filter(r => r.job?.lot === lot && !r.deceased);
    for (const start of starts) {
      const saved = employees.find(r => r.job?.role === 'clerk' && r.job.start === start);
      if (saved && saved.occupiedLot === undefined && !saved.walk && !saved.pickupVin) {
        saved.occupiedLot = scheduledLot(census, saved, w.gameMinutes);
      }
      // A clerk hired before their counter had a trade of its own takes it up.
      if (saved) takeTrade(interior, saved);
      counter.staff.push(saved ?? hireClerk(w, census, counter, start));
    }
    address.jobs = Math.max(address.jobs, census.residents.filter(r => r.job?.lot === lot && !r.deceased).length);
    counters.set(lot, counter);
  }
  return counters;
}
