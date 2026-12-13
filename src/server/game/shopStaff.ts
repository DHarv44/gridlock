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

// A staffing pass runs synchronously. Establish eligibility, the current
// commute and each home's center once, then keep the same census tie order.
// Runtime replacements get a fresh pass so moves and shifts are respected.
function applicants(w: World, census: Census) {
  const live = new Set([...w.peds.values()].map(p => p.resident));
  const people: { resident: Resident; home: number; prior?: number; x: number; y: number;
    commute: number; occupied?: number; taken: boolean }[] = [];
  for (const r of census.residents) {
    if (r.job?.role || r.side || (!r.job && !canWork(r)) || r.deceased || r.walk || r.pickupVin || r.commuteVin || live.has(r)) continue;
    if (r.job?.firm && census.firms?.[r.job.firm - 1]?.player) continue;
    const home = census.households[r.household - 1].lot;
    const rect = w.city.lots[home].rect, x = (rect.x0 + rect.x1) / 2, y = (rect.y0 + rect.y1) / 2;
    const prior = r.job?.lot, old = prior === undefined ? undefined : w.city.lots[prior].rect;
    const commute = old ? Math.hypot(x - (old.x0 + old.x1) / 2, y - (old.y0 + old.y1) / 2) : Infinity;
    people.push({ resident: r, home, prior, x, y, commute, occupied: r.occupiedLot, taken: false });
  }
  return people;
}

export function hireClerk(w: World, census: Census, counter: ShopCounter, start: number): Resident | undefined {
  return rankClerks(w, census, counter, applicants(w, census))(start);
}

function rankClerks(w: World, census: Census, counter: ShopCounter, people: ReturnType<typeof applicants>, counts?: Map<number, number>) {
  const lot = counter.interior.place.lot, shop = footDestination(w, lot);
  const ranked: { p: typeof people[number]; rank: number; transfer: number }[] = [];
  for (const p of people) {
    if (p.taken || p.home === lot || (p.occupied !== undefined && p.occupied !== p.home && p.prior !== lot)) continue;
    const distance = Math.hypot(p.x - shop.entrance.x, p.y - shop.entrance.y);
    const transfer = p.prior !== undefined && p.prior !== lot ? 160 : 0;
    if (!transfer || distance < p.commute) ranked.push({ p, rank: distance + transfer, transfer });
  }
  ranked.sort((a, b) => a.rank - b.rank);
  return (start: number): Resident | undefined => {
    // A house across the river can be close on the map and a long walk from the counter.
    let chosen: typeof people[number] | undefined, shortest = Infinity, best = Infinity;
    const lengths = new Map<number, number>();
    for (const { p, transfer } of ranked) {
      if (p.taken) continue;
      const from = p.home;
      let length = lengths.get(from);
      if (length === undefined) {
        if (chosen && lengths.size >= 12) break;
        const house = footDestination(w, from);
        // Some back parcels have a shop between their logical door and the sidewalk.
        const blocked = !house.indoors && w.statics.raycast(house.curb.x, house.curb.y, house.entrance.x, house.entrance.y, 0.5, false);
        length = blocked ? Infinity : walkingTrip(w, house.entrance, shop).length;
        lengths.set(from, length);
      }
      if (length + transfer < best) { best = length + transfer; shortest = length; chosen = p; }
    }
    if (!chosen) return;
    chosen.taken = true;
    const worker = chosen.resident;
    if (counts) {
      if (chosen.prior !== undefined) counts.set(chosen.prior, counts.get(chosen.prior)! - 1);
      counts.set(lot, (counts.get(lot) ?? 0) + 1);
    }
    const walkMinutes = shortest / PEDS[pedIndex(counter.interior.clerkArch)].walkSpeed * RULES.gameMinutesPerSecond;
    const arch = counter.interior.clerkArch;
    worker.job = { lot, start, duration: SHIFT_LENGTH, role: 'clerk', travelMinutes: Math.min(12 * 60, Math.ceil(walkMinutes * 1.25 + 30)),
      ...(arch !== RULES.clerk ? { title: PEDS[pedIndex(arch)].name } : {}) };
    worker.archetype = counter.interior.clerkArch;
    takeTrade(counter.interior, worker);
    worker.occupiedLot = scheduledLot(census, worker, w.gameMinutes);
    return worker;
  };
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

export function shopCounters(w: World, census: Census, restoring = false): Map<number, ShopCounter> {
  const counters = new Map<number, ShopCounter>();
  const counts = new Map<number, number>(), clerks = new Map<number, Resident[]>();
  let people: ReturnType<typeof applicants> | undefined;
  for (const r of census.residents) {
    if (!r.job || r.deceased) continue;
    const lot = r.job.lot;
    counts.set(lot, (counts.get(lot) ?? 0) + 1);
    if (r.job.role === 'clerk') {
      const staff = clerks.get(lot);
      if (staff) staff.push(r); else clerks.set(lot, [r]);
    }
  }
  const restoreShifts = restoring && clerks.size > 0;
  for (const interior of w.city.interiors) {
    const spec = interior.property ? PROPERTIES[interior.place.spec] : SERVICES[interior.place.spec];
    // The shop's own counter staff (a clerk, or a dealer's salesman), not a precinct's desk officer.
    const own = counterTrade(!!interior.property, interior.place.spec)?.arch ?? ((!interior.property && SERVICES[interior.place.spec]?.clerk) || RULES.clerk);
    if (!interior.clerkArch || interior.clerkArch !== own) continue;
    const lot = interior.place.lot, address = census.addresses.find(a => a.lot === lot);
    if (!address) continue;
    const starts = SHOP_SHIFTS[spec.counterHours ?? 'continuous'];
    const counter: ShopCounter = { interior, relief: reliefSpot(w, interior.clerk), starts, staff: [], nextHiring: 0 };
    const employees = clerks.get(lot) ?? [];
    clerks.set(lot, employees);
    let hire: ReturnType<typeof rankClerks> | undefined;
    for (const start of starts) {
      const saved = employees.find(r => r.job?.role === 'clerk' && r.job.start === start);
      if (saved && saved.occupiedLot === undefined && !saved.walk && !saved.pickupVin) {
        saved.occupiedLot = scheduledLot(census, saved, w.gameMinutes);
      }
      // A clerk hired before their counter had a trade of its own takes it up.
      if (saved) takeTrade(interior, saved);
      // On load the resident pool fills vacancies on its normal hiring tick.
      if (!saved && restoreShifts) { counter.staff.push(undefined); continue; }
      if (!saved) hire ??= rankClerks(w, census, counter, people ??= applicants(w, census), counts);
      const worker = saved ?? hire!(start);
      if (!saved && worker) employees.push(worker);
      counter.staff.push(worker);
    }
    address.jobs = Math.max(address.jobs, counts.get(lot) ?? 0);
    counters.set(lot, counter);
  }
  return counters;
}
