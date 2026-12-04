// The trade that staffs a place's counter, when the pack has one for it (ProfessionSpec.counter):
// the clerk on each of its shifts is hired as one (server shopStaff.ts), stands there in its clothes
// and goes by its title. Places without one keep their own clerk.
import { PROFESSIONS, PROPERTIES, SERVICES, type ProfessionSpec } from './packs';

export function counterTrade(property: boolean, spec: number): ProfessionSpec | undefined {
  const tags = property ? (PROPERTIES[spec] ? ['property:' + PROPERTIES[spec].id] : [])
    : SERVICES[spec] ? ['service:' + SERVICES[spec].id, 'verb:' + SERVICES[spec].verb] : [];
  return tags.length ? PROFESSIONS.find(p => p.counter && p.at?.some(t => tags.includes(t))) : undefined;
}
