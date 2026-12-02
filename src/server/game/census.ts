// Persistent room residents. Unit numbers are logical addresses even in buildings without interiors.
// Households are families (families.ts) and jobs are professions (professions.ts).
import { PROPERTIES, SERVICES } from '../../shared/packs';
import { Rng } from '../../shared/rng';
import type { City } from '../../shared/world/cityTypes';
import { flatsIn } from '../../shared/world/buildingUse';
import { ADULT, family, linkGrownChildren } from './families';
import { createFirms, type Firm } from './firms';
import { hauntAt } from './habits';
import { assignJobs, professionOf } from './professions';

export interface Address {
  lot: number;
  homes: number;
  jobs: number;
}

export interface Household {
  id: number;
  lot: number;
  unit: number;
  surname?: string;
  /** The household its head grew up in (their parents' home): their family name comes from it. */
  from?: number;
  /** What it has to live on, 0 hard up .. 3 wealthy: its best earner's (ProfessionSpec.means). */
  means?: number;
  /** The housing market (housing.ts): this family no longer lives here (a newer household has the
   *  home); the record stays for who was related to whom. */
  gone?: boolean;
  /** Nobody left living here since this absolute game minute (day × 1440 + minutes). */
  emptySince?: number;
  /** On the market: the asking price and since when (absolute game minute). */
  sale?: { price: number; since: number };
  /** A player's home (their room profile key): nobody else lives here. */
  owner?: string;
}

/** A member's place in their household. */
export type HouseRole = 'head' | 'partner' | 'child' | 'parent' | 'roommate';

export interface Resident {
  id: number;
  household: number;
  identity?: { name: string; gender: 'male' | 'female' };
  /** Years old (absent in hires made before families: treated as working age). */
  age?: number;
  role?: HouseRole;
  /** A flatmate's own family name (the household's is the head's). */
  surname?: string;
  /** What they do for a living, or their stage of life (packs PROFESSIONS id). */
  profession?: string;
  commuteVin?: string;
  pickupVin?: string;
  occupiedLot?: number;
  walk?: { lot: number; minute: number; speed: number; points: { x: number; y: number; cross?: boolean }[] };
  archetype?: string;
  deceased?: boolean;
  /** Their habit (habits.ts): the place they stop by and when (minute of the day); null: none. */
  haunt?: { lot: number; at: number } | null;
  /** How they feel about each player (room profile key): -100 hate .. 100 (feelings.ts). */
  feelings?: Record<string, number>;
  /** What's happened to them and theirs, newest last (lifeEvents.ts, feelings.ts). */
  history?: string[];
  /** Their death has been mourned: the household's moved on (lifeEvents.ts). */
  mourned?: boolean;
  /** `firm`: the business at the workplace they're on the books of (firms.ts). */
  job: { lot: number; start: number; duration: number; role?: 'clerk' | 'service'; post?: string; title?: string; travelMinutes?: number; firm?: number } | null;
}

export interface Census {
  householdParkingSeeded?: boolean;
  addresses: Address[];
  households: Household[];
  residents: Resident[];
  /** The businesses in the workplaces, by id - 1 (firms.ts). */
  firms?: Firm[];
  /** The last year the census aged into (game day / RULES.yearDays: lifeEvents.ts). */
  year?: number;
}

export function createCensus(city: City, seed: number): Census {
  // Isolated stream: generating residents must never change streets, traffic, or mission rolls.
  const rng = new Rng(seed ^ 0x4c494645);
  const addresses: Address[] = [];
  const households: Household[] = [];
  const residents: Resident[] = [];
  const jobSlots: number[] = [];
  const heads = new Map<number, Resident>();
  for (const building of city.buildings) {
    const lot = city.lots[building.lot];
    const property = lot.property === undefined ? undefined : PROPERTIES[lot.property];
    const residential = property ? property.kind === 'home' : lot.service === undefined &&
      (building.kind === 'house' || (building.kind === 'block' && flatsIn(city.seed, lot.id)));
    const homes = residential ? (building.kind === 'house' ? 1 : Math.max(1, Math.min(12, Math.floor(building.h / 3)))) : 0;
    const service = lot.service === undefined ? undefined : SERVICES[lot.service];
    const jobs = residential ? 0 : service?.jobs ?? Math.max(2, Math.min(20, Math.ceil(building.h / 2)));
    addresses.push({ lot: lot.id, homes, jobs });
    for (let j = 0; j < jobs; j++) jobSlots.push(lot.id);
    for (let unit = 1; unit <= homes; unit++) {
      const id = households.length + 1;
      households.push({ id, lot: lot.id, unit });
      for (const m of family(rng, building.kind === 'house')) {
        const r: Resident = { id: residents.length + 1, household: id, job: null, age: m.age, role: m.role, identity: { name: '', gender: m.gender } };
        residents.push(r);
        if (m.role === 'head') heads.set(id, r);
      }
    }
  }
  linkGrownChildren(rng, households, heads);
  assignJobs(rng, city, residents, jobSlots);
  for (const r of residents) {
    const h = households[r.household - 1], m = professionOf(r)?.means;
    if (m !== undefined) h.means = Math.max(h.means ?? 0, m);
  }
  const census: Census = { addresses, households, residents };
  census.firms = createFirms(city, census, seed);
  return census;
}

/** The workplaces' unfilled jobs, a lot id per opening (newcomers, school leavers). */
export function openJobSlots(census: Census): number[] {
  const workers = new Map<number, number>();
  for (const r of census.residents) if (r.job && !r.deceased) workers.set(r.job.lot, (workers.get(r.job.lot) ?? 0) + 1);
  const slots: number[] = [];
  for (const a of census.addresses) for (let n = workers.get(a.lot) ?? 0; n < a.jobs; n++) slots.push(a.lot);
  return slots;
}

/** Out and about on their own: everyone but children (who are in the census, never on the street). */
export const outAlone = (r: Resident): boolean => (r.age ?? ADULT) >= ADULT;

/** Can take a job (working age, alive, not already working). */
export const canWork = (r: Resident): boolean => !r.deceased && !r.job && (r.age ?? 30) >= ADULT && (r.age ?? 30) < 65;

/** Scheduled destination, including shifts spanning midnight. No offscreen tick is required. */
export function scheduledLot(census: Census, resident: Resident, minutes: number): number {
  const job = resident.job;
  // Counter staff travel before clock-in so the outgoing clerk can leave at shift end.
  const lead = job?.travelMinutes ?? 0;
  if (job && (minutes - job.start + lead + 1440) % 1440 < job.duration + lead) return job.lot;
  return hauntAt(resident, minutes) ?? census.households[resident.household - 1].lot;
}
