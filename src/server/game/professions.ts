// Jobs as professions (packs PROFESSIONS): which ones a workplace has, and handing them out. A
// resident's profession decides their clothes and pocket money (its ped archetype), their title,
// their shift and their household's means (what it drives: CARS_BY_MEANS).
import { CARS_BY_MEANS, PEDS, PROFESSIONS, PROPERTIES, SERVICES, ZONES, type ProfessionSpec } from '../../shared/packs';
import type { Rng } from '../../shared/rng';
import type { City } from '../../shared/world/cityTypes';
import type { Resident } from './census';
import { ADULT, RETIRE } from './families';

/** A shift's start (hours) when its profession doesn't say: round the clock. */
const ANY_SHIFT = [0, 6, 8, 14, 16, 22];

/** The tags a workplace answers to (ProfessionSpec.at): its own place first, then its building and zone. */
export function workplaceTags(city: City, lotId: number): { place: string[]; general: string[] } {
  const lot = city.lots[lotId];
  const place: string[] = [];
  if (lot.service !== undefined) place.push('verb:' + SERVICES[lot.service].verb, 'service:' + SERVICES[lot.service].id);
  if (lot.property !== undefined) place.push('property:' + PROPERTIES[lot.property].id);
  const premises = lot.premises === undefined ? undefined : ZONES[lot.zone].premises?.[lot.premises];
  if (premises) place.push('premises:' + premises.id);
  const general = ['zone:' + ZONES[lot.zone].id, 'any'];
  if (lot.building) general.unshift('building:' + lot.building.kind);
  return { place, general };
}

const memo = new Map<number, ProfessionSpec[]>();

/** The professions a workplace has: those naming the place itself if any do, else its building or zone. */
export function professionsAt(city: City, lotId: number): ProfessionSpec[] {
  let list = memo.get(lotId);
  if (list) return list;
  const { place, general } = workplaceTags(city, lotId);
  const jobs = PROFESSIONS.filter(p => !p.life && p.at);
  const named = jobs.filter(p => p.at!.some(t => place.includes(t)));
  list = named.length ? named : jobs.filter(p => p.at!.some(t => general.includes(t) && t !== 'any'));
  if (!list.length) list = jobs.filter(p => p.at!.includes('any'));
  memo.set(lotId, list);
  return list;
}

// Census-wide scans ask about the same few professions thousands of times.
// Validate the index against the current pack, which can change in tests.
const professionIndex = new Map<string, number>();
export function professionOf(r: Resident): ProfessionSpec | undefined {
  const id = r.profession;
  if (id === undefined) return;
  let index = professionIndex.get(id);
  if (index === undefined || PROFESSIONS[index]?.id !== id) {
    index = PROFESSIONS.findIndex(p => p.id === id);
    if (index < 0) return;
    professionIndex.set(id, index);
  }
  return PROFESSIONS[index];
}

/** What a resident is, in a word or two: their job's title (and their second job's), else their
 *  profession's (Retired). */
export const residentTitle = (r: Resident | undefined): string | undefined => {
  if (!r) return undefined;
  const first = r.job?.title ?? (r.job?.role === 'clerk' ? 'Clerk' : undefined) ?? professionOf(r)?.title;
  const second = r.side?.title;
  return first && second ? first + ' and ' + midSentence(second) : first ?? second;
};

/** A title as it reads after "and": its capital dropped, unless the word's all capitals (SWAT). */
const midSentence = (title: string): string => (/^[A-Z][a-z]/.test(title) ? title[0].toLowerCase() + title.slice(1) : title);

/** The name shown over someone (the aim label): who they are and what they do. */
export function shownName(name: string, r: Resident | undefined): string {
  const title = residentTitle(r);
  return title ? name + ' · ' + title : name;
}

/** The life stage of a resident with no job. */
export function idleLife(r: Resident): 'child' | 'retired' | 'unemployed' {
  return (r.age ?? ADULT) < ADULT ? 'child' : (r.age ?? ADULT) >= RETIRE ? 'retired' : 'unemployed';
}

/** Dresses a resident for what they do (or don't): profession, archetype and job title. */
export function settleProfession(r: Resident, spec: ProfessionSpec | undefined): void {
  if (!spec) return;
  r.profession = spec.id;
  const arch = r.identity?.gender === 'female' && spec.archFemale ? spec.archFemale : spec.arch;
  if (PEDS.some(p => p.id === arch)) r.archetype = arch;
  if (r.job && !r.job.role) r.job.title = spec.title;
}

/** How likely a household is to have a car at all, by its means (the poorest take the bus). */
const OWNS_CAR = [0.2, 0.4, 0.6, 0.85];

/** The car a resident's household keeps, if it has one: their trade's (a cabbie's cab) or one
 *  that fits the household's means. `fits` limits it to what can park (no trailers, no rigs).
 *  Undefined: none, or the universe has no professions (the caller falls back to its own). */
export function householdCar(rng: Rng, r: Resident, means: number | undefined, fits: (id: string) => boolean): string | null | undefined {
  if (!CARS_BY_MEANS.length) return undefined;
  const m = Math.max(0, Math.min(CARS_BY_MEANS.length - 1, means ?? 1));
  if (!rng.chance(OWNS_CAR[Math.min(m, OWNS_CAR.length - 1)])) return null;
  const own = professionOf(r)?.cars?.filter(c => fits(c.id));
  const pool = own?.length ? own : CARS_BY_MEANS[m].filter(c => fits(c.id));
  return pool.length ? rng.weighted(pool).id : null;
}

function giveJob(rng: Rng, city: City, person: Resident, lot: number): void {
  const options = PROFESSIONS.length ? professionsAt(city, lot) : [];
  const spec = options.length ? rng.weighted(options.map(p => ({ ...p, weight: p.weight ?? 1 }))) : undefined;
  const starts = spec?.shifts ?? ANY_SHIFT;
  person.job = { lot, start: rng.pick(starts) * 60, duration: spec?.hours ? spec.hours * 60 : 480 };
  settleProfession(person, spec && PROFESSIONS.find(p => p.id === spec.id));
}

/** A confirmed offer has already matched a worker to a vacancy. */
export function acceptOffer(rng: Rng, city: City, person: Resident, lot: number): void {
  memo.clear();
  giveJob(rng, city, person, lot);
}

/** Hands out the workplaces' job slots to residents of working age (most want one), each with a
 *  profession the workplace has; the rest get their life stage's. */
export function assignJobs(rng: Rng, city: City, residents: Resident[], slots: number[]): void {
  rng.shuffle(slots);
  if (PROFESSIONS.length) memo.clear();
  for (const person of rng.shuffle([...residents])) {
    const age = person.age ?? 30;
    if (age >= ADULT && age < RETIRE && slots.length && rng.chance(0.88)) {
      const lot = slots.pop()!;
      giveJob(rng, city, person, lot);
    } else {
      settleProfession(person, PROFESSIONS.find(p => p.life === idleLife(person)));
    }
  }
}
