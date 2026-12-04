// Firms (PLAN M6): the businesses in the city's workplaces (packs FIRMS). A building can hold several,
// a suite or floor each, and its workers are each firm's staff. Every firm has an owner: one of the
// city's better-off residents, a holding company, the gang whose turf it's on, or a player who bought
// it. Whoever owns it pays the wages (RULES.wages by the worker's means) and keeps the takings
// (FirmSpec.revenue an hour worked); the payroll itself is firmBook.ts.
import { DISTRICTS, FACTIONS, FIRMS, NAME_PARTS, RULES, type FirmSpec } from '../../shared/packs';
import { Rng } from '../../shared/rng';
import type { City } from '../../shared/world/cityTypes';
import { turfGang } from '../../shared/world/gangTurf';
import type { Census, Resident } from './census';
import { professionOf, workplaceTags } from './professions';

export interface Firm {
  id: number;
  lot: number;
  /** Its suite or floor in the building (1 when it has the place to itself). */
  suite: number;
  spec: string;
  name: string;
  /** Who owns it when no player does: 'resident:<id>', 'gang:<faction id>' or 'company'. */
  owner: string;
  /** The player who bought it (room profile key). */
  player?: string;
  /** Today's takings and wages so far (a player's firm; settled at midnight). */
  ledger?: { revenue: number; wages: number };
}

export const firmSpec = (f: Firm): FirmSpec | undefined => FIRMS.find(s => s.id === f.spec);

/** Sets up the city's firms and puts each workplace's workers on their staff. */
export function createFirms(city: City, census: Census, seed: number): Firm[] {
  const firms: Firm[] = [];
  if (!FIRMS.length) return firms;
  const rng = new Rng(seed ^ 0x4649524d);
  const owners = census.residents.filter(r => (professionOf(r)?.means ?? 0) >= 2 && (r.age ?? 30) >= 30);
  const surname = () => rng.pick(NAME_PARTS.last);
  for (const a of census.addresses) {
    const lot = city.lots[a.lot];
    if (!a.jobs || lot.service !== undefined || lot.property !== undefined) continue;
    // A place with its own firms (a harbour premises: 'premises:<id>') is that one business.
    const { place, general } = workplaceTags(city, a.lot);
    const own = FIRMS.filter(f => f.at.some(t => place.includes(t)));
    let options = own.length ? own : FIRMS.filter(f => f.at.some(t => t !== 'any' && general.includes(t)));
    if (!options.length) options = FIRMS.filter(f => f.at.includes('any'));
    if (!options.length) continue;
    const district = city.blocks[lot.block].district, gang = turfGang(district);
    const suites = own.length || a.jobs <= 5 ? 1 : Math.min(4, 1 + Math.floor(a.jobs / 8));
    for (let suite = 1; suite <= suites; suite++) {
      const spec = rng.weighted(options.map(f => ({ ...f, weight: f.weight ?? 1 })));
      const name = rng.pick(spec.names).replace('{surname}', surname()).replace('{surname2}', surname())
        .replace('{place}', DISTRICTS[district]?.name ?? 'Bay');
      const owner = gang && rng.chance(0.15) ? 'gang:' + gang : owners.length && rng.chance(0.5) ? 'resident:' + rng.pick(owners).id : 'company';
      firms.push({ id: firms.length + 1, lot: a.lot, suite, spec: spec.id, name, owner });
    }
  }
  staffOf(census, firms);
  return firms;
}

/** Whether a job is on its workplace's books: a census job there, or a post its firm keeps out in
 *  the open (a harbour premises' traders and crews: serviceRoster.ts 'staff/...'). */
const onBooks = (job: NonNullable<Resident['job']>): boolean =>
  !job.role || (job.role === 'service' && !!job.post?.startsWith('staff/'));

/** Each firm's staff, by firm id. A worker at a workplace with firms who isn't on one's books yet
 *  (a new hire, a newcomer) joins the one with the fewest people. */
export function staffOf(census: Census, firms = census.firms ?? []): Map<number, Resident[]> {
  const staff = new Map<number, Resident[]>(firms.map(f => [f.id, []]));
  const byLot = new Map<number, number[]>();
  for (const f of firms) { const l = byLot.get(f.lot); if (l) l.push(f.id); else byLot.set(f.lot, [f.id]); }
  const unplaced: Resident[] = [];
  for (const r of census.residents) {
    const job = r.job;
    if (!job || !onBooks(job) || r.deceased || !byLot.has(job.lot)) continue;
    const mine = job.firm !== undefined && byLot.get(job.lot)!.includes(job.firm) ? staff.get(job.firm) : undefined;
    if (mine) mine.push(r); else unplaced.push(r);
  }
  for (const r of unplaced) {
    const ids = byLot.get(r.job!.lot)!;
    const id = ids.reduce((a, b) => (staff.get(b)!.length < staff.get(a)!.length ? b : a));
    r.job!.firm = id;
    staff.get(id)!.push(r);
  }
  return staff;
}

/** What a worker's paid an hour. */
export const wageOf = (r: Resident): number =>
  RULES.wages[Math.max(0, Math.min(RULES.wages.length - 1, professionOf(r)?.means ?? 1))] ?? 0;

/** What a firm clears in a day at full staff: each worker's takings over their shift, less wages. */
export function dailyNet(f: Firm, staff: Resident[]): number {
  const revenue = firmSpec(f)?.revenue ?? 0;
  return Math.round(staff.reduce((sum, r) => sum + (revenue - wageOf(r)) * (r.job!.duration / 60), 0));
}

/** What a firm sells for. */
export const firmPrice = (f: Firm, staff: Resident[]): number =>
  Math.max(RULES.firmMinPrice, Math.round(dailyNet(f, staff) * RULES.firmPriceDays / 1000) * 1000);

/** Who owns a firm, in words. */
export function firmOwner(census: Census, f: Firm, playerName: (key: string) => string): string {
  if (f.player) return playerName(f.player);
  if (f.owner.startsWith('gang:')) return FACTIONS.find(g => g.id === f.owner.slice(5))?.name ?? 'A gang';
  if (f.owner.startsWith('resident:')) {
    const r = census.residents.find(p => p.id === Number(f.owner.slice(9)));
    if (r?.identity?.name && !r.deceased) return r.identity.name;
  }
  return f.name + ' Holdings';
}

/** The building inspection's rows for its firms. */
export function firmRows(census: Census, lot: number, playerName: (key: string) => string): [string, string][] {
  const here = (census.firms ?? []).filter(f => f.lot === lot);
  if (!here.length) return [];
  const staff = staffOf(census);
  return here.map(f => [here.length > 1 ? 'Suite ' + f.suite : 'Business',
    `${f.name} · ${firmSpec(f)?.trade ?? 'Business'} · owned by ${firmOwner(census, f, playerName)} · ${staff.get(f.id)!.length} staff`]);
}

/** The firm a resident works for. */
export const firmOf = (census: Census, r: Resident | undefined): Firm | undefined =>
  r?.job?.firm === undefined ? undefined : census.firms?.[r.job.firm - 1];
