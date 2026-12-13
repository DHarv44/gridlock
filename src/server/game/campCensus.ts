import { appendHousehold, appendResident } from '../censusSnapshot';
// The camps' people (world/camps.ts): census residents of no fixed address (ProfessionSpec life
// 'homeless'), one to a household, each with a spot in a camp (the household's unit). Added once
// the census has its families, jobs and firms, from a stream of their own, so nobody else's life
// changes for them. Their days in and out of camp: game/campLife.ts.
import { CAMPS, PEDS, PROFESSIONS, pedIndex } from '../../shared/packs';
import { Rng } from '../../shared/rng';
import type { City } from '../../shared/world/cityTypes';
import type { Census, Resident } from './census';
import { professionOf, settleProfession } from './professions';

/** No fixed address: living in a camp. */
export const homeless = (r: Resident): boolean => professionOf(r)?.life === 'homeless';

/** Gives each camp its people. */
export function addCampResidents(city: City, census: Census, seed: number): void {
  const spec = PROFESSIONS.find((p) => p.life === 'homeless');
  if (!spec || !city.camps?.length) return;
  const rng = new Rng(seed ^ 0x484f4d45);
  // A man's archetype with no woman's to go with it: all men.
  const only = spec.archFemale ? undefined : PEDS[pedIndex(spec.arch)].gender;
  for (const camp of city.camps) {
    const kind = CAMPS[camp.kind];
    census.addresses.push({ lot: camp.lot, homes: camp.spots.length, jobs: 0 });
    const people = Math.min(camp.spots.length, rng.int(kind.people[0], kind.people[1]));
    // Spread along the camp, not bunched at its mouth.
    const units = camp.spots.map((_, i) => i + 1);
    for (let i = units.length - 1; i > 0; i--) { const j = rng.int(0, i); [units[i], units[j]] = [units[j], units[i]]; }
    for (const unit of units.slice(0, people)) {
      const id = census.households.length + 1;
      appendHousehold(census, { id, lot: camp.lot, unit, means: 0 });
      const r: Resident = { id: census.residents.length + 1, household: id, job: null, role: 'head',
        age: rng.int(kind.age[0], kind.age[1]), identity: { name: '', gender: only ?? (rng.chance(kind.men) ? 'male' : 'female') } };
      settleProfession(r, spec);
      appendResident(census, r);
    }
  }
}
